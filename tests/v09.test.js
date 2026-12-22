const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const source=['game','campaign','meta'].map(file=>readFileSync(require.resolve('../'+file+'.js'),'utf8')).join('\n');

function scenario(name,fn) {
  test(name,()=>{
    const noop=()=>{}, storage=new Map();
    const localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
    vm.runInNewContext(source+`
      function openCamp(){ mode='camp'; rollShop(); }
      function offerLevel(){ mode='level'; g.options=rollStats(); }
      function showStatus(state){ mode=state; settleRunMeta(state==='won'); }
      function chooseLevels(){
        for(let i=0;mode==='level' && i<50;i++) {
          assert.ok(takeStat(0)); finishBattle();
        }
      }
      function defeatBoss(){
        mode='play'; nextWave(3);
        const b=g.boss;
        assert.ok(b); b.entry=0;
        damage(b,b.max*5,0,0);
        if (b.hp>0) damage(b,b.max*5,0,0);
        assert.ok(g.finish>0); update(2); chooseLevels();
      }
      function travel(area){ mode='map'; chooseArea(area); newGame(checkpoint); }
      (`+fn+')()', {assert,structuredClone,localStorage,clearFloor:noop,stain:noop,scorch:noop,casing:noop,
        sound:{fx:noop},notifyItem:noop,showRoutes:noop,enterChapter:noop},{timeout:4000});
  });
}

scenario('每日开局、跨幕和重试均可复制快照，五种词条只生效一次',()=>{
  metaSave.talents.fund=5; metaSave.talents.blood=5; metaSave.alert=5;
  const seen=new Set();
  for (let day=1;day<=31;day++) {
    startDaily('202612'+pad(day));
    const id=g.daily.modIndex; seen.add(id);
    assert.ok(g.rawMode); assert.equal(activeTalent('fund'),0);
    assert.equal(g.p.coins,id===1?120:0);
    assert.equal(g.p.hp,maxHP()); assert.equal(currentAlert(),id===4?2:0);
    const before=JSON.stringify([g.p.stats,g.p.coins,maxHP(),g.daily]);
    newGame(checkpoint); travel('cargo'); newGame(checkpoint);
    assert.equal(JSON.stringify([g.p.stats,g.p.coins,maxHP(),g.daily]),before);
    assert.equal(actRoutes().join(','),'lab,dock');
  }
  assert.equal(seen.size,5);
});

scenario('同日同输入复现战斗、商店及升级，画面粒子不消耗玩法随机数',()=>{
  function play(extra) {
    startDaily('20261222'); g.props=[]; mode='play';
    if(extra) burst(80,80,0,7,['red']);
    enterGroup([0,1,5]); const e=g.mobs[0]; e.hp=e.max=2000; e.entry=0;
    g.p.stats.crit=g.p.stats.steal=g.p.stats.dodge=50;
    g.p.hp=45;
    for (let i=0;i<10;i++) { weaponHit(e,30,0,0); g.p.inv=0; hurt(2,0); }
    openCamp();
    return JSON.stringify([g.route.hero,g.mobs,g.p.hp,g.stock,g.deals,rollStats()]);
  }
  Math.random=()=>.1; const first=play(false);
  Math.random=()=>.9; assert.equal(play(true),first);
  startTape('chen'); assert.equal(rng(),.9);
});

scenario('每日战报包含日期和词条，当日最高分不会被覆盖，不解锁警戒',()=>{
  for (const score of [200,310,150]) {
    startDaily('20261222'); g.score=score;
    const text=dailyReport();
    assert.ok(text.includes(g.daily.date) && text.includes(DAILY_MODS[g.daily.modIndex].pos));
    assert.ok(text.includes(characters[g.route.hero].name) && text.includes(String(score)));
    settleRunMeta(true);
  }
  assert.equal(loadSave().daily['20261222'].score,310);
  assert.equal(metaSave.maxAlert,0);
});

