const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const source=readFileSync(require.resolve('../game.js'),'utf8');

function battle(name,scenario) {
  test(name,()=>{
    const noop=()=>{};
    vm.runInNewContext(source+`
      function mob(kind,x,y=0,hp=500) {
        enterGroup([kind]);
        return Object.assign(g.mobs.at(-1),{x:g.p.x+x,y:g.p.y+y,hp,max:hp,entry:0});
      }
      newGame(); mode='play'; g.props=[];
      (`+scenario+')()', {assert,structuredClone,clearFloor:noop,stain:noop,scorch:noop,casing:noop,sound:{fx:noop}},
      {timeout:3000});
  });
}

battle('索敌排除掩体、死亡、未入场及射程外，贴脸与干扰按距离择优',()=>{
  const blocked=mob(0,100);
  g.props=[{x:g.p.x+45,y:g.p.y,r:18,hp:10}];
  mob(0,-600); mob(0,0,30).hp=0; mob(0,0,-25).entry=.2;
  assert.equal(pickAutoTarget(),null);
  const near=mob(0,-80), far=mob(1,0,161);
  assert.equal(pickAutoTarget(),near);
  const jammer=mob(12,0,-200);
  g.pads=[{jammer,jamUntil:5}];
  assert.equal(pickAutoTarget(),jammer);
  far.y--; assert.equal(pickAutoTarget(),far);
  far.hp=0; jammer.hp=0;
  for (const kind of [4,10]) {
    const danger=mob(kind,0,145);
    assert.equal(pickAutoTarget(),danger);
    danger.hp=0;
  }
  near.hp=0; g.props=[]; assert.equal(pickAutoTarget(),blocked);
});

battle('混合模式无目标停火，右摇杆覆盖，单手与纯手动分离，键鼠默认手动',()=>{
  const p=g.p;
  touchInput.active=true;
  player(.01); assert.equal(p.ammo[0],32);
  const target=mob(0,0,150);
  player(.01); assert.equal(p.ammo[0],31); assert.equal(aim.y,target.y);
  touchInput.aiming=true; touchInput.aimAngle=0;
  player(.2); assert.equal(p.a,0); assert.equal(p.ammo[0],30);
  touchInput.aiming=false; player(.2); assert.equal(p.a,Math.PI/2);
  controls.touch='manual'; player(.2); assert.equal(p.ammo[0],29);
  touchInput.aiming=true; player(.2); assert.equal(p.ammo[0],28);
  controls.touch='single'; player(.2); assert.equal(p.a,Math.PI/2);
  touchInput.active=false; aim.x=p.x-100; aim.y=p.y;
  player(.2); assert.equal(p.ammo[0],27);
  controls.autoFire=true; player(.2); assert.equal(p.ammo[0],26); assert.equal(p.a,Math.PI);
  target.hp=0; player(.2); assert.equal(p.ammo[0],26);
});

battle('手动榴弹落点与摇杆幅度一致',()=>{
  g.p.gun=3;
  Object.assign(touchInput,{active:true,aiming:true,aimAngle:0,aimMag:.5});
  player(.01);
  assert.equal(g.grenades[0].left,(100+reach(3))/2);
});

battle('物资海狗只在码头前四关出现，12 秒后无收益逃脱',()=>{
  for (const stage of [dock,coldStore,researchLab]) for (let wave=0;wave<5;wave++) {
    newGame(); g.stage=stage; g.wave=wave;
    g.wait=60; g.elapsed=7.9;
    nextWave(.05); assert.equal(g.mobs.length,0);
    nextWave(.1); nextWave(.2);
    assert.equal(g.mobs.length,stage===dock && wave<4?1:0);
    if (!g.mobs.length) continue;
    const e=g.mobs[0];
    assert.ok(e.supply); assert.equal(e.hp,Math.round(90*(1+wave*.068)));
    assert.equal(e.speed,145);
    g.elapsed=19.9; nextWave(.1);
    assert.equal(g.mobs.length,0); assert.equal(g.p.coins+g.kills+g.p.xp,0);
  }
});

battle('物资海狗逃离玩家，不造成接触伤害，击杀只结算一次',()=>{
  g.elapsed=7.9; nextWave(.1);
  const e=g.mobs.find(m=>m.supply);
  Object.assign(e,{x:g.p.x+5,y:g.p.y});
  enemy(e,.02); assert.ok(e.x>g.p.x+5); assert.equal(g.p.hp,80);
  damage(e,100,0,0); damage(e,100,0,0);
  assert.equal(g.p.coins,33); assert.equal(g.kills,1);
});

battle('只统计随身武器，任意两把重火强化击退，卸下立即失效',()=>{
  mode='camp'; grantGun(2); grantGun(3);
  assert.equal(activeSynergies()['重火'],1);
  const e=mob(0,100,0,1000);
  for (const pair of [[1,2],[2,3],[1,3]]) {
    g.armory=pair.slice();
    e.vx=0; weaponHit(e,1,0,100);
    assert.equal(e.vx,125); assert.ok(e.wallHit);
    changeLoadout(pair[1]);
    e.vx=0; weaponHit(e,1,0,100);
    assert.equal(e.vx,100); assert.ok(!e.wallHit);
  }
});

