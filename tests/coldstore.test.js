// Run the same combat script as the browser. Only drawing, audio and screen changes are stubbed.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const source=readFileSync(require.resolve('../game.js'),'utf8');

function battle(name,scenario) {
  test(name,()=>{
    const noop=()=>{};
    const context={assert,structuredClone,clearFloor:noop,stain:noop,scorch:noop,casing:noop,
      sound:{fx:noop},showStatus:s=>context.result=s,showStory:s=>context.result=s};
    vm.runInNewContext(source+`
      function offerLevel() { mode='level'; g.options=rollStats(); g.rerolls=0; }
      function openCamp() { mode='camp'; }
      function settleLevels() {
        while (g.p.pending) {
          assert.equal(mode,'level');
          g.options=[{key:'speed',gain:6}];
          takeStat(0);
        }
        finishBattle();
      }
      newGame(); mode='play'; (`+scenario+')()',context,{timeout:3000});
  });
}

battle('码头首领奖励只结算一次，冷库重试还原关首成长',()=>{
  g.wave=dock.waves.length;
  g.picks=[0,4,2]; g.parts[0].scope=3; g.p.stats.hp=24; g.p.hp=11;
  g.score=123; g.kills=3; g.maxCombo=2;
  enterGroup('7');
  damage(g.boss,g.boss.max,0,0);
  update(1.5); assert.equal(g.p.pending,3); settleLevels();
  assert.equal(result,'cleared');
  assert.equal(g.p.coins,250);
  assert.equal(g.p.level,4);
  assert.equal(g.p.xp,164);
  for (const i of [0,1,2]) {
    newGame(checkpoint);
    assert.equal(g.stage,coldStore);
    assert.equal(g.p.hp,104);
    assert.equal(g.p.ammo[0],capacity(0));
    assert.equal(g.p.coins,250);
    assert.equal(g.p.pending,0); assert.equal(g.p.stats.speed,18);
    assert.equal(g.armory.join(','),'0,1');
    assert.equal(g.parts[0].scope,3);
    assert.equal(g.picks.join(','),'0,4,2');
    assert.equal(g.score,5123);
    assert.equal(g.kills,4);
    assert.equal(g.maxCombo,2);
    assert.equal(g.combo,0);
    assert.equal(g.fans,0);
    assert.equal(g.perk,undefined);
    mode='camp'; g.stock=[14,15,16,5]; buyItem(14+i);
    assert.equal(g.perk,coldRewards[i]);
    buyItem(5); buyItem(5); buyItem(14+(i+1)%3);
    assert.equal(g.p.coins,35);
    assert.ok(g.owned.includes(5) && !g.armory.includes(5));
    g.p.stats.hp++; g.fans++; g.score+=10; g.kills++;
    g.picks.pop(); g.parts[0].scope=1;
  }
  newGame();
  assert.equal(checkpoint,null);
  assert.equal(g.p.level,1);
});

battle('冷库两次开机等待，九波和首领均可完成，剧情关不限时',()=>{
  saveChapter('cold'); newGame(checkpoint);
  assert.equal(coldStore.waves.length,9);
  for (const groups of coldStore.waves) {
    assert.equal(timeLimit(),g.wave<2?0:g.wave<4?30:60);
    nextWave(1.1);
    if (g.wave<2) {
      g.mobs.length=0;
      nextWave(10);
      assert.equal(g.group,1);
      g.p.x=fanX[g.wave]; g.p.y=fanY;
      player(.01);
      assert.equal(g.fans,g.wave+1);
    }
    for(let i=1;i<groups.length;i++) { g.mobs=[]; nextWave(3.3); }
    assert.equal(g.group,groups.length);
    g.mobs.length=0;
    advanceWave();
  }
  assert.ok(finalWave() && !timeLimit());
  for(let i=0;i<26;i++) nextWave(.1);
  assert.equal(g.knocks,3);
  assert.equal(g.boss.kind,9);
});

