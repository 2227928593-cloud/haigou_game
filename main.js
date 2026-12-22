const surf=$('#surf').getContext('2d');
const motes=Array.from({length:69},()=>[rand(0,W),rand(0,H),rand(.4,1.5)]);
let prev=0, tapeTime=0, best=0;
try { best=Number(localStorage.getItem('blood-tide-best'))||0; } catch {}
const settings=$('#settings'), shakeInput=$('#shake');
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
function showBest() {
  $('#best').textContent=best?'最高分  '+String(best).padStart(7,'0'):'';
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
  touchInput.active=on;
  document.body.classList.toggle('touch',on);
  if (!on) resetJoysticks.forEach(fn=>fn());
  updateTouchVisibility();
}
setTouchMode(window.matchMedia('(pointer: coarse)').matches);

function release() {
  keys.clear(); aim.held=false; aim.click=false;
  resetJoysticks.forEach(fn=>fn());
}
function resume() {
  sound.unlock();
  release(); mode='play';
  if (settings.contains(document.activeElement)) document.activeElement.blur();
  settings.open=false;
  $('#shade').hidden=true; $('#title').hidden=true; canvas.hidden=false;
  $('#screen').className='play running';
  updateTouchVisibility();
  prev=performance.now();
}
function start() {
  if ($('#start').disabled) return;
  touchArmoryKey='';
  canvas.setAttribute('aria-label','血潮 第一章 07 号码头');
  newGame(); resume(); sound.fx('rack');
}
function menu() {
  checkpoint=null;
  mode='menu'; release();
  settings.open=false;
  $('#shade').hidden=true; $('#title').hidden=false; canvas.hidden=true;
  $('#screen').className='';
  updateTouchVisibility();
  showBest();
}
function panel(id) {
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
  $('#cleared').textContent='第三章　/　北岸研究所';
  $('#supply h1').textContent='声呐强化';
  $('#pickHint').textContent='免费选择一项，研究所内生效　·　冷库强化已结束';
  $('#reroll').hidden=true;
  $('#choices').replaceChildren();
  labRewards.forEach(([,name,desc,icon],i)=>{
    const art='<svg class="statIcon" viewBox="0 0 24 24"><path d="'+attributes[icon][4]+'"/></svg>';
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
  $('#cleared').textContent='LV.'+(p.level-p.pending+1)+'　/　'+g.stage.name+'　·　第 '+(g.wave+1)+' 关'+(p.pending>1?'　还有 '+(p.pending-1)+' 次':'');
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
    g.perk=labRewards[index]; sound.fx('med'); openCamp(); return;
  }
  if (takeStat(index)) finishBattle();
}
let inventory=false, workbench=null;
function openCamp() {
  mode='camp'; panel('camp');
  inventory=false;
  workbench=null;
  rollShop();
  $('#face').getContext('2d').drawImage(items[3],0,0,96,90);
  $('#campWave').textContent=g.stage.name+'　/　第 '+(g.wave+1)+' 关 · '+g.stage.missions[g.wave]+
    (timeLimit()?'　生存 '+timeLimit()+' 秒':'　不限时');
  $('#depart').textContent=finalWave()?'迎战'+g.stage.bossName:'进入第 '+(g.wave+1)+' 关';
  renderCamp();
}
function renderCamp() {
  $('#attributes').replaceChildren();
  for (const [key,[label]] of Object.entries(attributes)) {
    const row=document.createElement('div');
    row.className='statRow';
    row.innerHTML='<span>'+label+'</span><strong>'+displayStat(key)+'</strong>';
    $('#attributes').append(row);
  }
  const p=g.p;
  $('#rank').textContent='LV.'+p.level+'   ·   '+p.hp+' / '+maxHP()+' HP';
  $('#exp').textContent='经验  '+p.xp+' / '+xpNeeded();
  $('#wallet').textContent=p.coins+' 金币';
  $('#slots').textContent='携带 '+g.armory.length+' / '+g.slots;
  $('#campHint').textContent=g.stage===researchLab?g.perk[1]+'　'+(finalWave()?'长鸣时踏入声呐台，打断召唤！':
    g.wave===1?'先击杀噪鳍，踏入右侧 B 台。':'踏入声呐台引诱敌人，声波带可控场。'):
    finalWave() && g.stage===coldStore?'描边变红时侧闪，引它撞下方钢板。':
    pendingFan()?'进入黄圈启动风机，冷气只冻敌人。':
    '锁定可保留商品和价格，刷新与换关均有效。';
  const stock=$('#stock'), nav=$('#shopNav');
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
    const buy=button(row,price===undefined?sold:price+' 金',()=>{ buyItem(id,part); renderCamp(); },'buy');
    buy.disabled=price===undefined || p.coins<price;
    buy.dataset.grade=grade;
    if (grade && price!==undefined) buy.textContent=(grade===2?'八折 ':'九折 ')+buy.textContent;
  };
  if (workbench!==null) {
    const id=workbench;
    $('#shopTitle').textContent=guns[id].name+' · 部件';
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
    const refresh=button(nav,'刷新 '+shopRollPrice()+' 金',()=>{ rollShop(true); renderCamp(); },'refreshShop');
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
    if (id>=stockTypes) {
      const [name,gain,unit,desc,icon]=attributes[reserveStats[id-stockTypes]];
      stats.innerHTML='<b>'+name+'</b><span>增益</span><small>本局 +'+gain+unit+'</small>'+
        '<svg viewBox="0 0 24 24"><path d="'+icon+'"/></svg>';
      row.title=desc;
      row.append(stats);
    } else if (id>=guns.length) {
      const i=id-guns.length, cold=i>=7;
      const [,name,desc,icon]=cold?coldRewards[i-7]:rewards[i];
      const tile=cold?icon:i;
      const art=document.createElement('i');
      if (i===6) art.textContent='+1';
      else art.style.backgroundPosition=tile%3*50+'% '+Math.floor(tile/3)*50+'%';
      const brief=['弹匣 +50%，立即补满','受到伤害 −30%','手持伤害 +25%','冲刺冷却 0.9 秒，落点放电','命中回血 3，冷却 0.6 秒','双锯环绕，每击 75 伤害','携带上限 +1，最多 5 把','冻结或破甲目标增伤 35%','冲刺冻结或减速 1.5 秒','每关开场获得 30 护盾'];
      stats.innerHTML='<b>'+name+'</b><span>'+(cold?'冷库限一':'增益')+'</span><small>'+brief[i]+'</small>';
      row.title=desc;
      row.append(art,stats);
    } else {
      const icon=surface(140,76),ctx=icon.getContext('2d');
      ctx.translate(32,45); ctx.rotate(-.31); ctx.scale(2,2); gunArt(id,ctx);
      stats.innerHTML='<b>'+guns[id].name+'</b>'+(inventory?'':'<span>武器</span>')+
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
function showStatus(state) {
  mode=state; panel('status');
  const paused=state==='pause', won=state==='won', cleared=state==='cleared';
  const retryChapter=state==='lost' && !!checkpoint;
  const chapter=g.stage===researchLab?'研究所':'冷库';
  settings.open=paused && !touchInput.active;
  const loadout=g.picks.map(id=>rewards[id][1]);
  if (g.perk) loadout.push(g.perk[1]);
  $('#loadout').textContent=loadout.join('   ·   ');
  const record=!paused && g.score>best;
  if (record) {
    best=g.score;
    try { localStorage.setItem('blood-tide-best',String(best)); } catch {}
  }
  $('#eyebrow').textContent='赤湾   /   '+g.stage.name+'   ·   第 '+(g.wave+1)+' 关';
  $('#status h1').textContent=paused?'已暂停':cleared?'码头守住了':won?'信号已切断':'葬身血潮';
  $('#result').textContent=(record?'新纪录  ':'得分  ')+g.score+'     击杀  '+g.kills+'     最高连杀  '+g.maxCombo
    +'\nLV.'+g.p.level+'     金币  '+g.p.coins+'     携带  '+g.armory.length+'/'+g.slots;
  $('#primary').textContent=paused?'继续游戏':cleared?'前往赤湾冷库':retryChapter?'重新挑战'+chapter:'再来一局';
  $('#retry').textContent=checkpoint?'从头开始':'重新开始';
  $('#retry').hidden=!paused && !retryChapter;
  $('#statusNote').textContent=cleared?'保留装备和成长，进入冷库前恢复全部生命。':
    retryChapter?'重试将回到'+chapter+'整备前，可重新选择强化。返回菜单会结束本局。':
    won?'三章完成　/　30 关全部通过':'';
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
$('#start').onclick=start;
$('#guide').onclick=()=>info(false);
$('#atlas').onclick=()=>info(true);
$('#mute').onclick=mute; $('#full').onclick=fullscreen;
$('#rotate').onclick=toggleLandscape;
$('.close').onclick=menu;
$('#shade').onclick=e=>{ if (mode==='info' && e.target===$('#shade')) menu(); };
$('#primary').onclick=()=>{
  if (mode==='pause') resume();
  else if (mode==='cleared') showStory('radio');
  else if (mode==='lost' && checkpoint) enterChapter();
  else start();
};
$('#home').onclick=menu;
$('#retry').onclick=start;
window.addEventListener('pointerdown',e=>{
  sound.unlock();
  if (e.pointerType==='touch') setTouchMode(true);
  else if (e.pointerType==='mouse') setTouchMode(false);
});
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
  (nx,ny,raw,_smooth,isStart)=>{
    touchInput.firing=true;
    if (raw>0) {
      touchInput.aiming=true;
      touchInput.aimAngle=Math.atan2(ny,nx);
      touchInput.aimMag=raw;
    } else if (!isStart) {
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
  const p=g.p, gun=guns[p.gun], mag=capacity(p.gun);
  const armoryKey=g.armory.join(',')+':'+p.gun;
  if (armoryKey!==touchArmoryKey) {
    touchArmoryKey=armoryKey;
    swapLabel.textContent=gun.name.slice(0,2);
    touchWeapons.replaceChildren();
    g.armory.forEach((id,i)=>{
      const btn=document.createElement('button');
      btn.type='button';
      btn.className='wBtn'+(id===p.gun?' active':'');
      btn.innerHTML='<span><b>'+(i+1)+'</b>'+guns[id].name+'</span>';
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
  const rText=p.gun===5?'近战':p.reload>0?(p.gun===6?'冷却中':'换弹中'):p.ammo[p.gun]+'/'+mag;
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
  if(k==='KeyM') { mute(); return; }
  if(k==='KeyF') { fullscreen(); return; }
  if(mode==='camp') return;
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
      if(mode==='menu') start();
      else if(mode!=='info') $('#primary').click();
    }
    return;
  }
  e.preventDefault();
  if (g.finish) return;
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
showBest();
Promise.all([pier,hunter,seals,freezer,iceSeals,laboratory,mutants,labSeals].map(img=>img.decode())).then(()=>{
  prepareArt();
  $('#start').disabled=false;
}).catch(()=>{ $('#start').textContent='请检查图片文件'; });
requestAnimationFrame(frame);
