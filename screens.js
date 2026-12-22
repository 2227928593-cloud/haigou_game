// Every DOM screen: title, tape selection, archive, camp, routes, story and results.
// Game rules live in game.js, campaign.js and meta.js. Input and the frame loop live in main.js.
const PLAY='<svg class="solid" viewBox="0 0 26 30" aria-hidden="true"><path d="M0 0L26 15L0 30Z"/></svg>';
const LOCK='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 11h14v9H5zM8 11V7a4 4 0 0 1 8 0v4"/></svg>';
function make(tag,cls='',html='') {
  const el=document.createElement(tag);
  if (cls) el.className=cls;
  if (html) el.innerHTML=html;
  return el;
}
function button(parent,html,action,cls='') {
  const btn=make('button',cls,html);
  btn.type='button'; btn.onclick=action;
  parent.append(btn);
  return btn;
}
function meter(value,max) {
  return '<span class="meter"><i style="width:'+Math.min(100,100*value/max)+'%"></i></span>';
}
const pips=(count,on)=>'<span class="pips">'+Array.from({length:count},(_,i)=>'<i'+(i<on?' class="on"':'')+'></i>').join('')+'</span>';

/* Title */
const surf=$('#surf').getContext('2d');
const SURF_W=872, SURF_H=941;
const motes=Array.from({length:52},()=>[fxRand(0,SURF_W),fxRand(0,SURF_H),fxRand(.5,1.7)]);
let tapeTime=0, best=0, artLoaded=0, artTotal=1;
try { best=Number(localStorage.getItem('blood-tide-best'))||0; } catch {}
function showBest() {
  const ready=artLoaded>=artTotal;
  $('#start span').textContent=ready?'开始游戏':'载入中 '+artLoaded+' / '+artTotal;
  const marks=[['最高分',best.toLocaleString('en-US')],['127 号铜牌',metaSave.medals],['最高警戒',metaSave.maxAlert]];
  if (metaSave.bestEndless>0) marks.push(['无尽最高','第 '+(18+metaSave.bestEndless)+' 波']);
  $('#best').replaceChildren(...marks.map(([label,value])=>{
    const mark=make('div'), name=make('span'), number=make('b');
    name.textContent=label; number.textContent=value;
    mark.append(name,number);
    return mark;
  }));
}
function titleScreen(dt) {
  tapeTime+=dt;
  const t=tapeTime;
  surf.clearRect(0,0,SURF_W,SURF_H);
  for (const [x,y,k] of motes) {
    const sx=(x+k*t*9)%SURF_W, sy=SURF_H-(y+k*t*24)%SURF_H;
    surf.globalAlpha=.36+.33*Math.sin(x+t*2);
    surf.fillStyle=sy>560?'#94ffff':'#ffcb5c';
    surf.fillRect(Math.floor(sx),Math.floor(sy),k*3,k*3);
  }
  surf.globalAlpha=1;
  const eye=surf.createRadialGradient(386,192,0,386,192,46);
  eye.addColorStop(0,'rgba(255,0,8,'+(.4+Math.sin(t*3)*.3)+')'); eye.addColorStop(1,'rgba(255,0,8,0)');
  surf.fillStyle=eye; surf.fillRect(340,146,92,92);
}

/* Shared panel plumbing */
function panel(id) {
  $('#itemInfo').hidden=true;
  $('#receipt').textContent='';
  $('#title').hidden=true;
  $('#shade').hidden=false;
  for (const article of $('#shade').children) article.hidden=article.id!==id;
  $('#shade').scrollTop=0;
  $('#stage').classList.remove('running');
  release(); updateTouchVisibility();
}
function resume() {
  $('#itemInfo').hidden=true; $('#receipt').textContent='';
  sound.unlock();
  release(); mode='play';
  if (settings.contains(document.activeElement)) document.activeElement.blur();
  settings.open=false;
  showCanvas(); $('#shade').hidden=true;
  $('#stage').classList.add('running');
  updateTouchVisibility();
  prev=performance.now();
}
function showCanvas() {
  $('#title').hidden=true; canvas.hidden=false;
  $('#stage').classList.add('play');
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
  $('#stage').classList.remove('play','running');
  updateTouchVisibility();
  showBest();
}
function info(atlas) {
  mode='info'; sound.fx('click');
  panel('info');
  $('#info h1').textContent=atlas?'海狗图鉴':'操作说明';
  $('#instructions').hidden=atlas; $('#bestiary').hidden=!atlas;
}

/* Tape selection */
const heroColors={chen:['#cf2f1a','#ad2613','#dc432d'],lin:['#1c6673','#144f5a','#267c8a'],sheng:['#6b3a8c','#532b6e','#7e49a1'],
  zhuang:['#a8551b','#8a4312','#bd672b'],zhou:['#3c5f86','#2e4b6c','#4b719b']};