battle('风机冻结、五秒冷却、精英减速、液氮冲刺和护盾',()=>{
  saveChapter('cold'); newGame(checkpoint); g.fans=1;
  enterGroup('86');
  const [fang,elite]=g.mobs;
  for (const e of g.mobs) {
    Object.assign(e,{x:fanX[0],y:300,entry:0,rush:.5,a:1.57});
    enemy(e,.01);
  }
  assert.ok(frozen(fang) && !fang.rush);
  assert.ok(!frozen(elite) && elite.frost>0 && elite.rush>0);
  g.perk=coldRewards[0]; damage(fang,100,0,0);
  assert.equal(fang.hp,fang.max-135);
  g.time=2; enemy(fang,1.5); chill(fang,true);
  assert.ok(!frozen(fang));
  g.time=5; chill(fang,true); assert.ok(frozen(fang));
  g.perk=coldRewards[1]; fang.frost=0; fang.x=g.p.x+140; fang.y=g.p.y;
  aim.x=mapW; aim.y=g.p.y; dash(); player(.16);
  assert.ok(frozen(fang));
  g.p.shield=30; g.p.inv=0; hurt(12,0);
  assert.equal(g.p.hp,80); assert.equal(g.p.shield,18);
  g.p.inv=0; hurt(24,0);
  assert.equal(g.p.hp,74); assert.equal(g.p.shield,0);
});

battle('二响锁向，钢板破甲，半血重生只召唤两只冰牙，二阶段冲撞发射冰刺',()=>{
  saveChapter('cold'); newGame(checkpoint); g.perk=coldRewards[0];
  g.props=[]; g.wave=9; enterGroup('9');
  const b=g.boss;
  function charge(x) {
    Object.assign(b,{entry:0,x,y:210,cool:0,stun:0});
    g.p.x=x-130; g.p.y=500;
    enemy(b,.01);
    g.p.x=x;
    for(let i=0;i<51;i++) enemy(b,.01);
    assert.ok(Math.abs(b.a-Math.PI/2)<.001);
    g.p.x=x+180;
    for(let i=0;i<49;i++) enemy(b,.01);
    assert.ok(b.rush);
    while (b.rush) enemy(b,.01);
  }
  damage(b,100,0,0); assert.equal(b.hp,b.max-30);
  charge(720); assert.ok(b.armor && b.stun<1);
  charge(fanX[0]); assert.ok(!b.armor && b.stun===3);
  damage(b,100,0,0); assert.equal(b.hp,b.max-165);
  damage(b,b.max,0,0); assert.ok(b.armor && b.rage && b.hp===b.max/2);
  assert.equal(g.mobs[1].x,pierEdge.left+g.mobs[1].r);
  assert.equal(g.mobs[2].x,pierEdge.right-g.mobs[2].r);
  charge(fanX[1]); assert.ok(!b.armor && b.stun===3);
  assert.equal(g.shots.length,9);
  assert.equal(g.mobs.filter(e=>e.kind===8).length,2);
  damage(b,b.max,0,0); update(1.5); settleLevels();
  assert.equal(result,'manifest');
});

battle('连续 20 关的敌群预算、同种怪血量、移速和攻击递增',()=>{
  let n=0,previous;
  for(const stage of [dock,coldStore]) {
    g.stage=stage;
    assert.equal(stage.waves.length,9);
    for(g.wave=0;g.wave<=9;g.wave++,n++) {
      assert.equal(roundIndex(),n);
      assert.equal(finalWave(),g.wave===9);
      const groups=finalWave()?stage.guards:stage.waves[g.wave];
      assert.equal(groups.flat().length+Number(finalWave()),10+n*2);
      g.mobs=[]; enterGroup('0');
      const e=g.mobs[0];
      if(previous) assert.ok(e.hp>previous.hp && e.speed>previous.speed && e.dmg>previous.dmg);
      previous=e;
      e.move='acid'; e.kind=2; g.shots=[]; execute(e);
      assert.equal(g.shots.length,n<5?1:n<12?3:5);
    }
  }
  assert.equal(n,20);
});