battle('重火撞墙只结算一次，首领封顶，木箱生效，油桶和环境击退不触发',()=>{
  g.armory=[1,3];
  const e=mob(0,0,0,1000);
  e.x=pierEdge.right-e.r-1;
  damage(e,0,0,200,false,'weapon'); enemy(e,.01); enemy(e,.01);
  assert.equal(e.hp,920);
  damage(e,0,0,200); enemy(e,.01); assert.equal(e.hp,920);
  const boss=mob(7,0,200,5000);
  boss.x=pierEdge.right-boss.r;
  boss.vulnerable=2;
  damage(boss,0,0,200,false,'weapon'); enemy(boss,.01); assert.equal(boss.hp,4820);
  const target=mob(0,130);
  const b={x:target.x+48,y:target.y,r:25,id:6,hp:100};
  g.props=[b]; damage(target,0,0,200,false,'weapon'); enemy(target,.01);
  assert.equal(target.hp,500);
  b.id=5; enemy(target,.01); assert.equal(target.hp,460);
});

battle('部件全满才加 10%，刀和炮台无需弹匣，预览与实际一致',()=>{
  for (const id of guns.keys()) {
    for (const key of Object.keys(partNames(id))) g.parts[id][key]=3;
    g.parts[id].power=2;
    assert.ok(!maxParts(id));
    const preview=gunDamage(id,3);
    g.parts[id].power=3;
    assert.ok(maxParts(id));
    assert.equal(preview,gunDamage(id));
    assert.equal(preview,Math.round(guns[id].damage*gunPower(id)*1.1));
  }
});

battle('进化要到下一轮，锁槽保价、全锁顺延、固定 80 金、拒绝重复或余额不足',()=>{
  mode='camp'; g.p.coins=5000;
  // 扩容弹匣稍后直接发放，不能同时锁定它的商品位。
  g.stock=[2,3,8,9]; g.deals[2]=1;
  const first=g.stock[0], price=shopPrice(first);
  g.stock.forEach(toggleLock);
  for (const part of Object.keys(partNames(0))) for (let n=0;n<3;n++) buyItem(0,part);
  assert.ok(!canEvolve(0)); g.picks.push(0);
  rollShop(); assert.ok(!g.stock.includes(blueprintStart));
  toggleLock(g.stock[1]); rollShop(true);
  assert.ok(!g.stock.includes(blueprintStart));
  advanceWave(); rollShop();
  assert.equal(g.stock[0],first); assert.equal(shopPrice(first),price);
  assert.equal(g.stock[1],blueprintStart); assert.equal(shopPrice(blueprintStart),80);
  toggleLock(blueprintStart); saveChapter('cold');
  newGame(checkpoint); rollShop();
  assert.equal(g.stock[1],blueprintStart);
  const before=gunDamage(0);
  g.p.coins=79; buyItem(blueprintStart); assert.equal(g.evolved.length,0);
  g.p.coins=200; buyItem(blueprintStart); buyItem(blueprintStart);
  assert.equal(g.p.coins,120); assert.equal(g.evolved.join(','),'0');
  assert.equal(gunDamage(0),before); assert.equal(g.armory.join(','),'0,1');
  assert.ok(!g.locks.includes(blueprintStart)); assert.equal(g.stock[1],null);
  newGame(checkpoint); assert.equal(g.evolved.length,0);
  buyItem(blueprintStart); saveChapter('lab'); newGame(checkpoint);
  assert.equal(g.evolved.join(','),'0'); assert.ok(!canEvolve(0));
});

battle('火神炮过载连续 1.5 秒，最多穿透一敌，木箱阻挡，松手和切枪重置',()=>{
  const p=g.p, gap=shotGap(0), speed=moveSpeed();
  g.evolved=[0]; aim.held=true; aim.x=1200; aim.y=p.y;
  for (let i=0;i<149;i++) player(.01);
  assert.ok(!overdrive()); player(.02);
  assert.ok(overdrive()); assert.equal(moveSpeed(),speed*.9);
  assert.ok(Math.abs(shotGap(0)*1.45-gap)<1e-8);
  const last=mob(0,300), first=mob(0,100), second=mob(0,200);
  fire(); assert.ok(first.hp<500 && second.hp<500); assert.equal(last.hp,500);
  const hp=second.hp; g.props=[{x:p.x+150,y:p.y,r:20,hp:100,id:4}];
  fire(); assert.equal(second.hp,hp);
  aim.held=false; player(.01); assert.ok(!overdrive());
  p.spin=2; swap(1); assert.ok(!overdrive());
});

