const surf=$('#surf').getContext('2d');
const motes=Array.from({length:69},()=>[fxRand(0,W),fxRand(0,H),fxRand(.4,1.5)]);
let prev=0, tapeTime=0, best=0;
try { best=Number(localStorage.getItem('blood-tide-best'))||0; } catch {}
const settings=$('#settings'), shakeInput=$('#shake');
const touchMode=$('#touchMode'), autoFire=$('#autoFire');
try {
  const saved=JSON.parse(localStorage.getItem('blood-tide-controls'));
  if (['hybrid','manual','single'].includes(saved?.touch)) touchMode.value=saved.touch;
  autoFire.checked=saved?.autoFire===true;
} catch {}
function applyControls() {
  controls.touch=touchMode.value;
  controls.autoFire=autoFire.checked;
  $('#aimZone').hidden=controls.touch==='single';
  $('#touchDeck').classList.toggle('single',controls.touch==='single');
}
applyControls();
touchMode.onchange=autoFire.onchange=()=>{
  release(); applyControls();
  try { localStorage.setItem('blood-tide-controls',JSON.stringify(controls)); } catch {}
};
try { shakeInput.value=localStorage.getItem('blood-tide-shake')??'25'; } catch {}
function readShake() {
  $('#strength').textContent=shakeInput.value+'%';
  return shakeInput.valueAsNumber/100;
}
let shakeScale=readShake();
shakeInput.oninput=()=>{
  shakeScale=readShake();
  try { localStorage.setItem('blood-tide-shake',shakeInput.value); } catch {}
};
document.addEventListener('pointerdown',e=>{
  if (!settings.contains(e.target)) settings.open=false;
});
let artLoaded=0, artTotal=1;
function showBest() {
  const parts=[];
  if (artLoaded<artTotal) parts.push('载入素材 '+artLoaded+' / '+artTotal);
  if (best) parts.push('最高分 '+String(best).padStart(7,'0'));
  if (typeof metaSave!=='undefined') {
    parts.push('127号铜牌 '+metaSave.medals);
    if (metaSave.maxAlert>0) parts.push('最高警戒 '+metaSave.maxAlert);
    if (metaSave.bestEndless>0) parts.push('无尽第 '+(18+metaSave.bestEndless)+' 波');
  }
  $('#best').replaceChildren(...parts.map(text=>{
    const chip=document.createElement('span');
    chip.textContent=text; return chip;
  }));
}
function titleScreen(dt) {
  tapeTime+=dt;
  const t=tapeTime;
  const time=pad(Math.floor(t/3600))+':'+pad(Math.floor(t/60)%60)+':'+pad(Math.floor(t)%60);
  if ($('#tape').textContent!==time) $('#tape').textContent=time;
  surf.clearRect(0,0,W,H);
  for(const [x,y,k] of motes) {
    const sx=(x+k*t*9)%W, sy=H-(y+k*t*24)%H;
    surf.globalAlpha=.36+.33*Math.sin(x+t*2);
    surf.fillStyle=sx>750 && sy>445?'#94ffff':'#ffcb5c';
    surf.fillRect(Math.floor(sx),Math.floor(sy),k*2,k*2);
  }
  surf.globalAlpha=1;
  for(const [x,y,r,hue] of [[907,147,30,'255,0,8'],[608,397,18,'255,183,80']]) {
    const l=surf.createRadialGradient(x,y,0,x,y,r);
    l.addColorStop(0,'rgba('+hue+','+(.4+Math.sin(t*3)*.3)+')');
    l.addColorStop(1,'rgba('+hue+',0)');
    surf.fillStyle=l; surf.fillRect(x-r,y-r,r*2,r*2);
  }
}
const touchControls=$('#touchControls'), touchWeapons=$('#touchWeapons');
const btnDash=$('#btnDash'), dashLabel=$('#dashLabel');
const btnReload=$('#btnReload'), reloadLabel=$('#reloadLabel');
const btnSwap=$('#btnSwap'), swapLabel=$('#swapLabel');
let touchArmoryKey='', lastDashText='', lastReloadText='';
const resetJoysticks=[];

function isRotated() {
  return document.body.classList.contains('force-landscape');
}
function isLandscapeView() {
  return window.innerWidth>window.innerHeight || isRotated();
}
function syncRotateButtons() {
  const physicalPortrait=window.innerWidth<=window.innerHeight;
  if (!physicalPortrait && isRotated()) document.body.classList.remove('force-landscape');
  const active=isRotated();
  for (const btn of [$('#rotate'),$('#touchRotate')]) {
    if (!btn) continue;
    btn.hidden=!physicalPortrait;
    const tip=active?'切回竖屏':'切换横屏';
    btn.title=tip; btn.setAttribute('aria-label',tip);
  }
}
async function toggleLandscape() {
  sound.unlock();
  resetJoysticks.forEach(fn=>fn());
  if (isRotated()) {
    document.body.classList.remove('force-landscape');
    try { screen.orientation?.unlock?.(); } catch {}
    try {
      if (document.fullscreenElement || document.webkitFullscreenElement) {
        await (document.exitFullscreen?.() || document.webkitExitFullscreen?.());
      }
    } catch {}
    syncRotateButtons();
    sound.fx('click');
    return;
  }
  if (window.innerWidth>window.innerHeight) return;
  let locked=false;
  try {
    if (canFullscreen && !document.fullscreenElement && !document.webkitFullscreenElement) {
      await (document.documentElement.requestFullscreen?.() || document.documentElement.webkitRequestFullscreen?.());
    }
    if (screen.orientation?.lock) {
      await screen.orientation.lock('landscape');
      locked=true;
    }
  } catch {}
  if (locked) await new Promise(r=>setTimeout(r,140));
  if (window.innerWidth<=window.innerHeight) {
    document.body.classList.add('force-landscape');
  }
  syncRotateButtons();
  sound.fx('click');
}
window.addEventListener('resize',()=>{ resetJoysticks.forEach(fn=>fn()); syncRotateButtons(); });
window.addEventListener('orientationchange',()=>{ resetJoysticks.forEach(fn=>fn()); setTimeout(syncRotateButtons,120); });
syncRotateButtons();

function updateTouchVisibility() {
  touchControls.hidden=!(touchInput.active && mode==='play');
}
function setTouchMode(on) {
  if (touchInput.active===on) return;
  release();
  touchInput.active=on;
  document.body.classList.toggle('touch',on);
  updateTouchVisibility();
}
setTouchMode(window.matchMedia('(pointer: coarse)').matches);