battle('战斗中累计升级，清场过渡后依次强化、进入商店',()=>{
  addIncome(0,192);
  update(.01);
  assert.equal(mode,'play');
  assert.equal(g.p.pending,2);
  g.elapsed=29; enterGroup("00");
  nextWave(1);
  assert.equal(mode,'play');
  nextWave(1);
  assert.equal(mode,'level');
  takeStat(0); finishBattle();
  assert.equal(mode,'level');
  takeStat(0); finishBattle();
  assert.equal(mode,'camp'); assert.equal(g.mobs.length,0);
  assert.equal(g.wave,1); mode='play';
  g.elapsed=29;
  nextWave(1); assert.equal(mode,'play');
  nextWave(1); assert.equal(mode,'camp');
  assert.equal(g.wave,2);
});

battle('连升、三选一、刷新换组、余额不足及重复点击',()=>{
  assert.equal(Object.keys(attributes).length,16);
  assert.equal(g.p.hp,80); assert.equal(moveSpeed(),208);
  addIncome(12,192); offerLevel();
  assert.equal(g.p.pending,2);
  assert.equal(refreshPrice(),12);
  const old=g.options;
  assert.equal(refreshStats(),true);
  assert.equal(new Set([...old,...g.options].map(o=>o.key)).size,6);
  assert.equal(g.p.coins,0); assert.equal(refreshPrice(),22);
  const cards=g.options;
  assert.equal(refreshStats(),false); assert.equal(g.options,cards);
  assert.equal(takeStat(3),false); assert.equal(takeStat(1),true);
  assert.equal(g.p.stats[cards[1].key],cards[1].gain);
  assert.equal(takeStat(1),false); assert.equal(g.p.pending,1);
  offerLevel(); assert.equal(refreshPrice(),14);
  takeStat(0); assert.equal(g.p.pending,0);
  g.p.stats.dodge=60; g.p.stats.steal=100; g.p.stats.crit=100;
  for(let i=0;i<25;i++) assert.ok(rollStats().every(o=>!limits[o.key]));
});

battle('两把起步，购买武器不能突破携带上限，换装及背带继承',()=>{
  assert.equal(g.slots,2);
  mode='camp'; g.wave=2; g.p.coins=1000;
  g.stock=[5,6,3,13]; buyItem(5); buyItem(6);
  assert.equal(g.armory.join(','),'0,1');
  assert.equal(g.owned.join(','),'0,1,5,6');
  changeLoadout(5); assert.equal(g.armory.length,2);
  changeLoadout(0); assert.equal(g.p.gun,1);
  changeLoadout(1); assert.equal(g.armory.length,1);
  changeLoadout(5); assert.equal(g.p.gun,5);
  buyItem(3);
  assert.equal(g.armory.length,2); assert.equal(g.owned.length,5);
  buyItem(13); changeLoadout(6);
  assert.equal(g.slots,3); assert.equal(g.armory.join(','),'1,5,6');
  saveChapter('cold'); newGame(checkpoint);
  assert.equal(g.slots,3); assert.equal(g.armory.join(','),'1,5,6');
  assert.equal(g.owned.length,5);
  g.slots=5; mode='camp';
  const balance=g.p.coins;
  buyItem(13); assert.equal(g.p.coins,balance);
});

battle('武器属性按类型生效，工程炮台不吃普通增伤和攻速，部署后可切刀',()=>{
  const before=guns.map((_,i)=>gunDamage(i)), gap=shotGap(6);
  Object.assign(g.p.stats,{melee:12,ranged:9,element:15,range:42});
  for(let i=0;i<6;i++) {
    assert.ok(gunDamage(i)>before[i]); assert.equal(reach(i),guns[i].range+42);
  }
  Object.assign(g.p.stats,{power:40,haste:40,crit:100});
  assert.ok(shotGap(0)<guns[0].gap);
  assert.equal(gunDamage(6),before[6]); assert.equal(shotGap(6),gap);
  g.p.stats.engineering=10;
  assert.equal(gunDamage(6),before[6]+25);
  g.slots=4; grantGun(5); grantGun(6); fire(); swap(5);
  g.props=[]; enterGroup('55');
  const [a,b]=g.mobs;
  Object.assign(a,{x:g.p.x+100,y:g.p.y,entry:0});
  Object.assign(b,{x:g.p.x-180,y:g.p.y,entry:0});
  updateTurret(.01); assert.equal(a.hp,a.max-gunDamage(6));
  fire(); assert.ok(a.hp<=0); assert.equal(b.hp,b.max);
  assert.equal(g.p.reload,0); assert.equal(g.p.ammo[5],0);
});

