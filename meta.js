// V0.9.0 Meta-progression, Archive, Alert Levels, Endless, Boss Rush & Daily Seed.
const SAVE_KEY='blood-tide-save';
const TALENT_DEFS={
  fund:{name:'启动资金',max:5,costs:[20,40,70,110,160],desc:lv=>lv?'开局携带 +'+lv*15+' 金币':'每级开局多带 15 金币'},
  blood:{name:'应急血袋',max:5,costs:[25,50,85,130,180],desc:lv=>lv?'初始生命 +'+lv*5:'每级初始生命上限 +5'},
  shelf:{name:'货架权限',max:2,costs:[60,140],desc:lv=>lv>=2?'首刷免费且商店刷新费用 −25%':lv?'商店刷新费用 −25%':'Lv.1 刷新减价 25%，Lv.2 首刷免费'},
  defib:{name:'急救除颤',max:1,costs:[220],desc:lv=>lv?'每幕限 1 次濒死清屏并以 50% 生命复活':'每幕 1 次濒死复活'},
  sample:{name:'样本提取',max:5,costs:[30,55,90,135,190],desc:lv=>lv?'局外铜牌结算 +'+lv*8+'%':'每级铜牌收益 +8%'}
};
const HERO_UNLOCKS={
  zhuang:{cost:120,free:'近战击杀 150 只',hint:'累计近战击杀 150 只海狗，或消耗 120 铜牌解密'},
  zhou:{cost:150,free:'通关或 40 连杀',hint:'通关任意录像带或单局 40 连杀，或消耗 150 铜牌解密'}
};
const ALERT_DESCS=[
  '警戒 0 · 标准赤潮',
  '警戒 1 · 敌血 +15% · 移速 +8%',
  '警戒 2 · 提前变招 · 商店刷新递增 +7',
  '警戒 3 · 首领 60% 狂暴并召金刺护卫',
  '警戒 4 · 医疗包回血降至 20',
  '警戒 5 · 蓄力预警缩短 15%（极危红带）'
];
const DAILY_MODS=[
  {pos:'全武器暴击率 +20%',neg:'初始生命 −15',apply(g){ g.p.stats.crit+=20; g.p.hp=Math.max(20,g.p.hp-15); g.dailyHpMod=-15; }},
  {pos:'开局多带 120 金币',neg:'商店刷新递增翻倍',apply(g){ g.p.coins+=120; g.dailyRollDouble=true; }},
  {pos:'移速 +18% · 冲刺冷却 −20%',neg:'敌人血量 +20%',apply(g){ g.p.stats.speed+=18; g.dailyDash=.8; g.dailyHpScale=1.2; }},
  {pos:'元素与工程伤害 +16',neg:'医疗包回复减半',apply(g){ g.p.stats.element+=16; g.p.stats.engineering+=16; g.dailyHalfMed=true; }},
  {pos:'击杀金币 +30%',neg:'开局即进入警戒 2 变招',apply(g){ g.dailyGold=1.3; g.dailyAlertFloor=2; }}
];
const LORE_FILES={
  0:'[档案 00-灰背] 1991.07.14 赤湾检疫站记录：首批搁浅灰背体内检出高活性抗病毒抗体，呈强烈趋光与嗜血性。',
  6:'[档案 06-金刺] 实验编号 S-06：声频诱导下的高阶个体，背部角质硬化，能协调周边群体包抄。',
  7:'[档案 07-海狗王] 07 号码头值班日志：凌晨 00:42，一头体型异常的雄海狗撞碎了三号防波堤护栏。',
  9:'[档案 09-叩门者] AB-091 货箱清单附注：三号冷库封存体，低温反而使其表皮结出高强度防弹冰甲。',
  12:'[档案 12-噪鳍] 北岸声学室笔记：次生变异体可发射反向干扰波，使港口声呐台短暂失灵 5 秒。',
  13:'[档案 13-领鸣者] 第 127 号实验体：完成声频适应，以汽笛频率指挥整群上岸。铜牌编号 127。',
  14:'[档案 14-装卸长] 货运站残页：那东西掀翻了 4 号吊臂，连 12 吨集装箱都挡不住它的铁链。',
  15:'[绝密 000-母体] 无名渔船航海日志末页：它不是被捕获的——是它沿着声呐缆线自己游进赤湾的。'
};