scenario('连战加点后必须整备，四次实际击杀才结算，研究所可无强化进入',()=>{
  startBossRush('chen'); offerLevel(); chooseLevels();
  assert.equal(mode,'camp'); assert.equal(g.p.level,8); assert.equal(g.p.coins,600);
  assert.equal(g.bossKills,0);
  for (const [i,kind] of [7,9,13,15].entries()) {
    assert.equal(g.stage.boss,kind); assert.equal(g.rushIndex,i);
    assert.equal(g.bossKills,i); assert.equal(mode,'camp');
    if(i===1) g.perk=coldRewards[0];
    if(i===2) assert.ok(!g.perk);
    const money=g.p.coins; defeatBoss();
    if(i<3) { assert.ok(g.p.coins>=money+450); assert.equal(g.p.hp,maxHP()); }
  }
  assert.equal(mode,'won'); assert.equal(g.bossKills,4);
  assert.equal(metaSave.bestRush,g.score); assert.equal(metaSave.maxAlert,0);
  startBossRush('lin'); g.p.hp=0; finishBattle();
  assert.equal(mode,'lost'); assert.ok(!checkpoint);
});

scenario('同局重试只补差额，含跨幕、额外奖励及独立里程碑',()=>{
  startTape('zhou'); g.bossKills=1; travel('cold');
  g.wave=2; g.bonusMedals=20; recordBestiaryKill(7,false);
  const first=settleRunMeta(false);
  assert.equal(first.medals,79); assert.equal(first.milestone,15);
  assert.equal(settleRunMeta(false),first); assert.equal(metaSave.medals,94);
  newGame(checkpoint); g.wave=2; g.bonusMedals=20;
  assert.equal(settleRunMeta(false).medals,0);
  assert.equal(g.lastReward.milestone,0);
  newGame(checkpoint); g.wave=4; g.bonusMedals=20;
  assert.equal(settleRunMeta(false).medals,6);
  newGame(checkpoint); g.bossKills=2; g.bonusMedals=20; travel('lab');
  assert.equal(settleRunMeta(false).medals,41);
  assert.equal(loadSave().medals,141);
  startTape('chen'); g.wave=2; assert.equal(settleRunMeta(false).medals,6);
});

scenario('经典重试和剧情转无尽都不重发，首波阵亡不能退回剧情',()=>{
  newGame(); g.bossKills=1; saveChapter('cold'); newGame(checkpoint);
  assert.equal(settleRunMeta(false).medals,65);
  newGame(checkpoint); assert.equal(settleRunMeta(false).medals,0);
  startTape('chen'); travel('cold'); travel('lab'); g.wave=5; g.bossKills=3;
  g.perk=labRewards[0]; assert.equal(settleRunMeta(true).medals,159);
  enterGroup([0,1]); startEndless();
  assert.ok(!checkpoint && !g.perk); assert.equal(g.mobs.length,0);
  assert.equal(settleRunMeta(false).medals,0);
  assert.equal(metaSave.bestEndless,1);
});

scenario('无尽 19–33 波每五波轮换，两个击杀顺序都必须击败双首领',()=>{
  for (const reverse of [true,false]) {
    startTape('chen'); travel('cold'); travel('dock'); g.wave=5; g.bossKills=3;
    settleRunMeta(true); startEndless();
    for (let n=19;n<=33;n++) {
      assert.equal(roundIndex(),n);
      assert.equal(g.stage,[dock,coldStore,cargo][Math.floor((n-19)/5)]);
      assert.equal(finalWave(),[23,28,33].includes(n));
      if (!finalWave()) { finishRoute(); continue; }
      if(n<33) { defeatBoss(); continue; }
      mode='play'; nextWave(3);
      const bosses=g.mobs.filter(e=>e.boss);
      assert.equal(bosses.length,2); if(reverse) bosses.reverse();
      damage(bosses[0],bosses[0].max*5,0,0);
      assert.ok(!g.finish); assert.equal(g.boss,bosses[1]);
      damage(bosses[1],bosses[1].max*5,0,0);
      assert.ok(g.finish>0); update(2); chooseLevels();
    }
    assert.equal(g.stage,researchLab); assert.equal(mode,'camp');
    assert.equal(settleRunMeta(false).medals,15*3+4*35);
  }
});

