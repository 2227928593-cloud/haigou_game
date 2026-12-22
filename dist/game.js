const W = 1280, H = 720, TAU = 2*Math.PI;
const mapScale=1.35, mapW=W*mapScale, mapH=H*mapScale;
const pierEdge={left:83*mapScale,right:1197*mapScale,top:75*mapScale,bottom:629*mapScale};
const clamp = (n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const rand = (lo,hi)=>lo+Math.random()*(hi-lo);
const dist = (a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const angle = (a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
const pad = n=>String(n).padStart(2,'0');
const keys = new Set();
const aim = {x:860*mapScale,y:346*mapScale,held:false,click:false};
const touchInput = {active:false,moveX:0,moveY:0,aiming:false,aimAngle:0,aimMag:0,firing:false};
let g, checkpoint, mode = 'menu';

const guns = [
  { name:'冲锋枪', mag:32, reload:1.03, gap:.084, damage:29, pellets:1, range:540, type:'ranged', scale:.38 },
  { name:'霰弹枪', mag:6, reload:1.32, gap:.48, damage:24, pellets:11, range:370, type:'ranged', scale:.24 },
  { name:'磁轨炮', mag:5, reload:1.5, gap:.54, damage:247, pellets:1, range:740, price:160, type:'ranged', scale:3 },
  { name:'榴弹炮', mag:4, reload:1.56, gap:.56, damage:260, range:610, price:180, type:'ranged', scale:3 },
  { name:'喷火器', mag:70, reload:1.25, gap:.07, damage:28, range:205, price:135, type:'element', scale:.6 },
  { name:'破浪刀', mag:0, reload:0, gap:.34, damage:115, range:112, price:95, type:'melee', scale:2 },
  { name:'哨戒炮台', mag:1, reload:5, gap:.36, damage:62, range:350, price:150, type:'engineering', scale:2.5 }
];
const rewards = [
  ['mag','扩容弹匣','枪械弹匣容量 +50%，立即补满弹药。'],
  ['vest','防弹背心','受到的伤害降低 30%，包括冲撞和爆炸。'],
  ['hollow','空尖弹','手持武器伤害 +25%，也强化霰弹近身冲击。'],
  ['bolt','雷霆冲刺','冲刺冷却降至 0.9 秒，落点放电造成 130 伤害并清除飞弹。'],
  ['leech','嗜血','手持武器命中回复 3 点生命，冷却 0.6 秒。'],
  ['saw','环身飞锯','两片飞锯环绕身体，每次切中造成 75 伤害。'],
  ['slot','战术背带','携带上限 +1。可在整备时装备库存武器。']
];
const attributes = {
  // 名称、基础增量、单位、效果、像素图标路径
  hp:['最大生命值',12,'','提高生命上限，同时恢复等量生命。','M9 4h6v5h5v6h-5v5H9v-5H4V9h5z'],
  regen:['生命再生',1,'/秒','在战斗中持续自动恢复生命。','M4 12a8 8 0 1 1 3 6M4 5v7h7M12 9v6m-3-3h6'],
  steal:['生命窃取',5,'%','武器命中有概率回复 3 点生命。','M12 2L5 12a7 7 0 1 0 14 0zM10 17l-2-3'],
  armor:['护甲',2,'','降低所受伤害，护甲越高减伤越强。','M12 2l8 3v7l-3 6-5 4-5-4-3-6V5zM12 6v11'],
  dodge:['闪避',4,'%','按概率完全避开一次伤害，上限 60%。','M2 12l4-5h12l4 5-4 5H6zM20 3L4 21M9 12a3 3 0 1 1 6 0'],
  power:['伤害',8,'%','增加手持武器的伤害。','M14 2L4 14h7l-1 8 10-13h-7z'],
  melee:['近战伤害',8,'','按武器系数增加破浪刀的基础伤害。','M6 14L18 2h4v4L10 18M4 12l8 8M8 16l-6 6'],
  ranged:['远程伤害',8,'','按武器系数增加冲锋枪、霰弹枪、磁轨炮和榴弹炮的基础伤害。','M5 17V8l3-5 3 5v9zM14 17V8l3-5 3 5v9zM4 21h17'],
  element:['元素伤害',7,'','强化喷火器和雷霆冲刺的放电。','M13 2l-1 9-5-4-3 8 3 5 5 2 6-2 2-6-3-7-1 4z'],
  haste:['攻击速度',8,'%','提高武器射速和挥刀频率。','M3 4l8 8-8 8M12 4l8 8-8 8'],
  crit:['暴击率',6,'%','手持武器暴击造成双倍伤害。','M12 2v6m0 8v6M2 12h6m8 0h6M4 12a8 8 0 1 1 16 0 8 8 0 1 1-16 0'],
  engineering:['工程学',8,'','每点增加炮台 2.5 基础伤害。炮台独立计算伤害和射速。','M21 4l-5 5-2-2 5-5-7 1-3 5 1 4-8 7 3 3 8-8 4 1 4-4z'],
  speed:['速度',6,'%','提高移动速度。','M2 17h7l4-12 4 3v5l5 3v4H2zM3 8h6M1 12h6'],
  range:['范围',42,'','增加武器射程、挥刀距离和炮台索敌距离，拾取范围不变。','M3 12h18M8 7l-5 5 5 5M16 7l5 5-5 5'],
  luck:['幸运',10,'','提高医疗包掉落率和升级、商店出现高稀有度的概率。','M12 12C-3 5 15-4 12 12 20-3 28 15 12 12 27 20 9 28 12 12 4 27-4 9 12 12L3 21'],
  harvest:['收获',12,'','每关每次击杀额外结算 1 金币和 1 经验，最多结算收获值次。','M12 21V9L6 3v7l6 5 6-5V3l-6 6M2 13l10 7 10-7']
};
const limits={dodge:60,crit:100,steal:100};
const grades=['普通','稀有','史诗'];
const displayStat=(key,value=g.p.stats[key])=>
  (key==='hp'?80+value:value)+attributes[key][2];
function rollGrade() {
  const r=Math.random(), benefit=Math.min(.5,g.p.stats.luck*.004);
  return r<.05+benefit*.42?2:r<.30+benefit?1:0;
}
function rollStats(exclude=[]) {
  const pool=Object.keys(attributes).filter(k=>!exclude.includes(k) && g.p.stats[k]<(limits[k]??Infinity));
  return Array.from({length:3},()=>{
    const key=pool.splice(Math.floor(Math.random()*pool.length),1)[0],grade=rollGrade();
    const gain=Math.round(attributes[key][1]*[1,1.5,2][grade]);
    return {key,grade,gain:Math.min(gain,(limits[key]??Infinity)-g.p.stats[key])};
  });
}
const refreshPrice=()=>12+2*(g.p.level-g.p.pending-1)+10*g.rerolls;
function refreshStats() {
  if (mode!=='level' || g.p.coins<refreshPrice()) return false;
  g.p.coins-=refreshPrice(); g.rerolls++;
  g.options=rollStats(g.options.map(o=>o.key));
  sound.fx('buy'); return true;
}
function takeStat(i) {
  if (mode!=='level' || !g.p.pending || !g.options[i]) return false;
  const {key,gain}=g.options[i];
  g.p.stats[key]+=gain;
  if (key==='hp') g.p.hp+=gain;
  g.p.pending--; g.options=[];
  sound.fx('med'); return true;
}
const buffPrices=[95,160,140,125,145,180,90,120,120,120];
const clearDuration=1.6, bossClearDuration=1.48;
const coldRewards = [
  ['shatter','碎冰弹头','对冻结的敌人和破甲后的叩门者，伤害提高 35%。',2],
  ['nitro','液氮冲刺','冲刺落点 130 范围内，冻结普通敌人、减速精英 1.5 秒。',3],
  ['shield','应急护甲','每场战斗开始时获得 30 点护盾，优先抵消伤害，不累积。',1]
];
const labRewards = [
  ['frequency','高频发生器','声呐台冷却从 10 秒缩短至 7 秒。','haste'],
  ['resonance','共振弹头','对声呐眩晕或减速的目标增伤 30%。','power'],
  ['echo','回声护盾','每次激活声呐获得 25 点护盾，上限 50。','armor']
];
const has = key=>g.perk?.[0]===key || g.picks.some(i=>rewards[i][0]===key);
const xpNeeded = ()=>80+(g.p.level-1)*32;
const maxHP = ()=>80+g.p.stats.hp;
const moveSpeed = ()=>208*(1+g.p.stats.speed/100);
const reloadTime = id=>guns[id].reload;
const gunPower = (id,level=g.parts[id].power)=>(1+level*.2)*
  (id===6?1:(.85+g.p.stats.power/100)*(has('hollow')?1.25:1));
const gunDamage = (id,level=g.parts[id].power)=>
  Math.round((guns[id].damage+guns[id].scale*g.p.stats[guns[id].type])*gunPower(id,level));
const reach = (id,level=g.parts[id].scope)=>Math.round(guns[id].range*(1+level*.2))+g.p.stats.range;
const shotGap = (id,level=g.parts[id].rate)=>guns[id].gap/((1+level*.12)*(id===6?1:.92+g.p.stats.haste/100));
const capacity = (id,level=g.parts[id].mag)=>id===6?1:Math.ceil(guns[id].mag*(100+25*level)*(has('mag')?1.5:1)/100);
const partNames = id=>id===5?{scope:'刀身',power:'刀锋',rate:'刀柄'}:
  id===6?{scope:'传感器',power:'炮管',rate:'供弹器'}:
  {scope:id===4?'喷嘴':'瞄准镜',power:'枪管',rate:'扳机',mag:'弹匣'};
const upgradePrices=[45,80,125];
const finalWave = ()=>g.wave===g.stage.waves.length;
const roundIndex = ()=>g.stage.offset+g.wave;
const timeLimit = ()=>finalWave() || (g.stage!==dock && g.wave<2)?0:g.wave<4?30:60;
const stockTypes=guns.length+buffPrices.length;
const reserveStats=Object.keys(attributes).filter(key=>!limits[key]);
const shopPrice = (id,part)=>{
  let price;
  if (reserveStats[id-stockTypes]) price=180;
  else if (id>=guns.length) {
    const i=id-guns.length;
    if (i===6?g.slots>=5:i>=7?(g.stage!==coldStore || g.perk):g.picks.includes(i)) return;
    price=buffPrices[i];
  } else if (part) {
    if (!g.owned.includes(id) || !Object.hasOwn(partNames(id),part)) return;
    price=upgradePrices[g.parts[id][part]];
  } else if (!g.owned.includes(id)) price=guns[id]?.price;
  return price===undefined?undefined:Math.round(price*[1,.9,.8][g.deals[id]||0]);
};
const dashDelay = ()=>has('bolt')?.9:1.38;
const breeds = [
  // Name, field notes, health, speed, radius, bite, score
  ['灰背','成群围咬，后期从侧面包抄。',52,78,22,10,100],
  ['白闪','蛇形移动，冷库会扑击，后期会侧跳。',26,162,17,8,120],
  ['毒囊','远距离喷酸，后期交替散射和点射。',80,73,23,10,180],
  ['角撞','描边时侧闪，提防尖刺和折返。',143,90,26,18,220],
  ['胀裂','近身自爆，后期爆炸会射出碎片。',56,115,23,17,170],
  ['铁甲','发亮时远离，后期会连续震地。',258,58,30,19,300],
  ['精英 · 金刺','冲锋后环射，注意错位的第二轮。',535,102,35,21,800],
  ['首领 · 海狗王','冲锋、弹幕、召唤。半血狂暴。',2850,90,58,25,5000],
  ['冰牙','滑冲至墙边，利用冷气阻止它折返。',380,110,28,22,420],
  ['首领 · 叩门者','二响锁定，三响冲锋。撞钢板破甲。',8000,96,60,28,9000],
  ['钩爪','绕侧扑击。冷库开始会折返再扑。',95,128,23,14,200],
  ['裂晶','冰弹会在空中分裂，利用木箱挡弹。',230,76,27,15,350],
  ['噪鳍','干扰声呐台。优先击杀解除干扰。',320,105,27,19,480],
  ['首领 · 领鸣者','长鸣时启动声呐，打断召唤并集火。',14000,92,64,32,15000]
];
// Older patterns use single digits. Keep numeric IDs intact in every packed group.
function packRound(pattern,n,boss=false) {
  const groups=[], count=10+n*2-Number(boss);
  const size=3+Math.floor(n/5);
  for(let i=0;i<count;i+=size) {
    const group=[];
    for(let j=i;j<Math.min(count,i+size);j++) group.push(Number(pattern[j%pattern.length]));
    groups.push(group);
  }
  return groups;
}
const dock = {
  name:'07 号码头', offset:0, boss:7, bossName:'海狗王',
  missions:['登岸','白色急袭','酸液封锁','撞角突围','爆裂潮','重甲登陆','金刺猎场','交叉火力','末班船','海狗王'],
  waves:['000001','001101','002011','301020',[10,0,0,4,0,1,2,0],[5,1,0,2,10,3,4,1],
    '600123504102',[2,1,3,4,0,5,10,1,4,3,2,0,5],[6,0,1,5,4,3,10,0,2,1,3,4,5,0]].map((p,i)=>packRound(p,i)),
  guards:packRound('012301504210',9,true),
  props:[[274,218,5],[331,218,4],[989,195,4],[989,251,5],
    [277,483,4],[277,540,5],[940,508,5],[997,508,4],
    [206,257,6],[925,170,6],[350,553,6],[1070,463,6]]
};
const coldStore = {
  name:'赤湾冷库', offset:10, boss:9, bossName:'叩门者',
  missions:['恢复供电','冷库暴动','封锁失效','冰牙追猎','腐蚀冰道','铁甲重围','速冻风暴','金刺双袭','破门前夜','三声敲门'],
  waves:['0011203542','803154210',[11,0,1,0,2,0,3,1,0,5,2],[8,0,1,8,10,3,4,0,5,2],
    [2,11,4,1,8,3,0,5,4,2,0],[5,0,3,8,10,5,5,0,3,2,4],[8,1,8,0,3,11,5,4,1,8],
    [6,8,0,1,2,5,6,3,4,8,0,10,5,2],[6,8,0,5,10,3,2,8,4,3,0,11,5,8,4]].map((p,i)=>packRound(p,i+10)),
  guards:packRound('012503814200',19,true),
  props:[[173,256,4],[225,256,5],[511,210,6],[770,253,5],[1104,293,6],
    [169,447,6],[479,453,5],[535,453,4],[781,497,6],[1082,438,5],[1082,495,4]]
};
const researchLab = {
  name:'北岸研究所', offset:20, boss:13, bossName:'领鸣者',
  missions:['无人值守','回声测试','实验体逃逸','频段污染','隔离失效','双重干扰','样本失控','赤湾档案','最后的广播','第 127 号'],
  waves:[
    [[0,0,0,1],[0,0,1,0,0],[0,0,3,0,1,0]],
    [[12,0,0,0],[1,0,0,2,0],[3,0,5,1,0,0]],
    [[0,0,1,0,4,0],[0,1,0,10,0,4]],
    [[10,1,0,1,2,0],[12,0,3,1,10,0]],
    [[5,0,2,0,4,1,0],[1,5,10,0,2,0,3]],
    [[12,0,4,1,0,2,0],[4,0,12,5,1,0,0],[1,0,2,4,3,0,5]],
    [[8,0,11,0,1,0,3],[10,0,3,8,0,11,1]],
    [[6,0,2,0,1,10,0,4],[12,0,5,2,0,3,11,0],[6,0,1,4,8,0,0,5]],
    [[6,0,10,1,2,4,0,8],[12,5,0,11,3,0,1,0],[8,2,4,0,6,1,0,3]]
  ],
  guards:[],
  props:[[205,191,4],[258,191,5],[538,164,6],[766,203,4],[1051,218,6],
    [201,489,6],[526,525,5],[783,549,6],[1025,525,4],[1078,525,5]]
};
const fanX=[344*mapScale,936*mapScale], fanY=130*mapScale;
const laneRadius=73*mapScale, steelRadius=100*mapScale;
const pendingFan=()=>g.stage===coldStore && g.wave<fanX.length && g.fans===g.wave;

function newGame(saved) {
  const p = {x:mapW/2,y:mapH/2,r:16,hp:80,a:0,gun:0,ammo:guns.map(w=>w.mag),reload:0,cool:0,
    level:1,xp:0,coins:0,pending:0,stats:Object.fromEntries(Object.keys(attributes).map(key=>[key,0])),
    walk:0,moving:false,inv:0,dash:0,dashCd:0,recoil:0,flash:0,hit:0,kill:false};
  g = { p, stage:dock, fans:0, time:0, score:0,kills:0, combo:0,maxCombo:0,chain:0, wave:0,group:0,wait:1,clear:0,
    mobs:[],props:[],shots:[],kits:[],bits:[],effects:[],lines:[],texts:[],grenades:[],
    slots:2, owned:[0,1], armory:[0,1], deals:[], stock:[null,null,null,null], locks:[], shopRolls:0, parts:guns.map(()=>({scope:0,power:0,rate:0,mag:0})),picks:[],
    leech:0,regen:0,levelFlash:0,coinFlash:0,harvest:0,roundKills:0,elapsed:0,
    shake:0,freeze:0,hurt:0,light:0,finish:0,banner:'07 号码头',sub:'免疫的海狗上岸吃人了。守住码头！',bannerTime:2.8 };
  if (saved) {
    const {player,stageId,...run}=structuredClone(saved);
    g.stage=stageId==='lab'?researchLab:coldStore;
    Object.assign(g,run);
    Object.assign(p,player);
    p.hp=maxHP(); p.y=mapH*.67;
    p.ammo=guns.map((_,i)=>capacity(i));
    if (g.stage===researchLab) {
      resetSonar();
      message(g.stage.name,'进入左侧 A 台，诱敌聚集后开火',2.4);
    } else message(g.stage.name,'恢复排风系统，救出幸存者',2.4);
  } else checkpoint=null;
  for (const [x,y,id] of g.stage.props) {
    const drum=id===6;
    g.props.push({x:x*mapScale,y:y*mapScale,id,r:drum?18:28,hp:drum?25:82,flash:0});
  }
  clearFloor();
}

function saveChapter(stageId) {
  const {level,xp,coins,stats,gun}=g.p;
  const {slots,owned,armory,parts,picks,score,kills,maxCombo,stock,locks,deals}=g;
  checkpoint=structuredClone({stageId,player:{level,xp,coins,stats,gun},slots,owned,armory,parts,picks,score,kills,maxCombo,stock,locks,deals});
  if (stageId==='lab') {
    const keep=id=>id<guns.length+rewards.length || id>=stockTypes;
    checkpoint.stock=stock.map(id=>keep(id)?id:null);
    checkpoint.locks=locks.filter(keep);
  }
}

function message(title,sub,time=1.7) {
  g.banner=title; g.sub=sub; g.bannerTime=time;
}

function enterGroup(group,fromSide) {
  const pack=Number(group[0])===0 && Number(group[1])===0;
  const {left,right,top,bottom}=pierEdge;
  let flank;
  for (const type of group) {
    const kind=Number(type), [, ,health,pace,r,bite,value]=breeds[kind];
    const n=roundIndex(), hp=Math.round(health*(1+n*(kind===g.stage.boss?.035:.068)));
    const speed=pace*(1+n*.018), dmg=bite+n;
    let x,y;
    for (let tries=0; tries<32; tries++) {
      const adjacent=flank && tries<14;
      const side=fromSide ?? (adjacent?flank.side:Math.floor(rand(0,4)));
      const offset=adjacent?flank.offset+(tries%2?1:-1)*(1+Math.floor(tries/2))*58:0;
      x=side<2 ? (side===0?left+r:right-r) : adjacent?offset:rand(left+60,right-60);
      y=side<2 ? adjacent?offset:rand(top+60,bottom-60) : (side===2?top+r:bottom-r);
      if(x<left+r || x>right-r || y<top+r || y>bottom-r) continue;
      if (dist(g.p,{x,y})>(fromSide===undefined?300:185) && g.mobs.every(e=>dist(e,{x,y})>r+e.r+7)
          && g.props.every(e=>dist(e,{x,y})>r+e.r)) {
        if (pack && !flank) flank={side,offset:side<2?y:x};
        break;
      }
    }
    const boss=kind===g.stage.boss;
    if (kind===9 || kind===13) { x=mapW*(kind===9?.65:.5); y=pierEdge.top+r; }
    g.mobs.push({kind,x,y,r,hp,max:hp,speed,dmg,value,boss,armor:kind===9,entry:boss?1.08:.65,age:rand(0,6),
      vx:0,vy:0,flash:0,stun:0,cool:rand(.65,1.2),wind:0,rush:0,move:'',a:0,
      face:x<g.p.x?1:-1,side:Math.random()<.5?-1:1,action:0,rage:false});
    if (kind===6) { message('精英来袭','金刺   /   冲撞后当心尖刺'); sound.fx('roar'); }
    if (boss) { g.boss=g.mobs.at(-1); sound.fx('roar'); }
  }
}

function nextWave(dt) {
  if (finalWave()) {
    if (g.boss) {
      if (g.group<g.stage.guards.length && (g.wait-=dt)<=0) {
        enterGroup(g.stage.guards[g.group++]);
        g.wait=2.35-roundIndex()*.035;
      }
      return;
    }
    g.wait-=dt;
    if (g.stage===coldStore && g.wait<=1.5-g.knocks*.5 && g.knocks<3) {
      g.knocks++; sound.fx('knock'); kick(5);
      message('咚。'.repeat(g.knocks),'三号冷库',.5);
    }
    if (g.wait<=0) {
      enterGroup([g.stage.boss]);
      g.wait=2.4;
      if (g.stage===coldStore) {
        kick(12); sound.fx('shatter');
        message('叩门者','二响锁定，三响冲锋。引它撞黄黑钢板！',2.3);
      }
    }
    return;
  }
  const groups=g.stage.waves[g.wave], limit=timeLimit();
  if (g.group && (pendingFan() || pendingSonar())) return;
  if (limit) g.elapsed=Math.min(limit,g.elapsed+dt);
  if (limit?g.elapsed<limit:g.group<groups.length) {
    g.wait-=dt;
    const lab=g.stage===researchLab, group=groups[g.group % groups.length];
    if (g.wait<=0 && (lab?g.mobs.length+group.length<=55:g.mobs.length<18+roundIndex()*2)) {
      enterGroup(group);
      g.group++;
      g.wait=!limit?1.9:!lab?3.2-.055*roundIndex():g.wave<4?2.3:g.wave<7?2.1:2;
    }
  } else if (limit || !g.mobs.length) {
    if (!g.clear) {
      g.clear=clearDuration;
      g.mobs.length=0;
      g.shots.length=0; g.grenades.length=0;
      dropMed(mapW/2,mapH/2);
      collectHarvest();
      g.bannerTime=0;
      sound.fx('med');
    }
    g.clear-=dt;
    if (g.clear<=0) finishBattle();
  }
}

function earn(e) {
  g.roundKills++;
  const coins=e.boss?Math.ceil(e.value/20):2+Math.floor(e.value/100);
  addIncome(coins,Math.round(e.value/(e.boss?10:18)));
}
function collectHarvest() {
  g.harvest=Math.min(g.roundKills,g.p.stats.harvest);
  if (g.harvest) addIncome(g.harvest,g.harvest);
}
function addIncome(coins,xp) {
  const p=g.p;
  p.coins+=coins; p.xp+=xp; g.coinFlash=.22;
  while (p.xp>=xpNeeded()) {
    p.xp-=xpNeeded();
    p.level++; p.pending++;
    g.levelFlash=1.5;
    sound.fx('level');
  }
}
function changeLoadout(id) {
  if (mode!=='camp' || !g.owned.includes(id)) return;
  const index=g.armory.indexOf(id);
  if (index>=0) {
    if (g.armory.length===1) return;
    g.armory.splice(index,1);
    if (g.p.gun===id) swap(g.armory[0]);
  } else if (g.armory.length<g.slots) {
    g.armory.push(id);
    swap(id);
  }
}
function grantGun(id) {
  if (!g.owned.includes(id)) {
    g.owned.push(id);
    if (g.armory.length<g.slots) {
      g.armory.push(id); swap(id);
    }
  }
  g.p.ammo[id]=capacity(id);
}
const shopRollPrice=()=>10+5*g.shopRolls;
function shopPool() {
  const pool=Array.from({length:stockTypes},(_,id)=>id).filter(id=>shopPrice(id)!==undefined);
  if (pool.length<4) pool.push(...reserveStats.map((_,i)=>stockTypes+i));
  return pool;
}
const canRefreshShop=()=>mode==='camp' && g.locks.length<4 &&
  g.p.coins>=shopRollPrice() && shopPool().some(id=>!g.stock.includes(id));
function toggleLock(id) {
  if (mode!=='camp' || id===null || !g.stock.includes(id)) return;
  if (g.locks.includes(id)) g.locks.splice(g.locks.indexOf(id),1);
  else g.locks.push(id);
}
function rollShop(refresh=false) {
  if (mode!=='camp') return;
  if (refresh) {
    if (!canRefreshShop()) return;
    g.p.coins-=shopRollPrice();
    g.shopRolls++;
    sound.fx('buy');
  } else {
    g.shopRolls=0;
    for (const id of g.owned) g.deals[id]=rollGrade();
  }
  const pool=shopPool().filter(id=>!g.locks.includes(id));
  const next=g.stock.map(id=>g.locks.includes(id)?id:null);
  const open=next.flatMap((id,i)=>id===null?[i]:[]);
  const draw=list=>list.splice(Math.floor(Math.random()*list.length),1)[0];
  while (open.length && pool.length) {
    // Prefer unseen stock, then fill any missing category when possible.
    const unseen=pool.filter(id=>!g.stock.includes(id));
    const regular=pool.filter(id=>id<stockTypes);
    const available=refresh && open.length===1 && unseen.length?unseen:regular.length?regular:pool;
    const missing=available.filter(id=>!next.some(n=>n!==null && (n<guns.length)===(id<guns.length)));
    const choices=missing.length?missing:available;
    const fresh=choices.filter(id=>!g.stock.includes(id));
    const options=fresh.length?fresh:choices;
    const id=options[Math.floor(Math.random()*options.length)];
    pool.splice(pool.indexOf(id),1);
    next[draw(open)]=id;
    g.deals[id]=rollGrade();
  }
  g.stock=next;
}
function buyItem(id,part) {
  if (mode!=='camp' || (!part && !g.stock.includes(id))) return;
  const price=shopPrice(id,part);
  if (price===undefined || g.p.coins<price) return;
  g.p.coins-=price;
  if (id>=stockTypes) {
    const key=reserveStats[id-stockTypes], gain=attributes[key][1];
    g.p.stats[key]+=gain;
    if (key==='hp') g.p.hp+=gain;
  } else if (id>=guns.length) {
    const i=id-guns.length;
    if (i===6) g.slots++;
    else if (i>=7) g.perk=coldRewards[i-7];
    else g.picks.push(i);
    if (i===0) g.p.ammo=guns.map((_,index)=>capacity(index));
  } else if (part) {
    g.parts[id][part]++;
    if (part==='mag') g.p.ammo[id]=capacity(id);
  } else grantGun(id);
  if (!part) {
    // A cold-store purchase also retires its mutually exclusive alternatives.
    g.stock=g.stock.map(item=>item===id || shopPrice(item)===undefined?null:item);
    g.locks=g.locks.filter(item=>g.stock.includes(item));
  }
  sound.fx('buy');
}
function advanceWave() {
  const p=g.p;
  p.ammo=guns.map((_,i)=>capacity(i));
  p.reload=0; p.cool=0; p.dash=0; p.dashCd=0;
  g.wave++; g.elapsed=0; g.roundKills=0; g.group=0; g.clear=0; g.wait=1.05;
  g.turret=null; g.combo=g.chain=0;
  if (g.stage===researchLab) resetSonar();
  clearFloor();
  const title=g.stage.missions[g.wave];
  message(title,finalWave()?'首领战  /  '+g.stage.bossName:'第 '+(g.wave+1)+' 关',1.8);
  if (finalWave() && g.stage===coldStore) { g.wait=2.5; g.knocks=0; }
  sound.fx('med');
}

function dropMed(x,y) {
  const kit={x:clamp(x,128,mapW-128),y:clamp(y,112,mapH-136)};
  if (g.kits.some(m=>dist(m,kit)<65)) return;
  if (g.kits.length>=4) g.kits.shift();
  g.kits.push(kit);
}
function pop(x,y,text,color='#ffe465',size=18) {
  g.texts.push({x,y,text,color,size,life:.72});
}
function kick(amount,freeze=0) {
  g.shake=Math.max(g.shake,amount);
  g.freeze=Math.max(g.freeze,freeze);
}
function ring(x,y,r,color,life=.25) {
  g.effects.push({x,y,r,color,life,max:life});
}
function burst(x,y,a,count,colors,power=1,arc=1.2) {
  for (let i=0;i<count;i++) {
    const dir=a+rand(-arc,arc), speed=rand(55,440)*power;
    g.bits.push({x,y,vx:Math.cos(dir)*speed,vy:Math.sin(dir)*speed,
      z:5,vz:rand(30,180)*power,color:colors[i%colors.length],size:rand(2,5)*power,life:rand(.14,.46)});
  }
}
const reds=['#ed0039','#9b001f','#fa1436','#6c0524'];
const sparks=['#fffdea','#ffb124','#ffea84'];
function hurt(amount,a) {
  const p=g.p;
  if (p.inv>0 || p.hp<=0 || g.finish) return;
  if (p.stats.dodge && Math.random()*100<p.stats.dodge) {
    p.inv=.42; pop(p.x,p.y-42,'闪避','#8fffff'); return;
  }
  amount=Math.max(1,Math.round(amount*(has('vest')?.7:1)*18/(18+p.stats.armor)));
  if (p.shield) {
    const blocked=Math.min(p.shield,amount);
    p.shield-=blocked; amount-=blocked;
    pop(p.x,p.y-63,'护盾 −'+blocked,'#69faff');
    ring(p.x,p.y,42,'#71eaff');
    if (!amount) { p.inv=.76; sound.fx('hit'); return; }
  }
  p.hp=Math.max(0,p.hp-amount); p.inv=.76; g.hurt=.36; g.chain=0; g.combo=0;
  p.x+=Math.cos(a)*14; p.y+=Math.sin(a)*14;
  confine(p);
  burst(p.x,p.y,a,13,reds);
  kick(9,.04); sound.fx('hurt');
  pop(p.x,p.y-40,'−'+amount,'#ff5970',24);
  if (!p.hp) { g.finish=.68; stain(p.x,p.y,a,2); sound.fx('lose'); }
}

function explosion(x,y,bomb=false,grenade=false) {
  const r=grenade?126:bomb?98:148, color=bomb?'#ff38b1':'#ff9124';
  sound.fx('explode'); kick(bomb?8:13,.053);
  ring(x,y,r,color,.34); ring(x,y,r*.68,'#fffdd6',.18);
  burst(x,y,0,36,[color,'#fff680','#ff6025','#ffeaab'],1.4,Math.PI);
  scorch(x,y,r);
  if (!grenade && dist(g.p,{x,y})<r) hurt(bomb?17+roundIndex():16,angle({x,y},g.p));
  for (const t of [...g.props,...g.mobs]) {
    if (t.hp<=0 || t.entry || dist(t,{x,y})>=r+t.r*.5) continue;
    const a=angle({x,y},t);
    if (grenade) weaponHit(t,guns[3].damage,a,730,true,3);
    else damage(t,bomb?145:335,a,330);
  }
}

function fragments(e,a) {
  burst(e.x,e.y,a,32,reds,1.64,.81);
  for (let i=0;i<11;i++) {
    const dir=a+rand(-1.15,1.15), speed=rand(170,550);
    g.bits.push({x:e.x,y:e.y,z:8,vz:rand(95,305),vx:Math.cos(dir)*speed,vy:Math.sin(dir)*speed,
      chunk:true,size:rand(4,10),color:i%4?'#d50030':'#ffd8a5',spin:rand(-14,14),life:.85});
  }
}
function chill(e,fan=false) {
  if (e.entry || e.hp<=0 || e.boss || (fan && e.fanUntil>g.time)) return;
  if (fan) e.fanUntil=g.time+5;
  e.frost=1.5;
  if (e.kind!==6) {
    e.wind=e.rush=e.vx=e.vy=0;
    e.cool=Math.max(e.cool,.42);
  }
  ring(e.x,e.y,e.r*1.5,'#87edff');
}
const frozen=e=>e.frost>0 && e.kind!==6;
const ordinary=e=>!e.boss && e.kind!==6;
const pendingSonar=()=>g.stage===researchLab && g.wave<2 && !g.sonarGoal;
const sonarRadius=52*mapScale, bandInner=80*mapScale, bandOuter=160*mapScale;
function resetSonar() {
  g.sonarGoal=false;
  g.pads=[360,920].map(x=>({x:x*mapScale,y:352*mapScale,ready:0,until:0,inside:false}));
}
const jammed=pad=>pad.jammer?.hp>0 && pad.jamUntil>g.time;
function stepSonar() {
  for (const [i,pad] of g.pads.entries()) {
    const inside=dist(g.p,pad)<=sonarRadius;
    const entered=inside && !pad.inside;
    pad.inside=inside;
    if (!entered || g.time<pad.ready || jammed(pad)) continue;
    pad.ready=g.time+(has('frequency')?7:10);
    pad.until=g.time+3;
    if (i===g.wave) g.sonarGoal=true;
    if (has('echo')) g.p.shield=Math.min(50,(g.p.shield||0)+25);
    sound.fx('sonar');
    const b=g.boss;
    if (b?.move==='summon' && b.wind>0) {
      b.wind=0; b.stun=3; b.cool=4; b.vulnerable=g.time+3;
      sound.fx('interrupt'); kick(7);
      message('呼唤中断','眩晕 3 秒  /  集中火力！',1.3);
    }
  }
}
function sonarTarget(e) {
  let target=null, nearest=420*mapScale;
  for (const [i,pad] of g.pads.entries()) {
    if (g.time>=pad.until) continue;
    const d=dist(e,pad);
    if (d<=nearest) { nearest=d; target=pad; }
    if (d<bandInner || d>bandOuter || e.pulses?.[i]===pad.until) continue;
    (e.pulses??=[])[i]=pad.until;
    e.sonicUntil=g.time+1.2;
    if (ordinary(e)) {
      e.wind=e.rush=e.vx=e.vy=0;
      e.stun=1.2; e.cool=Math.max(e.cool,1.5);
    }
  }
  return ordinary(e)?target:null;
}

function damage(e,amount,a,force,blast=false) {
  if (e.kind!==undefined && e.hp<=0) return;
  const iced=frozen(e);
  if (e.vulnerable>g.time) amount=Math.round(amount*1.35);
  if (e.sonicUntil>g.time && has('resonance')) amount=Math.round(amount*1.3);
  if (e.armor) amount=Math.round(amount*.3);
  else if ((iced || e.kind===9) && has('shatter')) amount=Math.round(amount*1.35);
  e.hp-=amount;
  e.flash=e.boss?.031:.043;
  if (e.id!==undefined) {
    burst(e.x,e.y,a,6,['#ffbf73','#a45f38','#ffdb93']);
    if (e.hp<=0) {
      if (e.id===6) explosion(e.x,e.y);
      else { sound.fx('wood'); burst(e.x,e.y,a,16,['#d68c50','#874537'],1.35,2.7); }
    }
    return;
  }
  if (e.kind===9 && !e.rage && e.hp<=e.max*.5) {
    e.hp=e.max*.5; e.rage=e.armor=true;
    e.wind=e.rush=e.stun=0; e.cool=1.4;
    enterGroup('8',0); enterGroup('8',1);
    sound.fx('roar'); kick(8);
    message('冰甲再生','冰牙来袭  /  再次引它撞击钢板',2.1);
    dropMed(mapW/2,mapH/2+105);
  }
  const push=force*(iced || e.kind===9?0:e.boss?.04:e.kind===5?.15:e.kind===6?.27:1);
  e.vx+=Math.cos(a)*push; e.vy+=Math.sin(a)*push;
  const kill=e.hp<=0;
  burst(e.x,e.y,a,kill?23:6,iced?['#a9ffff','#469efc','#eafcff']:reds,kill?1.27:.83);
  if (!iced) stain(e.x,e.y,a,kill?e.r/19:.42);
  if (blast && ordinary(e) && !iced) {
    if (kill) fragments(e,a);
    else {
      e.wind=0; e.rush=0; e.stun=Math.max(e.stun,.36); e.cool=Math.max(e.stun,.8);
      e.air=.31;
    }
  }
  if (!kill) return;
  const life=e.boss?.63:blast?.48:.32;
  if (iced) {
    sound.fx('shatter'); ring(e.x,e.y,61,'#80faff');
    burst(e.x,e.y,0,38,['#53edff','#ffffff','#4585ff'],1.4,Math.PI);
  } else g.effects.push({kind:e.kind,x:e.x,y:e.y,r:e.r,a,face:e.face,life,max:life,blast,
    spin:blast?rand(3.8,7.6):2.5,lift:blast?rand(155,246):68,
    travel:e.boss?35:blast?rand(145,210):force>200?86:40});
  g.kills++; g.combo++; g.chain=2.8; g.maxCombo=Math.max(g.maxCombo,g.combo);
  earn(e);
  const points=Math.round(e.value*(1+.1*Math.min(g.combo-1,10)));
  g.score+=points;
  const heavy=!ordinary(e) || e.kind===8;
  pop(e.x,e.y-e.r,'+'+points,heavy?'#74ffff':'#ffe25f',heavy?30:19);
  kick(heavy?12:4.6,heavy?.085:.033);
  ring(e.x,e.y,e.r*1.7,'#ff395e',.14);
  if (e.kind===4) detonate(e);
  if (e.kind===6 || g.kills%13===0 || (g.p.stats.luck && Math.random()<Math.min(.22,g.p.stats.luck*.0016))) dropMed(e.x,e.y);
  if (e.boss && !g.finish) {
    collectHarvest();
    g.finish=bossClearDuration; g.shots.length=0;
    g.light=.35;
    sound.fx('explode'); sound.fx('win');
    ring(e.x,e.y,285,'#ff2949',.69);
    burst(e.x,e.y,0,90,reds,2.3,Math.PI);
  }
}

function reload() {
  const p=g.p;
  if (p.reload>0 || p.ammo[p.gun]===capacity(p.gun)) return;
  p.reload=reloadTime(p.gun);
  sound.fx('reload');
}
function swap(id) {
  const p=g.p;
  if (id===undefined) id=g.armory[(g.armory.indexOf(p.gun)+1)%g.armory.length];
  if (id===p.gun || !g.armory.includes(id)) return;
  p.gun=id; p.reload=0; p.cool=Math.max(p.cool,.125);
  sound.fx('rack');
  if (!p.ammo[p.gun]) reload();
}

function weaponHit(e,amount,a,force,blast=false,id=g.p.gun) {
  if (e.hp<=0) return;
  const crit=e.kind!==undefined && g.p.stats.crit && Math.random()*100<g.p.stats.crit;
  const hit=Math.round(amount/guns[id].damage*gunDamage(id)*(crit?2:1));
  if (crit) pop(e.x,e.y-e.r-19,'暴击','#ffe562',21);
  damage(e,hit,a,force,blast);
  if (e.kind===undefined) return;
  const p=g.p;
  p.hit=.12;
  if (e.hp<=0) p.kill=true;
  burst(e.x-Math.cos(a)*e.r,e.y-Math.sin(a)*e.r,a+Math.PI,blast?9:4,sparks,blast?1.18:.8);
  const steal=p.stats.steal && Math.random()*100<p.stats.steal;
  const leech=has('leech') && !g.leech;
  if ((steal || leech) && p.hp>0 && p.hp<maxHP()) {
    if (leech) g.leech=.6;
    p.hp=Math.min(maxHP(),p.hp+(leech && steal?6:3));
    ring(p.x,p.y,36,'#ff5f98');
  }
}

function intersect(p,e,a) {
  if (e.hp<=0 || e.entry) return Infinity;
  const x=e.x-p.x,y=e.y-p.y,dx=Math.cos(a),dy=Math.sin(a);
  const along=x*dx+y*dy, perp=x*dy-y*dx;
  const radius=e.r*(e.kind!==undefined?1.24:1.04);
  if (along<0 || Math.abs(perp)>radius) return Infinity;
  return Math.max(0,along-Math.sqrt(radius*radius-perp*perp));
}
function inCone(p,e,range,halfArc) {
  const a=angle(p,e),d=dist(p,e);
  return e.hp>0 && !e.entry && d<range+e.r && Math.cos(a-p.a)>Math.cos(halfArc)
    && !g.props.some(b=>b!==e && intersect(p,b,a)<d-e.r*.5);
}

// Collect pellets before applying damage. The close blast reaches past the first body, up to cover.
function shootRays(p,gun) {
  const buck=p.gun===1, rail=p.gun===2;
  const hits=new Map();
  for (let i=0;i<gun.pellets;i++) {
    const a=p.a+(buck?(i-5)*.055+rand(-.021,.021):rail?0:rand(-.022,.022));
    let target=null, stop=reach(p.gun);
    for (const e of g.props) {
      const t=intersect(p,e,a);
      if (t<stop) { stop=t; target=e; }
    }
    for (const e of g.mobs) {
      const t=intersect(p,e,a);
      if (t>=stop) continue;
      if (rail) hits.set(e,gun.damage);
      else { stop=t; target=e; }
    }
    if (target) {
      const power=buck?clamp(1.34-stop/560,.5,1):1;
      hits.set(target,(hits.get(target)||0)+gun.damage*power);
    }
    const dx=Math.cos(a),dy=Math.sin(a);
    g.lines.push({x:p.x+dx*24,y:p.y+dy*24,tx:p.x+dx*stop,ty:p.y+dy*stop,life:rail?.15:.072,rail});
  }
  const close=new Set();
  if (buck) for (const e of g.mobs) {
    if (!inCone(p,e,164,.73)) continue;
    close.add(e);
    const floorDamage=dist(p,e)<130?148:95;
    hits.set(e,Math.max(floorDamage,hits.get(e)||0));
  }
  for (const [e,amount] of hits) {
    const blast=close.has(e);
    weaponHit(e,amount,blast?angle(p,e):p.a,blast?1050:rail?430:buck?244:116,blast);
  }
  if (close.size) {
    kick(7,close.size>1?.069:.048);
    sound.fx('crunch');
    const launched=[...close].filter(e=>ordinary(e) || e.hp<=0).length;
    if (launched>1) pop(p.x,p.y-53,'轰飞 ×'+launched,'#ffcf56',23);
  }
}
function fire() {
  const p=g.p, gun=guns[p.gun];
  const buck=p.gun===1, flame=p.gun===4;
  p.cool=shotGap(p.gun);
  if (p.gun===5) {
    sound.fx('slash'); p.hit=0; p.kill=false; p.swing=.16;
    for (const e of [...g.mobs,...g.props]) {
      if (inCone(p,e,reach(5),1.18)) weaponHit(e,gun.damage,angle(p,e),840,true);
    }
    if (p.hit) { kick(6,.04); sound.fx('crunch'); }
    return;
  }
  p.ammo[p.gun]--;
  if (p.gun===6) {
    g.turret={x:p.x,y:p.y,a:p.a,cool:0};
    sound.fx('rack'); ring(p.x,p.y,60,'#ffdc4d'); reload(); return;
  }
  p.flash=buck?.087:.046; p.recoil=[5,14,9,11,2][p.gun]; p.kill=false; p.hit=0;
  kick([2.5,7,5,6,1][p.gun]);
  sound.fx(['shot','buck','rail','lob','flame'][p.gun]);
  const ca=Math.cos(p.a),sa=Math.sin(p.a);
  const x=p.x+ca*39, y=p.y+sa*39;
  burst(x,y,p.a,buck?19:4,sparks,buck?1.15:.78,.51);
  if (!flame) g.bits.push({x:p.x+ca*14,y:p.y+sa*14,vx:sa*158+rand(-56,56),vy:-ca*155,
    z:8,vz:171,size:4,color:'#ffe28e',life:.6,shell:true});
  if (p.gun===3) {
    const distance=Math.min(reach(p.gun),dist(p,aim));
    g.grenades.push({x:p.x,y:p.y,dx:ca,dy:sa,left:distance});
  } else if (flame) {
    for (const e of [...g.mobs,...g.props]) {
      if (inCone(p,e,reach(p.gun),.43)) weaponHit(e,gun.damage,angle(p,e),32);
    }
    for(let i=0;i<16;i++) {
      const a=p.a+rand(-.43,.43),speed=rand(745,1060);
      const wall=Math.min(reach(p.gun),...g.props.map(e=>intersect(p,e,a)));
      const dx=Math.cos(a),dy=Math.sin(a);
      g.bits.push({x:p.x+dx*32,y:p.y+dy*32,z:0,vz:0,vx:dx*speed,vy:dy*speed,
        fire:true,a,life:Math.max(0,(wall-32)/speed),size:rand(8,17)});
    }
  } else shootRays(p,gun);
  if (p.hit && (!flame || p.kill)) {
    sound.fx(p.kill?'kill':'hit');
    kick(buck?7:3,buck?.029:.011);
  }
  if (buck) {
    p.x-=ca*6; p.y-=sa*6; confine(p);
  }
  if (p.ammo[p.gun]===0) reload();
}

function confine(e) {
  e.x=clamp(e.x,pierEdge.left+e.r,pierEdge.right-e.r);
  e.y=clamp(e.y,pierEdge.top+e.r,pierEdge.bottom-e.r);
}
function repel(e,other,strength) {
  const d=dist(e,other), overlap=e.r+other.r-d;
  if (overlap<=0) return false;
  const a=angle(other,e);
  e.x+=Math.cos(a)*overlap*strength; e.y+=Math.sin(a)*overlap*strength;
  return true;
}
function movement() {
  const down=(a,b)=>keys.has(a)||keys.has(b);
  const kx=Number(down('KeyD','ArrowRight'))-Number(down('KeyA','ArrowLeft'));
  const ky=Number(down('KeyS','ArrowDown'))-Number(down('KeyW','ArrowUp'));
  if (kx || ky) return [kx,ky];
  if (touchInput.moveX || touchInput.moveY) return [touchInput.moveX,touchInput.moveY];
  return [0,0];
}
function dash() {
  const p=g.p;
  if (p.dashCd>0) return;
  const [x,y]=movement();
  p.dashA=x||y?Math.atan2(y,x):angle(p,aim);
  p.dash=.155; p.dashCd=dashDelay(); p.inv=Math.max(.31,p.inv);
  g.shots=g.shots.filter(s=>dist(s,p)>52);
  ring(p.x,p.y,58,'#54faff',.19);
  sound.fx('dash');
}
function player(dt) {
  const p=g.p;
  for (const key of ['inv','dashCd','cool','flash','hit']) p[key]=Math.max(0,p[key]-dt);
  p.recoil*=Math.exp(-23*dt);
  p.swing=Math.max(0,(p.swing||0)-dt);
  if (p.hp<maxHP() && p.stats.regen) {
    g.regen+=dt*p.stats.regen;
    const gain=Math.floor(g.regen);
    p.hp=Math.min(maxHP(),p.hp+gain); g.regen-=gain;
  }
  if (p.reload>0) {
    p.reload=Math.max(0,p.reload-dt);
    if (!p.reload) { p.ammo[p.gun]=capacity(p.gun); sound.fx('rack'); }
  }
  const [x,y]=movement();
  p.moving=!!(x||y||p.dash);
  const dashing=p.dash>0;
  if (p.moving) {
    p.walk+=dt*13;
    const a=p.dash?p.dashA:Math.atan2(y,x);
    const mag=Math.min(1,Math.hypot(x,y));
    const travel=p.dash?Math.min(dt,p.dash)*884:dt*moveSpeed()*mag;
    if (p.dash) {
      g.effects.push({x:p.x,y:p.y,life:.16,max:.16,ghost:Math.cos(p.a)>0?1:-1});
      p.dash=Math.max(0,p.dash-dt);
    }
    p.x+=Math.cos(a)*travel; p.y+=Math.sin(a)*travel;
  }
  for (const prop of g.props) if (prop.hp>0) repel(p,prop,1);
  confine(p);
  if (g.pads && !g.clear) stepSonar();
  if (pendingFan() && Math.hypot(p.x-fanX[g.wave],p.y-fanY)<=65) {
    g.fans++;
    sound.fx('fan'); ring(fanX[g.wave],fanY,92,'#62ffff');
    message('风机 '+(g.wave?'B':'A')+' 已启动','将追兵引入蓝色冷气带',1.6);
  }
  if (dashing && !p.dash && has('nitro')) {
    ring(p.x,p.y,130,'#92dfff',.35);
    for (const e of g.mobs) if (dist(e,p)<=130+e.r) chill(e);
  }
  if (dashing && !p.dash && has('bolt')) {
    ring(p.x,p.y,134,'#4ffbff',.32);
    burst(p.x,p.y,0,28,['#5ceeff','#fffcda'],1.35,Math.PI);
    g.shots=g.shots.filter(s=>dist(s,p)>134);
    for (const e of g.mobs) if (!e.entry && e.hp>0 && dist(e,p)<134+e.r)
      damage(e,130+p.stats.element*3,angle(p,e),650,true);
    sound.fx('rail');
  }
  if (touchInput.active) {
    if (touchInput.aiming) {
      const radius=p.gun===3?100+touchInput.aimMag*(reach(3)-100):320;
      aim.x=clamp(p.x+Math.cos(touchInput.aimAngle)*radius,0,mapW);
      aim.y=clamp(p.y+Math.sin(touchInput.aimAngle)*radius,0,mapH);
    } else if (touchInput.firing) {
      let best=null, bestD=Infinity;
      for (const e of g.mobs) {
        if (e.entry || e.hp<=0) continue;
        const d=dist(p,e);
        if (d<bestD) { bestD=d; best=e; }
      }
      if (best) { aim.x=best.x; aim.y=best.y; }
      else { aim.x=clamp(p.x+Math.cos(p.a)*300,0,mapW); aim.y=clamp(p.y+Math.sin(p.a)*300,0,mapH); }
    } else if (x || y) {
      const ma=Math.atan2(y,x);
      aim.x=clamp(p.x+Math.cos(ma)*280,0,mapW);
      aim.y=clamp(p.y+Math.sin(ma)*280,0,mapH);
    }
  }
  p.a=angle(p,aim);
  if ((aim.held || aim.click || touchInput.firing) && !p.cool && !p.reload && !p.dash && !g.finish && !g.clear) fire();
  aim.click=false;
  if (g.finish) return;
  g.kits=g.kits.filter(m=>{
    if (p.hp>=maxHP() || dist(p,m)>37) return true;
    pop(p.x,p.y-46,'+'+Math.min(maxHP()-p.hp,30),'#66ffc2',23);
    p.hp=Math.min(maxHP(),p.hp+30);
    sound.fx('med'); ring(p.x,p.y,59,'#36ffba'); return false;
  });
}

function sawPositions() {
  const dx=Math.cos(g.time*4.8)*87,dy=Math.sin(g.time*4.8)*87;
  return [{x:g.p.x+dx,y:g.p.y+dy},{x:g.p.x-dx,y:g.p.y-dy}];
}
function updateTurret(dt) {
  const t=g.turret;
  if (!t || (t.cool-=dt)>0) return;
  let best=null, range=reach(6);
  for (const e of g.mobs) {
    if (e.entry || e.hp<=0) continue;
    const d=dist(t,e);
    if (d>=range || g.props.some(b=>intersect(t,b,angle(t,e))<d-e.r)) continue;
    best=e; range=d;
  }
  if (!best) return;
  t.a=angle(t,best); t.cool=shotGap(6);
  g.lines.push({x:t.x,y:t.y,tx:best.x,ty:best.y,life:.072,turret:true});
  damage(best,gunDamage(6),t.a,52);
  sound.fx('turret');
}
function updateWeapons(dt) {
  updateTurret(dt);
  g.grenades=g.grenades.filter(s=>{
    const travel=Math.min(s.left,dt*820);
    s.left-=travel; s.x+=s.dx*travel; s.y+=s.dy*travel;
    if (s.left>0 && ![...g.props,...g.mobs].some(e=>!e.entry && e.hp>0 && dist(s,e)<e.r+5)) return true;
    explosion(s.x,s.y,false,true);
    return false;
  });
  if (has('saw')) for (const blade of sawPositions()) {
    for (const e of g.mobs) {
      if (e.entry || e.hp<=0 || e.sawUntil>g.time || dist(e,blade)>e.r+18) continue;
      e.sawUntil=g.time+.33;
      damage(e,75,angle(g.p,e),202); sound.fx('hit');
    }
  }
}

function volley(e,count,arc,speed,color,damage) {
  damage+=Math.round(roundIndex()*.7);
  speed*=1+roundIndex()*.013;
  for (let i=0;i<count;i++) {
    const a=e.a+(i-(count-1)/2)*arc;
    g.shots.push({x:e.x,y:e.y,dx:Math.cos(a)*speed,dy:Math.sin(a)*speed,a,color,damage,r:e.boss?8:6});
  }
  sound.fx('spit');
}
function detonate(e) {
  explosion(e.x,e.y,true);
  if (roundIndex()<14 || g.finish) return;
  e.a=0;
  const count=roundIndex()>=25?6:4;
  volley(e,count,TAU/count,155,'#ff6f98',6);
}
function windup(e,move,duration,second=false) {
  e.second=second;
  e.move=move; e.wind=duration; e.duration=duration; e.a=angle(e,g.p);
  e.face=Math.cos(e.a)<0?-1:1;
  if (move==='charge') e.vx=e.vy=0;
  if (move==='charge') sound.fx('warn');
  if (move==='call') sound.fx('roar');
  if (move==='summon') sound.fx('summon');
}
function canWind(e,move) {
  const cap=move==='crystal'?2:g.stage===researchLab?3:2;
  let count=0;
  for (const other of g.mobs) {
    if (other!==e && other.hp>0 && ordinary(other) && other.move===move && other.wind && ++count>=cap) return false;
  }
  return true;
}
function chargeSpeed(e) {
  if (e.kind===10) return 760;
  if (e.kind===9) return e.rage?1100:880;
  if (e.kind===8) return 820;
  return e.kind===7 ? (e.rage?905:768) : 590+roundIndex()*11;
}
function chargeTime(e) {
  if (e.kind===8 || e.kind===9) {
    const dx=Math.cos(e.a),dy=Math.sin(e.a);
    const x=dx>0?pierEdge.right-e.r:pierEdge.left+e.r;
    const y=dy>0?pierEdge.bottom-e.r:pierEdge.top+e.r;
    return Math.max(.001,Math.min(dx?(x-e.x)/dx:Infinity,dy?(y-e.y)/dy:Infinity)/chargeSpeed(e));
  }
  return e.kind===7?.61:e.kind===10?.39:.49;
}
function impact(e) {
  e.stun=e.boss?.54:e.kind===8?1.2:.8;
  kick(e.boss?8:4); ring(e.x,e.y,e.r*1.9,'#ffcc8a');
  const n=roundIndex();
  if (e.kind===1 && n>=23) {
    e.vx=-Math.sin(e.a)*e.side*1360; e.vy=Math.cos(e.a)*e.side*1360;
  }
  if (e.kind===6) {
    const fan=n>=27 && e.action++%2===1;
    if (fan) { e.a=angle(e,g.p); volley(e,7,.21,213,'#ffcd37',11); }
    else {
      volley(e,10,TAU/10,213,'#ffcd37',11);
      if (n>=17) {
        const offset=e.a+Math.PI/10;
        e.stun=0; windup(e,'offset',.65,true); e.a=offset;
      }
    }
    return;
  }
  if (!e.second && ((e.kind===10 && n>=10) || (e.kind===3 && n>=18 && ++e.action%2===0) ||
      (e.kind===8 && n>=26 && ++e.action%3===0)) && canWind(e,'charge')) {
    e.stun=0; windup(e,'charge',.55,true);
    return;
  }
  if (!e.second && ((e.kind===3 && n>=7) || (e.kind===8 && n>=14))) {
    e.stun=0; windup(e,'spikes',.55,true);
    return;
  }
  if (e.kind!==9) return;
  const steel=e.y+e.r>=pierEdge.bottom-.1 && fanX.some(x=>Math.abs(x-e.x)<=steelRadius);
  if (steel && e.armor) {
    e.armor=false; e.stun=3;
    kick(14,.075); sound.fx('shatter');
    burst(e.x,e.y,0,68,['#41e7ff','#7eb6fd','#ffffff'],1.7,Math.PI);
    message('冰甲破碎','眩晕 3 秒  /  集中火力！',1.5);
  }
  if (e.rage) {
    e.a=angle(e,g.p);
    volley(e,9,.25,305,'#65edff',13);
  }
  e.cool=e.stun+1.2;
}
function execute(e) {
  const n=roundIndex();
  switch(e.move) {
    case 'charge':
      if (e.kind===9) { sound.fx('knock'); kick(6); }
      e.rush=chargeTime(e);
      sound.fx('dash'); break;
    case 'burst':
      e.hp=0; detonate(e); break;
    case 'offset':
      volley(e,10,TAU/10,213,'#ffcd37',11); e.stun=.8; break;
    case 'spikes':
      volley(e,3,.4,185,e.kind===8?'#65edff':'#ff8d37',7);
      e.stun=e.kind===8?1.2:.8; break;
    case 'crystal':
      volley(e,1,0,185,'#b892ff',11);
      Object.assign(g.shots.at(-1),{r:12,split:.8}); break;
    case 'jam':
      if (!g.pads.some(jammed) && e.pad.ready<=g.time && dist(e,e.pad)<140) {
        e.pad.jammer=e; e.pad.jamUntil=g.time+5; sound.fx('jam');
        e.jamReady=g.time+13;
      }
      break;
    case 'pulse':
      volley(e,3,.32,145,'#ff77e8',8); break;
    case 'summon': {
      const room=12-g.mobs.filter(m=>!m.boss && m.hp>0).length;
      if (room>0) enterGroup((e.rage?[12,0,1,10,0]:[0,1,10,0]).slice(0,room));
      sound.fx('horn'); break;
    }
    case 'resound':
      volley(e,16,TAU/16,182,'#ffa52f',10);
      if (e.rage) {
        const offset=e.a+Math.PI/16;
        windup(e,'echo',.7,true); e.a=offset; return;
      }
      break;
    case 'echo':
      volley(e,16,TAU/16,182,'#ff6d37',10); break;
    case 'sonic':
      volley(e,7,.21,260,'#ff7a49',12); break;
    case 'acid':
      if (n>=24 && e.action++%2===1) {
        volley(e,1,0,277,'#caff30',10); windup(e,'spitAgain',.5,true); return;
      }
      volley(e,n>=12?5:n>=5?3:1,.18,215,'#adff32',10); break;
    case 'spitAgain':
      volley(e,1,0,277,'#caff30',10); break;
    case 'slam':
      ring(e.x,e.y,128,'#ff8631');
      if (dist(e,g.p)<128) hurt(e.dmg,angle(e,g.p));
      if (roundIndex()>=16) volley(e,6,TAU/6,165,'#ffad41',7);
      if (n>=24 && !e.second && ++e.action%3===0) { windup(e,'slam',.65,true); return; }
      break;
    case 'call':
      enterGroup(e.rage?'012':'01'); ring(e.x,e.y,180,'#ff344d',.45); break;
    case 'rage':
      enterGroup('34'); ring(e.x,e.y,175,'#ff344d',.45); break;
    case 'fan':
      volley(e,e.rage?9:6,.19,e.rage?324:285,'#ff365a',13); break;
    case 'nova': {
      const n=e.rage?19:14;
      volley(e,n,TAU/n,e.rage?235:196,'#ff5437',13);
      ring(e.x,e.y,130,'#ff743c'); break;
    }
  }
  e.cool=e.kind===13?(e.rage?1.1:1.5):e.kind===7?(e.rage?.66:1.05):(e.kind===2?2.4:2.8)/(1+n*.025);
  if (e.second) e.cool=Math.max(e.cool,1.6);
}
function enemy(e,dt) {
  if (e.entry>0) {
    e.entry=Math.max(0,e.entry-dt);
    if (!e.entry) {
      burst(e.x,e.y,0,14,['#aafaed','#3098c9','#2cdeff'],.76,Math.PI);
      ring(e.x,e.y,e.r*1.7,'#6dfbff');
    }
    return;
  }
  const p=g.p, kind=e.kind, boss=e.boss;
  if (g.fans && !boss && e.y>=fanY && fanX.some((x,i)=>i<g.fans && Math.abs(x-e.x)<=laneRadius)) chill(e,true);
  if (e.frost>0) {
    e.frost=Math.max(0,e.frost-dt);
    if (kind!==6) { e.flash=Math.max(0,e.flash-dt); return; }
    dt*=.5;
  }
  const lure=g.pads && !boss && sonarTarget(e);
  if (kind===6 && e.sonicUntil>g.time) dt*=.6;
  e.age+=dt; e.cool-=dt;
  e.flash=Math.max(0,e.flash-dt);
  e.stun=Math.max(0,e.stun-dt);
  if (!(e.wind && e.move==='charge')) {
    e.x+=e.vx*dt; e.y+=e.vy*dt;
  }
  const drag=Math.exp(-(e.air?6:14)*dt);
  e.vx*=drag; e.vy*=drag;
  if (e.air) e.air=Math.max(0,e.air-dt);
  const d=dist(e,p), a=angle(e,p);
  if (kind===13 && !e.rage && e.hp<=e.max*.5) {
    e.rage=true;
    sound.fx('roar'); kick(6); dropMed(mapW/2,mapH/2+105);
  }
  if (!e.rush && !e.wind && !e.stun && Math.abs(p.x-e.x)>6) e.face=Math.sign(p.x-e.x);
  if (kind===7 && !e.rage && e.hp<=e.max*.5) {
    e.rage=true; e.rush=0; e.stun=0;
    windup(e,'rage',.95); message('狂暴','海狗王   /   冲刺躲避弹幕',1.25);
    sound.fx('roar'); kick(6); dropMed(mapW/2,mapH/2+105);
  }
  if (e.wind) {
    if (kind===9 && e.wind>.5 && e.wind-dt<=.5) {
      e.a=a; e.face=Math.cos(a)<0?-1:1;
      sound.fx('knock'); kick(4);
    }
    e.wind=Math.max(0,e.wind-dt);
    if (!e.wind) execute(e);
    if (e.hp<=0) return;
  } else if (e.rush) {
    const step=chargeSpeed(e)*Math.min(e.rush,dt);
    e.x+=Math.cos(e.a)*step; e.y+=Math.sin(e.a)*step;
    e.rush=Math.max(0,e.rush-dt);
    burst(e.x,e.y,e.a+Math.PI,2,['#ffdf99','#ff5837'],.64);
    if (e.x<pierEdge.left+e.r || e.x>pierEdge.right-e.r || e.y<pierEdge.top+e.r || e.y>pierEdge.bottom-e.r) e.rush=0;
    for (const box of g.props) if (box.hp>0 && dist(e,box)<e.r+box.r) damage(box,100,e.a,0);
    if (!e.rush) impact(e);
  } else if (!e.stun) {
    const n=roundIndex();
    let target=lure;
    if (!target && kind===12 && !(e.jamReady>g.time) && !g.pads.some(jammed)) {
      for (const pad of g.pads) if (pad.ready<=g.time && (!target || dist(e,pad)<dist(e,target))) target=pad;
      if (target && dist(e,target)<101) {
        e.pad=target; windup(e,'jam',1.5);
      }
    }
    if (!target && kind===4 && d<84) windup(e,'burst',.65);
    else if (!target && e.cool<=0) {
      if (kind===2 && d<490) windup(e,'acid',.62);
      else if (kind===5 && d<132 && n>=8) windup(e,'slam',.75);
      else if (kind===1 && d<250 && n>=10 && canWind(e,'charge')) windup(e,'charge',.62);
      else if ((kind===3 || kind===6) && d<440 && (kind===6 || canWind(e,'charge'))) windup(e,'charge',.64);
      else if (kind===8 && canWind(e,'charge')) windup(e,'charge',.7);
      else if (kind===10 && d<305 && canWind(e,'charge')) windup(e,'charge',.7);
      else if (kind===11 && d<630 && canWind(e,'crystal')) windup(e,'crystal',.9);
      else if (kind===12 && d<540) windup(e,'pulse',.8);
      else if (kind===9) {
        windup(e,'charge',1); sound.fx('knock'); kick(3);
      } else if (kind===13) {
        const move=['summon','sonic','resound','sonic'][e.action++%4];
        windup(e,move,move==='summon'?(e.rage?3:3.5):move==='resound'?.9:.8);
      } else if (kind===7) {
        const move=['charge','fan','nova','charge','call','fan','nova'][e.action++%7];
        windup(e,move,move==='charge'?(e.rage?.65:.77):.6);
      }
    }
    let speed=e.speed*(1+Math.sin(e.age*11)*.18);
    if (!target && (kind===2 || kind===11) && d<342) speed=d<233?-speed*.6:0;
    if (e.rage) speed*=1.34;
    if (e.wind || (target && dist(e,target)<15)) speed=0;
    let dir=target?angle(e,target):a;
    if (!target) {
      if (kind===1) dir+=Math.sin(e.age*10)*.67;
      if (kind===10 && d>260) dir+=e.side*.93;
      if (kind===0 && d>135 && (n>=22 || (n>=7 && e.side>0))) dir+=(n>=22?e.side:Math.sign(Math.sin(e.age)))*.61;
    }
    e.x+=Math.cos(dir)*speed*dt; e.y+=Math.sin(dir)*speed*dt;
  }
  if (!e.rush && !(e.wind && e.move==='charge')) {
    for (const other of g.mobs) {
      if (other!==e && !other.entry && other.hp>0) repel(e,other,boss?.02:.34);
    }
    for (const box of g.props) {
      if (box.hp>0 && repel(e,box,1)) {
        box.hp-=dt*(boss?480:105);
        if (box.hp<=0) damage(box,1,a,0);
      }
    }
  }
  confine(e);
  if (dist(e,p)<e.r+p.r && kind!==4 && !e.stun && !e.wind) {
    hurt(e.dmg,a);
    if (!p.dash && !e.rush) repel(e,p,.4);
  }
}
function updateBits(dt) {
  for (const b of g.bits) {
    b.x+=b.vx*dt; b.y+=b.vy*dt;
    if (b.fire) continue;
    b.z+=b.vz*dt; b.vz-=dt*960;
    const drag=Math.exp(-(b.chunk?2:4.4)*dt); b.vx*=drag; b.vy*=drag;
    if (b.z<=0) {
      if (b.shell) casing(b.x,b.y);
      if (b.chunk) stain(b.x,b.y,Math.atan2(b.vy,b.vx),b.size*.052);
      b.life=0;
    }
  }
  for (const list of ['bits','lines','texts','effects']) {
    g[list]=g[list].filter(f=>(f.life-=dt)>0);
  }
}
function finishBattle() {
  if (!g.p.hp) showStatus('lost');
  else if (g.p.pending) offerLevel();
  else if (!g.finish) { advanceWave(); openCamp(); }
  else if (g.stage===dock) { saveChapter('cold'); showStatus('cleared'); }
  else if (g.stage===coldStore) { saveChapter('lab'); showStory('manifest'); }
  else showStory('signalLost');
}
function update(dt) {
  for (const key of ['hurt','light','bannerTime','chain','leech','levelFlash','coinFlash']) g[key]=Math.max(0,g[key]-dt);
  g.shake*=Math.exp(-15*dt);
  updateBits(dt);
  if (g.finish) {
    g.finish-=dt;
    if (g.finish<=0) { g.finish=-1; finishBattle(); }
    return;
  }
  if (!g.chain) g.combo=0;
  g.time+=dt;
  nextWave(dt);
  if (mode!=='play') return;
  for (const prop of g.props) prop.flash=Math.max(0,prop.flash-dt);
  player(dt);
  if (!g.finish) updateWeapons(dt);
  for (const e of g.mobs) if (e.hp>0 && !g.finish) enemy(e,dt);
  const shards=[];
  g.shots=g.shots.filter(s=>{
    s.x+=s.dx*dt; s.y+=s.dy*dt;
    if (s.x<64 || s.y<60 || s.x>mapW-64 || s.y>mapH-70) return false;
    if (dist(s,g.p)<s.r+g.p.r) {
      hurt(s.damage,s.a);
      burst(s.x,s.y,s.a,8,[s.color]); return false;
    }
    for (const b of g.props) if (b.hp>0 && dist(s,b)<s.r+b.r) {
      damage(b,30,s.a,0); return false;
    }
    if (s.split && (s.split-=dt)<=0) {
      const count=g.stage===researchLab?5:3;
      const speed=Math.hypot(s.dx,s.dy);
      for (let i=0;i<count;i++) {
        const a=s.a+(i/(count-1)-.5)*70*Math.PI/180;
        shards.push({x:s.x,y:s.y,a,r:6,dx:Math.cos(a)*speed,dy:Math.sin(a)*speed,color:s.color,damage:s.damage});
      }
      sound.fx('crystal'); return false;
    }
    return true;
  });
  g.shots.push(...shards);
  g.props=g.props.filter(b=>b.hp>0);
  g.mobs=g.mobs.filter(e=>e.hp>0);
}