battle('七个配方逐一购买，手持优先、随身其次、最后库存，普通刷新不追加蓝图',()=>{
  mode='camp'; g.p.coins=3000;
  g.owned=[0,1,2,3,4,5,6]; g.armory=[5,2,1]; g.p.gun=2; g.slots=3;
  assert.equal(evoRecipes.map(e=>e.buff).join(','),'mag,saw,hollow,vest,bolt,leech,bolt');
  for (const id of g.owned) {
    for (const key of Object.keys(partNames(id))) g.parts[id][key]=3;
    assert.ok(!canEvolve(id));
  }
  g.picks=[0,1,2,3,4,5];
  for (const id of [2,5,1,0,3,4,6]) {
    rollShop();
    const bp=blueprintStart+id;
    assert.equal(g.stock[0],bp); assert.equal(new Set(g.stock).size,4);
    const before=g.p.coins;
    buyItem(bp);
    assert.equal(g.p.coins,before-80);
    assert.equal(gunName(id),evoRecipes[id].name);
    rollShop(true);
    assert.ok(g.stock.every(i=>i<blueprintStart));
    advanceWave();
  }
  assert.equal(g.evolved.length,7);
  assert.equal(g.p.gun,2); assert.equal(g.armory.join(','),'5,2,1');
  newGame(); assert.equal(g.evolved.length,0);
});

battle('锯齿风暴发出三片锯刃，每刃命中一次，碰墙只反弹一次',()=>{
  g.p.gun=1; g.evolved=[1]; fire();
  assert.equal(g.blades.length,3);
  const s=g.blades[1], e=mob(0,25);
  stepBlade(s,.03); const hp=e.hp;
  assert.ok(hp<500); stepBlade(s,.01); assert.equal(e.hp,hp);
  s.x=pierEdge.right-1; assert.ok(stepBlade(s,.01)); assert.equal(s.dx,-1);
  s.x=pierEdge.left+1; assert.equal(stepBlade(s,.01),false);
  advanceWave(); assert.equal(g.blades.length,0);
});

battle('裂解磁轨直接击杀左右分裂，次级击杀不递归',()=>{
  g.p.gun=2; g.evolved=[2];
  const center=mob(0,110,0,1), left=mob(0,110,-120,1), right=mob(0,110,120);
  const spared=mob(0,210,-120);
  fire();
  assert.ok(center.hp<=0 && left.hp<=0 && right.hp<500);
  assert.equal(spared.hp,500); assert.equal(g.lines.filter(l=>l.beam).length,2);
});

battle('集束迫击炮换枪后四弹延时引爆，保留来源伤害且不自伤',()=>{
  g.armory=[0,3]; g.p.gun=3; g.evolved=[3];
  aim.x=g.p.x+95; aim.y=g.p.y;
  fire(); swap(0); updateWeapons(.2);
  assert.equal(g.bomblets.length,4);
  const e=mob(0,160,68);
  updateWeapons(.44); assert.equal(e.hp,500);
  updateWeapons(.011);
  assert.equal(e.hp,500-Math.round(gunDamage(3)*.4));
  assert.equal(g.bomblets.length,0); assert.equal(g.p.hp,80);
});

battle('等离子烈焰每四次命中传导，焚毁扇区内酸液，保留其他弹幕',()=>{
  g.p.gun=4; g.evolved=[4];
  const e=mob(2,100,0,1000), side=mob(0,100,125);
  volley(e,1,0,180,'lime',1); volley(side,1,0,180,'yellow',1);
  g.shots.push({...g.shots[0],x:g.p.x-100});
  for (let i=0;i<3;i++) fire();
  assert.equal(g.shots.length,2); assert.ok(!g.shots[0].acid); assert.equal(side.hp,500);
  fire(); assert.ok(side.hp<500); assert.equal(g.flameHits,0);
  assert.equal(g.lines.filter(l=>l.arc).length,1);
});

battle('赤潮斩第三刀穿透，剑气一次回复四点，超出 280px 不命中',()=>{
  g.p.gun=5; g.evolved=[5]; g.p.hp=67;
  const a=mob(0,170),b=mob(0,240),far=mob(0,330);
  fire(); fire(); assert.equal(a.hp,500);
  fire(); assert.ok(a.hp<500 && b.hp<500);
  assert.equal(g.p.hp,71); assert.equal(far.hp,500); assert.equal(g.slashes,0);
});

battle('普通炮台仅一座，链塔先进先出，落点电链交叉只伤一次，2.5 秒到期',()=>{
  const p=g.p; p.gun=6; g.picks=[3];
  fire(); p.x+=60; fire(); assert.equal(g.turrets.length,1);
  const old=g.turrets[0];
  g.evolved=[6]; p.x+=50; fire(); p.x+=240; fire();
  assert.equal(g.turrets.length,2); assert.ok(!g.turrets.includes(old));
  keys.add('KeyS'); dash(); keys.clear(); player(.16);
  assert.equal(teslaLinks().length,3);
  assert.ok(Number.isFinite(g.tesla.x) && Number.isFinite(g.tesla.y));
  const e=mob(0,0,-884*.155), outside=mob(0,200);
  updateTesla(); updateTesla();
  assert.equal(e.hp,500-Math.round(gunDamage(6)*.5));
  assert.equal(outside.hp,500);
  g.time=2.5; updateTesla(); assert.equal(g.tesla,null);
  advanceWave(); assert.equal(g.turrets.length,0);
});