battle('每张地图生存时长、循环刷怪和撤退不奖励',()=>{
  for(const stage of [dock,coldStore]){
    g.stage=stage;
    for(g.wave=0;g.wave<10;g.wave++){
      const limit=g.wave===9 || (stage===coldStore && g.wave<2)?0:g.wave<4?30:60;
      assert.equal(timeLimit(),limit);
      if(!limit) continue;
      g.group=stage.waves[g.wave].length;
      g.wait=0; g.elapsed=limit-2; g.clear=0;
      nextWave(1);
      assert.ok(g.mobs.length>0);
      nextWave(1);
      assert.equal(g.mobs.length,0); assert.ok(g.clear>0);
      assert.equal(g.p.coins,0); assert.equal(g.kills,0);
    }
  }
});

battle('增益付费限购，武器部件独立扣费且有上限',()=>{
  mode='camp';
  g.stock=[7,2,3,4]; buyItem(7); buyItem(0,'scope');
  assert.equal(g.picks.length,0); assert.equal(g.parts[0].scope,0);
  g.p.coins=2000;
  buyItem(7); buyItem(7);
  assert.equal(g.p.coins,1905); assert.equal(capacity(0),48);
  const damage=gunDamage(0), gap=shotGap(0);
  for(let i=0;i<4;i++) buyItem(0,'scope');
  assert.equal(g.p.coins,1655); assert.equal(reach(0),864);
  assert.equal(gunDamage(0),damage); assert.equal(shotGap(0),gap);
  assert.equal(reach(1),370);
  buyItem(0,'power'); buyItem(0,'rate'); buyItem(0,'mag');
  assert.ok(gunDamage(0)>damage && shotGap(0)<gap && capacity(0)>48);
  for(let i=2;i<guns.length;i++) {
    if(i===5) g.stock=[5,6,null,null];
    buyItem(i); buyItem(i,'scope');
    assert.ok(reach(i)>guns[i].range);
  }
  assert.equal(shopPrice(5,'mag'),undefined);
  assert.equal(shopPrice(6,'mag'),undefined);
});

battle('商店四选混排，刷新扣款，锁价跨关与冷库重试',()=>{
  mode='camp'; g.p.coins=800;
  rollShop();
  const before=g.stock.slice();
  assert.equal(new Set(before).size,4);
  assert.ok(before.some(id=>id<7) && before.some(id=>id>=7));
  buyItem(shopPool().find(id=>!before.includes(id)));
  assert.equal(g.p.coins,800);
  const id=before[0], price=shopPrice(id);
  toggleLock(id);
  rollShop(true);
  assert.equal(g.p.coins,790); assert.equal(shopRollPrice(),15);
  assert.equal(g.stock[0],id); assert.equal(shopPrice(id),price);
  assert.ok(g.stock.slice(1).every(item=>!before.includes(item)));
  g.stock.slice(1).forEach(toggleLock);
  rollShop(true); assert.equal(g.p.coins,790);
  toggleLock(g.stock[1]); g.p.coins=1;
  rollShop(true); assert.equal(g.p.coins,1);
  g.p.coins=500; advanceWave(); rollShop();
  assert.equal(shopRollPrice(),10);
  assert.equal(g.stock[0],id); assert.equal(shopPrice(id),price);
  saveChapter('cold');
  for (let i=0;i<2;i++) {
    newGame(checkpoint); rollShop();
    assert.equal(g.stock[0],id); assert.equal(shopPrice(id),price);
    buyItem(id); buyItem(id);
    assert.equal(g.p.coins,500-price);
    assert.ok(!g.locks.includes(id) && !g.stock.includes(id));
  }
});

battle('常规商品不足时随机属性增益补满四件，按价格结算',()=>{
  mode='camp'; g.p.coins=500;
  g.owned=guns.map((_,id)=>id); g.picks=[0,1,2,3,4,5];
  rollShop(); assert.ok(g.stock.includes(13));
  assert.equal(new Set(g.stock).size,4);
  const id=g.stock.find(item=>item>=stockTypes), price=shopPrice(id);
  const key=reserveStats[id-stockTypes];
  buyItem(id); assert.equal(g.p.stats[key],attributes[key][1]);
  assert.equal(g.p.coins,500-price);
  buyItem(13); assert.equal(g.slots,3);
  rollShop(true); assert.ok(g.stock.includes(13));
});

