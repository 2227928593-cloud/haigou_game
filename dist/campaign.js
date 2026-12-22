// Tape runs share the combat simulation with classic chapters. Only IDs enter checkpoints.
const characters={
  chen:{name:'老陈',role:'码头守夜人',area:'dock',loadout:[0,1],bonus:'每关首次刷新免费',cost:'均衡火力 · 无额外代价',path:'港口值班室'},
  lin:{name:'林工',role:'二号冷库技师',area:'cold',loadout:[6,10],bonus:'部署 +2 · 工程收益 +40% · 冷却 −20%',cost:'手持武器伤害 −30%',path:'冷链维修通道'},
  sheng:{name:'阿声',role:'研究所录音师',area:'lab',loadout:[0],bonus:'换弹释放声波 · 冲刺留下诱饵',cost:'枪械弹匣 −40%',path:'广播塔暗道'},
  zhuang:{name:'大壮',role:'码头搬运工',area:'dock',loadout:[5,7],bonus:'生命 +25 · 护甲 +3 · 击退 +80% · 撞墙双倍伤',cost:'仅可使用近战武器',path:'封存集装箱'},
  zhou:{name:'周记者',role:'1991 调查记者',area:'cargo',loadout:[2],bonus:'暴击 +20% · 冲刺冷却 −25% · 落点闪光致盲',cost:'生命 −25 · 护甲减伤减半',path:'机密档案点'}
};
const decoyItem=['decoy','声波诱饵雷','冲刺时在原地放下诱饵，吸引 260 范围内的非首领敌人 3 秒。冷却 6 秒。'];
const zhuangItem=['knee','码头重臂','近战击退提高 80%，击退撞墙/撞箱造成 16% 最大生命伤害（首领上限 360）。'];
const zhouItem=['flash','记者闪光灯','冲刺落点 140 范围内闪光致盲非首领 1.2 秒，并令首领易伤 0.6 秒。'];

const cargo={
  id:'cargo',name:'货运检疫站',boss:14,bossName:'装卸长',props:[],
  missions:['封条','吊臂下方','浓雾封锁','禁运货物','最后一车','装卸长'],
  waves:[[0,10,0,4,3],[4,0,5,1,0],[10,0,5,4,0],[5,3,4,10,1],[5,4,10,0,6]].map((pattern,i)=>packRound(pattern,7+i)),
  guards:[[10,0,4],[5,0,1],[4,10,0]]
};
const ship={
  id:'ship',name:'无名渔船 · 127 号',boss:15,bossName:'母体 000 号',
  missions:['登船','甲板倾覆','深海回响','暗舱围猎','巨浪来袭','母体 000 号'],
  waves:[[8,10,0,1,4],[12,8,3,1,0],[6,10,11,4,0],[12,8,5,10,1],[6,12,8,11,4]].map((pattern,i)=>packRound(pattern,13+i)),
  guards:[[8,10,1],[6,0,1],[12,10,4]],
  props:[[310,240,4],[970,240,5],[310,490,5],[970,490,4]]
};
const areas={dock,cold:coldStore,lab:researchLab,cargo,ship};
const endlessOrder=['dock','cold','cargo','lab','ship'];
const rushOrder=['dock','cold','lab','ship'];
const foggy=()=>g.route?.area==='cargo' && g.wave>=2 && !finalWave();

function addTanker(x,y) {
  g.props.push({id:8,x,y,r:33,vx:0,vy:0,hp:210,flash:0});
}
function setupYard() {
  // Four solid rows of overlapping collision circles leave the middle crossing open.
  for (const y of [350,606]) for (const x of [354,1118]) {
    for (let i=0;i<6;i++) g.props.push({id:7,x:x+i*51,y,r:39,hp:Infinity,flash:0,head:i===0});
  }
  addTanker(546,478); addTanker(1180,478);
}
function moveTankers(dt) {
  const cars=g.props.filter(b=>b.id===8 && b.hp>0);
  if (g.boss?.armor && !cars.length) {
    g.emptyTime=(g.emptyTime||0)+dt;
    if (g.emptyTime>=8) {
      addTanker(g.p.x>mapW/2?420:1300,478); g.emptyTime=0;
      message('油罐车补给','引装卸长撞击罐车破甲',1.4);
    }
  }
  for (const t of cars) {
    t.x+=dt*t.vx; t.y+=dt*t.vy;
    const drag=Math.exp(-4*dt); t.vx*=drag; t.vy*=drag;
    for (const b of g.props) if (b!==t && b.hp>0) repel(t,b,1);
    confine(t);
    if (g.boss?.armor && Math.hypot(t.vx,t.vy)>80 && dist(t,g.boss)<t.r+g.boss.r) breakPlating(g.boss,t);
  }
}
function breakPlating(e,t) {
  e.armor=false; e.rush=e.wind=0; e.stun=3; e.cool=4;
  damage(t,t.hp,0,0); sound.fx('shatter');
  message('重甲碎裂','眩晕 3 秒　/　集中火力！',1.6);
}