function defaultSave() {
  return {
    v:1, medals:0, rawMode:false, alert:0, maxAlert:0,
    unlocks:{heroes:['chen','lin','sheng']},
    talents:{fund:0,blood:0,shelf:0,defib:0,sample:0},
    kills:{}, meleeKills:0,
    records:{}, bestEndless:0, bestRush:0, daily:{}
  };
}
function loadSave() {
  const base=defaultSave();
  const count=value=>Number.isSafeInteger(value) && value>=0?value:0;
  try {
    const raw=typeof localStorage!=='undefined' && localStorage.getItem(SAVE_KEY);
    if (!raw) return base;
    const parsed=JSON.parse(raw);
    if (!parsed || typeof parsed!=='object') return base;
    base.medals=count(parsed.medals);
    base.rawMode=parsed.rawMode===true;
    base.maxAlert=Math.min(count(parsed.maxAlert),5);
    base.alert=Math.min(count(parsed.alert),base.maxAlert);
    base.meleeKills=count(parsed.meleeKills);
    base.bestEndless=count(parsed.bestEndless);
    base.bestRush=count(parsed.bestRush);
    if (Array.isArray(parsed.unlocks?.heroes)) {
      for (const hero of Object.keys(HERO_UNLOCKS)) {
        if (parsed.unlocks.heroes.includes(hero)) base.unlocks.heroes.push(hero);
      }
    }
    if (parsed.talents && typeof parsed.talents==='object') {
      for (const k of Object.keys(TALENT_DEFS)) {
        base.talents[k]=Math.min(count(parsed.talents[k]),TALENT_DEFS[k].max);
      }
    }
    for (const k of breeds.keys()) if (count(parsed.kills?.[k])) base.kills[k]=parsed.kills[k];
    const badge=n=>Number.isInteger(n)?clamp(n,-1,5):-1;
    for (const hero of Object.keys(characters)) {
      const rec=parsed.records?.[hero];
      if (!Array.isArray(rec?.endings)) continue;
      const endings=['lab','dock','ship'].filter(id=>rec.endings.includes(id));
      base.records[hero]={endings,maxAlert:badge(rec.maxAlert),rawBest:badge(rec.rawBest)};
    }
    for (const [date,rec] of Object.entries(parsed.daily||{})) {
      if (/^\d{8}$/.test(date) && rec && Object.hasOwn(characters,rec.hero))
        base.daily[date]={hero:rec.hero,score:count(rec.score),won:rec.won===true};
    }
  } catch {}
  return base;
}
let metaSave=loadSave();
function persistSave() {
  try {
    if (typeof localStorage!=='undefined') localStorage.setItem(SAVE_KEY,JSON.stringify(metaSave));
  } catch {}
}
function resetMetaSave(fresh=defaultSave()) {
  metaSave=fresh;
  persistSave();
}
function heroUnlocked(hero) {
  return ['chen','lin','sheng'].includes(hero) || metaSave.unlocks.heroes.includes(hero);
}
function unlockHero(hero,free=false) {
  if (heroUnlocked(hero)) return false;
  const info=HERO_UNLOCKS[hero];
  if (!info) return false;
  if (!free) {
    if (metaSave.medals<info.cost) return false;
    metaSave.medals-=info.cost;
  }
  metaSave.unlocks.heroes.push(hero);
  persistSave();
  return true;
}
function upgradeTalent(key) {
  const def=TALENT_DEFS[key];
  if (!def) return false;
  const lv=metaSave.talents[key]||0;
  if (lv>=def.max) return false;
  const cost=def.costs[lv];
  if (metaSave.medals<cost) return false;
  metaSave.medals-=cost;
  metaSave.talents[key]=lv+1;
  persistSave();
  return true;
}
function toggleRawMode(val) {
  metaSave.rawMode=val===undefined?!metaSave.rawMode:!!val;
  persistSave();
  return metaSave.rawMode;
}
function setAlertLevel(lv) {
  metaSave.alert=clamp(Number(lv)||0,0,metaSave.maxAlert);
  persistSave();
  return metaSave.alert;
}
function activeTalent(key) {
  if (!g || g.rawMode || g.daily) return 0;
  return metaSave.talents[key]||0;
}
function currentAlert() {
  if (!g) return metaSave.alert;
  return Math.max(g.alert||0,g.dailyAlertFloor||0);
}
function milestoneTiers(kind) {
  if ([7,9,13,14,15].includes(kind)) return [1,3,8];
  if (kind===6) return [5,20,50];
  return [20,80,200];
}
function recordBestiaryKill(kind,isMelee) {
  const before=metaSave.kills[kind]||0;
  const after=before+1;
  metaSave.kills[kind]=after;
  if (isMelee) {
    metaSave.meleeKills=(metaSave.meleeKills||0)+1;
    if (metaSave.meleeKills>=150) unlockHero('zhuang',true);
  }
  const tiers=milestoneTiers(kind);
  const bonuses=[15,25,40];
  let bonus=0;
  tiers.forEach((goal,i)=>{ if (before<goal && after>=goal) bonus+=bonuses[i]; });
  if (bonus) {
    metaSave.medals+=bonus;
    if (g) g.milestoneMedals=(g.milestoneMedals||0)+bonus;
    persistSave();
  }
}
function settleRunMeta(won,reachedWave=g?.endlessWave) {
  if (!g || g.metaSettled) return g?.lastReward||{medals:0,unlocks:[]};
  g.metaSettled=true;
  const unlocks=[...(g.bankedUnlocks||[])];
  if (g.maxCombo>=40 && !heroUnlocked('zhou')) {
    if (unlockHero('zhou',true)) unlocks.push('周记者');
  }
  const wavesDone=g.endless?18+reachedWave-1:g.rush?g.bossKills:roundIndex()+Number(won);
  const bossesDone=g.bossKills||0;
  const alertMult=1+currentAlert()*.25;
  const sampleMult=1+activeTalent('sample')*.08;
  const extra=g.bonusMedals||0;
  const total=Math.max(3,Math.round((wavesDone*3+bossesDone*35)*alertMult*sampleMult))+extra;
  const earned=Math.max(0,total-g.paidMedals);
  g.paidMedals+=earned;
  // 回滚本幕装备和战绩时，已经发到档案室的铜牌不回滚。
  if (checkpoint) {
    checkpoint.paidMedals=g.paidMedals;
    checkpoint.milestoneMedals=0;
  }
  metaSave.medals+=earned;
  if (g.endless && reachedWave>metaSave.bestEndless) metaSave.bestEndless=reachedWave;
  if (g.rush && g.score>metaSave.bestRush) metaSave.bestRush=g.score;
  if (g.daily) {
    const prev=metaSave.daily[g.daily.date];
    if (!prev || g.score>prev.score) {
      metaSave.daily[g.daily.date]={score:g.score,won:!!won,hero:g.route.hero};
    }
  }
  if (won && g.route && !g.rush) {
    if (!heroUnlocked('zhou') && unlockHero('zhou',true)) unlocks.push('周记者');
    const hero=g.route.hero;
    const rec=metaSave.records[hero]||(metaSave.records[hero]={endings:[],maxAlert:-1,rawBest:-1});
    const ending=g.stage===ship?'ship':g.stage===researchLab?'lab':'dock';
    if (!rec.endings.includes(ending)) rec.endings.push(ending);
    // Badges follow the level the player chose, not a daily modifier that borrows its rules.
    const al=g.alert||0;
    if (al>rec.maxAlert) rec.maxAlert=al;
    if (g.rawMode && al>rec.rawBest) rec.rawBest=al;
    if (!g.daily && al>=metaSave.maxAlert && metaSave.maxAlert<5) {
      metaSave.maxAlert++;
      unlocks.push('警戒 '+metaSave.maxAlert);
    }
  }
  persistSave();
  g.lastReward={medals:earned+(g.banked||0),milestone:g.milestoneMedals||0,unlocks};
  return g.lastReward;
}