function release() {
  keys.clear(); aim.held=false; aim.click=false;
  touchInput.firing=false;
  resetJoysticks.forEach(fn=>fn());
}
function resume() {
  $('#itemInfo').hidden=true; $('#receipt').textContent='';
  sound.unlock();
  release(); mode='play';
  if (settings.contains(document.activeElement)) document.activeElement.blur();
  settings.open=false;
  $('#shade').hidden=true; $('#title').hidden=true; canvas.hidden=false;
  $('#screen').className='play running';
  updateTouchVisibility();
  prev=performance.now();
}
let selectRush=false, archiveTab='tapes', archiveBack=menu;
function renderRunMods() {
  const box=$('#runMods');
  if (!box || typeof metaSave==='undefined') return;
  box.replaceChildren();
  const row=document.createElement('div');
  row.className='alertRow';
  row.innerHTML='<b>警戒等级</b>';
  for (let lv=0;lv<=5;lv++) {
    const b=document.createElement('button');
    b.type='button'; b.textContent=lv;
    b.classList.toggle('active',metaSave.alert===lv);
    b.disabled=lv>metaSave.maxAlert;
    b.title=ALERT_DESCS[lv];
    b.onclick=()=>{ setAlertLevel(lv); sound.fx('click'); renderRunMods(); };
    row.append(b);
  }
  const desc=document.createElement('span');
  desc.className='alertDesc';
  desc.textContent=ALERT_DESCS[metaSave.alert];
  row.append(desc);
  const rawWrap=document.createElement('label');
  const chk=document.createElement('input');
  chk.type='checkbox'; chk.checked=metaSave.rawMode;
  chk.onchange=()=>{ toggleRawMode(chk.checked); sound.fx('click'); };
  rawWrap.append(chk,document.createTextNode('录像带原档模式（关闭基因血清加成）'));
  box.append(row,rawWrap);
}
function selectTape(rush=false) {
  if ($('#start').disabled) return;
  selectRush=rush===true;
  mode='select'; panel('selection'); sound.fx('rack');
  $('#selection h1').textContent=selectRush?'首领连战 · 选择出战角色':'选择录像带';
  $('#selection footer').textContent=(selectRush?'四场首领战　 /　 Lv.8 · 600 金币':'三幕 · 十八关　 /　 点选录像带开始')+'　 /　 数字键 1 — 5';
  renderRunMods();
  $('#tapes').replaceChildren();
  Object.entries(characters).forEach(([hero,actor],i)=>{
    const unlocked=typeof heroUnlocked==='function'?heroUnlocked(hero):true;
    const tape=document.createElement('button');
    tape.dataset.hero=hero;
    tape.classList.toggle('locked',!unlocked);
    const gear=actor.loadout.map(id=>tapeGuns[id].name).concat(hero==='sheng'?[decoyItem[1]]:hero==='zhuang'?['重臂击退']:hero==='zhou'?['闪光致盲']:[]);
    const portrait=i<3?'<span class="portrait" style="background-position:'+i*50+'% 23%"><small>TAPE–0'+(i+1)+'</small></span>':'<span class="portrait custom"><small>TAPE–0'+(i+1)+'</small></span>';
    const foot=unlocked?'专属 · '+actor.path+'<b>▶</b>':
      '<span>'+HERO_UNLOCKS[hero].free+'</span><span>或 '+HERO_UNLOCKS[hero].cost+' 铜牌解密<b>▶</b></span>';
    tape.innerHTML=portrait+
      '<span class="tapeLabel"><b>'+actor.name+'</b> '+actor.role+'<strong>'+(selectRush?dock.name:areas[actor.area].name)+'</strong></span>'+
      '<span class="tapeText"><b>'+gear.join(' + ')+'</b><span>'+actor.bonus+'</span><span>'+actor.cost+'</span></span>'+
      '<span class="tapeFoot">'+foot+'</span>';
    if (i>=3 && players[i]) {
      const c2=surface(104,104);
      c2.getContext('2d').drawImage(players[i],0,0);
      tape.querySelector('.portrait').append(c2);
    }
    tape.onclick=()=>{
      if (!unlocked) {
        // Spending medals only happens on the priced button in the archive.
        openArchive('unlocks',()=>selectTape(selectRush));
        return;
      }
      if (selectRush) { startBossRush(hero); offerLevel(); }
      else { startTape(hero); showAct(); }
    };
    $('#tapes').append(tape);
  });
}
function meter(value,max) {
  return '<span class="meter"><i style="width:'+Math.min(100,100*value/max)+'%"></i></span>';
}
function openArchive(tab=archiveTab,back=archiveBack) {
  if ($('#start').disabled) return;
  archiveBack=back;
  $('#closeArchive').textContent=back===menu?'返回菜单':'返回选角';
  archiveTab=tab; mode='archive'; panel('archive'); sound.fx('click');
  $('#medalCount').textContent=metaSave.medals;
  const tabs=[['tapes','录像带柜'],['talents','基因血清'],['unlocks','角色解密'],['lore','暗线档案']];
  const tabBar=$('#archiveTabs'); tabBar.replaceChildren();
  for (const [id,label] of tabs) {
    const b=document.createElement('button');
    b.type='button'; b.textContent=label; b.classList.toggle('active',id===tab);
    b.onclick=()=>openArchive(id);
    tabBar.append(b);
  }
  const body=$('#archiveBody'); body.replaceChildren();
  if (tab==='tapes') {
    Object.entries(characters).forEach(([hero,actor])=>{
      const rec=metaSave.records[hero]||{endings:[],maxAlert:-1,rawBest:-1};
      const card=document.createElement('div'); card.className='archCard'+(rec.endings.length?' done':'');
      const names={dock:'血夜逃生',lab:'寂静海岸',ship:'真结局 · 远海回声'};
      const endText=rec.endings.length?rec.endings.map(e=>names[e]||e).join(' / '):'尚未通关';
      card.innerHTML='<h3>'+actor.name+'<small>'+actor.role+'</small></h3><p>已达成结局：'+endText+'</p><p>最高警戒：'+(rec.maxAlert>=0?'警戒 '+rec.maxAlert:'—')+'　·　原档最高：'+(rec.rawBest>=0?'警戒 '+rec.rawBest:'—')+'</p>';
      body.append(card);
    });
    const modeCard=document.createElement('div'); modeCard.className='archCard';
    modeCard.innerHTML='<h3>终局战绩<small>ENDGAME</small></h3><p>无尽狂潮最高：'+(metaSave.bestEndless?'第 '+(18+metaSave.bestEndless)+' 波':'—')+'</p><p>首领连战最高分：'+(metaSave.bestRush||'—')+'</p><p>近战累计击杀：'+(metaSave.meleeKills||0)+' / 150</p>';
    body.append(modeCard);
  } else if (tab==='talents') {
    Object.entries(TALENT_DEFS).forEach(([key,def])=>{
      const lv=metaSave.talents[key]||0, maxed=lv>=def.max, cost=maxed?0:def.costs[lv];
      const card=document.createElement('div'); card.className='archCard'+(maxed?' done':'');
      card.innerHTML='<h3>'+def.name+'<small>LV.'+lv+' / '+def.max+'</small></h3><span class="pips">'+Array.from({length:def.max},(_,i)=>'<i'+(i<lv?' class="on"':'')+'></i>').join('')+'</span><p>'+def.desc(lv)+'</p>';
      const btn=document.createElement('button');
      btn.textContent=maxed?'已满级':'注射血清 · '+cost+' 铜牌';
      btn.disabled=maxed || metaSave.medals<cost;
      btn.onclick=()=>{ if (upgradeTalent(key)) { sound.fx('buy'); openArchive('talents'); } };
      card.append(btn); body.append(card);
    });
  } else if (tab==='unlocks') {
    for (const [hero,info] of Object.entries(HERO_UNLOCKS)) {
      const unlocked=heroUnlocked(hero), actor=characters[hero];
      const card=document.createElement('div'); card.className='archCard'+(unlocked?' done':'');
      card.innerHTML='<h3>'+actor.name+'<small>'+actor.role+'</small></h3><p>'+actor.bonus+'</p><p>'+info.hint+'</p>'+
        (hero==='zhuang' && !unlocked?meter(metaSave.meleeKills,150)+'<p>近战击杀 '+metaSave.meleeKills+' / 150</p>':'');
      const btn=document.createElement('button');
      btn.textContent=unlocked?'已解密':'立即解密 · '+info.cost+' 铜牌';
      btn.disabled=unlocked || metaSave.medals<info.cost;
      btn.onclick=()=>{ if (unlockHero(hero)) { sound.fx('evolve'); openArchive('unlocks'); } };
      card.append(btn); body.append(card);
    }
  } else {
    breeds.forEach((b,kind)=>{
      const kills=metaSave.kills[kind]||0, tiers=milestoneTiers(kind);
      const stage=tiers.filter(t=>kills>=t).length;
      const card=document.createElement('div'); card.className='archCard'+(stage?' done':'');
      card.innerHTML='<h3>'+b[0]+'<small>击杀 '+kills+'</small></h3>'+meter(kills,tiers[Math.min(stage,2)])+'<p>里程碑：'+tiers.map((t,i)=>kills>=t?'✓'+t:t).join(' / ')+'</p>';
      if (LORE_FILES[kind]) {
        const lore=document.createElement('div'); lore.className='loreBox';
        lore.textContent=stage>0?LORE_FILES[kind]:'[需达成第 1 档里程碑解锁 1991 档案]';
        card.append(lore);
      }
      body.append(card);
    });
  }
}
const routeInfo={
  cold:['风机冻结 · 钢板破甲','冰牙与裂晶','冷库道具 · 工程部件','coldstore'],
  cargo:['集装箱窄巷 · 可推油罐','钩爪与铁甲','近战重火 · 金币 +25%','cargo-yard'],
  lab:['声呐控场 · 切断广播','噪鳍与领鸣者','元素武器 · 声呐道具','research-lab'],
  dock:['暴雨突围 · 移速 +20%','狂暴海狗王与双冰牙','医疗包 · 金币 +20%','pier'],
  ship:['甲板巨浪 · 冲刺无敌穿浪','母体 000 号与深海护卫','隐藏终点 · 真结局「远海回声」','pier']
};
function showRoutes(choices) {
  const {hero,act}=g.route;
  mode=choices?'event':'map'; panel('routes');
  $('#harbor').toggleAttribute('hidden',!!choices);
  const radio=choices && radioEvents.includes(choices[1]);
  const list=choices||actRoutes();
  $('#routeStamp').textContent='1991.07.17　/　赤湾港　·　'+characters[hero].name;
  $('#routes h1').textContent=choices?(radio?'无线电信号':'选择下一步'):'第 '+(act+2)+' 幕　/　赤湾海图';
  $('#routeFrom').textContent=g.stage.name+' · 第 '+(g.wave+1)+' 关完成';
  $('#paths').classList.toggle('three',!choices && list.length>=3);
  $('#shipRoute').toggleAttribute('hidden',!list.includes('ship'));
  $('#paths').replaceChildren();
  list.forEach((key,i)=>{
    const button=document.createElement('button');
    button.dataset.path=key;
    if (choices) {
      const [name,cost,benefit,icon]=nodeEvents[key];
      const label=radio?(i?'接听':'谢绝'):'路线 '+(i+1);
      button.innerHTML=itemIcon(icon)+'<small>'+label+'</small><b>'+name+'</b><span>'+cost+'</span><strong>'+benefit+'</strong>';
      button.onclick=()=>takeNode(key);
    } else {
      const [mechanic,enemies,loot,file]=routeInfo[key];
      const special=key==='cold' && hero==='lin'?'断电红光 · 手摇风机 2 秒':key==='lab' && hero==='sheng'?'全频过载 · 声呐冷却减半':mechanic;
      button.innerHTML='<i style="background-image:url('+file+'.png)"></i><b>0'+(i+1)+'　'+areas[key].name+'</b>'+
        '<span>'+special+'</span><span>'+enemies+'</span><strong>'+loot+'</strong>';
      button.onclick=()=>chooseArea(key);
    }
    $('#paths').append(button);
  });
  sound.fx(radio?'radio':'rack');
}
function showAct() {
  touchArmoryKey='';
  canvas.setAttribute('aria-label','血潮 '+characters[g.route.hero].name+' · '+g.stage.name);
  $('#title').hidden=true; canvas.hidden=false; $('#screen').className='play';
  render(); sound.fx('rack');
  if (g.stage===researchLab) offerLab();
  else if (g.route.act===0) resume();
  else openCamp();
}
function start() {
  if ($('#start').disabled) return;
  touchArmoryKey='';
  canvas.setAttribute('aria-label','血潮 第一章 07 号码头');
  newGame(); resume(); sound.fx('rack');
}
function leaveRun() {
  if (g?.endless && !g.metaSettled) recordBest();
  settleQuit();
}
function menu() {
  leaveRun();
  checkpoint=null;
  mode='menu'; release();
  settings.open=false;
  $('#shade').hidden=true; $('#title').hidden=false; canvas.hidden=true;
  $('#screen').className='';
  updateTouchVisibility();
  showBest();
}
function panel(id) {
  $('#itemInfo').hidden=true;
  $('#receipt').textContent='';
  $('#shade').hidden=false;
  for (const article of $('#shade').children) article.hidden=article.id!==id;
  $('#shade').scrollTop=0;
  $('#screen').classList.remove('running');
  release(); updateTouchVisibility();
}
function info(atlas) {
  mode='info'; sound.fx('click');
  panel('info');
  $('#info h1').textContent=atlas?'海狗图鉴':'操作说明';
  $('#instructions').hidden=atlas; $('#bestiary').hidden=!atlas;
}