// Periodic giant wave sweeping the deck of ship 127.
function initWaveHaz() {
  g.waveHaz={phase:'idle',timer:10,dir:1,progress:0};
}
function stepWave(dt) {
  if (!g.waveHaz) initWaveHaz();
  const w=g.waveHaz;
  w.timer-=dt;
  if (w.phase==='idle') {
    if (w.timer<=0) {
      w.phase='warn'; w.timer=2.2; w.dir=rng()<.5?1:-1; w.progress=0;
      sound.fx('warn');
      message(w.dir>0?'左舷巨浪预警':'右舷巨浪预警','冲刺可无敌穿浪 · 撞击护栏重创敌人',1.8);
    }
    return;
  }
  if (w.phase==='warn') {
    if (w.timer<=0) {
      w.phase='sweep'; w.timer=1.8; w.progress=0;
      for (const e of g.mobs) e.waveHit=false;
      sound.fx('wave'); kick(7);
    }
    return;
  }
  w.progress=clamp(1-w.timer/1.8,0,1);
  const {left,right}=pierEdge;
  if (!g.p.dash) {
    g.p.x+=w.dir*360*dt;
    confine(g.p);
  }
  for (const e of g.mobs) {
    if (e.entry || e.hp<=0) continue;
    e.x+=w.dir*(e.boss?240:620)*dt;
    const hitRail=w.dir>0?e.x+e.r>=right-2:e.x-e.r<=left+2;
    confine(e);
    if (hitRail && !e.waveHit) {
      e.waveHit=true;
      damage(e,Math.round(e.max*.12),0,0,false,'impact');
      if (!e.boss) e.stun=Math.max(e.stun,1.2);
      pop(e.x,e.y-e.r-10,'巨浪撞击','#52f5ff',18);
    }
  }
  if (w.timer<=0) {
    w.phase='idle';
    // 两次预警之间共 12 秒（狂暴 8 秒），包含预告和席卷的 4 秒。
    w.timer=g.boss?.rage?4:8;
    w.progress=0;
  }
}

function startTape(hero,opts={}) {
  const alert=opts.alert??(typeof metaSave!=='undefined'?metaSave.alert:0);
  const rawMode=opts.rawMode??(typeof metaSave!=='undefined'?metaSave.rawMode:false);
  newGame(null,{hero,area:characters[hero].area,act:0,alert,rawMode,daily:opts.daily||null});
  saveChapter(g.route.area);
}
function startDaily(dateKey) {
  if (typeof dailyConfig!=='function') return;
  const {hero,...daily}=dailyConfig(dateKey);
  startTape(hero,{alert:0,rawMode:true,daily});
}
function startBossRush(hero) {
  const alert=typeof metaSave!=='undefined'?metaSave.alert:0;
  const rawMode=typeof metaSave!=='undefined'?metaSave.rawMode:false;
  newGame(null,{hero,area:'dock',act:0,alert,rawMode});
  g.rush=true; g.rushIndex=0;
  g.p.level=8; g.p.pending=7; g.p.coins=600;
  g.wave=0; g.wait=1.2;
  message('首领连战 · 1/4','备战整备后迎战海狗王',2.2);
}
function startEndless() {
  if (!g?.route || g.daily || g.rush || g.endless) return;
  checkpoint=null;
  g.endless=true; g.endlessWave=1; g.finish=0; g.metaSettled=false;
  g.milestoneMedals=0; g.node=null;
  g.banked=0; g.bankedUnlocks=[]; g.defibUsed=false;
  g.p.hp=maxHP();
  setupStageProps(dock);
  advanceWave(0);
  message('无尽狂潮 · 第 19 波','每 5 波轮换区域并迎战首领',2.2);
}
function setupStageProps(stage) {
  g.stage=stage;
  if (g.route) g.route.area=Object.keys(areas).find(k=>areas[k]===stage)||'dock';
  g.boss=null; g.mobs.length=g.shots.length=g.kits.length=0;
  g.perk=null; g.p.shield=0; g.freeRefresh=false;
  g.p.x=mapW/2; g.p.y=stage===dock?mapH/2:mapH*.67;
  g.props.length=0; g.pads=null; g.fans=0; g.waveHaz=null;
  g.outage=false; g.overload=false; g.rain=false;
  if (stage===cargo) setupYard();
  if (stage===ship) initWaveHaz();
  for (const [x,y,id] of stage.props) {
    const drum=id===6;
    g.props.push({x:x*mapScale,y:y*mapScale,id,r:drum?18:28,hp:drum?25:82,flash:0});
  }
}