// Save the next wave once, even if upgrades keep the cleared wave on screen.
function bankEndless() {
  if (!g?.endless || g.metaSettled || g.bankedWave===g.endlessWave) return;
  const reward=settleRunMeta(false,g.endlessWave+1);
  g.bankedWave=g.endlessWave;
  g.banked=reward.medals; g.bankedUnlocks=reward.unlocks;
  g.metaSettled=false;
  if (typeof recordBest==='function') recordBest();
}

// Endless runs only end on death, so leaving one early has to bank its progress.
function settleQuit() {
  if (g?.endless && !g.metaSettled) settleRunMeta(false);
  else if (g) persistSave();
}

// Deterministic PRNG for Daily Seeded Challenge.
function mulberry32(seed) {
  let a=seed>>>0;
  return function() {
    a|=0; a=a+0x6D2B79F5|0;
    let t=Math.imul(a^a>>>15,1|a);
    t=t+Math.imul(t^t>>>7,61|t)^t;
    return ((t^t>>>14)>>>0)/4294967296;
  };
}
function todayKey(d=new Date()) {
  return ''+d.getFullYear()+pad(d.getMonth()+1)+pad(d.getDate());
}
function dailyConfig(dateKey=todayKey()) {
  const seed=Number(dateKey)||20261222;
  const prng=mulberry32(seed*2654435761>>>0);
  const heroList=Object.keys(characters);
  const hero=heroList[Math.floor(prng()*heroList.length)];
  const modIndex=Math.floor(prng()*DAILY_MODS.length);
  return {date:dateKey,seed,hero,modIndex};
}
function dailyReport() {
  const mod=DAILY_MODS[g.daily.modIndex];
  return '[血潮 VHS 每日挑战 '+g.daily.date+'] 角色:'+characters[g.route.hero].name+' | 词条:'+mod.pos+' / '+mod.neg+' | 得分:'+g.score+' | 击杀:'+g.kills;
}