battle('护甲、闪避、窃取、再生、幸运和收获结算',()=>{
  g.p.stats.armor=18; hurt(20,0); assert.equal(g.p.hp,70);
  g.p.inv=0; g.p.stats.dodge=40;
  Math.random=()=>.2;
  hurt(20,0); assert.equal(g.p.hp,70);
  g.p.stats.regen=2; player(.5); assert.equal(g.p.hp,71);
  g.p.stats.steal=30; enterGroup('5');
  weaponHit(g.mobs[0],29,0,0); assert.equal(g.p.hp,74);
  assert.equal(rollGrade(),1);
  g.p.stats.luck=100; assert.equal(rollGrade(),2);
  g.deals[0]=2; assert.equal(shopPrice(0,'scope'),36);
  g.p.stats.harvest=12;
  g.mobs=[]; g.elapsed=30;
  nextWave(.1); nextWave(.1);
  assert.equal(g.p.coins,0); assert.equal(g.p.xp,0);
  earn({value:100}); collectHarvest();
  assert.equal(g.p.coins,4); assert.equal(g.p.xp,7);
});

battle('三章的双位编号、首次登场和时间限制',()=>{
  const first=new Map();
  for (const stage of [dock,coldStore,researchLab]) {
    g.stage=stage;
    assert.equal(stage.missions.length,10); assert.equal(stage.waves.length,9);
    for (g.wave=0;g.wave<=9;g.wave++) {
      const n=roundIndex()+1;
      assert.equal(timeLimit(),[10,11,12,20,21,22,30].includes(n)?0:g.wave<4?30:60);
      for(const id of finalWave()?[stage.boss]:stage.waves[g.wave].flat()) {
        assert.ok(Number.isInteger(id) && breeds[id]);
        if (!first.has(id)) first.set(id,n);
      }
    }
  }
  assert.equal(first.size,14);
  assert.equal([10,11,12,13].map(id=>first.get(id)).join(','),'5,13,22,30');
  enterGroup([10,11,12,13]);
  assert.equal(g.mobs.map(e=>e.kind).join(','),'10,11,12,13');
});

battle('钩爪锁向、冷库二段扑击、冻结和爆破打断',()=>{
  g.wave=4; g.props=[]; enterGroup([10]);
  const e=g.mobs[0];
  Object.assign(e,{entry:0,x:g.p.x-210,y:g.p.y,cool:0});
  enemy(e,.01); assert.equal(e.wind,.7);
  g.p.y+=100; enemy(e,.69);
  assert.equal(e.a,0); assert.equal(e.x,g.p.x-210);
  enemy(e,.02); assert.ok(e.rush);
  enemy(e,.4); assert.equal(e.stun,.8); assert.equal(e.wind,0);
  g.stage=coldStore; g.wave=0; impact(e);
  assert.equal(e.wind,.55); assert.ok(e.second);
  enemy(e,.56); enemy(e,.4);
  assert.equal(e.wind,0); assert.ok(e.stun>0);
  windup(e,'charge',.55,true); chill(e);
  assert.ok(!e.wind && !e.rush);
  e.frost=0; windup(e,'charge',.55,true); damage(e,1,0,10,true);
  assert.ok(!e.wind && e.stun>0);
});

battle('冲锋与冰弹并发限制，死亡释放名额',()=>{
  for(const stage of [dock,coldStore,researchLab]) for(const kind of [3,11]) {
    g.stage=stage; g.mobs=[]; enterGroup(Array(5).fill(kind));
    const move=kind===3?'charge':'crystal';
    for(const e of g.mobs) if(canWind(e,move)) windup(e,move,.7);
    assert.equal(g.mobs.filter(e=>e.wind).length,stage===researchLab && kind===3?3:2);
    g.mobs[0].hp=0; assert.ok(canWind(g.mobs[4],move));
  }
});