const stories={
  radio:['进入冷库商店','radio'],
  manifest:['前往北岸研究所','horn'],
  recording:['选择声呐强化','radio'],
  signalLost:['查看战绩','horn']
};
function showStory(state) {
  mode=state; panel('story');
  for (const id in stories) $('#'+id).hidden=state!==id;
  $('#readOn').textContent=stories[state][0];
  sound.fx(stories[state][1]);
}
function enterChapter() {
  newGame(checkpoint);
  if (g.route) return showAct();
  touchArmoryKey='';
  canvas.setAttribute('aria-label','血潮 '+(g.stage===researchLab?'第三章 ':'第二章 ')+g.stage.name);
  render();
  if (g.stage===researchLab) offerLab();
  else openCamp();
}
$('#readOn').onclick=()=>{
  if (mode==='radio' || mode==='recording') enterChapter();
  else if (mode==='manifest') showStory('recording');
  else if (mode==='signalLost') showStatus('won');
};
function choiceCard(i,label,name,desc,art) {
  const card=document.createElement('button');
  card.className='choice';
  card.innerHTML='<span class="category">'+label+'<b>'+(i+1)+'</b></span>'+
    '<span class="illustration">'+art+'</span><strong>'+name+'</strong><span class="desc">'+desc+'</span>';
  card.onclick=()=>pick(i);
  $('#choices').append(card);
  return card;
}
function offerLab() {
  mode='lab'; panel('supply');
  $('#supply').className='level';
  $('#cleared').textContent=g.route?'第 '+(g.route.act+1)+' 幕　/　北岸研究所':'第三章　/　北岸研究所';
  $('#supply h1').textContent='声呐强化';
  $('#pickHint').textContent='免费选择一项道具，仅在本次研究所内生效';
  $('#reroll').hidden=true;
  $('#choices').replaceChildren();
  labRewards.forEach(([key,name,desc],i)=>{
    const art=itemIcon(key);
    choiceCard(i,'研究所专属',name,desc,art);
  });
}
function offerLevel() {
  mode='level'; panel('supply');
  g.options=rollStats(); g.rerolls=0;
  $('#supply').className='level';
  $('#supply h1').textContent='升级强化';
  $('#pickHint').textContent=touchInput.active?'选择一项，立即生效':'点击或按 1 / 2 / 3 选择强化　·　R 刷新';
  $('#reroll').hidden=false;
  renderLevel();
}
function renderLevel() {
  const p=g.p;
  $('#cleared').textContent='LV.'+(p.level-p.pending+1)+'　/　'+g.stage.name+'　·　'+waveLabel()+(p.pending>1?'　还有 '+(p.pending-1)+' 次':'');
  $('#choices').replaceChildren();
  g.options.forEach(({key,grade,gain},i)=>{
    const [title,,unit,desc,icon]=attributes[key];
    const art='<svg class="statIcon" viewBox="0 0 24 24" aria-hidden="true"><path d="'+icon+'"/></svg>';
    const after=displayStat(key,p.stats[key]+gain);
    const card=choiceCard(i,grades[grade]+'强化',title+' +'+gain+unit,
      '<em>'+displayStat(key)+' → '+after+'</em>'+desc,art);
    card.dataset.grade=grade;
  });
  $('#balance').textContent=p.coins+' 金币';
  $('#refresh').textContent='刷新选项　'+refreshPrice()+' 金';
  $('#refresh').disabled=p.coins<refreshPrice();
}
$('#refresh').onclick=()=>{ if(refreshStats()) renderLevel(); };
function pick(index) {
  if (mode==='lab' && labRewards[index]) {
    g.perk=labRewards[index]; sound.fx('med');
    if (g.route?.act===0) resume();
    else { openCamp(); notifyItem('已获得 · '+g.perk[1],g.perk[0]); }
    return;
  }
  if (takeStat(index)) finishBattle();
}
const fieldIcons=['slot','shatter','nitro','shield','frequency','resonance','echo','magnet','capacitor','knee','contract','decoy'];
function itemIcon(key) {
  const index=fieldIcons.indexOf(key), cols=index<0?3:4;
  const pos=index<0?rewards.findIndex(r=>r[0]===key):index;
  return '<i aria-hidden="true" class="loot '+(index<0?'':'field')+'" style="background-position:'+
    pos%cols*100/(cols-1)+'% '+Math.floor(pos/cols)*50+'%"></i>';
}
function itemDetails({item:[key,name,desc],source,count,region,personal}) {
  const matches=evoRecipes.flatMap((e,i)=>e.buff===key?[guns[i].name+'满级 → '+e.name]:[]);
  const type=personal?'角色专属':region?'区域道具':'通用道具';
  return itemIcon(key)+'<section><b>'+name+(count>1?' ×'+count:'')+'</b><small>'+type+' · '+source+
    ' · '+(region?(g.route?'仅本幕有效':'仅本章有效'):'本局有效')+'</small><p>'+desc+'</p>'+
    (matches.length?'<em>'+matches.join('<br>')+'</em>':'')+'</section>';
}
const itemInfo=$('#itemInfo');
let receiptTimer;
function notifyItem(name,key) {
  const el=$('#receipt');
  el.textContent=name;
  clearTimeout(receiptTimer);
  receiptTimer=setTimeout(()=>el.textContent='',1600);
  const btn=key && $('#myItems [data-key="'+key+'"]');
  if (btn) {
    btn.scrollIntoView({block:'nearest',inline:'nearest'});
    btn.classList.add('obtained');
  }
}
function renderKit(box,expanded=false) {
  const held=heldItems();
  box.innerHTML='<header>我的道具 <span>'+(held.length?held.length+' 种 · 点图标查看':'暂未获得道具')+'</span></header>';
  if (!held.length) return;
  const row=document.createElement('div'), detail=document.createElement('div');
  row.className='kitRow'; detail.className='kitDetail';
  box.append(row);
  if (expanded) { box.append(detail); detail.innerHTML=itemDetails(held[0]); }
  for (const entry of held) {
    const {item:[key,name],count}=entry;
    const btn=document.createElement('button');
    btn.dataset.key=key;
    btn.className=entry.region?'region':entry.personal?'personal':'';
    btn.setAttribute('aria-label',name+' ×'+count);
    btn.innerHTML=itemIcon(key)+(count>1?'<b>×'+count+'</b>':'');
    if (expanded) btn.setAttribute('aria-pressed',entry===held[0]);
    const view=()=>{
      if (expanded) {
        for (const other of row.children) other.setAttribute('aria-pressed',other===btn);
        detail.innerHTML=itemDetails(entry);
      }
      else {
        itemInfo.innerHTML='<div class="kitDetail">'+itemDetails(entry)+'<button aria-label="关闭详情">×</button></div>';
        itemInfo.hidden=false;
      }
    };
    btn.onclick=view;
    if (expanded) btn.onfocus=view;
    btn.onpointerenter=e=>{ if (e.pointerType==='mouse') view(); };
    btn.onpointerleave=e=>{ if (e.pointerType==='mouse') itemInfo.hidden=true; };
    row.append(btn);
  }
}
itemInfo.onclick=()=>itemInfo.hidden=true;
document.addEventListener('pointerdown',e=>{
  if (!e.target.closest('.kit, #itemInfo')) itemInfo.hidden=true;
});
let inventory=false, workbench=null;
function openCamp() {
  mode='camp'; panel('camp');
  inventory=false;
  workbench=null;
  rollShop();
  const face=$('#face').getContext('2d');
  face.clearRect(0,0,96,90);
  if (g.route && heroIndex()>=3) face.drawImage(players[heroIndex()],3,0,90,90);
  else if (g.route) face.drawImage(tapes,heroIndex()*tapes.width/3,0,tapes.width/3,tapes.height,0,0,96,90);
  else face.drawImage(items[3],0,0,96,90);
  const stageLabel=g.rush?'首领连战　':g.endless?'无尽狂潮　':g.route?'第 '+(g.route.act+1)+' 幕　':'';
  $('#campWave').textContent=stageLabel+g.stage.name+'　/　'+waveLabel()+(g.rush || g.endless?'':' · '+missionName())+
    (timeLimit()?'　生存 '+timeLimit()+' 秒':'　不限时');
  $('#depart').textContent=finalWave()?(g.endlessWave>=15?'迎战双首领':'迎战'+bossName()):'进入'+waveLabel();
  renderCamp();
}
function renderCamp() {
  const p=g.p;
  renderKit($('#myItems'));
  $('#attributes').replaceChildren();
  for (const [key,[label]] of Object.entries(attributes)) {
    const row=document.createElement('div');
    row.className='statRow';
    row.classList.toggle('zero',key!=='hp' && !p.stats[key]);
    row.innerHTML='<span>'+label+'</span><strong>'+displayStat(key)+'</strong>';
    $('#attributes').append(row);
  }
  $('#rank').textContent='LV.'+p.level+'   ·   '+p.hp+' / '+maxHP()+' HP';
  $('#exp').textContent='经验  '+p.xp+' / '+xpNeeded();
  $('#wallet').textContent=p.coins+' 金币';
  $('#slots').textContent='携带 '+g.armory.length+' / '+g.slots;
  const counts=activeSynergies(), heavy=counts['重火']||0;
  $('#synergy').textContent=heavy>=2?'重火 ×'+heavy+'　击退 +25% · 撞击 8% 生命':'重火 '+heavy+'/2　携带两把重火可强化击退与撞击';
  const sets=Object.entries(counts).filter(([,n])=>n>=2);
  if (g.route) {
    const effects={速射:['换弹 −20% · 空仓加速','换弹 −35% · 追踪弹'],重火:['击退 +25% · 撞击','击退 +45% · 震波'],近战:['格挡酸液与冰弹'],元素:['异常增伤 10%'],工程:['部署 +1 · 继承半数暴击']};
    $('#synergy').textContent=sets.length?sets.map(([tag,n])=>tag+' ×'+n+' '+effects[tag][n>=4?1:0]).join('　'):'携带两把同标签武器，激活套装';
  }
  $('#synergy').classList.toggle('active',sets.length>0);
  $('#campHint').textContent=g.stage===cargo?(finalWave()?'引装卸长撞油罐车破甲，半血后避开横扫。':foggy()?'浓雾 · 近战与暴击伤害 +25%。':'射击推动车辆，油罐爆炸也会伤到你。'):g.stage===researchLab?(g.perk?.[1]||'声呐台')+'　'+(finalWave()?'长鸣时踏入声呐台，打断召唤！':
    g.wave===1?'先击杀噪鳍，踏入右侧 B 台。':'踏入声呐台引诱敌人，声波带可控场。'):
    finalWave() && g.stage===coldStore?'描边变红时侧闪，引它撞下方钢板。':
    pendingFan()?(g.outage?'靠近风机 2 秒，手摇重启冷气。':'进入黄圈启动风机，冷气只冻敌人。'):
    '锁定可保留商品和价格，刷新与换关均有效。';
  const stock=$('#stock'), nav=$('#shopNav');
  const recipe=$('#recipe');
  recipe.textContent='';
  stock.replaceChildren(); nav.replaceChildren();
  stock.classList.toggle('offers',!inventory);
  const button=(parent,title,action,cls='')=>{
    const btn=document.createElement('button');
    btn.textContent=title; btn.className=cls; btn.onclick=action;
    parent.append(btn); return btn;
  };
  const purchase=(row,id,part)=>{
    const price=shopPrice(id,part), grade=g.deals[id];
    const sold='已满级';
    const buy=button(row,price===undefined?sold:price+' 金',()=>{
      if (!buyItem(id,part)) return;
      renderCamp();
      if (!part && id>=guns.length && id<stockTypes) {
        const i=id-guns.length, [key,name]=rewards[i]||coldRewards[i-rewards.length];
        notifyItem('已获得 · '+name,key);
      } else if (id>=stockTypes && id<blueprintStart) {
        const [name,gain,unit]=attributes[reserveStats[id-stockTypes]];
        notifyItem('已使用 · '+name+' +'+gain+unit);
      }
      if (id>=blueprintStart && g.evolved.includes(id-blueprintStart)) {
        recipe.textContent='进化完成 · '+gunName(id-blueprintStart);
      }
    },'buy');
    buy.disabled=price===undefined || p.coins<price || p.hp<=bloodPrice();
    if (bloodPrice() && price!==undefined) buy.textContent+=' −3血';
    buy.dataset.grade=grade;
    if (grade && price!==undefined && !bloodPrice()) buy.textContent=(grade===2?'八折 ':'九折 ')+buy.textContent;
  };
  if (workbench!==null) {
    const id=workbench;
    $('#shopTitle').textContent=gunName(id)+' · 部件';
    const evo=evoRecipes[id];
    recipe.textContent=(maxParts(id)?'已满级':'全满级')+' · 伤害 +10%';
    if (evo) {
      const buff=rewards.find(r=>r[0]===evo.buff)[1];
      recipe.textContent+=g.evolved.includes(id)?'　'+evo.effect:
        '　'+(has(evo.buff)?'已持有':'需要')+buff+' → '+evo.name+'（下次整备 · 80 金）';
    }
    button(nav,'返回仓库',()=>{ workbench=null; renderCamp(); });
    const metrics={
      scope:['范围',reach],power:['伤害',gunDamage],
      rate:['每秒攻击', (i,l)=>(1/shotGap(i,l)).toFixed(2)],mag:['弹匣容量',capacity]
    };
    for (const [key,name] of Object.entries(partNames(id))) {
      const level=g.parts[id][key], [label,value]=metrics[key];
      const row=document.createElement('div');
      row.className='stockRow';
      const preview=level<upgradePrices.length?' <em>→ '+value(id,level+1)+'</em>':'';
      row.innerHTML='<div><b>'+name+'</b><span> '+level+' / 3</span><small>'+label+' '+value(id,level)+preview+'</small></div>';
      purchase(row,id,key);
      stock.append(row);
    }
    return;
  }
  $('#shopTitle').textContent=inventory?'武器仓库':'战地商店';
  if (!inventory) {
    const refresh=button(nav,shopRollPrice()?'刷新 '+shopRollPrice()+' 金':'免费刷新',()=>{ rollShop(true); renderCamp(); },'refreshShop');
    refresh.disabled=!canRefreshShop();
  }
  button(nav,inventory?'返回商店':'仓库 / 改装',()=>{ inventory=!inventory; renderCamp(); });
  for (const id of inventory?g.owned:g.stock) {
    const row=document.createElement('div'), stats=document.createElement('div');
    row.className='stockRow';
    stock.append(row);
    if (id===null) {
      row.classList.add('empty');
      row.textContent=shopPool().some(item=>!g.stock.includes(item))?'空位 · 刷新补货':'暂时售罄';
      continue;
    }
    if (id>=blueprintStart) {
      const gunId=id-blueprintStart, evo=evoRecipes[gunId];
      row.classList.add('blueprint');
      const plan=surface(104,78),ctx=plan.getContext('2d');
      ctx.fillStyle='#12568a';ctx.fillRect(0,0,104,78);
      ctx.fillStyle='#5792b5';
      for(let x=0;x<104;x+=13) { ctx.fillRect(x,0,1,78);ctx.fillRect(0,x,104,1); }
      ctx.save();ctx.translate(25,51);ctx.rotate(-.45);ctx.scale(1.45,1.45);gunArt(gunId,ctx);ctx.restore();
      ctx.fillStyle='#ffdc52';ctx.font='900 29px sans-serif';ctx.fillText('↑',78,72);
      row.append(plan);
      stats.innerHTML='<b>'+evo.name+'</b><span>超武蓝图 · '+guns[gunId].name+'</span><small>'+evo.effect+'</small>';
      row.append(stats);
    } else if (id>=stockTypes) {
      const [name,gain,unit,desc,icon]=attributes[reserveStats[id-stockTypes]];
      stats.innerHTML='<b>'+name+'</b><span>属性道具 · 即用</span><small>本局 +'+gain+unit+'</small>'+
        '<svg viewBox="0 0 24 24"><path d="'+icon+'"/></svg>';
      row.title=desc;
      row.append(stats);
    } else if (id>=guns.length) {
      const i=id-guns.length, cold=i>=rewards.length;
      const [key,name,desc]=cold?coldRewards[i-rewards.length]:rewards[i];
      const brief=['弹匣 +50%，立即补满','受到伤害 −30%','手持伤害 +25%','冲刺冷却 0.9 秒，落点放电','命中回血 3，冷却 0.6 秒','双锯环绕，每击 75 伤害','携带上限 +1，最多 5 把',...(g.route?['吸取 160 范围医疗包','异常 +50%，击杀放电','冲刺撞击 90 伤害','刷新半价，购货 −3 血']:[]),'冻结或破甲目标增伤 35%','冲刺冻结或减速 1.5 秒','每关开场获得 30 护盾'];
      stats.innerHTML=itemIcon(key)+'<b>'+name+'</b><span>'+(cold?'冷库道具 · 限一':'道具')+'</span><small>'+brief[i]+'</small>';
      row.title=desc;
      row.append(stats);
    } else {
      const icon=surface(140,76),ctx=icon.getContext('2d');
      ctx.translate(32,45); ctx.rotate(-.31); ctx.scale(2,2); gunArt(id,ctx);
      const tags=guns[id].tags.map(tag=>tag+(inventory?' ×':' · 已带 ')+(counts[tag]||0)).join(' · ');
      row.classList.toggle('evolved',g.evolved.includes(id));
      stats.innerHTML='<b>'+gunName(id)+'</b><span>'+tags+'</span>'+
        '<small>伤害 '+gunDamage(id)+(id===1?'×11':'')+' · 范围 '+reach(id)+'</small>';
      row.append(icon,stats);
    }
    if (!inventory) {
      const locked=g.locks.includes(id);
      row.classList.toggle('locked',locked);
      const lock=button(row,locked?'已锁定':'锁定',()=>{ toggleLock(id); renderCamp(); },'lock');
      lock.setAttribute('aria-pressed',locked);
      lock.title=locked?'点击解锁':'保留到下一关，刷新也不会更换';
      purchase(row,id);
      continue;
    }
    const equipped=g.armory.includes(id),full=g.armory.length>=g.slots;
    const equip=button(row,equipped?'卸下':full?'库存':'装备',()=>{ changeLoadout(id); renderCamp(); },'equip');
    equip.disabled=equipped?g.armory.length===1:full;
    button(row,'改装',()=>{ workbench=id; renderCamp(); },'buy');
  }
}
$('#depart').onclick=()=>{
  if (mode!=='camp') return;
  if (has('shield')) g.p.shield=30;
  resume();
};
function recordBest() {
  if (g.score<=best) return false;
  best=g.score;
  try { localStorage.setItem('blood-tide-best',String(best)); } catch {}
  return true;
}
// Headline numbers sit in a grid. Story and reward lines follow underneath.
function renderResult(record,notes) {
  const tally=document.createElement('div');
  tally.className='tally';
  for (const [label,value,hot] of [[record?'新纪录':'得分',g.score,record],['击杀',g.kills],['最高连杀',g.maxCombo],
    ['等级','LV.'+g.p.level],['金币',g.p.coins],['携带',g.armory.length+' / '+g.slots]]) {
    const cell=document.createElement('div'), name=document.createElement('span'), number=document.createElement('b');
    name.textContent=label; number.textContent=value;
    cell.classList.toggle('record',!!hot);
    cell.append(name,number); tally.append(cell);
  }
  $('#result').replaceChildren(tally,...notes.map(([kind,text])=>{
    const line=document.createElement('p');
    line.className=kind; line.textContent=text; return line;
  }));
}
function showStatus(state) {
  mode=state; panel('status');
  const paused=state==='pause', won=state==='won', cleared=state==='cleared';
  const retryChapter=state==='lost' && !!checkpoint;
  const chapter=g.route?'本幕':g.stage===researchLab?'研究所':'冷库';
  settings.open=false;
  renderKit($('#loadout'),paused);
  const record=!paused && recordBest(), notes=[];
  const reward=!paused && !cleared && typeof settleRunMeta==='function'?settleRunMeta(won):null;
  $('#eyebrow').textContent=(g.route?characters[g.route.hero].name+'　/　'+(g.rush?'首领连战':g.endless?'无尽狂潮':'第 '+(g.route.act+1)+' 幕')+'　':'赤湾   /   ')+g.stage.name+'   ·   '+waveLabel();
  $('#status h1').textContent=paused?'已暂停':cleared?'码头守住了':won?'信号已切断':'葬身血潮';
  if (won && g.route) {
    if (g.rush) {
      $('#status h1').textContent='四首领制霸';
      notes.push(['epilogue','赤湾港四头首领全部击破，铁证归档。']);
    } else {
      const shipEnd=g.stage===ship, lab=g.stage===researchLab;
      const epilogues={
        chen:['老陈关掉广播，在静下来的岸边点起救援灯。','老陈松开最后一根缆绳，把幸存者送出港口。','老陈把 127 号渔船沉入外海，潮声第一次彻底安静。'],
        lin:['林工断开电源，三个工人的呼救终于传进了对讲机。','林工数到第三个人上艇，才把油门推到底。','林工拆下母体声呐核心，冷冻厂再也不会听见敲门声。'],
        sheng:['阿声按下停止键。耳机里只剩下潮水。','阿声登上末班船，把母带藏进救生衣。','阿声录下了 000 号最后的低鸣，赤湾 1991 档案封存。'],
        zhuang:['大壮扛起最后一名伤员走出研究所，铁门轰然合拢。','大壮把冻鱼重锤插在码头缆桩上，护送渔船离岸。','大壮掀翻 127 号船舱铁闸，把母体砸回深海。'],
        zhou:['周记者拍下 127 号铜牌特写，连夜发回头版电传。','周记者在逃生艇上护住胶卷盒，拍下燃烧的码头。','周记者在 127 号甲板完成全部取证，真相再也压不住了。']
      };
      $('#status h1').textContent=shipEnd?'真结局 · 远海回声':lab?'寂静海岸':'血夜逃生';
      notes.push(['epilogue',epilogues[g.route.hero][shipEnd?2:lab?0:1]+(g.audioKey && !shipEnd?'　耳机里响起 127 号的汽笛。':'')]);
    }
  }
  if (reward) {
    notes.push(['medals','进度铜牌 +'+reward.medals+(reward.milestone?'　里程碑已入账 +'+reward.milestone:'')+(reward.unlocks.length?'　新解锁：'+reward.unlocks.join('、'):'')]);
  }
  if (g.daily) {
    const mod=DAILY_MODS[g.daily.modIndex];
    notes.push(['daily','每日 '+g.daily.date+'　'+mod.pos+' / '+mod.neg+(paused?'':'　当日最高 '+metaSave.daily[g.daily.date].score)]);
  }
  renderResult(record,notes);
  $('#endlessBtn').hidden=!(won && g.route && !g.endless && !g.rush && !g.daily);
  $('#copyDaily').hidden=!(!paused && g.daily);
  $('#copyDaily').textContent='复制每日战报';
  $('#primary').textContent=paused?'继续游戏':cleared?'前往赤湾冷库':retryChapter?'重新挑战'+chapter:g.route?'重选录像带':'再来一局';
  $('#retry').textContent=g.route?'重选录像带':checkpoint?'从头开始':'重新开始';
  $('#retry').hidden=!paused && !retryChapter;
  $('#statusNote').textContent=cleared?'保留装备和成长，进入冷库前恢复全部生命。':
    retryChapter && g.route?'重试回到本幕开始，撤销本幕购买与奖励。':
    retryChapter?'重试将回到'+chapter+'整备前，可重新选择强化。返回菜单会结束本局。':
    paused && g.endless?'现在离开会按当前进度结算铜牌与最高波次。':
    g.endless?'无尽狂潮止步于第 '+(18+g.endlessWave)+' 波。':
    won?(g.rush?'首领连战 4/4 全部击破':g.route?'三幕完成　/　18 关全部通过':'三章完成　/　30 关全部通过'):'';
}
function pause() {
  if (mode==='play' && !g.finish) showStatus('pause');
  else if (mode==='pause') resume();
}
function mute() {
  const off=sound.toggle();
  $('#mute').classList.toggle('toggle',off);
  $('#mute').title=off?'开启声音 (M)':'静音 (M)';
  $('#mute').setAttribute('aria-label',$('#mute').title);
  sound.fx('click');
}
const canFullscreen=!!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
if (!canFullscreen) $('#full').hidden=true;
async function fullscreen() {
  try {
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      await (document.exitFullscreen?.() || document.webkitExitFullscreen?.());
    } else {
      await (document.documentElement.requestFullscreen?.() || document.documentElement.webkitRequestFullscreen?.());
      if (touchInput.active) screen.orientation?.lock?.('landscape').catch(()=>{});
    }
  } catch {}
}
document.addEventListener('fullscreenchange',()=>$('#full').classList.toggle('toggle',!!document.fullscreenElement));
$('#start').onclick=()=>selectTape(false);
$('#archiveBtn').onclick=()=>openArchive('tapes',menu);
$('#closeArchive').onclick=()=>archiveBack();
$('#rushBtn').onclick=()=>selectTape(true);
$('#dailyBtn').onclick=()=>{ if (!$('#start').disabled) { startDaily(); showAct(); } };
$('#endlessBtn').onclick=()=>{ startEndless(); openCamp(); };
$('#copyDaily').onclick=async()=>{
  if (!g?.daily) return;
  const text=dailyReport();
  try {
    await navigator.clipboard.writeText(text);
    $('#copyDaily').textContent='已复制战报';
  } catch { window.prompt('请手动复制每日战报',text); }
};
$('#backSelect').onclick=menu;
$('#classic').onclick=start;
$('#guide').onclick=()=>info(false);
$('#atlas').onclick=()=>info(true);
$('#mute').onclick=mute; $('#full').onclick=fullscreen;
$('#rotate').onclick=toggleLandscape;
$('.close').onclick=menu;
$('#shade').onclick=e=>{
  if (e.target!==$('#shade')) return;
  if (mode==='info') menu();
  else if (mode==='archive') archiveBack();
};
$('#primary').onclick=()=>{
  if (mode==='pause') resume();
  else if (mode==='cleared') showStory('radio');
  else if (mode==='lost' && checkpoint) enterChapter();
  else if (g.route) selectTape(g.rush);
  else start();
};
$('#home').onclick=menu;
$('#retry').onclick=()=>{
  leaveRun();
  if (g.route) selectTape(g.rush);
  else start();
};
window.addEventListener('pointerdown',e=>{
  sound.unlock();
  if (e.pointerType==='touch') setTouchMode(true);
  else if (e.pointerType==='mouse') setTouchMode(false);
},true);
window.addEventListener('touchstart',()=>sound.unlock(),{passive:true});

