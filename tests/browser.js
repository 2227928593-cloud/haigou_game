// Run separately with Playwright and Chrome installed: node --test tests/browser.js
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const url=pathToFileURL(require.resolve('../dist/index.html')).href;
let browser;
before(async()=>{ browser=await chromium.launch({channel:'chrome'}); });
after(async()=>{ await browser?.close(); });

async function openGame(t,width=1280,height=720) {
  const page=await browser.newPage({viewport:{width,height},hasTouch:height>width,isMobile:height>width});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  t.after(async()=>{ await page.close(); assert.deepEqual(errors,[]); });
  // Advance the simulation explicitly so input and screenshot checks share one frame.
  await page.addInitScript(()=>{ window.requestAnimationFrame=()=>0; });
  await page.goto(url);
  await page.waitForFunction(()=>!document.querySelector('#start').disabled,null,{polling:50});
  await page.evaluate(()=>document.fonts.ready);
  return page;
}

test('无尽第 23 波击败首领后停在强化页，刷新保留铜牌、最高波次与得分',async t=>{
  const page=await openGame(t);
  const result=await page.evaluate(()=>{
    startTape('chen'); g.route.act=2; g.wave=5; g.bossKills=3; showStatus('won');
    $('#endlessBtn').click();
    for(let i=0;i<4;i++) finishRoute();
    const before=metaSave.medals;
    $('#depart').click(); nextWave(3); g.boss.entry=0;
    damage(g.boss,g.boss.max*5,0,0); update(2);
    return {mode,score:g.score,medals:before+38+g.milestoneMedals};
  });
  assert.equal(result.mode,'level'); assert.ok(result.score>0);
  await page.reload();
  const stored=await page.evaluate(()=>({best,medals:metaSave.medals,wave:metaSave.bestEndless+18}));
  assert.deepEqual(stored,{best:result.score,medals:result.medals,wave:24});
});

test('选角时 Tab 不进入背景菜单，当前角色与切换角色均可按回车出发',async t=>{
  const page=await openGame(t);
  const start=await page.locator('#start').boundingBox();
  await page.mouse.click(start.x+start.width/2,start.y+start.height/2);
  for(let i=0;i<16;i++){
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(()=>!!document.activeElement.closest('#title')),false);
  }
  for(const [key,hero] of [['1','chen'],['2','lin']]){
    await page.keyboard.press('Escape');
    await page.mouse.click(start.x+start.width/2,start.y+start.height/2);
    await page.keyboard.press(key); await page.keyboard.press('Enter');
    assert.deepEqual(await page.evaluate(()=>[mode,g?.route?.hero]),['play',hero]);
    await page.evaluate(()=>menu());
  }
});

test('小屏竖屏第三行武器可直接点击，摇杆不截获触摸',async t=>{
  const page=await openGame(t,360,640);
  await page.evaluate(()=>{
    startTape('chen'); showAct(); openCamp();
    for(let i=0;i<3;i++) grantItem(6);
    for(const id of [6,7,9,10,11]) grantGun(id);
    for(const id of [0,1,10,11]) changeLoadout(id);
    resume(); syncTouchHUD();
  });
  for(const [width,height] of [[360,640],[320,568],[375,667]]){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>syncRotateButtons());
    for(const i of [0,1,2,3,4]){
      const {x,y,width:w,height:h}=await page.locator('.wBtn').nth(i).boundingBox();
      await page.touchscreen.tap(x+w/2,y+h/2);
      assert.equal(await page.evaluate(()=>{ syncTouchHUD(); return g.armory.indexOf(g.p.gun); }),i);
    }
  }
});

test('竖屏冷库 A 风机处角色仍可见，移开后血条恢复遮盖背景',async t=>{
  const page=await openGame(t,390,844);
  await page.evaluate(()=>{
    newGame(null,{hero:'lin',area:'cold',act:1,alert:0,rawMode:false});
    showAct(); $('#depart').click();
    g.p.x=fanX[0]; g.p.y=112*mapScale; update(1/90); render();
  });
  assert.ok(await page.evaluate(()=>g.fanHold>0));
  // Compare only the sprite centre, inside the zoomed health plate, excluding its glow.
  const shot=()=>page.screenshot({clip:{x:100,y:29,width:10,height:10}});
  const visible=await shot();
  await page.evaluate(()=>{ window.originalPlayer=drawPlayer; drawPlayer=()=>{}; render(); });
  const faded=await shot();
  assert.ok(!visible.equals(faded),'血条完全挡住了角色');
  await page.evaluate(()=>{ drawPlayer=window.originalPlayer; g.p.x=mapW/2; render(); });
  const away=await shot();
  assert.ok(!away.equals(faded),'移开后血条仍然透明');
  await page.evaluate(()=>{ g.p.x=fanX[0]; g.p.y=mapH/2; render(); });
  assert.ok(away.equals(await shot()));
});