scenario('阿声第二幕取录音，所有角色可从线索进入渔船，重试保留证据',()=>{
  for (const hero of Object.keys(characters)) {
    startTape(hero); assert.equal(g.stage,areas[characters[hero].area]);
    assert.equal(g.armory.join(','),characters[hero].loadout.join(','));
    travel('cold'); assert.equal(actRoutes().length,2);
    if(hero==='sheng') {
      g.wave=1; g.choices=nodeChoices(); assert.equal(g.choices[1],'tower');
      mode='event'; takeNode('tower'); assert.ok(g.audioKey);
    } else { g.node='elite'; finishRoute(); }
    assert.ok(actRoutes().includes('ship')); travel('ship'); newGame(checkpoint);
    assert.ok(canEnterShip()); assert.equal(g.stage,ship);
    g.wave=5; nextWave(2); assert.equal(g.boss.hp,18500);
    settleRunMeta(true); assert.equal(metaSave.records[hero].endings.join(','),'ship');
  }
});

scenario('渔船噪鳍无声呐台也能行动，巨浪预告、冲刺、碰撞、狂暴计时正常',()=>{
  newGame(null,{hero:'chen',act:2,area:'ship'});
  enterGroup([12,15]); const e=g.mobs[0], b=g.boss; e.entry=b.entry=0;
  enemy(e,.01); b.hp=b.max/2; enemy(b,.01); assert.ok(b.rage);
  stepWave(10); assert.equal(g.waveHaz.phase,'warn');
  stepWave(2.2); assert.equal(g.waveHaz.phase,'sweep');
  g.waveHaz.dir=1; e.x=pierEdge.right-e.r; const x=g.p.x;
  g.p.dash=.12; stepWave(.1); assert.equal(g.p.x,x);
  const hp=e.max-Math.round(e.max*.12);
  assert.equal(e.hp,hp); assert.equal(e.stun,1.2);
  g.p.dash=0; stepWave(.1); assert.ok(g.p.x>x); assert.equal(e.hp,hp);
  stepWave(1.7); assert.equal(g.waveHaz.timer,4);
  stepWave(4); assert.equal(g.waveHaz.phase,'warn');
  stepWave(2.2); b.rage=false; stepWave(1.8); assert.equal(g.waveHaz.timer,8);
});

scenario('损坏、残缺及不可写的存档仍然可以开局，保留有效数据',()=>{
  assert.deepEqual(loadSave(),defaultSave());
  localStorage.setItem(SAVE_KEY,'{');
  assert.deepEqual(loadSave(),defaultSave());
  localStorage.setItem(SAVE_KEY,JSON.stringify({medals:45,alert:4,maxAlert:2,talents:{fund:30,blood:.5},
    kills:{1:'x'},records:{chen:{endings:1},lin:{endings:['ship','bad']}},daily:{bad:{score:1}}}));
  const save=loadSave();
  assert.equal(save.medals,45); assert.equal(save.alert,2);
  assert.equal(save.talents.fund,5); assert.equal(save.talents.blood,0);
  assert.ok(!save.kills[1] && !save.records.chen && !save.daily.bad);
  assert.equal(save.records.lin.endings.join(','),'ship');
  localStorage.getItem=localStorage.setItem=()=>{ throw new Error('unavailable'); };
  metaSave=loadSave(); startTape('chen'); settleRunMeta(false);
  assert.ok(metaSave.medals>0);
});

scenario('付费解密、免费解锁、图鉴各档只入账一次，重载后保持',()=>{
  assert.ok(!unlockHero('zhuang')); metaSave.medals=270;
  assert.ok(unlockHero('zhuang')); assert.ok(!unlockHero('zhuang'));
  assert.ok(unlockHero('zhou')); assert.equal(loadSave().medals,0);
  resetMetaSave(); startTape('chen');
  for (const [kind,n] of [[0,200],[6,50],[15,8]]) {
    for(let i=0;i<n;i++) recordBestiaryKill(kind,kind===0);
  }
  assert.equal(loadSave().medals,240); assert.ok(heroUnlocked('zhuang'));
  metaSave=loadSave(); recordBestiaryKill(0,false); assert.equal(metaSave.medals,240);
  g.maxCombo=40; settleRunMeta(false); assert.ok(heroUnlocked('zhou'));
  resetMetaSave(); startTape('chen'); settleRunMeta(true); assert.ok(heroUnlocked('zhou'));
});