let selectRush=false, pickedHero='chen', archiveTab='tapes', archiveBack=menu;
function renderRunMods() {
  const box=$('#runMods');
  box.replaceChildren();
  const row=make('div','alertRow','<b>警戒</b>');
  for (let lv=0;lv<=5;lv++) {
    const b=button(row,String(lv),()=>{ setAlertLevel(lv); sound.fx('click'); renderRunMods(); renderTapeNote(); });
    b.setAttribute('aria-pressed',metaSave.alert===lv);
    b.disabled=lv>metaSave.maxAlert;
    b.title=ALERT_DESCS[lv];
  }
  const raw=make('label'), box2=make('input');
  box2.type='checkbox'; box2.checked=metaSave.rawMode;
  box2.onchange=()=>{ toggleRawMode(box2.checked); sound.fx('click'); renderTapeNote(); };
  raw.title='关闭基因血清加成，单独记录成绩';
  raw.append(box2,document.createTextNode('原档模式'));
  box.append(row,raw);
}
function renderTapeNote() {
  const actor=characters[pickedHero];
  $('#tapeNote').innerHTML=(selectRush?'四场首领战。Lv.8、600 金币开局。':'三幕，十八关。专属捷径：'+actor.path+'。')+
    (metaSave.rawMode?'原档模式关闭血清加成。':'')+'<br>'+ALERT_DESCS[metaSave.alert].replace(' · ','：').replaceAll(' · ','，');
  $('#departTape span').textContent=selectRush?actor.name+'出战':('从 '+areas[actor.area].name+' 出发').replace(/从 (?=\D)| (?=出发)/g,m=>m.trim());
}
function renderTapes() {
  const row=$('#tapes');
  row.replaceChildren();
  Object.entries(characters).forEach(([hero,actor],i)=>{
    const unlocked=heroUnlocked(hero), open=hero===pickedHero;
    const crate=button(row,'',()=>pickHero(hero),'crate'+(open?' open':'')+(unlocked?'':' sealed'));
    crate.dataset.hero=hero;
    crate.setAttribute('aria-pressed',open);
    ['--c1','--c2','--c3'].forEach((name,k)=>crate.style.setProperty(name,heroColors[hero][k]));
    const gear=actor.loadout.map(id=>tapeGuns[id].name).concat(hero==='sheng'?[decoyItem[1]]:[]);
    const need=HERO_UNLOCKS[hero];
    crate.innerHTML='<span class="pic">'+(unlocked?i<3?'<i style="background-position:'+i*50+'% 0"></i>':'':'<b class="seal">'+LOCK+'</b>')+
      '<span class="code"><span>TAPE 0'+(i+1)+'</span><b>'+(i+1)+'</b></span></span>'+
      '<span class="who"><b>'+actor.name+'</b><small>'+actor.role+'</small></span>'+
      (unlocked?'<span class="facts"><span><i>装备</i>'+gear.join('、')+'</span><span><i>特性</i>'+actor.bonus.replaceAll(' · ','，')+
        '</span><span><i>代价</i>'+actor.cost.replaceAll(' · ','，')+'</span></span>'+
        '<span class="from">起点<br>'+(selectRush?dock.name:areas[actor.area].name)+'</span>':
        '<span class="need"><span>'+need.free+'</span>'+(hero==='zhuang'?meter(metaSave.meleeKills,150):'')+
        '<em>或 '+need.cost+' 铜牌解密</em></span>');
    if (unlocked && i>=3 && players[i]) {
      const pic=surface(104,104);
      pic.getContext('2d').drawImage(players[i],0,0);
      crate.querySelector('.pic').prepend(pic);
    }
  });
  renderTapeNote();
}
function pickHero(hero) {
  // Spending medals only happens on the priced button in the archive.
  if (!heroUnlocked(hero)) { openArchive('unlocks',()=>selectTape(selectRush)); return; }
  if (hero!==pickedHero) {
    pickedHero=hero; sound.fx('rack');
    renderTapes();
  }
  $('#departTape').focus({preventScroll:true});
}
function selectTape(rush=false) {
  if ($('#start').disabled) return;
  selectRush=rush===true;
  if (!heroUnlocked(pickedHero)) pickedHero='chen';
  mode='select'; panel('selection'); sound.fx('rack');
  $('#selection h1').textContent=selectRush?'首领连战':'选择录像带';
  renderRunMods(); renderTapes();
  $('#departTape').focus({preventScroll:true});
}
function departTape() {
  if (mode!=='select') return;
  if (selectRush) { startBossRush(pickedHero); showCanvas(); render(); offerLevel(); }
  else { startTape(pickedHero); showAct(); }
}

