const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const source=['game','campaign'].map(file=>readFileSync(require.resolve('../'+file+'.js'),'utf8')).join('\n');
function scenario(name,fn) {
  test(name,()=>{
    const noop=()=>{};
    vm.runInNewContext(source+'\nnewGame(); mode="camp"; ('+fn+')()',{
      assert,structuredClone,clearFloor:noop,stain:noop,scorch:noop,casing:noop,
      sound:{fx:noop},showStatus:noop,showStory:noop,openCamp:noop,notifyItem:noop,showRoutes:noop,enterChapter:noop
    },{timeout:5000});
  });
}
scenario('道具栏按真实持有显示，背带叠放，区域道具过期，重试撤销本幕购买',()=>{
  assert.equal(heldItems().length,0);
  g.p.coins=1100; g.stock=[7,13,null,null]; buyItem(7); buyItem(13);
  g.stock[1]=13; buyItem(13); assert.equal(heldItems()[1].count,2);
  saveChapter('cold'); newGame(checkpoint); g.stock=[14,8,null,null];
  buyItem(14); buyItem(8);
  assert.equal(heldItems().length,4); assert.ok(heldItems().at(-1).region);
  newGame(checkpoint); assert.equal(heldItems().length,2);
  g.perk=coldRewards[1]; saveChapter('lab'); newGame(checkpoint);
  assert.equal(heldItems().length,2); g.perk=labRewards[1];
  assert.equal(heldItems().at(-1).source,'区域赠送');
  newGame(); assert.equal(heldItems().length,0);
});
scenario('两套商店独立，新增武器能改装，黑市不允许致死购买',()=>{
  startTape('chen');
  assert.equal(guns.length,12);
  assert.equal(rewards.length,11);
  g.p.coins=2000;
  g.stock=[7,11,22,12];
  assert.ok(buyItem(7)); assert.ok(buyItem(7,'scope'));
  assert.equal(g.parts[7].scope,1); assert.equal(g.parts[5].scope,0);
  assert.ok(buyItem(22)); assert.equal(g.p.hp,80);
  assert.ok(buyItem(11)); assert.equal(g.p.hp,77);
  g.p.hp=3; assert.ok(!buyItem(12)); assert.equal(g.p.hp,3);
  assert.ok(!canEvolve(11));
  newGame(); assert.equal(guns.length,7); assert.equal(rewards.length,7);
});
scenario('双标签只计随身、四速射追踪、双近战格挡和四重火撞击震波',()=>{
  startTape('chen');
  g.props=[]; const p=g.p;
  g.armory=[0,8,9,11]; assert.equal(reloadTime(0),guns[0].reload*.65);
  enterGroup('55');
  const [e,b]=g.mobs;
  for (const t of g.mobs) Object.assign(t,{x:p.x+90,y:p.y,entry:0,hp:9999});
  for(let i=0;i<10;i++) fire();
  assert.equal(g.missiles.length,1); assert.ok(g.missiles[0].crit);
  g.armory=[1,2,3,7,8]; p.gun=7;
  g.shots=['acid','split','shard'].map(k=>({x:p.x+40,y:p.y,r:5,[k]:1}));
  fire(); assert.equal(g.shots.length,1);
  e.x=pierEdge.right-e.r; b.x=e.x-50;
  weaponHit(e,1,0,100); assert.equal(e.wallHit,4);
  checkKnockback(e); assert.equal(b.stun,.5);
});
scenario('弹跳上限、氮气冻结、无人机换枪保留和工程上限',()=>{
  startTape('chen');
  g.props=[]; g.armory=[9,10,6,11]; g.p.gun=9;
  enterGroup('00000');
  g.mobs.forEach((t,i)=>Object.assign(t,{x:g.p.x+50+35*i,y:g.p.y,entry:0,hp:9999}));
  fire(); assert.equal(g.mobs.filter(e=>e.status).length,4);
  swap(10); for(let i=0;i<8;i++) fire();
  assert.equal(g.mobs[0].frost,1.2);
  g.mobs.forEach(e=>e.x+=150);
  swap(11); fire(); swap(6); fire(); swap(9);
  updateWeapons(.001); assert.equal(g.drones.length,1);
  assert.equal(g.turrets.length,1); assert.equal(g.missiles.length,1);
});

scenario('三盘录像带开局、刷新、装置冷却、声波和个人道具互不串线',()=>{
  startTape('chen'); assert.equal(shopRollPrice(),0);
  g.shopRolls++; assert.equal(shopRollPrice(),15);
  startTape('lin'); assert.equal(g.stage,coldStore);
  assert.equal(g.armory.join(','),'6,10'); assert.equal(reloadTime(6),4);
  assert.equal(shopRollPrice(),10);
  g.p.stats.engineering=10; assert.equal(gunDamage(6),97);
  startTape('sheng'); assert.equal(g.stage,researchLab); assert.equal(capacity(0),20);
  assert.equal(heldItems()[0].item[0],'decoy');
  g.props=[]; enterGroup('0');
  const e=g.mobs[0]; Object.assign(e,{x:g.p.x+60,y:g.p.y,entry:0});
  g.p.ammo[0]=2; reload(); player(1.1); assert.ok(e.stun);
  dash(); const first=g.decoy; g.p.dashCd=0; dash(); assert.equal(g.decoy,first);
  grantItem(1); newGame(checkpoint);
  assert.equal(heldItems().length,1); assert.equal(g.route.hero,'sheng');
  newGame(); assert.equal(heldItems().length,0);
});