scenario('五项天赋封顶，首刷折扣、除颤每幕一次、原档禁用与铜牌加成',()=>{
  assert.ok(!upgradeTalent('fund')); metaSave.medals=5000;
  for (const [key,def] of Object.entries(TALENT_DEFS)) {
    for (const cost of def.costs) {
      const coins=metaSave.medals; assert.ok(upgradeTalent(key)); assert.equal(metaSave.medals,coins-cost);
    }
    assert.ok(!upgradeTalent(key)); assert.equal(loadSave().talents[key],def.max);
  }
  startTape('lin'); assert.equal(g.p.coins,75); assert.equal(maxHP(),105);
  assert.equal(shopRollPrice(),0); g.shopRolls=1; assert.equal(shopRollPrice(),12);
  hurt(999,0); assert.equal(g.p.hp,53); g.p.inv=0; hurt(999,0); assert.equal(g.p.hp,0);
  newGame(checkpoint); travel('cold'); assert.ok(!g.defibUsed);
  g.wave=4; assert.equal(settleRunMeta(false).medals,42);
  toggleRawMode(true); startTape('lin');
  assert.equal(maxHP(),80); assert.equal(g.p.coins,0); assert.equal(shopRollPrice(),10);
  hurt(999,0); assert.equal(g.p.hp,0); g.wave=4; assert.equal(settleRunMeta(false).medals,12);
});

scenario('大壮禁购、禁入库和禁换装，近战撞击与集装箱奖励',()=>{
  startTape('zhuang'); mode='camp'; g.p.coins=500; g.stock[0]=2;
  assert.equal(g.p.hp,105); assert.equal(g.p.stats.armor,3);
  assert.ok(!buyItem(2)); grantGun(2); assert.ok(!g.owned.includes(2));
  g.owned.push(2); g.slots=3; changeLoadout(2); assert.ok(!g.armory.includes(2));
  g.p.hp=50; g.wave=1; g.choices=nodeChoices(); mode='event'; takeNode('crate');
  assert.equal(g.p.coins,555); assert.equal(g.p.hp,85);
  assert.equal(Object.values(g.parts[5]).reduce((a,b)=>a+b),1);
  g.props=[]; enterGroup([0,7]);
  for (const e of g.mobs) {
    Object.assign(e,{x:pierEdge.right-e.r,entry:0,hp:e.boss?5000:1000,max:e.boss?5000:1000});
    damage(e,0,0,100,false,'weapon');
    if(!e.boss) assert.equal(e.vx,180);
    checkKnockback(e); assert.equal(e.hp,e.boss?4640:840);
  }
});

scenario('周记者基础护甲收益、闪光范围和证据奖励，跨幕不重复发放',()=>{
  startTape('zhou'); g.props=[];
  assert.equal(g.p.hp,55); assert.equal(g.p.stats.crit,20); assert.equal(dashDelay(),1.38*.75);
  g.p.stats.armor=36; hurt(20,0); assert.equal(g.p.hp,45);
  enterGroup([0,14,0]); const [a,b,c]=g.mobs;
  for(const e of g.mobs) Object.assign(e,{x:g.p.x+150,y:g.p.y,entry:0});
  c.x+=260; aim.x=g.p.x+200; aim.y=g.p.y; dash(); player(.16);
  assert.equal(a.stun,1.2); assert.equal(b.vulnerable,.6); assert.equal(c.stun,0);
  g.wave=1; g.choices=nodeChoices(); mode='event'; takeNode('archiveNode');
  assert.equal(g.p.coins,45); assert.equal(g.bonusMedals,20);
  travel('cargo'); assert.ok(actRoutes().includes('ship'));
  assert.equal(settleRunMeta(false).medals,38);
  newGame(checkpoint); assert.equal(settleRunMeta(false).medals,0);
});