function bindJoystick(zone,onMove,onEnd) {
  const base=zone.querySelector('.joyBase'), knob=zone.querySelector('.joyKnob');
  let id=null, ox=0, oy=0, maxR=44;
  function clear() {
    id=null;
    base.classList.remove('active');
    base.style.left=''; base.style.top=''; base.style.right=''; base.style.bottom='';
    knob.style.transform='';
    onEnd();
  }
  resetJoysticks.push(clear);
  zone.addEventListener('pointerdown',e=>{
    if (mode!=='play' || g.finish || id!==null) return;
    e.preventDefault();
    setTouchMode(true); sound.unlock();
    id=e.pointerId;
    try { zone.setPointerCapture(id); } catch {}
    const rect=zone.getBoundingClientRect(), rot=isRotated();
    const zw=rot?rect.height:rect.width, zh=rot?rect.width:rect.height;
    const lx=rot?e.clientY-rect.top:e.clientX-rect.left;
    const ly=rot?rect.right-e.clientX:e.clientY-rect.top;
    const size=base.offsetWidth || 108;
    const half=size/2;
    maxR=Math.max(32,size*0.42);
    const bx=clamp(lx,half+6,Math.max(half+6,zw-half-6));
    const by=clamp(ly,half+6,Math.max(half+6,zh-half-6));
    ox=rot?rect.right-by:rect.left+bx;
    oy=rot?rect.top+bx:rect.top+by;
    base.style.left=(bx-half)+'px'; base.style.top=(by-half)+'px';
    base.style.right='auto'; base.style.bottom='auto';
    base.classList.add('active');
    knob.style.transform='translate(0px,0px)';
    onMove(0,0,0,0,true);
  });
  zone.addEventListener('pointermove',e=>{
    if (e.pointerId!==id) return;
    e.preventDefault();
    const rdx=e.clientX-ox, rdy=e.clientY-oy;
    const dx=isRotated()?rdy:rdx, dy=isRotated()?-rdx:rdy;
    const d=Math.hypot(dx,dy);
    const k=d>maxR?maxR/d:1;
    knob.style.transform='translate('+(dx*k).toFixed(1)+'px,'+(dy*k).toFixed(1)+'px)';
    const dead=10;
    if (d<=dead) { onMove(0,0,0,0,false); return; }
    const raw=clamp((d-dead)/(maxR-dead),0,1);
    const smooth=clamp((d-dead)/(maxR*.62-dead),0,1);
    onMove(dx/d,dy/d,raw,smooth,false);
  });
  const finish=e=>{ if (e.pointerId===id) clear(); };
  zone.addEventListener('pointerup',finish);
  zone.addEventListener('pointercancel',finish);
  zone.addEventListener('lostpointercapture',finish);
}