function configureAct(fresh) {
  const {hero,area}=g.route, actor=characters[hero];
  g.stage=areas[area];
  g.outage=area==='cold' && hero==='lin' && g.route.act===1;
  g.overload=area==='lab' && hero==='sheng' && g.route.act===2;
  g.rain=area==='dock' && g.route.act===2;
  g.fanHold=0; g.fanBoost=g.outage;
  if (fresh) {
    g.armory=actor.loadout.slice(); g.owned=actor.loadout.slice();
    g.p.gun=g.armory[0];
    if (hero==='zhuang') g.p.stats.armor+=3;
    if (hero==='zhou') g.p.stats.crit+=20;
    g.p.coins+=getTalent('fund')*15;
    g.p.hp=maxHP();
    if (g.daily) {
      DAILY_MODS[g.daily.modIndex].apply(g);
      g.p.hp=Math.min(g.p.hp,maxHP());
    }
    g.p.ammo=guns.map((_,i)=>capacity(i));
  }
  g.p.y=g.stage===dock?mapH/2:mapH*.67;
  if (g.stage===researchLab) resetSonar();
  if (g.stage===cargo) setupYard();
  if (g.stage===ship) initWaveHaz();
  prepareRound();
  message(actor.name+'　/　'+g.stage.name,
    g.stage===ship?'甲板巨浪将周期性横扫，冲刺可无敌穿浪':
    g.rain?'暴雨夜潮　/　移速与金币 +20%':
    g.overload?'全频过载　/　声呐冷却减半，吸引精英':
    g.outage?'断电红光　/　靠近风机手摇 2 秒':
    g.stage===cargo?'射击推动油罐车，注意爆炸距离':
    g.stage===coldStore?'前往左上方，启动风机 A':
    g.stage===researchLab?'进入左侧 A 台，启动声呐':'守住码头，等候无线电联络',2.7);
}
function prepareRound() {
  g.decoy=null; g.p.hasteUntil=0;
  if (finalWave()) return;
  if (g.endless) {
    const idx=(g.endlessWave-1)%g.stage.waves.length;
    const size=Math.min(8,5+Math.floor(g.endlessWave/4));
    g.groups=g.stage.waves[idx].map(group=>group.slice(0,size));
    return;
  }
  const rows=g.stage===cargo || g.stage===ship || g.route.act===0?[0,1,2,3,4]:[0,1,4,6,8];
  const size=3+g.route.act+Math.floor(g.wave/3);
  g.groups=g.stage.waves[rows[g.wave%rows.length]].map(group=>group.slice(0,size));
  if (g.node==='elite') g.groups[0]=[6,...g.groups[0]];
}
function actBossHP() {
  if (g.stage===ship) return 18500;
  return [3400,8300,15800][g.route.act];
}
function reloadPulse() {
  const p=g.p;
  sound.fx('sonar'); ring(p.x,p.y,160,'#88fff9');
  for (const e of g.mobs) if (!e.entry && e.hp>0 && dist(e,p)<=160+e.r) {
    if (!e.boss) {
      e.wind=e.rush=0; e.stun=Math.max(e.stun,.8);
    }
    damage(e,45+p.stats.element*3,angle(p,e),120);
  }
}
const routeGraph=[['cold','cargo'],['lab','dock']];
function canEnterShip() {
  return !!(g.evidence>0 || g.audioKey);
}
function actRoutes() {
  const base=routeGraph[g.route.act]||[];
  return g.route.act===1 && canEnterShip()?[...base,'ship']:base;
}
const nodeEvents={
  standard:['常规防线','生存 40 秒','维持正常敌群与收益','shield'],
  elite:['精英伏击','敌群 +25% · 金刺出没','过关送史诗属性或道具并解锁远海线索','knee'],
  warehouse:['走私暗仓','追击物资海狗 20 秒','下次整备首刷免费，偏向稀有武器','magnet'],
  surge:['狂潮加注','敌群 +30%','本关金币翻倍并解锁远海线索','contract'],
  dark:['断电警报','视野缩小','本关全伤害 +35% 并解锁远海线索','capacitor'],
  salvage:['应急拆解','支付现有金币的一半','当前武器的部件连升 2 级','shatter'],
  office:['港口值班室','跳过下一场战斗并补满生命','免费获得战术背带或部件','slot'],
  tunnel:['冷链维修通道','本幕风机范围扩大 30%','免费升级一个工程部件','nitro'],
  tower:['广播塔暗道','解码 127 号音频','本局结尾增添录音线索','decoy'],
  crate:['封存集装箱','立即获得 55 金币并恢复 35 生命','随机升级 1 级近战部件','knee'],
  archiveNode:['机密档案点','回收 127 号真结局线索 + 45 金币','结算额外 +20 枚 127 号铜牌','decoy']
};
const radioEvents=['surge','dark','salvage'];
function availableParts(id) {
  return Object.keys(partNames(id)).filter(k=>g.parts[id][k]<3);
}
function nodeChoices() {
  const {hero,act,area}=g.route;
  let other;
  if (g.wave===1) {
    if (hero==='chen' && (area==='dock' || area==='cargo')) other='office';
    else if (hero==='lin' && area==='cold') other='tunnel';
    else if (hero==='sheng' && act===1) other='tower';
    else if (hero==='zhuang') other='crate';
    else if (hero==='zhou') other='archiveNode';
    else other='warehouse';
  } else if (act===1) other='elite';
  else {
    const levels=availableParts(g.p.gun).reduce((n,key)=>n+3-g.parts[g.p.gun][key],0);
    other=radioEvents[Math.floor(rng()*(levels>=2?3:2))];
  }
  return ['standard',other];
}
function giftPart(id) {
  const parts=availableParts(id);
  if (!parts.length) return;
  const key=parts[Math.floor(rng()*parts.length)];
  g.parts[id][key]++;
  return gunName(id)+' · '+partNames(id)[key]+' +1';
}
function eliteReward() {
  const items=rewards.map((_,i)=>i).filter(i=>i!==6 && !g.picks.includes(i));
  if (items.length && rng()<.5) {
    const i=items[Math.floor(rng()*items.length)];
    grantItem(i,'精英伏击');
    const sku=guns.length+i;
    g.locks=g.locks.filter(id=>id!==sku);
    return ['精英赠送 · '+rewards[i][1],rewards[i][0]];
  }
  const key=reserveStats[Math.floor(rng()*reserveStats.length)];
  const [name,base,unit]=attributes[key];
  g.p.stats[key]+=base*2;
  if (key==='hp') g.p.hp+=base*2;
  return ['史诗强化 · '+name+' +'+base*2+unit];
}
function takeNode(id) {
  if (mode!=='event' || !g.choices.includes(id)) return;
  const p=g.p;
  let gift;
  g.node=id;
  if (id==='salvage') {
    p.coins-=Math.floor(p.coins/2);
    gift=[[giftPart(p.gun),giftPart(p.gun)].join('　')];
  } else if (id==='office') {
    p.hp=maxHP();
    if (g.slots<5) { grantItem(6,'港口值班室'); gift=['值班室 · 战术背带 +1','slot']; }
    else gift=[giftPart(p.gun)||'生命已补满'];
    advanceWave();
    g.node=null;
  } else if (id==='tunnel') {
    g.fanBoost=true;
    const deviceId=g.owned.find(i=>device(i) && availableParts(i).length);
    if (deviceId!==undefined) gift=[giftPart(deviceId)];
    else { p.stats.engineering+=8; gift=['工程学 +8']; }
  } else if (id==='tower') {
    g.audioKey=true;
    g.evidence=(g.evidence||0)+1;
    gift=['127 号录音　“别让它听见汽笛。”','decoy'];
  } else if (id==='crate') {
    p.coins+=55; p.hp=Math.min(maxHP(),p.hp+35);
    const meleeId=g.owned.find(i=>melee(i) && availableParts(i).length);
    if (meleeId!==undefined) gift=['封存集装箱 · '+giftPart(meleeId),'knee'];
    else { p.stats.melee+=8; gift=['封存集装箱 · 近战伤害 +8 · +55 金','knee']; }
    g.node=null;
  } else if (id==='archiveNode') {
    g.evidence=(g.evidence||0)+1;
    p.coins+=45;
    g.bonusMedals=(g.bonusMedals||0)+20;
    gift=['机密档案 · 解锁 127 号渔船线索 · +45 金 · +20 铜牌','decoy'];
    g.node=null;
  }
  advanceWave(); openCamp();
  if (gift) notifyItem(...gift);
}
function chooseArea(area) {
  if (mode!=='map' || !actRoutes().includes(area)) return;
  saveChapter(area);
  checkpoint.route={...g.route,act:g.route.act+1,area};
  enterChapter();
}
function finishRoute() {
  if (g.rush) {
    // 初始加点和每次战前奖励都回整备，只有击败当前首领才换场。
    if (g.bossKills!==g.rushIndex+1) { openCamp(); return; }
    if (g.rushIndex>=rushOrder.length-1) { showStatus('won'); return; }
    g.rushIndex++;
    const nextStage=areas[rushOrder[g.rushIndex]];
    g.p.hp=maxHP(); g.p.coins+=450; g.p.level+=4; g.p.pending+=4;
    g.finish=0;
    setupStageProps(nextStage);
    advanceWave(g.rushIndex);
    offerLevel();
    return;
  }
  if (g.endless) {
    const wasBoss=finalWave();
    g.endlessWave++;
    g.finish=0; g.boss=null;
    if (typeof bankEndless==='function') bankEndless();
    if (typeof recordBest==='function') recordBest();
    if (wasBoss) {
      g.defibUsed=false;
      g.p.hp=Math.min(maxHP(),g.p.hp+Math.round(maxHP()*.3));
      const nextStage=areas[endlessOrder[Math.floor((g.endlessWave-1)/5)%endlessOrder.length]];
      setupStageProps(nextStage);
    }
    advanceWave(wasBoss?0:g.wave+1); openCamp();
    return;
  }
  if (finalWave()) {
    if (g.route.act===2) showStatus('won');
    else showRoutes();
    return;
  }
  if (g.node==='elite' || radioEvents.includes(g.node)) g.evidence=(g.evidence||0)+1;
  const gift=g.node==='elite'?eliteReward():null;
  g.freeRefresh=g.node==='warehouse';
  g.node=null;
  if (g.wave===1 || g.wave===3) {
    g.choices=nodeChoices(); showRoutes(g.choices);
  } else {
    advanceWave(); openCamp();
    if (gift) notifyItem(...gift);
  }
}

function weightedStock(options) {
  const weights=options.map(id=>{
    const gun=guns[id];
    if (g.freeRefresh && gun) return 3;
    if (g.stage===cargo && gun?.tags.some(tag=>tag==='重火' || tag==='近战')) return 1.35;
    if (g.stage===coldStore && (gun?.type==='engineering' || id===10 || id>=guns.length+rewards.length && id<stockTypes)) return 1.3;
    if (g.stage===researchLab && gun?.type==='element') return 1.3;
    return 1;
  });
  let roll=rng()*weights.reduce((a,b)=>a+b);
  return options.find((_,i)=>(roll-=weights[i])<0);
}