scenario('警戒只能逐级解锁，原档与角色结局记录独立，封顶 5',()=>{
  for(let lv=0;lv<=5;lv++) {
    assert.equal(setAlertLevel(5),lv);
    startTape('chen',{rawMode:lv===3}); travel('cold'); travel('dock');
    g.wave=5; g.bossKills=3;
    assert.equal(settleRunMeta(true).medals,Math.round(159*(1+lv*.25)));
    assert.equal(metaSave.maxAlert,Math.min(5,lv+1));
  }
  const rec=loadSave().records.chen;
  assert.equal(rec.maxAlert,5); assert.equal(rec.rawBest,3); assert.equal(rec.endings.join(','),'dock');
});

scenario('警戒 1–5 血速、变招、刷新、狂暴护卫、医疗及蓄力阈值',()=>{
  for(let lv=0;lv<=5;lv++) {
    startTape('chen',{alert:lv}); enterGroup([0,7]);
    const [a,b]=g.mobs;
    assert.equal(a.hp,lv?60:52); assert.equal(a.speed,78*(lv?1.08:1));
    assert.equal(variantRound(),lv>=2?4:0);
    g.shopRolls=1; assert.equal(shopRollPrice(),lv>=2?17:15);
    b.entry=0; b.hp=b.max*.6; enemy(b,.01); enemy(b,.01);
    assert.equal(b.rage,lv>=3); assert.equal(g.mobs.filter(e=>e.kind===6).length,Number(lv>=3));
    g.p.hp=10; dropMed(g.p.x,g.p.y); player(.01); assert.equal(g.p.hp,lv>=4?30:40);
    windup(a,'charge',1); assert.equal(a.wind,lv===5?.85:1);
    windup(a,'charge',.22); assert.equal(a.wind,lv===5?.2:.22);
  }
});

scenario('中途退出无尽按到达进度结算一次，普通局退出不发铜牌',()=>{
  startTape('chen'); g.wave=3;
  settleQuit();
  assert.equal(metaSave.medals,0); assert.equal(g.metaSettled,false);
  g.route.act=2; g.wave=5; g.bossKills=3; showStatus('won');
  const before=metaSave.medals;
  startEndless(); g.endlessWave=20; g.bossKills=8;
  settleQuit();
  assert.equal(metaSave.bestEndless,20);
  const paid=metaSave.medals;
  assert.ok(paid>before);
  settleQuit(); showStatus('lost');
  assert.equal(metaSave.medals,paid);
  assert.equal(JSON.parse(localStorage.getItem(SAVE_KEY)).bestEndless,20);
});

scenario('无尽副首领装卸长在没有油罐车的码头不带重甲，货场主首领保留重甲',()=>{
  startTape('chen'); startEndless();
  g.endlessWave=30; setupStageProps(dock); advanceWave(4); nextWave(3);
  const second=g.mobs.find(e=>e.kind===14);
  assert.ok(g.boss.kind===7 && second);
  assert.equal(second.armor,false);
  second.entry=0; const hp=second.hp;
  damage(second,100,0,0); assert.equal(second.hp,hp-100);
  g.endlessWave=15; setupStageProps(cargo); advanceWave(4); nextWave(3);
  assert.ok(g.boss.kind===14 && g.boss.armor);
  assert.ok(g.props.some(b=>b.id===8));
});

scenario('无尽每过一波就入账，直接关页面不丢进度，阵亡显示总收入且不重复发放',()=>{
  startTape('chen'); g.route.act=2; g.wave=5; g.bossKills=3; showStatus('won');
  const before=metaSave.medals;
  startEndless();
  for (let i=0;i<4;i++) finishRoute();
  const stored=loadSave();
  assert.equal(stored.bestEndless,5);
  assert.equal(stored.medals,before+12);
  assert.equal(g.metaSettled,false);
  showStatus('lost');
  assert.equal(metaSave.medals,before+12);
  assert.equal(g.lastReward.medals,12);
  finishRoute(); settleQuit();
  assert.equal(metaSave.medals,before+12);
});