bindJoystick($('#moveZone'),
  (nx,ny,_raw,smooth)=>{ touchInput.moveX=nx*smooth; touchInput.moveY=ny*smooth; },
  ()=>{ touchInput.moveX=0; touchInput.moveY=0; }
);
bindJoystick($('#aimZone'),
  (nx,ny,raw)=>{
    if (raw>0) {
      touchInput.aiming=true;
      touchInput.aimAngle=Math.atan2(ny,nx);
      touchInput.aimMag=raw;
    } else {
      touchInput.aiming=false;
    }
  },
  ()=>{ touchInput.aiming=false; touchInput.firing=false; touchInput.aimMag=0; }
);

function haptic(ms) {
  if (shakeScale>0 && navigator.vibrate) navigator.vibrate(ms);
}
btnDash.addEventListener('pointerdown',e=>{
  e.preventDefault(); e.stopPropagation();
  sound.unlock();
  if (mode!=='play' || g.finish) return;
  const ready=g.p.dashCd<=0;
  dash();
  if (ready) haptic(12);
});
btnReload.addEventListener('pointerdown',e=>{
  e.preventDefault(); e.stopPropagation();
  sound.unlock();
  if (mode!=='play' || g.finish) return;
  reload();
  haptic(8);
});
btnSwap.addEventListener('pointerdown',e=>{
  e.preventDefault(); e.stopPropagation();
  sound.unlock();
  if (mode!=='play' || g.finish) return;
  swap();
  haptic(8);
});
$('#touchPause').addEventListener('pointerdown',e=>{
  e.preventDefault(); e.stopPropagation();
  sound.unlock();
  pause();
});
$('#touchRotate').addEventListener('pointerdown',e=>{
  e.preventDefault(); e.stopPropagation();
  toggleLandscape();
});