/* Archive */
function archiveCard(title,small,html,done) {
  const card=make('div','plateCard'+(done?' done':''),'<h3>'+title+'<small>'+small+'</small></h3>'+html);
  $('#archiveBody').append(card);
  return card;
}
function openArchive(tab=archiveTab,back=archiveBack) {
  if ($('#start').disabled) return;
  archiveBack=back;
  $('#closeArchive').textContent=back===menu?'返回菜单':'返回选角';
  archiveTab=tab; mode='archive'; panel('archive'); sound.fx('click');
  $('#medalCount').textContent=metaSave.medals;
  const tabs=$('#archiveTabs'); tabs.replaceChildren();
  for (const [id,label] of [['tapes','录像带柜'],['talents','基因血清'],['unlocks','角色解密'],['lore','暗线档案']])
    button(tabs,label,()=>openArchive(id)).setAttribute('aria-pressed',id===tab);
  $('#archiveBody').replaceChildren();
  if (tab==='tapes') {
    const names={dock:'血夜逃生',lab:'寂静海岸',ship:'远海回声'};
    for (const [hero,actor] of Object.entries(characters)) {
      const rec=metaSave.records[hero]||{endings:[],maxAlert:-1,rawBest:-1};
      const grade=n=>n>=0?'警戒 '+n:'无';
      archiveCard(actor.name,actor.role,'<p>结局　'+(rec.endings.map(e=>names[e]||e).join('、')||'尚未通关')+'</p><p>最高通关　'+
        grade(rec.maxAlert)+'</p><p>原档最高　'+grade(rec.rawBest)+'</p>',rec.endings.length);
    }
    archiveCard('终局战绩','','<p>无尽最高　'+(metaSave.bestEndless?'第 '+(18+metaSave.bestEndless)+' 波':'无')+'</p><p>首领连战最高分　'+
      (metaSave.bestRush||'无')+'</p><p>近战累计击杀　'+metaSave.meleeKills+'</p>');
  } else if (tab==='talents') {
    for (const [key,def] of Object.entries(TALENT_DEFS)) {
      const lv=metaSave.talents[key]||0, maxed=lv>=def.max, cost=def.costs[lv];
      const card=archiveCard(def.name,'LV.'+lv+' / '+def.max,pips(def.max,lv)+'<p>'+def.desc(lv)+'</p>',maxed);
      button(card,maxed?'已满级':'注射　'+cost+' 铜牌',()=>{ if (upgradeTalent(key)) { sound.fx('buy'); openArchive('talents'); } },'pay')
        .disabled=maxed || metaSave.medals<cost;
    }
  } else if (tab==='unlocks') {
    for (const [hero,need] of Object.entries(HERO_UNLOCKS)) {
      const unlocked=heroUnlocked(hero), actor=characters[hero];
      const card=archiveCard(actor.name,actor.role,'<p>'+actor.bonus.replaceAll(' · ','，')+'</p><p>'+need.hint+'</p>'+
        (hero==='zhuang' && !unlocked?meter(metaSave.meleeKills,150)+'<p>近战击杀 '+metaSave.meleeKills+' / 150</p>':''),unlocked);
      button(card,unlocked?'已解密':'解密　'+need.cost+' 铜牌',()=>{
        if (!unlockHero(hero)) return;
        pickedHero=hero; sound.fx('evolve'); openArchive('unlocks');
      },'pay').disabled=unlocked || metaSave.medals<need.cost;
    }
  } else breeds.forEach((b,kind)=>{
    const kills=metaSave.kills[kind]||0, tiers=milestoneTiers(kind);
    const stage=tiers.filter(t=>kills>=t).length;
    archiveCard(b[0].replace(' · ','　'),'击杀 '+kills,meter(kills,tiers[Math.min(stage,2)])+'<p>里程碑　'+tiers.join(' / ')+'</p>'+
      (LORE_FILES[kind]?'<p class="lore">'+(stage?LORE_FILES[kind]:'达成第 1 档里程碑后解锁 1991 档案')+'</p>':''),stage);
  });
}