scenario('货场油罐可推动、重甲减伤、撞车中断冲锋并破甲，无车时补给',()=>{
  newGame(null,{hero:'chen',act:1,area:'cargo'});
  const [a,b]=g.props.filter(t=>t.id===8);
  damage(a,10,0,120); const x=a.x; moveTankers(.1); assert.ok(a.x>x);
  g.wave=5; enterGroup([14]); const e=g.boss;
  damage(e,100,0,0); assert.equal(e.hp,e.max-35);
  Object.assign(e,{entry:0,x:a.x-90,y:a.y,rush:.8,a:0});
  enemy(e,.01);
  assert.ok(!e.armor); assert.equal(e.stun,3); assert.equal(e.rush,0);
  e.armor=true; damage(b,300,0,0); moveTankers(7.9);
  assert.ok(!g.props.some(t=>t.id===8 && t.hp>0));
  moveTankers(.2); assert.ok(g.props.some(t=>t.id===8 && t.hp>0));
  damage(e,e.max*2,0,0); assert.ok(e.rage);
});

scenario('角色 × 两轮选路的 12 种组合，重试还原入幕前背包并清除区域道具',()=>{
  for (const hero of Object.keys(characters)) for (const mid of routeGraph[0]) for (const end of routeGraph[1]) {
    startTape(hero); grantItem(8,'精英伏击');
    g.p.coins=380;
    for (const [i,area] of [mid,end].entries()) {
      g.perk=coldRewards[0]; g.locks=[guns.length+rewards.length]; g.stock[0]=g.locks[0];
      mode='map'; chooseArea(area); newGame(checkpoint);
      assert.equal(g.stage,areas[area]); assert.equal(g.route.act,i+1);
      assert.equal(g.route.hero,hero); assert.equal(g.locks.length,0);
      assert.equal(g.perk,undefined); assert.equal(bossWave(),5); assert.equal(timeLimit(),40);
      assert.ok(has('capacitor')); assert.equal(g.sources.capacitor,'精英伏击');
      mode='camp';g.stock[0]=13; buyItem(13); assert.ok(has('vest'));
      g.wave=4; g.audioKey=true; g.node='dark'; newGame(checkpoint);
      assert.equal(g.wave,0); assert.ok(!g.node && !g.audioKey && !has('vest'));
      assert.equal(g.p.coins,380);
      assert.equal(!!g.outage,hero==='lin' && area==='cold');
      assert.equal(!!g.overload,hero==='sheng' && area==='lab');
    }
    g.wave=5; nextWave(2);
    assert.equal(g.boss.kind,end==='lab'?13:7);
    if (end==='dock') { assert.ok(g.boss.rage); assert.equal(g.mobs.filter(e=>e.kind===8).length,2); }
  }
});
scenario('升级后才选路，捷径免战，精英赠品不扣血，走私波限时与首刷结算',()=>{
  startTape('chen'); g.p.hp=8; grantItem(10);
  g.wave=1;finishRoute();assert.equal(g.choices[1],'office');
  mode='event';takeNode('office');
  assert.equal(g.wave,3);assert.equal(g.p.hp,maxHP());assert.equal(g.slots,3);
  assert.equal(heldItems().find(v=>v.item[0]==='slot').source,'事件奖励');
  for(const key of ['elite','warehouse','dark','surge','salvage']) {
    startTape('sheng'); g.p.coins=100; grantItem(10);
    g.wave=1;g.choices=['standard',key];mode='event';takeNode(key);
    assert.equal(g.wave,2); assert.equal(g.node,key);
    if(key==='elite') assert.equal(g.groups[0][0],6);
    if(key==='warehouse') { assert.equal(timeLimit(),20); nextWave(.01); assert.ok(g.mobs[0].supply); }
    if(key==='surge') { addIncome(10,0); assert.equal(g.p.coins,120); }
    if(key==='salvage') { assert.equal(g.p.coins,50); assert.equal(Object.values(g.parts[0]).reduce((a,b)=>a+b),2); }
    finishRoute();assert.equal(g.wave,3);assert.equal(g.node,null);
    assert.equal(g.p.hp,maxHP());assert.equal(shopRollPrice(),key==='warehouse'?0:5);
  }
});
scenario('磁力吸取、每次冲刺只撞一次、过载放电不递归',()=>{
  startTape('chen');g.props=[];grantItem(7);grantItem(8);grantItem(9);
  const p=g.p;p.hp=45;g.kits=[{x:p.x+155,y:p.y}];
  for(let i=0;i<30;i++) player(.01);
  assert.equal(p.hp,75);assert.equal(g.kits.length,0);
  enterGroup('555'); const [a,b,c]=g.mobs;
  g.mobs.forEach((e,i)=>Object.assign(e,{x:p.x+26+i*70,y:p.y,entry:0,hp:300}));
  aim.x=p.x+200;aim.y=p.y; dash(); player(.01);player(.01);assert.equal(a.hp,210);
  a.statusUntil=b.statusUntil=3; b.hp=10;
  damage(a,999,0,0);
  assert.ok(b.hp<=0);assert.equal(c.hp,300);
});
scenario('断电手摇、过载声呐与地图奖励在本幕内生效',()=>{
  newGame(null,{hero:'lin',area:'cold',act:1});
  g.p.x=fanX[0];g.p.y=fanY;
  player(1);assert.equal(g.fans,0);player(1);assert.equal(g.fans,1);
  assert.equal(fanRange(),laneRadius*1.3);
  newGame(null,{hero:'sheng',area:'lab',act:2});
  g.p.x=g.pads[0].x;g.p.y=g.pads[0].y;
  enterGroup('6');g.mobs[0].entry=0;stepSonar();
  assert.equal(g.pads[0].ready,5);assert.equal(g.mobs[0].move,'charge');
  newGame(null,{hero:'lin',area:'dock',act:2});
  addIncome(100,0);assert.equal(g.p.coins,120);assert.equal(moveSpeed(),208*1.2);
});