function syncTouchHUD() {
  if (!touchInput.active || mode!=='play' || !g) return;
  const p=g.p, mag=capacity(p.gun);
  const armoryKey=g.armory.join(',')+':'+p.gun+':'+g.evolved.join(',');
  if (armoryKey!==touchArmoryKey) {
    touchArmoryKey=armoryKey;
    swapLabel.textContent=gunName(p.gun).slice(0,2);
    touchWeapons.replaceChildren();
    g.armory.forEach((id,i)=>{
      const btn=document.createElement('button');
      btn.type='button';
      btn.className='wBtn'+(id===p.gun?' active':'');
      btn.innerHTML='<span><b>'+(i+1)+'</b>'+gunName(id)+'</span>';
      btn.addEventListener('pointerdown',e=>{
        e.preventDefault(); e.stopPropagation();
        sound.unlock();
        if (mode==='play' && !g.finish) { swap(id); haptic(8); }
      });
      touchWeapons.append(btn);
    });
  }
  const cd=p.dashCd, delay=dashDelay();
  const ratio=cd>0?clamp(cd/delay,0,1):0;
  btnDash.style.setProperty('--cd',ratio.toFixed(3));
  btnDash.classList.toggle('ready',cd<=0);
  btnDash.classList.toggle('cooling',cd>0);
  const dText=cd>0?cd.toFixed(1)+'s':'冲刺';
  if (dText!==lastDashText) { lastDashText=dText; dashLabel.textContent=dText; }
  btnReload.classList.toggle('reloading',p.reload>0);
  const rText=melee(p.gun)?'近战':p.reload>0?(device(p.gun)?'冷却中':'换弹中'):p.ammo[p.gun]+'/'+mag;
  if (rText!==lastReloadText) { lastReloadText=rText; reloadLabel.textContent=rText; }
}

