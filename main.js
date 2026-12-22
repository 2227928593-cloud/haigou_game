// Input, touch controls, layout and the frame loop. Screens live in screens.js.
let prev=0;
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

const touchControls=$('#touchControls'), touchWeapons=$('#touchWeapons');
const btnDash=$('#btnDash'), dashLabel=$('#dashLabel');
const btnReload=$('#btnReload'), reloadLabel=$('#reloadLabel');
const btnSwap=$('#btnSwap'), swapLabel=$('#swapLabel');
let touchArmoryKey='', lastDashText='', lastReloadText='';
const resetJoysticks=[];

function isRotated() {
  return document.body.classList.contains('force-landscape');
}
// One place decides the layout. CSS sizes everything in rem from here:
// wide (desktop, 80 rem across), phone (short landscape) and tall (portrait).
function layout() {
  const [w,h]=isRotated()?[window.innerHeight,window.innerWidth]:[window.innerWidth,window.innerHeight];
  const kind=h>w?'tall':h<=540?'phone':'wide';
  const size=kind==='wide'?Math.max(9,Math.min(w,h*16/9)/80):kind==='phone'?clamp(Math.min(w/50,h/24.4),12,19):clamp(w/24.4,13,21);
  document.documentElement.dataset.layout=kind;
  hudZoom=kind==='tall' && w<600?1.35:1;
  document.documentElement.style.fontSize=size.toFixed(2)+'px';
}
function isLandscapeView() {
  return window.innerWidth>window.innerHeight || isRotated();
}
function syncRotateButtons() {
  const physicalPortrait=window.innerWidth<=window.innerHeight;
  if (!physicalPortrait && isRotated()) document.body.classList.remove('force-landscape');
  layout();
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
$('#mute').onclick=mute; $('#full').onclick=fullscreen;
$('#rotate').onclick=toggleLandscape;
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
    if (k==='Enter' && e.target.tagName!=='BUTTON') departTape();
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
// Canvas text only picks up a bundled font once something has asked for it.
for (const font of ['900 16px "BT Text"','16px "BT Number"','16px "BT Stencil"']) document.fonts?.load(font,'血0').catch(()=>{});
const art=[pier,hunter,seals,freezer,iceSeals,laboratory,mutants,labSeals,crew,tapes,yard];
artTotal=art.length;
showBest();
Promise.all(art.map(img=>img.decode().then(()=>{ artLoaded++; if (mode==='menu') showBest(); }))).then(()=>{
  prepareArt(); showBest();
  $('#classic').disabled=$('#start').disabled=$('#archiveBtn').disabled=$('#rushBtn').disabled=$('#dailyBtn').disabled=false;
}).catch(()=>{ $('#start span').textContent='请检查图片文件'; });
requestAnimationFrame(frame);