/* Routes and in-act events */
const routeInfo={
  cold:['风机冻结，钢板破甲','冰牙与裂晶','冷库道具，工程部件','coldstore'],
  cargo:['集装箱窄巷，可推油罐','钩爪与铁甲','近战重火，金币 +25%','cargo-yard'],
  lab:['声呐控场，切断广播','噪鳍与领鸣者','元素武器，声呐道具','research-lab'],
  dock:['暴雨突围，移速 +20%','狂暴海狗王与双冰牙','医疗包，金币 +20%','pier'],
  ship:['甲板巨浪，冲刺可穿浪','母体 000 号','隐藏终点，真结局']
};
function showRoutes(choices) {
  const {hero,act}=g.route;
  mode=choices?'event':'map'; panel('routes');
  const radio=choices && radioEvents.includes(choices[1]);
  $('#routeStamp').textContent=choices?'第 '+(act+1)+' 幕　第 '+(g.wave+1)+' 关完成':'第 '+(act+2)+' 幕';
  $('#routes h1').innerHTML=choices?(radio?'无线电<br>信号':'选择<br>下一步'):'选择<br>泊位';
  const steps=$('#routeSteps');
  steps.replaceChildren();
  const step=(no,name,note,cls)=>steps.append(make('div','step '+cls,'<b>'+no+'</b><span>'+name+'<small>'+note+'</small></span>'));
  if (choices) {
    step(act+1,g.stage.name,characters[hero].name,'done');
    steps.append(make('div','waves',pips(6,g.wave+1)));
  } else {
    if (act===1) step(1,areas[characters[hero].area].name,'已通过','done');
    step(act+1,g.stage.name,'击败'+bossName(),'done');
    step(act+2,'下一站',g.evidence?'持有线索 '+g.evidence+' 份':'选择目的地','next');
  }
  const paths=$('#paths');
  paths.replaceChildren();
  (choices||actRoutes()).forEach((key,i)=>{
    const berth=button(paths,'',()=>choices?takeNode(key):chooseArea(key),'berth');
    berth.dataset.path=key;
    const facts=rows=>'<span class="facts">'+rows.map(([k,v,gain])=>'<span'+(gain?' class="gain"':'')+'><i>'+k+'</i>'+v+'</span>').join('')+'</span>';
    if (choices) {
      const [name,cost,benefit,icon]=nodeEvents[key];
      berth.innerHTML='<span class="scene plate">'+itemIcon(icon)+'</span><b class="no">0'+(i+1)+'</b><strong>'+name+'</strong>'+
        facts([['条件',cost.replaceAll(' · ','，')],['收益',benefit.replaceAll(' · ','，'),true]])+
        '<span class="go">'+(radio?(i?'接听':'谢绝'):'前往')+'</span>';
    } else {
      const [mechanic,enemies,loot,file]=routeInfo[key];
      const special=key==='cold' && hero==='lin'?'断电红光，手摇风机 2 秒':key==='lab' && hero==='sheng'?'全频过载，声呐冷却减半':mechanic;
      berth.innerHTML=(file?'<span class="scene" style="background-image:url('+file+'.webp)"></span>':'<span class="scene deck">127</span>')+
        '<b class="no">0'+(i+1)+'</b><strong>'+areas[key].name.split(' · ')[0]+'</strong>'+
        facts([['场景',special],['敌群',enemies],['产出',loot,true]])+'<span class="go">前往</span>';
    }
  });
  sound.fx(radio?'radio':'rack');
}
function showAct() {
  touchArmoryKey='';
  canvas.setAttribute('aria-label','血潮 '+characters[g.route.hero].name+' · '+g.stage.name);
  showCanvas();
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

/* Classic chapter story */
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

/* Level and sonar upgrades */
function choiceCard(i,label,name,change,desc,art) {
  const card=button($('#choices'),'<span class="plate">'+art+'<b class="no">'+(i+1)+'</b></span><span class="kind">'+label+
    '</span><strong>'+name+'</strong>'+(change?'<em>'+change+'</em>':'')+'<span class="desc">'+desc+'</span>',()=>pick(i),'choice');
  return card;
}
function offerLab() {
  mode='lab'; panel('supply');
  $('#cleared').textContent=g.route?'第 '+(g.route.act+1)+' 幕，北岸研究所':'第三章，北岸研究所';
  $('#supply h1').textContent='声呐强化';
  $('#pickHint').textContent='免费选择一项道具，仅在本次研究所内生效';
  $('#reroll').hidden=true;
  $('#choices').replaceChildren();
  labRewards.forEach(([key,name,desc],i)=>choiceCard(i,'研究所专属',name,'',desc,itemIcon(key)));
}
function offerLevel() {
  mode='level'; panel('supply');
  g.options=rollStats(); g.rerolls=0;
  $('#supply h1').textContent='升级强化';
  $('#pickHint').textContent=touchInput.active?'选择一项，立即生效':'点击或按 1、2、3 选择强化，按 R 刷新';
  $('#reroll').hidden=false;
  renderLevel();
}
function renderLevel() {
  const p=g.p;
  $('#cleared').textContent='升至 LV.'+(p.level-p.pending+1)+'。'+g.stage.name+'，'+waveLabel()+(p.pending>1?'。还有 '+(p.pending-1)+' 次':'');
  $('#choices').replaceChildren();
  g.options.forEach(({key,grade,gain},i)=>{
    const [title,,unit,desc,icon]=attributes[key];
    const art='<svg class="statIcon" viewBox="0 0 24 24" aria-hidden="true"><path d="'+icon+'"/></svg>';
    choiceCard(i,grades[grade]+'强化',title+' +'+gain+unit,displayStat(key)+' → '+displayStat(key,p.stats[key]+gain),desc,art).dataset.grade=grade;
  });
  $('#balance').textContent=p.coins;
  $('#refresh').textContent='刷新选项　'+refreshPrice()+' 金';
  $('#refresh').disabled=p.coins<refreshPrice();
}
function pick(index) {
  if (mode==='lab' && labRewards[index]) {
    g.perk=labRewards[index]; sound.fx('med');
    if (g.route?.act===0) resume();
    else { openCamp(); notifyItem('已获得　'+g.perk[1],g.perk[0]); }
    return;
  }
  if (takeStat(index)) finishBattle();
}

/* Item icons, the held-item strip and its detail card */
const fieldIcons=['slot','shatter','nitro','shield','frequency','resonance','echo','magnet','capacitor','knee','contract','decoy'];
function atlasIcon(pos,cols,cls) {
  return '<i aria-hidden="true" class="loot '+cls+'" style="background-position:'+pos%cols*100/(cols-1)+'% '+Math.floor(pos/cols)*50+'%"></i>';
}
function itemIcon(key) {
  const index=fieldIcons.indexOf(key);
  if (index<0 && key==='flash') return atlasIcon(3,3,'');
  return index<0?atlasIcon(rewards.findIndex(r=>r[0]===key),3,''):atlasIcon(index,4,'field');
}
// Rail gun, launcher and flamethrower have painted art in the bottom row of the loot atlas.
function gunPicture(id) {
  if (id>=2 && id<=4) return make('span','gunPic',atlasIcon(id+4,3,''));
  const icon=surface(150,96), ctx=icon.getContext('2d');
  ctx.translate(36,60); ctx.rotate(-.34); ctx.scale(2,2); gunArt(id,ctx);
  icon.className='gunPic';
  return icon;
}
function itemDetails({item:[key,name,desc],source,count,region,personal}) {
  const matches=evoRecipes.flatMap((e,i)=>e.buff===key?[guns[i].name+'满级可进化为'+e.name]:[]);
  const type=personal?'角色专属':region?'区域道具':'通用道具';
  return itemIcon(key)+'<section><b>'+name+(count>1?' ×'+count:'')+'</b><small>'+type+'，'+source+
    '，'+(region?(g.route?'仅本幕有效':'仅本章有效'):'本局有效')+'</small><p>'+desc+'</p>'+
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
  box.replaceChildren();
  box.classList.toggle('none',!held.length);
  if (!held.length) return;
  const row=make('div','kitRow'), detail=make('div','kitDetail');
  box.append(row);
  if (expanded) { box.append(detail); detail.innerHTML=itemDetails(held[0]); }
  for (const entry of held) {
    const {item:[key,name],count}=entry;
    const view=()=>{
      if (expanded) {
        for (const other of row.children) other.setAttribute('aria-pressed',other===btn);
        detail.innerHTML=itemDetails(entry);
      } else {
        itemInfo.innerHTML='<div class="kitDetail">'+itemDetails(entry)+'<button aria-label="关闭详情">×</button></div>';
        itemInfo.hidden=false;
      }
    };
    const btn=button(row,itemIcon(key)+(count>1?'<b>×'+count+'</b>':''),view,entry.region?'region':entry.personal?'personal':'');
    btn.dataset.key=key;
    btn.setAttribute('aria-label',name+' ×'+count);
    if (expanded) { btn.setAttribute('aria-pressed',entry===held[0]); btn.onfocus=view; }
    btn.onpointerenter=e=>{ if (e.pointerType==='mouse') view(); };
    btn.onpointerleave=e=>{ if (e.pointerType==='mouse') itemInfo.hidden=true; };
  }
}

/* Camp: status, shop, storage and workbench */
let inventory=false, workbench=null;
const itemBriefs={mag:'枪械弹匣 +50%，立即补满弹药。',vest:'受到的伤害降低 30%。',hollow:'手持武器伤害 +25%。',bolt:'冲刺冷却 0.9 秒，落点放电。',
  leech:'命中回复 3 点生命，冷却 0.6 秒。',saw:'双锯环绕，每次切中 75 伤害。',slot:'武器携带上限 +1，最多 5 把。',magnet:'吸取 160 范围内的医疗包。',
  capacitor:'异常持续 +50%，击杀时向四周放电。',knee:'冲刺撞击造成 90 伤害。',contract:'刷新半价，之后每次购货消耗 3 生命。',
  shatter:'对冻结或破甲的目标增伤 35%。',nitro:'冲刺落点冻结或减速 1.5 秒。',shield:'每关开场获得 30 点护盾。'};
const gunBriefs=['持续扫射，边走边打。','每枪 11 颗弹丸，近距离清群。','贯穿同一直线上的敌人。','在落点爆炸，炸飞成群敌人。','持续灼烧前方扇形区域。',
  '挥砍前方，击退成群敌人。','部署炮台，自动攻击附近敌人。','落点震波，击退并减速。','穿透 3 个敌人，尖端必暴击。','电弧弹跳，最多 3 次。','累积 8 次命中即可冻结。','环绕自身，发射追踪导弹。'];
function openCamp() {
  mode='camp'; panel('camp');
  inventory=false; workbench=null;
  rollShop();
  const face=$('#face').getContext('2d');
  face.clearRect(0,0,96,96); face.imageSmoothingEnabled=!(g.route && heroIndex()>=3);
  if (g.route && heroIndex()>=3) face.drawImage(players[heroIndex()],4,4,88,88);
  else if (g.route) face.drawImage(tapes,heroIndex()*tapes.width/3,0,tapes.width/3,tapes.height,0,0,96,96);
  else face.drawImage(items[3],2,2,92,92);
  $('#crewName').textContent=g.route?characters[g.route.hero].name:'守夜人';
  const place=g.rush?'首领连战，':g.endless?'无尽狂潮，':g.route?'第 '+(g.route.act+1)+' 幕，':'';
  $('#campWave').textContent=place+g.stage.name+'。'+(finalWave()?'下一关：'+bossName():
    '下一关：'+(g.endless?waveLabel():missionName())+(timeLimit()?'，生存 '+timeLimit()+' 秒':'，不限时'));
  $('#depart span').textContent=finalWave()?(g.endlessWave>=15?'迎战双首领':'迎战'+bossName()):'进入'+waveLabel();
  renderCamp();
}
function campHint() {
  if (g.stage===cargo) return finalWave()?'引装卸长撞油罐车破甲，半血后避开横扫。':foggy()?'浓雾：近战与暴击伤害 +25%。':'射击推动车辆，油罐爆炸也会伤到你。';
  if (g.stage===researchLab) return finalWave()?'长鸣时踏入声呐台，打断召唤。':g.wave===1?'先击杀噪鳍，再踏入右侧 B 台。':'踏入声呐台引诱敌人，用声波带控场。';
  if (g.stage===coldStore && finalWave()) return '描边变红时侧闪，引它撞下方钢板。';
  if (pendingFan()) return g.outage?'靠近风机 2 秒，手摇重启冷气。':'进入黄圈启动风机，冷气只冻敌人。';
  return '锁定可保留商品和价格，刷新与换关均有效。';
}
function synergyText(counts) {
  const effects={速射:['换弹 −20%，空仓加速','换弹 −35%，追踪弹'],重火:['击退 +25%，撞击','击退 +45%，震波'],近战:['格挡酸液与冰弹'],元素:['异常增伤 10%'],工程:['部署 +1，继承半数暴击']};
  const sets=Object.entries(counts).filter(([,n])=>n>=2);
  if (!g.route) {
    const heavy=counts['重火']||0;
    return heavy>=2?'重火 ×'+heavy+'：击退 +25%，撞击 8% 生命':'';
  }
  return sets.map(([tag,n])=>tag+' ×'+n+'：'+(effects[tag][n>=4?1:0]||effects[tag][0])).join('<br>');
}
function renderCrew(counts) {
  const p=g.p;
  $('#rank').textContent='LV.'+p.level;
  $('#hpText').textContent=p.hp+' / '+maxHP();
  $('#hpBar').style.width=100*p.hp/maxHP()+'%';
  $('#exp').textContent='经验 '+p.xp+' / '+xpNeeded();
  $('#wallet').textContent=p.coins;
  $('#attributes').replaceChildren(...Object.entries(attributes).map(([key,[label]])=>{
    const row=make('div','statRow'+(p.stats[key]?' up':key==='hp'?' base':''),'<span>'+label.replace('最大生命值','最大生命')+'</span><b>'+displayStat(key)+'</b>');
    return row;
  }));
  const active=synergyText(counts);
  $('#synergy').innerHTML=active||'携带两把同标签武器，激活套装。';
  $('#synergy').classList.toggle('active',!!active);
  $('#campHint').textContent=campHint();
  const rack=$('#gunRack');
  rack.replaceChildren();
  for (let i=0;i<g.slots;i++) {
    const id=g.armory[i];
    rack.append(make('div','slot'+(id===undefined?' empty':''),'<b>'+(i+1)+'</b>'+(id===undefined?'空位':gunName(id))));
  }
  renderKit($('#myItems'));
}
function goodCard(art,kind,name,desc,cls='') {
  const card=make('div','good '+cls), plate=make('div','plate');
  if (typeof art==='string') plate.innerHTML=art; else plate.append(art);
  card.append(plate,make('div','goodText','<span class="kind">'+kind+'</span><h3>'+name+'</h3><p>'+desc+'</p>'),make('div','goodActs'));
  $('#stock').append(card);
  return card;
}
function priceButton(card,id,part) {
  const price=shopPrice(id,part), grade=g.deals[id], blood=bloodPrice();
  if (grade && price!==undefined) card.querySelector('.plate').append(make('b','deal',grade===2?'八折':'九折'));
  const buy=button(card.querySelector('.goodActs'),price===undefined?'已满级':'<b>'+price+'</b> 金'+(blood?' −'+blood+' 血':''),()=>{
    if (!buyItem(id,part)) return;
    renderCamp();
    if (part) return;
    if (id>=blueprintStart) $('#recipe').textContent='进化完成：'+gunName(id-blueprintStart);
    else if (id>=stockTypes) {
      const [name,gain,unit]=attributes[reserveStats[id-stockTypes]];
      notifyItem('已使用　'+name+' +'+gain+unit);
    } else if (id>=guns.length) {
      const i=id-guns.length, [key,name]=rewards[i]||coldRewards[i-rewards.length];
      notifyItem('已获得　'+name,key);
    } else notifyItem('已获得　'+gunName(id));
  },'pay');
  buy.disabled=price===undefined || g.p.coins<price || g.p.hp<=blood;
}
function renderWorkbench() {
  const id=workbench, evo=evoRecipes[id], nav=$('#shopNav');
  $('#shopTitle').textContent=gunName(id);
  button(nav,'返回仓库',()=>{ workbench=null; renderCamp(); },'flat');
  const metrics={scope:['范围',reach],power:['伤害',gunDamage],rate:['每秒攻击',(i,l)=>(1/shotGap(i,l)).toFixed(2)],mag:['弹匣容量',capacity]};
  for (const [key,name] of Object.entries(partNames(id))) {
    const level=g.parts[id][key], [label,value]=metrics[key];
    const next=level<upgradePrices.length?' <em>→ '+value(id,level+1)+'</em>':'';
    priceButton(goodCard(gunPicture(id),'部件 '+level+' / 3',name,pips(3,level)+label+' '+value(id,level)+next,'part'),id,key);
  }
  let text=(maxParts(id)?'部件已满级':'部件全满级')+'：伤害 +10%。';
  if (evo) text+=g.evolved.includes(id)?evo.effect+'。':(has(evo.buff)?'已持有':'还需要')+rewards.find(r=>r[0]===evo.buff)[1]+
    '，满级后下次整备可花 80 金进化为'+evo.name+'。';
  $('#recipe').textContent=text;
}
function renderStorage(counts) {
  for (const id of g.owned) {
    const equipped=g.armory.includes(id), full=g.armory.length>=g.slots;
    const card=goodCard(gunPicture(id),guns[id].tags.map(tag=>tag+' ×'+(counts[tag]||0)).join('，'),gunName(id),
      '伤害 '+gunDamage(id)+(id===1?' ×11':'')+'，范围 '+reach(id),(equipped?'equipped':'')+(g.evolved.includes(id)?' evolved':''));
    const acts=card.querySelector('.goodActs');
    button(acts,equipped?'卸下':full?'已满':'装备',()=>{ changeLoadout(id); renderCamp(); },'flat').disabled=equipped?g.armory.length===1:full;
    button(acts,'改装',()=>{ workbench=id; renderCamp(); },'go');
  }
}
function renderOffers(counts) {
  for (const id of g.stock) {
    if (id===null) {
      $('#stock').append(make('div','good empty',shopPool().some(item=>!g.stock.includes(item))?'空位<br>刷新补货':'暂时售罄'));
      continue;
    }
    let card;
    if (id>=blueprintStart) {
      const gun=id-blueprintStart;
      card=goodCard(gunPicture(gun),'超武蓝图，'+guns[gun].name,evoRecipes[gun].name,evoRecipes[gun].effect+'。','blueprint');
    } else if (id>=stockTypes) {
      const [name,gain,unit,desc,icon]=attributes[reserveStats[id-stockTypes]];
      card=goodCard('<svg class="statIcon" viewBox="0 0 24 24" aria-hidden="true"><path d="'+icon+'"/></svg>','属性，即用',name+' +'+gain+unit,desc);
    } else if (id>=guns.length) {
      const i=id-guns.length, cold=i>=rewards.length, [key,name,desc]=cold?coldRewards[i-rewards.length]:rewards[i];
      card=goodCard(itemIcon(key),cold?'冷库道具，限一件':'道具',name,itemBriefs[key]||desc);
      card.title=desc;
    } else card=goodCard(gunPicture(id),'武器，'+guns[id].tags.map(tag=>counts[tag]?'<mark title="已带 '+counts[tag]+' 把">'+tag+'</mark>':tag).join('，'),gunName(id),
      gunBriefs[id]+'伤害 '+gunDamage(id)+(id===1?' ×11':'')+'，范围 '+reach(id)+'。');
    const locked=g.locks.includes(id);
    card.classList.toggle('locked',locked);
    const lock=button(card.querySelector('.goodActs'),LOCK,()=>{ toggleLock(id); renderCamp(); },'lockBtn');
    lock.setAttribute('aria-pressed',locked);
    lock.setAttribute('aria-label',locked?'解锁商品':'锁定商品');
    lock.title=locked?'点击解锁':'保留到下一关，刷新也不会更换';
    priceButton(card,id);
  }
}
function renderCamp() {
  const counts=activeSynergies(), nav=$('#shopNav');
  renderCrew(counts);
  $('#recipe').textContent='';
  $('#stock').replaceChildren(); nav.replaceChildren();
  $('#stock').className=workbench!==null?'bench':inventory?'storage':'offers';
  if (workbench!==null) return renderWorkbench();
  $('#shopTitle').textContent=inventory?'武器仓库':'战地商店';
  button(nav,inventory?'返回商店':'仓库与改装',()=>{ inventory=!inventory; renderCamp(); },'flat');
  if (inventory) return renderStorage(counts);
  button(nav,shopRollPrice()?'刷新　'+shopRollPrice()+' 金':'免费刷新',()=>{ rollShop(true); renderCamp(); },'go refreshShop').disabled=!canRefreshShop();
  renderOffers(counts);
}

/* Pause, death, chapter clear and victory */
function recordBest() {
  // Endless saves the score after every wave, so the run remembers that it set the record.
  if (g.score>best) {
    best=g.score; g.newBest=true;
    try { localStorage.setItem('blood-tide-best',String(best)); } catch {}
  }
  return !!g.newBest;
}
const epilogues={
  chen:['老陈关掉广播，在静下来的岸边点起救援灯。','老陈松开最后一根缆绳，把幸存者送出港口。','老陈把 127 号渔船沉入外海，潮声第一次彻底安静。'],
  lin:['林工断开电源，三个工人的呼救终于传进了对讲机。','林工数到第三个人上艇，才把油门推到底。','林工拆下母体声呐核心，冷冻厂再也不会听见敲门声。'],
  sheng:['阿声按下停止键。耳机里只剩下潮水。','阿声登上末班船，把母带藏进救生衣。','阿声录下了 000 号最后的低鸣，赤湾 1991 档案封存。'],
  zhuang:['大壮扛起最后一名伤员走出研究所，铁门轰然合拢。','大壮把冻鱼重锤插在码头缆桩上，护送渔船离岸。','大壮掀翻 127 号船舱铁闸，把母体砸回深海。'],
  zhou:['周记者拍下 127 号铜牌特写，连夜发回头版电传。','周记者在逃生艇上护住胶卷盒，拍下燃烧的码头。','周记者在 127 号甲板完成全部取证，真相再也压不住了。']
};
function verdict(state) {
  if (state==='pause') return ['已暂停',''];
  if (state==='cleared') return ['码头守住了','海狗王沉入海底，对讲机里传来新的呼救。'];
  if (state!=='won') return ['葬身血潮',''];
  if (!g.route) return ['信号已切断','三章完成，30 关全部通过。'];
  if (g.rush) return ['四首领制霸','赤湾港四头首领全部击破，铁证归档。'];
  const end=g.stage===ship?2:g.stage===researchLab?0:1;
  return [['寂静海岸','血夜逃生','远海回声'][end],(end===2?'真结局。':'')+epilogues[g.route.hero][end]+(g.audioKey && end!==2?'耳机里响起 127 号的汽笛。':'')];
}
function statusNote(state) {
  if (state==='cleared') return '保留装备和成长，进入冷库前恢复全部生命。';
  if (state==='pause') return g.endless?'现在离开会按当前进度结算铜牌与最高波次。':'';
  if (state==='won') return '';
  if (checkpoint) return g.route?'重试回到本幕开始，撤销本幕购买与奖励。':
    '重试将回到'+(g.stage===researchLab?'研究所':'冷库')+'整备前，可重新选择强化。返回菜单会结束本局。';
  return g.endless?'无尽狂潮止步于第 '+(18+g.endlessWave)+' 波。':'';
}
function showStatus(state) {
  mode=state; panel('status');
  const paused=state==='pause', won=state==='won', cleared=state==='cleared';
  const retryChapter=state==='lost' && !!checkpoint;
  settings.open=false;
  renderKit($('#loadout'),paused);
  const record=!paused && recordBest();
  const reward=paused || cleared?null:settleRunMeta(won);
  const [title,story]=verdict(state), lines=[];
  $('#status h1').textContent=title;
  if (story) lines.push(story);
  if (g.daily) {
    const mod=DAILY_MODS[g.daily.modIndex];
    lines.push('每日 '+g.daily.date+'：'+mod.pos.replaceAll(' · ','，')+'；'+mod.neg+'。'+(paused?'':'当日最高 '+metaSave.daily[g.daily.date].score+'。'));
  }
  $('#result').replaceChildren(...lines.map(text=>{ const p=make('p'); p.textContent=text; return p; }));
  $('#statusNote').textContent=statusNote(state);
  $('#status .bill h2').textContent=paused?'值班记录':won?'出港记录':cleared?'交接记录':'事故记录';
  $('#eyebrow').textContent=(g.route?characters[g.route.hero].name+'，'+(g.rush?'首领连战':g.endless?'无尽狂潮':'第 '+(g.route.act+1)+' 幕')+'，':'经典 30 关，')+g.stage.name+'，'+waveLabel();
  const rows=[[record?'得分，新纪录':'得分',g.score.toLocaleString('en-US')],['击杀',g.kills],['最高连杀',g.maxCombo],['等级','LV.'+g.p.level],['剩余金币',g.p.coins],['随身武器',g.armory.length+' / '+g.slots]];
  $('#tally tbody').replaceChildren(...rows.map(([label,value],i)=>{
    const row=make('tr',i?'':'lead'), name=make('th'), number=make('td');
    name.scope='row'; name.textContent=label; number.textContent=value;
    row.append(name,number);
    return row;
  }));
  $('#medals').innerHTML=reward?'<span>127 号铜牌</span><b>+'+reward.medals+'</b><small>'+
    [reward.milestone?'图鉴里程碑已入账 '+reward.milestone:'',reward.unlocks.length?'新解锁：'+reward.unlocks.join('、'):''].filter(Boolean).join('。')+'</small>':'';
  $('#stamp').textContent=won?'已放行':state==='lost'?'未出港':'';
  $('#endlessBtn').hidden=!(won && g.route && !g.endless && !g.rush && !g.daily);
  $('#copyDaily').hidden=paused || !g.daily;
  $('#copyDaily').textContent='复制每日战报';
  $('#primary').textContent=paused?'继续游戏':cleared?'前往赤湾冷库':retryChapter?'重新挑战'+(g.route?'本幕':g.stage===researchLab?'研究所':'冷库'):g.route?'重选录像带':'再来一局';
  $('#retry').textContent=g.route?'重选录像带':checkpoint?'从头开始':'重新开始';
  $('#retry').hidden=!paused && !retryChapter;
}

/* Wiring */
$('#start').onclick=()=>selectTape(false);
$('#rushBtn').onclick=()=>selectTape(true);
$('#dailyBtn').onclick=()=>{ if (!$('#start').disabled) { startDaily(); showAct(); } };
$('#classic').onclick=start;
$('#archiveBtn').onclick=()=>openArchive('tapes',menu);
$('#closeArchive').onclick=()=>archiveBack();
$('#guide').onclick=()=>info(false);
$('#atlas').onclick=()=>info(true);
$('.close').onclick=menu;
$('#backSelect').onclick=menu;
$('#departTape').onclick=departTape;
$('#shade').onclick=e=>{
  if (e.target!==$('#shade')) return;
  if (mode==='info') menu();
  else if (mode==='archive') archiveBack();
};
$('#readOn').onclick=()=>{
  if (mode==='radio' || mode==='recording') enterChapter();
  else if (mode==='manifest') showStory('recording');
  else if (mode==='signalLost') showStatus('won');
};
$('#refresh').onclick=()=>{ if (refreshStats()) renderLevel(); };
$('#depart').onclick=()=>{
  if (mode!=='camp') return;
  if (has('shield')) g.p.shield=30;
  resume();
};
$('#primary').onclick=()=>{
  if (mode==='pause') resume();
  else if (mode==='cleared') showStory('radio');
  else if (mode==='lost' && checkpoint) enterChapter();
  else if (g.route) selectTape(g.rush);
  else start();
};
$('#retry').onclick=()=>{
  leaveRun();
  if (g.route) selectTape(g.rush);
  else start();
};
$('#home').onclick=menu;
$('#endlessBtn').onclick=()=>{ startEndless(); openCamp(); };
$('#copyDaily').onclick=async()=>{
  if (!g?.daily) return;
  const text=dailyReport();
  try {
    await navigator.clipboard.writeText(text);
    $('#copyDaily').textContent='已复制战报';
  } catch { window.prompt('请手动复制每日战报',text); }
};
itemInfo.onclick=()=>itemInfo.hidden=true;
document.addEventListener('pointerdown',e=>{
  if (!e.target.closest('.kit, #itemInfo')) itemInfo.hidden=true;
});