function point(e) {
  const box=canvas.getBoundingClientRect();
  if (isRotated()) {
    aim.x=clamp((e.clientY-box.top)*mapW/box.height,0,mapW);
    aim.y=clamp((box.right-e.clientX)*mapH/box.width,0,mapH);
  } else {
    aim.x=clamp((e.clientX-box.left)*mapW/box.width,0,mapW);
    aim.y=clamp((e.clientY-box.top)*mapH/box.height,0,mapH);
  }
}
canvas.addEventListener('pointermove',e=>{ if (e.pointerType!=='touch') point(e); });
canvas.addEventListener('pointerdown',e=>{
  if(e.pointerType==='touch' || mode!=='play' || g.finish) return;
  point(e);
  if(e.button===0) { aim.held=true; aim.click=true; }
  if(e.button===2) swap();
});
document.addEventListener('contextmenu',e=>e.preventDefault());
window.addEventListener('pointerup',e=>{ if(e.pointerType!=='touch' && e.button===0) aim.held=false; });
window.addEventListener('pointercancel',release);
window.addEventListener('keydown',e=>{
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  const k=e.code;
  if (k==='Escape' && !itemInfo.hidden) { itemInfo.hidden=true; return; }
  if(k==='KeyM') { mute(); return; }
  if(k==='KeyF') { fullscreen(); return; }
  if(mode==='camp') return;
  if (mode==='archive') {
    if (k==='Escape') archiveBack();
    return;
  }
  if (mode==='map' || mode==='event') {
    if (/^Digit[123]$/.test(k)) $('#paths').children[Number(k.at(-1))-1]?.click();
    return;
  }
  if (mode==='select') {
    if (k==='Escape') menu();
    if (/^Digit[1-5]$/.test(k)) $('#tapes').children[Number(k.at(-1))-1]?.click();
    return;
  }
  if(stories[mode]) {
    if (k==='Enter' || k==='Space') { e.preventDefault(); $('#readOn').click(); }
    return;
  }
  if(mode==='level' || mode==='lab') {
    if(/^Digit[123]$/.test(k)) pick(Number(k.at(-1))-1);
    if(mode==='level' && k==='KeyR') $('#refresh').click();
    return;
  }
  if(k==='Escape' && mode==='menu') { settings.open=false; return; }
  if(k==='Escape' || k==='KeyP') { if (mode==='info') menu(); else pause(); return; }
  if(mode!=='play' && settings.contains(e.target)) return;
  if((k==='Space' || k==='Enter') && e.target.tagName==='BUTTON') return;
  if (mode!=='play') {
    if (k==='Enter' || k==='Space') {
      e.preventDefault();
      if(mode==='menu') selectTape();
      else if(mode!=='info') $('#primary').click();
    }
    return;
  }
  e.preventDefault();
  if (g.finish) return;
  setTouchMode(false);
  keys.add(k);
  if (k==='Space' || k==='ShiftLeft') dash();
  if (k==='KeyR') reload();
  if (k==='KeyQ') swap();
  if (/^Digit[1-5]$/.test(k)) {
    const id=g.armory[Number(k.at(-1))-1];
    if (id!==undefined) swap(id);
  }
});
window.addEventListener('keyup',e=>keys.delete(e.code));
function loseFocus() {
  release();
  if (mode==='play') pause();
}
window.addEventListener('blur',loseFocus);
document.addEventListener('visibilitychange',()=>{ if(document.hidden) loseFocus(); });
function frame(now) {
  const dt=clamp((now-prev)/1000,0,.06);
  prev=now;
  if (mode==='menu' || mode==='info') titleScreen(dt);
  if (mode==='play') {
    if (!g.finish && !(g.stage===coldStore && finalWave() && !g.boss)) sound.music(finalWave(),g.stage===coldStore);
    let left=dt;
    // Consume hit-stop in real time and subdivide movement to keep fast attacks collidable.
    while (left>0 && mode==='play') {
      if (g.freeze>0) {
        const hold=Math.min(left,g.freeze);
        g.freeze-=hold; left-=hold;
      } else {
        const step=Math.min(left,1/90);
        update(step); left-=step;
      }
    }
    render();
    syncTouchHUD();
  }
  requestAnimationFrame(frame);
}
const art=[pier,hunter,seals,freezer,iceSeals,laboratory,mutants,labSeals,crew,tapes,yard];
artTotal=art.length;
showBest();
Promise.all(art.map(img=>img.decode().then(()=>{ artLoaded++; if (mode==='menu') showBest(); }))).then(()=>{
  prepareArt();
  $('#classic').disabled=$('#start').disabled=$('#archiveBtn').disabled=$('#rushBtn').disabled=$('#dailyBtn').disabled=false;
}).catch(()=>{ $('#start').textContent='请检查图片文件'; });
requestAnimationFrame(frame);