scenario('无尽普通波在首次强化前入账，多次选取、整备和阵亡都不重发',()=>{
  startTape('chen'); g.route.act=2; g.wave=5; g.bossKills=3; showStatus('won');
  const before=metaSave.medals;
  startEndless(); mode='play'; g.p.pending=2; g.p.level+=2;
  g.elapsed=timeLimit(); nextWave(2);
  assert.equal(mode,'level'); assert.equal(roundIndex(),19);
  assert.equal(loadSave().medals,before+3); assert.equal(loadSave().bestEndless,2);
  assert.ok(takeStat(0)); finishBattle();
  assert.equal(mode,'level'); assert.equal(loadSave().medals,before+3);
  chooseLevels();
  assert.equal(mode,'camp'); assert.equal(roundIndex(),20);
  assert.equal(loadSave().medals,before+3);
  g.p.hp=0; finishBattle();
  assert.equal(g.lastReward.medals,3); assert.equal(loadSave().medals,before+3);
});

scenario('无尽首领波过关时先发波次与首领奖励，选完强化才换图',()=>{
  startTape('chen'); g.route.act=2; g.wave=5; g.bossKills=3; showStatus('won');
  startEndless();
  for (let i=0;i<4;i++) finishRoute();
  const before=metaSave.medals;
  mode='play'; nextWave(3); g.boss.entry=0;
  damage(g.boss,g.boss.max*5,0,0);
  assert.ok(g.finish>0); assert.ok(g.p.pending>0); update(2);
  assert.equal(mode,'level'); assert.equal(roundIndex(),23); assert.equal(g.stage,dock);
  const earned=before+38+g.milestoneMedals;
  assert.equal(loadSave().medals,earned); assert.equal(loadSave().bestEndless,6);
  chooseLevels();
  assert.equal(roundIndex(),24); assert.equal(g.stage,coldStore);
  settleQuit(); assert.equal(loadSave().medals,earned); assert.equal(g.lastReward.medals,50);
});

scenario('每日的警戒词条不写入警戒徽章，铜牌倍率不变',()=>{
  let date;
  for (let day=1;!date;day++) if (dailyConfig('202612'+pad(day)).modIndex===4) date='202612'+pad(day);
  startDaily(date); g.route.act=2; g.wave=5; g.bossKills=3; g.stage=researchLab;
  assert.equal(currentAlert(),2);
  assert.equal(settleRunMeta(true).medals,Math.round(159*1.5));
  const rec=metaSave.records[g.route.hero];
  assert.equal(rec.maxAlert,0); assert.equal(rec.rawBest,0); assert.equal(metaSave.maxAlert,0);
});

scenario('雨夜海狗王在警戒 3 降到 60% 血时召唤一次金刺，警戒 2 不召唤',()=>{
  for (const alert of [2,3]) {
    startTape('chen',{alert}); g.route.act=2; g.rain=true; g.props=[];
    g.wave=5; g.wait=0; nextWave(3);
    const king=g.boss, elites=()=>g.mobs.filter(e=>e.kind===6).length;
    king.entry=0; assert.ok(king.rage);
    king.hp=king.max*.7; enemy(king,.01); assert.equal(elites(),0);
    king.hp=king.max*.6; enemy(king,.01); enemy(king,.01);
    assert.equal(elites(),alert>=3?1:0);
  }
});

scenario('除颤进入无尽和每次换地图时恢复，同一张地图只触发一次',()=>{
  metaSave.talents.defib=1; startTape('chen'); g.route.act=2;
  const fall=()=>{ g.finish=0; g.p.inv=0; g.p.shield=0; hurt(9999,0); return g.p.hp>0; };
  assert.ok(fall()); assert.ok(!fall());
  startEndless(); assert.ok(fall()); assert.ok(!fall());
  g.p.hp=maxHP(); finishRoute(); assert.ok(!fall());
  g.p.hp=maxHP(); g.endlessWave=5; g.wave=4; finishRoute();
  assert.equal(g.stage,coldStore); assert.ok(fall()); assert.ok(!fall());
});

scenario('经典模式开局应用生命与资金血清，章节重试不重复发放',()=>{
  newGame(); assert.equal(g.p.hp,80); assert.equal(g.p.coins,0);
  metaSave.talents.blood=5; metaSave.talents.fund=5;
  newGame();
  assert.equal(g.p.hp,105); assert.equal(g.p.hp,maxHP()); assert.equal(g.p.coins,75);
  g.p.coins=40; saveChapter('cold'); newGame(checkpoint);
  assert.equal(g.p.coins,40); assert.equal(g.p.hp,105);
});