battle('冰晶弹单次分裂为三向或五向，先撞箱则销毁',()=>{
  for(const stage of ['cold','lab']) {
    saveChapter(stage); newGame(checkpoint); g.wave=2; g.wait=10;
    const shoot=()=>execute({x:300,y:320,a:0,move:'crystal',kind:11});
    g.props=[]; shoot(); update(.79);
    assert.equal(g.shots.length,1); update(.02);
    assert.equal(g.shots.length,stage==='lab'?5:3);
    assert.ok(g.shots.every(s=>!s.split));
    assert.ok(Math.abs(g.shots[0].a+35*Math.PI/180)<1e-6);
    g.shots=[]; g.props=[{id:4,x:326,y:320,hp:82,r:28,flash:0}];
    shoot(); update(.1); assert.equal(g.shots.length,0);
  }
});

battle('变招阈值、连击收尾、错位环射与折返',()=>{
  saveChapter('lab'); newGame(checkpoint); g.wave=4;
  enterGroup([5,2,6,8,3,1]);
  const [steel,acid,elite,ice,ram,white]=g.mobs;
  steel.move='slam'; steel.action=2; execute(steel);
  assert.equal(steel.wind,.65); steel.wind=0; execute(steel); assert.equal(steel.wind,0);
  acid.move='acid'; g.shots=[]; execute(acid);
  assert.equal(g.shots.length,5); execute(acid); assert.equal(acid.move,'spitAgain');
  acid.wind=0; execute(acid); assert.equal(g.shots.length,7); assert.equal(acid.wind,0);
  g.wave=7; g.shots=[]; impact(elite);
  assert.equal(elite.move,'offset'); assert.equal(g.shots.length,10);
  execute(elite); assert.equal(g.shots.length,20);
  assert.ok(Math.abs(g.shots[10].a-g.shots[0].a-Math.PI/10)<1e-6);
  impact(elite); assert.equal(g.shots.length,27);
  ice.action=2; impact(ice); assert.ok(ice.second && ice.wind);
  ram.action=1; impact(ram); assert.ok(ram.second && ram.wind);
  impact(white); assert.ok(white.vy);
  for(const [n,count] of [[13,0],[14,4],[24,4],[25,6]]) {
    g.stage=n>=20?researchLab:coldStore; g.wave=n%10;
    g.shots=[]; detonate({x:136,y:154}); assert.equal(g.shots.length,count);
  }
});

battle('研究所教学只接受目标台、换关清空声呐、同屏不超过 55 只',()=>{
  saveChapter('lab'); newGame(checkpoint);
  for(let i=0;i<2;i++) {
    nextWave(2); g.mobs=[]; nextWave(5); assert.equal(g.group,1);
    const other=g.pads[1-i], required=g.pads[i];
    g.p.x=other.x; g.p.y=other.y; stepSonar(); assert.ok(pendingSonar());
    g.p.x=required.x; g.p.y=required.y; stepSonar(); assert.ok(!pendingSonar());
    nextWave(2); assert.equal(g.group,2);
    g.mobs=[]; advanceWave(); assert.ok(g.pads.every(p=>!p.ready));
  }
  g.mobs=Array(50).fill({x:0,y:0,r:8}); nextWave(3);
  assert.equal(g.mobs.length,50);
  g.mobs.pop(); nextWave(.1); assert.equal(g.mobs.length,55);
});

battle('三种研究所强化、声呐重进、每次仅眩晕一次、精英减速',()=>{
  saveChapter('lab'); newGame(checkpoint); g.perk=labRewards[0];
  const pad=g.pads[0];
  g.p.x=pad.x; g.p.y=pad.y; stepSonar();
  assert.equal(pad.ready,7); assert.equal(pad.until,3);
  g.time=8; stepSonar(); assert.equal(pad.ready,7);
  g.perk=labRewards[2];
  for(let i=1;i<=3;i++) {
    g.time+=10; g.p.x=mapW/2; stepSonar(); g.p.x=pad.x; stepSonar();
    assert.equal(g.p.shield,Math.min(i*25,50));
  }
  g.perk=labRewards[1]; enterGroup([10,6]);
  for(const e of g.mobs) {
    Object.assign(e,{x:pad.x+120*mapScale,y:pad.y,entry:0});
    const target=sonarTarget(e);
    if (e.kind===6) { assert.equal(target,null); assert.equal(e.stun,0); }
    else { assert.equal(target,pad); assert.equal(e.stun,1.2); }
    damage(e,100,0,0); assert.equal(e.hp,e.max-130);
    e.stun=0; sonarTarget(e); assert.equal(e.stun,0);
  }
  g.time+=1.3; damage(g.mobs[0],10,0,0);
  assert.equal(g.mobs[0].hp,g.mobs[0].max-140);
});

battle('噪鳍同时只封一台，五秒自动解除，击杀立即恢复',()=>{
  saveChapter('lab'); newGame(checkpoint); g.wave=1; enterGroup([12,12]);
  g.mobs.forEach((e,i)=>{
    Object.assign(e,{entry:0,x:g.pads[i].x,y:g.pads[i].y}); enemy(e,.01);
    assert.equal(e.wind,1.5);
  });
  for(const e of g.mobs) enemy(e,1.5);
  assert.equal(g.pads.filter(jammed).length,1);
  const a=g.pads[0];
  g.p.x=a.x; g.p.y=a.y; stepSonar(); assert.equal(a.ready,0);
  g.time=5; assert.ok(!jammed(a));
  const other=g.mobs[1]; other.pad=a; other.x=a.x; other.y=a.y; other.move='jam';
  execute(other); assert.ok(jammed(a));
  damage(other,other.max,0,0); assert.ok(!jammed(a));
});

battle('研究所继承成长和普通锁价，重试撤销消费、冷库专属和临时状态',()=>{
  saveChapter('cold'); newGame(checkpoint);
  g.stock=[14,5,15,16]; g.locks=[14,5,15,16]; g.deals[5]=2;
  g.score=667; g.p.coins=399; g.p.level=22; g.p.stats.hp=60; g.perk=coldRewards[1];
  g.finish=-1; finishBattle(); assert.equal(result,'manifest');
  for(const perk of labRewards) {
    newGame(checkpoint); mode='camp'; rollShop();
    assert.equal(g.stage,researchLab); assert.equal(g.p.level,22); assert.equal(g.p.hp,140);
    assert.equal(g.p.coins,399); assert.equal(g.score,667); assert.equal(g.perk,undefined);
    assert.equal(g.stock[1],5); assert.equal(g.locks.join(','),'5'); assert.equal(shopPrice(5),76);
    assert.ok(g.stock.every(id=>id<14 || id>=17));
    g.perk=perk; buyItem(5); g.score+=9000; g.pads[0].ready=10;
  }
  newGame(); assert.equal(checkpoint,null);
});

battle('领鸣者呼唤打断、易伤、半血错位弹幕、召唤上限和终局',()=>{
  saveChapter('lab'); newGame(checkpoint); g.wave=9;
  nextWave(2); const b=g.boss;
  b.entry=0; b.cool=0; enemy(b,.01);
  assert.equal(b.move,'summon'); assert.equal(b.wind,3.5);
  g.p.x=g.pads[0].x; g.p.y=g.pads[0].y; stepSonar();
  assert.equal(b.stun,3); assert.equal(b.wind,0); assert.equal(g.mobs.length,1);
  damage(b,100,0,0); assert.equal(b.hp,b.max-135);
  g.time+=3.1; damage(b,100,0,0); assert.equal(b.hp,b.max-235);
  execute(b); assert.equal(g.mobs.length,5);
  b.hp=b.max*.5; b.stun=b.cool=b.action=0; enemy(b,.01);
  assert.ok(b.rage); assert.equal(b.wind,3); b.wind=0;
  for(let i=0;i<4;i++)execute(b);
  assert.equal(g.mobs.length,13); assert.ok(g.mobs.some(e=>e.kind===12));
  b.move='resound'; execute(b); assert.equal(g.shots.length,16); assert.equal(b.move,'echo');
  execute(b); assert.equal(g.shots.length,32);
  b.move='sonic'; execute(b); assert.equal(g.shots.length,39);
  damage(b,b.max,0,0); damage(b,b.max,0,0);
  assert.equal(g.p.coins,750); assert.equal(g.kills,1);
  update(1.5); settleLevels(); assert.equal(result,'signalLost');
});
