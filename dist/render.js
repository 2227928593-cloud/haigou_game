const $ = s=>document.querySelector(s);
const canvas=$('#game'), c=canvas.getContext('2d',{alpha:false});
const pier=new Image(), seals=new Image(), hunter=new Image();
pier.src='pier.webp'; seals.src='seals.webp'; hunter.src='hunter.webp';
const freezer=new Image(), iceSeals=new Image();
freezer.src='coldstore.webp'; iceSeals.src='ice-seals.webp';
const laboratory=new Image(), mutants=new Image(), labSeals=new Image();
laboratory.src='research-lab.webp'; mutants.src='mutants.webp'; labSeals.src='lab-seals.webp';
const crew=new Image(),tapes=new Image(),yard=new Image();
yard.src='cargo-yard.webp';
crew.src='crew.webp'; tapes.src='tapes.webp';
const enemies=[], items=[], players=[];
const heroIndex=()=>Object.keys(characters).indexOf(g.route.hero);
function surface(w,h) {
  const el=document.createElement('canvas');
  el.width=w; el.height=h;
  return el;
}
const floor=surface(mapW,mapH), ink=floor.getContext('2d');
// Cache a dilated silhouette at the sprite's combat scale. Draw the original on top.
function outlineArt(img,kind) {
  const w=breeds[kind][4]*3.12, strong=[6,7,9,13,14,15].includes(kind);
  const pad=Math.round((strong?4.5:2.5)*mapScale*img.width/w);
  img.pad=pad;
  const mask=surface(img.width+2*pad,img.height+2*pad), ctx=mask.getContext('2d');
  for (let i=0;i<16;i++) {
    const a=TAU*i/16;
    ctx.drawImage(img.white,pad+Math.round(pad*Math.cos(a)),pad+Math.round(pad*Math.sin(a)));
  }
  img.outline=['#ffdf81','#ffb136','#ff7733','#ff3029','#fffef5'].map(color=>{
    const layer=surface(mask.width,mask.height), cc=layer.getContext('2d');
    cc.drawImage(mask,0,0); cc.globalCompositeOperation='source-in';
    cc.fillStyle=color; cc.fillRect(0,0,mask.width,mask.height);
    return layer;
  });
}
function prepareArt() {
  const crops=[
    [14,105,426,266],[448,139,433,222],[896,118,430,258],[1330,99,435,278],
    [0,494,443,335],[444,495,445,332],[892,495,432,331],[1328,482,446,346]
  ];
  const props=[
    [45,14,325,417],[494,25,336,391],[930,23,358,413],[1321,7,450,414],
    [34,479,378,379],[477,471,386,388],[972,459,281,408],[1354,512,397,319]
  ];
  function crop(sheet,[x,y,w,h],width) {
    const el=surface(width,Math.round(width*h/w)), ctx=el.getContext('2d');
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(sheet,x,y,w,h,0,0,el.width,el.height);
    el.white=surface(el.width,el.height);
    const mask=el.white.getContext('2d');
    mask.drawImage(el,0,0);
    mask.globalCompositeOperation='source-in'; mask.fillStyle='#fff';
    mask.fillRect(0,0,el.width,el.height);
    return el;
  }
  crops.forEach((rect,i)=>enemies.push(crop(seals,rect,i===7?184:104)));
  enemies.push(crop(iceSeals,[0,170,854,606],112),crop(iceSeals,[873,85,901,716],204));
  enemies.push(crop(mutants,[8,269,879,518],104),crop(mutants,[900,126,870,655],112),
    crop(labSeals,[0,176,885,588],112),crop(labSeals,[887,173,887,599],210));
  function makeSprite(w,h,draw) {
    const el=surface(w,h), ctx=el.getContext('2d');
    draw(ctx,w,h);
    el.white=surface(w,h);
    const mask=el.white.getContext('2d');
    mask.drawImage(el,0,0);
    mask.globalCompositeOperation='source-in'; mask.fillStyle='#fff';
    mask.fillRect(0,0,w,h);
    return el;
  }
  for (const bounds of [[53,103,510,480],[675,78,538,508],[24,697,475,518]]) {
    players.push(crop(crew,bounds.map(v=>v*crew.naturalWidth/1254),104));
  }
  // Procedural pixel sprites for Zhuang (dockworker) and Zhou (1991 journalist).
  players.push(makeSprite(104,104,ctx=>{
    ctx.fillStyle='#100b1d'; ctx.fillRect(20,16,64,76);
    ctx.fillStyle='#243b5c'; ctx.fillRect(24,42,56,44);
    ctx.fillStyle='#f07022'; ctx.fillRect(26,42,52,28);
    ctx.fillStyle='#ffe266'; ctx.fillRect(26,52,52,6); ctx.fillRect(36,42,6,28); ctx.fillRect(62,42,6,28);
    ctx.fillStyle='#f0b48a'; ctx.fillRect(32,18,40,26); ctx.fillRect(14,48,14,22); ctx.fillRect(76,48,14,22);
    ctx.fillStyle='#c92a38'; ctx.fillRect(30,18,44,8);
    ctx.fillStyle='#100b1d'; ctx.fillRect(42,29,6,5); ctx.fillRect(58,29,6,5);
    ctx.fillStyle='#2b1d1a'; ctx.fillRect(30,84,18,12); ctx.fillRect(56,84,18,12);
  }));
  players.push(makeSprite(104,104,ctx=>{
    ctx.fillStyle='#100b1d'; ctx.fillRect(24,14,56,78);
    ctx.fillStyle='#c5a06b'; ctx.fillRect(28,40,48,46);
    ctx.fillStyle='#8d6b3f'; ctx.fillRect(46,40,12,46);
    ctx.fillStyle='#2a334a'; ctx.fillRect(34,42,12,18); ctx.fillRect(58,42,12,18);
    ctx.fillStyle='#f5c7a3'; ctx.fillRect(34,18,36,24);
    ctx.fillStyle='#1e1b29'; ctx.fillRect(32,12,40,10);
    ctx.fillStyle='#68f2ff'; ctx.fillRect(38,26,10,6); ctx.fillRect(56,26,10,6);
    ctx.fillStyle='#dce7f2'; ctx.fillRect(40,56,24,14);
    ctx.fillStyle='#fff6a8'; ctx.fillRect(48,59,8,8);
    ctx.fillStyle='#1f1926'; ctx.fillRect(34,86,14,10); ctx.fillRect(56,86,14,10);
  }));
  enemies.push(crop(crew,[508,705,746,500].map(v=>v*crew.naturalWidth/1254),200));
  // Procedural pixel sprite for Mother 000 (deep-sea leviathan matriarch).
  enemies.push(makeSprite(216,144,ctx=>{
    ctx.fillStyle='#081524'; ctx.beginPath(); ctx.ellipse(108,82,92,50,0,0,TAU); ctx.fill();
    ctx.fillStyle='#13364c'; ctx.beginPath(); ctx.ellipse(106,80,84,42,0,0,TAU); ctx.fill();
    ctx.fillStyle='#1f5a75'; ctx.beginPath(); ctx.ellipse(98,74,66,30,0,0,TAU); ctx.fill();
    for (let i=0;i<6;i++) {
      ctx.fillStyle='#52f8ff'; ctx.fillRect(46+i*22,26+Math.abs(i-2.5)*4,10,22);
      ctx.fillStyle='#d8ffff'; ctx.fillRect(49+i*22,29+Math.abs(i-2.5)*4,4,14);
    }
    ctx.fillStyle='#0b2436'; ctx.beginPath(); ctx.ellipse(166,76,34,26,0,0,TAU); ctx.fill();
    ctx.fillStyle='#ff2855'; ctx.fillRect(168,66,14,10); ctx.fillStyle='#fff6b8'; ctx.fillRect(174,68,5,5);
    ctx.fillStyle='#4ef2ff'; ctx.fillRect(72,72,38,4); ctx.fillRect(62,84,54,4);
    ctx.fillStyle='#ff5685'; ctx.fillRect(156,88,28,7);
    ctx.fillStyle='#eefcff'; for (let i=0;i<4;i++) ctx.fillRect(160+i*6,88,3,6);
  }));
  enemies.forEach(outlineArt);
  props.forEach((rect,i)=>items.push(crop(hunter,rect,96)));
  for (let i=0;i<breeds.length;i++) {
    const div=document.createElement('div');
    div.className='entry';
    div.innerHTML='<div><strong>'+breeds[i][0]+'</strong><p>'+breeds[i][1]+'</p></div>';
    const icon=surface(116,91);
    const h=enemies[i].height*116/enemies[i].width;
    icon.getContext('2d').drawImage(enemies[i],0,(91-h)/2,116,h);
    div.prepend(icon); $('#bestiary').append(div);
  }
}
function drawShipFloor() {
  ink.fillStyle='#071b2b'; ink.fillRect(0,0,mapW,mapH);
  const {left,right,top,bottom}=pierEdge;
  ink.fillStyle='#0c2f47';
  for (let y=0;y<mapH;y+=28) ink.fillRect(0,y,mapW,8);
  ink.fillStyle='#1d2431'; ink.fillRect(left-14,top-14,right-left+28,bottom-top+28);
  ink.fillStyle='#2b3445'; ink.fillRect(left,top,right-left,bottom-top);
  for (let y=top;y<bottom;y+=24) {
    ink.fillStyle=y%48?'#232c3b':'#323c4e'; ink.fillRect(left,y,right-left,22);
  }
  for (let x=left+80;x<right;x+=120) {
    ink.fillStyle='#161c27'; ink.fillRect(x,top,3,bottom-top);
  }
  ink.strokeStyle='#ffb938'; ink.lineWidth=6; ink.strokeRect(left+4,top+4,right-left-8,bottom-top-8);
  ink.fillStyle='#52f5ff22'; ink.font='180px "BT Stencil","Arial Black",sans-serif'; ink.textAlign='center'; ink.textBaseline='middle';
  ink.fillText('127',mapW/2,mapH/2);
}
function clearFloor() {
  ink.clearRect(0,0,mapW,mapH);
  if (g.stage?.id==='ship') { drawShipFloor(); return; }
  ink.drawImage(g.stage===cargo?yard:g.stage===researchLab?laboratory:g.stage===coldStore?freezer:pier,0,0,mapW,mapH);
}
function stain(x,y,a,k) {
  ink.save(); ink.translate(x,y); ink.rotate(a);
  ink.scale(k,k);
  for (const color of ['#51001eb0','#aa0029ce','#690422cd']) {
    ink.fillStyle=color; ink.beginPath();
    for (let i=0;i<39;i++) {
      const t=i*TAU/39, r=fxRand(5,18);
      ink.lineTo(6+r*Math.cos(t)*1.6,r*Math.sin(t));
    }
    ink.fill();
  }
  for (let i=0;i<55;i++) {
    const d=fxRand(.08,1)**2, r=fxRand(1.4,6)*(1-d*.58);
    ink.fillStyle=['#44011cd8','#720127e0','#ca002fe0','#ff1345a1'][i%4];
    ink.save(); ink.rotate(fxRand(-.78,.78));
    ink.fillRect(d*81+fxRand(-16,10),fxRand(-13,13),r*(i%8?1.24:5),r);
    ink.restore();
  }
  ink.restore();
}
function scorch(x,y,r) {
  ink.fillStyle='#10091e54';
  for(let i=0;i<26;i++){
    ink.beginPath(); ink.arc(x+fxRand(-.3,.3)*r,y+fxRand(-.27,.27)*r,fxRand(.07,.3)*r,0,TAU); ink.fill();
  }
}
function casing(x,y) {
  ink.save(); ink.translate(x,y); ink.rotate(fxRand(0,Math.PI));
  ink.fillStyle='#30172b'; ink.fillRect(0,0,6,4);
  ink.fillStyle='#e5ae59'; ink.fillRect(0,0,5,2);
  ink.restore();
}

function rect(x,y,w,h,color) {
  c.fillStyle=color; c.fillRect(x,y,w,h);
}
function line(x,y,tx,ty,col,width=2) {
  c.strokeStyle=col; c.lineWidth=width; c.beginPath(); c.moveTo(x,y); c.lineTo(tx,ty); c.stroke();
}
function circle(x,y,r,col,width=0,arc=TAU) {
  c.beginPath(); c.arc(x,y,r,-Math.PI/2,-Math.PI/2+arc);
  if(width) { c.lineWidth=width; c.strokeStyle=col; c.stroke(); }
  else { c.fillStyle=col; c.fill(); }
}
function glow(x,y,r,rgb,strength) {
  const gradient=c.createRadialGradient(x,y,0,x,y,r);
  gradient.addColorStop(0,'rgba('+rgb+','+strength+')');
  gradient.addColorStop(1,'rgba('+rgb+',0)');
  c.fillStyle=gradient; c.fillRect(x-r,y-r,r*2,r*2);
}
const cream='#fff4d5', ice='#68faff', gold='#ffdc4d', pink='#ff3052', dark='#08071e';
function label(text,x,y,size,col=cream,align='center',style='bold',stroke=0) {
  c.font=style+' '+size+'px "BT Text","Microsoft YaHei","PingFang SC",sans-serif';
  c.textAlign=align; c.textBaseline='middle';
  if (stroke) { c.strokeStyle=dark; c.lineWidth=stroke; c.lineJoin='round'; c.strokeText(text,x,y); }
  c.fillStyle=col; c.fillText(text,x,y);
}
function shadow(x,y,r) {
  c.fillStyle='#0c0521a0'; c.beginPath(); c.ellipse(x,y,r,r*.42,0,0,TAU); c.fill();
}
function sprite(img,x,y,w,flip=1,flash=0,rot=0,outline=-1) {
  const h=w*img.height/img.width;
  c.save(); c.translate(Math.round(x),Math.round(y)); c.scale(flip,1); c.rotate(rot);
  if (outline>=0) {
    const pad=img.pad*w/img.width;
    c.drawImage(img.outline[outline],-w/2-pad,-h/2-pad,w+pad*2,h+pad*2);
  }
  c.drawImage(img,-w/2,-h/2,w,h);
  if (img===enemies[13] && flip<0) {
    // Keep the stamped digits on the tracking collar readable when facing left.
    c.save(); c.scale(-1,1);
    const k=w/img.width;
    c.drawImage(img,124,102,20,12,w/2-144*k,102*k-h/2,20*k,12*k);
    c.restore();
  }
  if (flash>0) {
    c.globalAlpha*=Math.min(.85,flash*18);
    c.drawImage(img.white,-w/2,-h/2,w,h);
  }
  c.restore();
}
function sea() {
  c.drawImage(floor,0,0,W,H);
  const t=g.time;
  for(let i=0;i<87;i++){
    const x=(i*183.3)%W, y=(i%2?0:672)+(i*17.74)%45;
    if(y>660 && (x<207 || x>1071 || Math.abs(x-640)<63)) continue;
    const wave=Math.sin(t*2+i);
    rect(x+wave*7,y,6+wave*5,1.5,i%2?'#fc29736e':'#33e5ff7d');
  }
  const pulse=.26+Math.sin(t*3)*.115;
  for (const [x,y] of [[83,37],[64,316],[640,38],[1196,37],[1215,314],[579,623],[696,619]]) {
    glow(x,y,43,x<200?'0,231,255':'255,0,80',pulse);
  }
}
function coldRoom() {
  c.drawImage(floor,0,0,mapW,mapH);
  const t=g.time, pulse=.5+.5*Math.sin(t*5);
  for (const x of [mapW*.24,mapW*.76]) glow(x,37,98,'255,0,65',.16+pulse*.32);
  // The door slides up when the creature or the survivors emerge.
  if (g.boss) {
    const h=67*clamp(1-g.boss.entry/1.08,0,1);
    rect(865,85-h,172,h,'#020618');
    rect(865,82-h,172,3,'#ff3854');
    if (g.boss.hp<=0) {
      rect(406,18,172,67,'#081a22'); glow(494,80,87,'72,255,219',.7);
      for (const x of [454,498,535]) {
        rect(x-8,55,16,20,'#17233b'); rect(x-5,46,10,10,'#f5c2a7');
        rect(x-8,54,16,7,'#fdb644');
      }
    }
  }
  for (let i=0;i<2;i++) {
    const x=fanX[i], y=fanY, on=i<g.fans, ready=pendingFan() && i===g.wave;
    const tint=on?ice:ready?gold:'#7389a9', base=pierEdge.bottom;
    if (on) {
      rect(x-fanRange(),y,fanRange()*2,base-y,'#4edfff20');
      for (const s of [-1,1]) rect(x+s*fanRange(),y,2,base-y,'#75faff66');
      for (let j=0;j<45;j++) {
        const u=x-fanRange()+6+(j*67)%(fanRange()*2-12);
        const v=y+(j*97+t*(155+j%5*31))%(base-y-29);
        rect(u,v,2,8+j%5*4,'#a5faff72');
        if (!(j%9)) glow(u,v,63,'86,207,255',.22);
      }
      for (let j=0;j<5;j++) {
        const v=y+55+(110*j+60*t)%(base-y-80);
        for (const s of [-1,1]) line(x,v,x+s*18,v-10,'#b2faff66',4);
      }
    }
    const hot=!!g.boss?.armor;
    if (hot) glow(x,base,137,'255,185,32',.23+pulse*.22);
    rect(x-steelRadius-4,base-13,steelRadius*2+8,34,dark);
    rect(x-steelRadius,base-11,steelRadius*2,26,'#354b65');
    rect(x-steelRadius,base-8,steelRadius*2,18,'#101327');
    for (let j=-steelRadius+5;j<steelRadius-15;j+=23)
      line(x+j,base+8,x+j+12,base-6,hot?gold:'#c19644',10);
    rect(x-steelRadius,base-13,steelRadius*2,4,hot?'#fffbd6':'#afdaf2');
    if (hot) {
      const inset=touchInput.active && isLandscapeView();
      const text=inset?(i?'撞钢板 ↘':'↙ 撞钢板'):'诱导撞击  ▼';
      label(text,x+(inset?(i?-150:150):0),base-23,19,gold,'center',900,5);
    }
    if (ready) {
      glow(x,y,106,'255,187,0',.33+pulse*.24);
      circle(x,y,65,gold,3); circle(x,y,69+7*pulse,'#ffde5880',2);
    }
    rect(x-47,y-44,94,88,'#061021');
    rect(x-43,y-40,86,80,'#31495f');
    rect(x-42,y-40,84,4,tint);
    for (const s of [-1,1]) for (const k of [-1,1]) rect(x+s*37-2,y+k*31-2,4,4,'#91b8cc');
    circle(x,y,34,'#030d20'); circle(x,y,32,tint,2);
    c.save(); c.translate(x,y);
    if (on) c.rotate(t*8);
    for (let j=0;j<6;j++) {
      c.rotate(TAU/6);
      rect(-3,7,10,20,tint); rect(-7,17,6,9,tint);
    }
    c.restore();
    circle(x,y,9,'#142b45'); circle(x,y,5,tint);
    const caption=ready?'进入启动 '+(i?'B':'A'):on?'运行中':'待机 B';
    rect(x-56,y+47,112,25,'#060d20ed');
    label(caption,x,y+60,17,tint);
  }
}
function labRoom() {
  c.drawImage(floor,0,0,mapW,mapH);
  const pulse=.5+.5*Math.sin(g.time*5);
  for (const [i,pad] of g.pads.entries()) {
    const {x,y}=pad, locked=jammed(pad), active=pad.until>g.time;
    const cd=Math.ceil(pad.ready-g.time), needed=pendingSonar() && g.wave===i;
    const color=locked?'#fc58e5':active?'#50ffce':cd>0?'#9cafbc':needed?gold:'#84f9df';
    c.save(); c.translate(x,y);
    if (active) {
      circle(0,0,(bandInner+bandOuter)/2,'#25ffca31',bandOuter-bandInner);
      circle(0,0,bandInner,'#76ffddad',2); circle(0,0,bandOuter,'#76ffddad',2);
      for (let j=0;j<3;j++) {
        const r=((g.time*1.4+j/3)%1)*bandOuter;
        circle(0,0,r,'#6fffeea1',2);
      }
    }
    if (locked || active || cd<=0) glow(0,0,113,locked?'255,30,209':needed?'255,180,40':'40,255,191',.18+.23*pulse);
    circle(0,0,sonarRadius,'#031d26a8');
    circle(0,0,sonarRadius,color,needed?5:2);
    circle(0,0,49,'#071622'); circle(0,0,48,'#437379',5);
    for (let j=0;j<16;j++) {
      rect(-2,-64,4,j%4?7:13,color); c.rotate(TAU/16);
    }
    if (locked) {
      for (let j=0;j<7;j++) rect(-36+Math.sin(g.time*24+j)*8,-31+j*10,68,4,'#ff2ac677');
    } else {
      const a=g.time*2.5;
      line(0,0,Math.cos(a)*42,Math.sin(a)*42,color,2);
    }
    label(i?'B':'A',0,1,32,color,'center',1000,5);
    const title=locked?'干扰 '+Math.ceil(pad.jamUntil-g.time)+'s':active?'诱敌中':cd>0?'冷却 '+cd+'s':pad.inside?'重新踏入':needed?'进入启动':'声呐就绪';
    rect(-52,73,104,25,'#040d17e0');
    label(title,0,86,17,color);
    c.restore();
  }
}
function entryMark(e) {
  if (e.entry) {
    const r=e.r*(1.3+e.entry*.6);
    circle(e.x,e.y,r,'#1b092981'); circle(e.x,e.y,r,'#74f2ffad',2);
    circle(e.x,e.y,r*.83,'#73ffff62',2);
    label('!',e.x,e.y,28,gold,'center','900',4);
  }
}
function windColor(e) {
  if (!e.wind) return -1;
  if (e.wind<=.2) return 4;
  if (e.kind===9) return e.wind<=.5?3:0;
  return Math.floor(4*(e.duration-e.wind)/(e.duration-.2));
}
function drawEnemy(e) {
  if(e.entry) return;
  const boss=e.boss, r=e.r;
  const step=Math.sin(e.age*11);
  const lift=e.air?Math.sin(e.air/.31*Math.PI)*32:0;
  const y=e.y-Math.abs(step)*3+(e.stun?4:0)-lift;
  shadow(e.x,e.y+r*.61,r*1.43);
  if (e.statusUntil>g.time && !e.wind) rect(e.x-6,e.y-r-24,12,4,e.status==='灼烧'?'#ff8034':e.status==='感电'?gold:ice);
  if ((boss || e.kind===6) && !e.wind) {
    glow(e.x,e.y,r*1.97,boss?'255,15,48':'255,176,0',.44);
    circle(e.x,e.y+r*.36,r*1.33,boss?'#ff334958':'#ffc31769',2);
  }
  const lean=e.move==='charge'?.24*Math.sin(e.a):0;
  const tilt=e.air?-lift*.024:e.wind?lean+Math.sin(e.age*62)*.043:e.rush?lean-.13:e.stun?.15:step*.063;
  sprite(enemies[e.kind],e.x,y,r*3.12,e.face,e.flash,tilt,windColor(e));
  if (e.supply) {
    const x=e.x-e.face*9;
    rect(x-14,y-28,28,25,dark); rect(x-11,y-25,22,19,'#bc621c');
    rect(x-11,y-25,22,7,gold); rect(x-2,y-21,5,7,cream);
    circle(x-16,y-47,11,dark); circle(x-16,y-47,8,gold);
    rect(x-18,y-52,4,10,'#b4661e');
    label(Math.ceil(20-g.elapsed)+'s',x+13,y-47,18,gold,'center',900,4);
  }
  if (e.kind===14 && e.wind && e.move==='chain') {
    for (let i=0;i<7;i++) {
      const a=e.wind*11, d=65+i*14;
      circle(e.x+d*Math.cos(a),e.y+d*Math.sin(a),7,gold,3);
    }
  }
  if (e.frost>0 || e.armor) {
    const radius=r*(e.armor?1.29:1.34);
    c.save(); c.translate(e.x,y); c.beginPath();
    for (let i=0;i<8;i++) c.lineTo(radius*Math.cos(i*TAU/8),radius*.88*Math.sin(i*TAU/8));
    c.closePath(); c.fillStyle=frozen(e)?'#91ffff88':'#63dfff2e'; c.fill();
    c.strokeStyle=e.kind===14?gold:'#93faff'; c.lineWidth=3; c.stroke(); c.restore();
    if (e.frost) label(frozen(e)?'冻结':'减速',e.x,y+r+12,15,ice,'center',900,4);
  }
  if (e.stun) label('✦  ✦',e.x,e.y-r-10,14,gold,'center','900',3);
  else if (!boss && (e.hp<e.max || e.kind===6)) {
    const w=r*1.95;
    rect(e.x-w/2-2,e.y-r-17,w+4,8,dark);
    rect(e.x-w/2,e.y-r-15,w*e.hp/e.max,4,e.kind===6?gold:pink);
  }
}

// The gun pivots independently of the run cycle.
function gunArt(id,ctx=c) {
  const rect=(x,y,w,h,col)=>{ ctx.fillStyle=col; ctx.fillRect(x,y,w,h); };
  if (id===7 || id===8) {
    rect(-11,-4,54,8,dark); rect(-9,-2,49,4,'#c27240');
    for (let x=0;x<26;x+=7) rect(x,-3,3,6,gold);
    if (id===7) {
      rect(27,-20,19,37,dark); rect(29,-17,15,32,'#398fcc');
      rect(30,-16,6,28,ice); rect(34,-12,6,5,cream); rect(32,-11,3,3,dark);
      rect(27,11,18,4,'#afdfff');
    } else {
      for (let i=0;i<4;i++) rect(31+i*5,-10+i*2,5,20-i*4,ice);
      rect(31,-2,20,3,cream); rect(29,5,5,7,gold);
    }
    return;
  }
  if (id===9 || id===10) {
    rect(-9,-8,38,18,dark); rect(21,-6,29,13,dark);
    rect(-6,-5,31,10,'#536ea3'); rect(6,4,8,10,dark);
    rect(14,-3,34,5,ice);
    if (id===9) {
      for(let i=0;i<4;i++) rect(17+i*6,-7,3,14,'#cf8cff');
      rect(3,-11,11,5,cream);
    } else {
      rect(3,-12,21,13,'#268edd'); rect(5,-10,17,5,cream);
      rect(39,-9,8,18,ice); rect(41,-7,4,14,'#0069b7');
    }
    return;
  }
  if (id===11) {
    rect(-10,-5,51,9,dark); rect(2,-10,28,21,dark); rect(4,-8,24,17,'#53779a');
    rect(19,-5,12,9,gold); rect(21,-3,8,5,dark); rect(24,-2,5,3,ice);
    for (const x of [-7,37]) { rect(x-2,-10,5,21,dark); rect(x-8,-12,17,4,ice); rect(x-8,8,17,4,ice); }
    return;
  }
  const shotgun=id===1;
  if (id===5) {
    rect(-10,-4,28,9,dark); rect(-8,-2,23,5,'#ce7234'); rect(9,-11,5,22,gold);
    rect(14,-6,36,13,dark); rect(47,-8,6,11,dark);
    rect(15,-4,33,8,'#79b9de'); rect(47,-6,4,8,'#bbffff');
    rect(15,1,31,4,'#e4ffff'); rect(14,-4,30,2,'#3c598b');
    return;
  }
  if (id===6) {
    rect(-8,-9,30,20,dark); rect(-5,-7,25,15,'#617883');
    rect(0,-5,16,5,'#ffc434'); rect(0,3,13,3,ice);
    rect(19,-5,25,11,dark); rect(20,-3,22,5,'#a9d1e3');
    rect(34,-6,8,13,dark); rect(36,-4,4,9,gold);
    rect(-5,9,7,5,dark); rect(13,9,7,5,dark);
    return;
  }
  if (id>=2) {
    const color=[ice,'#96ae51','#ff6234'][id-2];
    rect(-10,-7,41,14,dark); rect(-7,-5,35,9,'#444367');
    rect(-7,-5,26,3,color);
    rect(-1,3,7,10,dark); rect(12,-10,10,4,dark);
    if (id===2) {
      rect(22,-6,30,12,dark); rect(16,-4,33,8,'#4394bc');
      rect(16,-2,35,4,ice); rect(19,-1,29,2,'#fff');
      for(let i=20;i<=42;i+=7) rect(i,-6,2,12,dark);
    } else if (id===3) {
      rect(19,-9,23,18,dark); rect(21,-7,17,14,'#666488');
      rect(22,-6,16,3,'#cdc8ea'); rect(24,-7,4,14,gold);
      for (const [r,col] of [[10,dark],[7,color],[4,'#485023']]) {
        ctx.beginPath(); ctx.arc(11,6,r,0,TAU); ctx.fillStyle=col; ctx.fill();
      }
    } else {
      rect(22,-4,22,8,dark); rect(26,-2,17,4,'#ddbaa8');
      rect(39,-7,7,14,dark); rect(40,-4,4,8,'#ff842d');
      rect(6,3,11,13,dark); rect(7,5,7,9,'#ff343d');
      rect(15,-4,11,8,color);
    }
    return;
  }
  rect(-10,-6,35,12,dark);
  rect(19,-5,shotgun?27:20,8,dark);
  rect(-7,-4,28,6,'#4d5274');
  rect(-7,-4,27,2,'#d1f7ff');
  rect(4,-9,6,4,dark);
  rect(30,-8,3,5,dark);
  rect(23,-3,shotgun?21:14,2,'#949bb2');
  rect(1,-1,8,2,shotgun?'#ffb13a':ice);
  rect(13,-2,2,5,dark);
  if (shotgun) {
    rect(17,0,19,7,dark);
    rect(18,1,15,4,'#f5803a');
    for(let i=19;i<33;i+=4) rect(i,1,1,4,'#9f332d');
  } else {
    rect(6,3,8,11,dark);
    rect(7,4,4,8,'#6a5e78');
    rect(17,-1,9,3,'#319aa5');
    rect(34,-6,6,10,dark);
    rect(35,-4,4,3,'#85859d');
  }
  rect(16,3,9,7,dark);
  rect(17,3,6,4,'#ffc183');
}
function drawPlayer(p) {
  const step=Math.floor(p.walk)%4;
  const bob=p.moving && step%2===0?2:0;
  shadow(p.x,p.y+24,26);
  glow(p.x,p.y,52,'21,235,255',.23);
  if (p.inv>0) circle(p.x,p.y,32,p.dash?'#5cffff':'#ffdcca88',2);
  c.save();
  if (p.inv>0 && !p.dash && Math.floor(g.time*17)%2) c.globalAlpha=.51;
  const face=Math.cos(p.a)<0?-1:1;
  sprite(g.route?players[heroIndex()]:items[p.moving?[1,0,2,0][step]:0],p.x-face*3,p.y-2-bob,g.route?62:50,face);
  c.translate(p.x,p.y-bob);
  c.rotate(p.a+face*(p.reload?.64:-p.recoil*.009)); c.scale(1,face); c.translate(-p.recoil+3,0);
  if (melee(p.gun) && p.swing) {
    const f=p.swing/.16;
    c.save(); c.globalAlpha=f;
    c.beginPath(); c.moveTo(0,0); c.arc(0,0,reach(5),-1.18,1.18);
    c.fillStyle='#85f7ff52'; c.fill(); c.strokeStyle=ice; c.lineWidth=4; c.stroke();
    c.restore(); c.rotate((.5-f)*2.36);
  }
  gunArt(p.gun);
  if (p.flash && p.gun<5) {
    const x=[41,49,52,44,47][p.gun],buck=p.gun===1,rail=p.gun===2;
    glow(x,0,buck?146:76,rail?'38,241,255':'255,161,44',.71);
    c.translate(x,0);
    c.scale(buck?1.45:.92,buck?1.7:1);
    c.fillStyle=rail?ice:'#ff861c'; c.beginPath(); c.moveTo(-3,0);
    for(const [tx,ty] of [[9,-6],[6,-21],[20,-7],[39,-11],[31,-3],[62,0],[23,7],[24,17],[9,7],[3,14]]) c.lineTo(tx,ty);
    c.fill(); circle(13,0,9,'#fffdd4');
    line(0,0,39,0,'#fffdcd',6);
  }
  c.restore();
  if (p.reload) {
    const f=1-p.reload/reloadTime(p.gun);
    rect(p.x-25,p.y+35,50,7,dark); rect(p.x-23,p.y+37,46*f,3,gold);
  }
}
function electricArc(x,y,tx,ty) {
  const dx=tx-x, dy=ty-y, len=Math.hypot(dx,dy)||1, n=Math.ceil(len/25);
  c.beginPath(); c.moveTo(x,y);
  for (let i=1;i<n;i++) {
    const off=Math.sin(i*37+Math.floor(g.time*22)*13)*7/len;
    c.lineTo(x+dx*i/n-dy*off,y+dy*i/n+dx*off);
  }
  c.lineTo(tx,ty); c.lineWidth=7; c.strokeStyle='#46c9ff66'; c.stroke();
  c.lineWidth=2.5; c.strokeStyle='#adfcff'; c.stroke();
}
function drawActors() {
  if (g.tesla) {
    for (const [a,b] of teslaLinks()) electricArc(a.x,a.y,b.x,b.y);
    circle(g.tesla.x,g.tesla.y,12,ice,3);
  }
  if (g.decoy?.until>g.time) {
    const {x,y}=g.decoy;
    circle(x,y,13,dark); circle(x,y,8,'#c996ff'); circle(x,y,17+(g.time*85)%44,'#c996ff',3);
  }
  for (const t of g.drones) {
    shadow(t.x,t.y+15,18);
    c.save(); c.translate(t.x,t.y); c.rotate(t.a); c.scale(.83,.83); gunArt(11); c.restore();
  }
  for (const s of g.missiles) {
    const a=angle(s,s.target);
    line(s.x-18*Math.cos(a),s.y-18*Math.sin(a),s.x,s.y,s.crit?gold:ice,4);
    circle(s.x,s.y,5,cream);
  }
  for (const t of g.turrets) {
    shadow(t.x,t.y+13,26); circle(t.x,t.y,20,dark); circle(t.x,t.y,18,gold,3);
    if (g.evolved.includes(6)) circle(t.x,t.y,24,ice,2);
    c.save(); c.translate(t.x,t.y); c.rotate(t.a); gunArt(6); c.restore();
  }
  for (const m of g.kits) {
    glow(m.x,m.y,37,'27,253,180',.47);
    sprite(items[7],m.x,m.y+Math.sin(g.time*4)*3,42);
  }
  for (const e of g.mobs) entryMark(e);
  for (const f of g.effects) {
    if(f.ghost) {
      c.globalAlpha=f.life*2.2;
      sprite(g.route?players[heroIndex()]:items[1],f.x,f.y,49,f.ghost);
      c.globalAlpha=1;
    } else if(f.kind!==undefined) {
      const t=1-f.life/f.max, slide=f.travel*t*(2-t);
      const x=f.x+Math.cos(f.a)*slide, y=f.y+Math.sin(f.a)*slide;
      c.globalAlpha=Math.min(1,(1-t)*1.7);
      shadow(x,y+f.r*.5,f.r*1.2);
      const lift=f.lift*t*(1-t);
      sprite(enemies[f.kind],x,y-lift,f.r*3.12,f.face,.051-t*.3,-t*f.spin);
      c.globalAlpha=1;
    }
  }
  const actors=[...g.props,...g.mobs,g.p];
  actors.sort((a,b)=>a.y-b.y);
  for (const e of actors) {
    if(e===g.p) {
      if (e.shield) circle(e.x,e.y,39,'#72faffaf',3);
      drawPlayer(e);
    }
    else if (e.id===7 || e.id===8) drawCargo(e);
    else if(e.id!==undefined) {
      shadow(e.x,e.y+19,e.r+6);
      sprite(items[e.id],e.x,e.y-4,e.id===6?36:57,1,e.flash);
    } else drawEnemy(e);
  }
  const blades=has('saw')?sawPositions():[];
  for (const s of blades.concat(g.blades)) {
    c.save(); c.translate(s.x,s.y); c.rotate(g.time*14);
    if (s.hit) { c.scale(.8,.8); circle(0,0,20,gold,3); }
    shadow(0,12,16);
    c.fillStyle='#eaffff'; c.beginPath();
    for(let i=0;i<12;i++) {
      c.rotate(TAU/12); c.lineTo(11,-3); c.lineTo(18,5);
    }
    c.fill(); circle(0,0,10,'#6385a3'); circle(0,0,6,dark); circle(0,0,3,pink);
    c.restore();
  }
  for (const s of g.bomblets) {
    const h=Math.sin(s.life/.45*Math.PI)*26;
    shadow(s.x,s.y+5,9); circle(s.x,s.y-h,7,dark); circle(s.x,s.y-h,5,s.life<.12?'#ff6044':gold);
  }
  for (const s of g.grenades) {
    shadow(s.x,s.y+7,9); glow(s.x,s.y,27,'255,177,32',.62);
    line(s.x,s.y,s.x-s.dx*24,s.y-s.dy*24,'#ffb638aa',5);
    circle(s.x,s.y,8,dark); circle(s.x,s.y,5,gold);
  }
  for (const s of g.shots) {
    glow(s.x,s.y,26,'255,169,77',.44);
    circle(s.x,s.y,s.r+2,dark);
    circle(s.x,s.y,s.r,s.color); circle(s.x,s.y,s.r*.53,'#ffffda');
  }
}

function drawFX() {
  for (const l of g.lines) {
    if (l.arc || l.beam) {
      c.globalAlpha=Math.min(1,l.life*7);
      if (l.arc) electricArc(l.x,l.y,l.tx,l.ty);
      else {
        line(l.x,l.y,l.tx,l.ty,l.beam+'60',20);
        line(l.x,l.y,l.tx,l.ty,l.beam,8);
        line(l.x,l.y,l.tx,l.ty,cream,2);
      }
      continue;
    }
    if (l.rail) {
      c.globalAlpha=l.life/.15;
      line(l.x,l.y,l.tx,l.ty,'#1bdfff50',21);
      line(l.x,l.y,l.tx,l.ty,ice,7);
      line(l.x,l.y,l.tx,l.ty,'#ffffff',3);
      continue;
    }
    c.globalAlpha=Math.min(1,l.life*15);
    const f=1-l.life/.072;
    const x=l.x+(l.tx-l.x)*f, y=l.y+(l.ty-l.y)*f;
    line(x,y,l.tx,l.ty,l.hot?'#ff4823':l.turret?'#78faff':'#ff981f8a',l.hot?8:4);
    line(x,y,l.tx,l.ty,'#fffacc',1.6);
  }
  for (const f of g.effects) {
    if(!f.color) continue;
    const t=f.life/f.max;
    c.globalAlpha=t;
    const r=f.r*(1-t*t);
    circle(f.x,f.y,r,f.color,t*6);
    if(f.r>80) {
      c.globalAlpha=t*.51;
      circle(f.x,f.y,r,f.color);
      circle(f.x,f.y,r*.58,'#fff5aa');
    }
  }
  c.globalAlpha=1;
  for (const b of g.bits) {
    const x=b.x,y=b.y-b.z;
    if (b.chunk) {
      c.save(); c.translate(x,y); c.rotate(b.life*b.spin);
      const r=b.size;
      rect(-r,-r*.5,r*1.7,r,'#550522');
      rect(-r*.8,-r*.6,r*1.6,r*.82,b.color);
      rect(-r*.7,-r*.53,r*.68,2,'#ff8c79');
      c.restore();
    } else if (b.mist) {
      circle(b.x,b.y,b.size,'#8bfbff66');
    } else if (b.fire) {
      c.save(); c.translate(x,y); c.rotate(b.a);
      c.globalAlpha=Math.min(.87,b.life*9);
      const r=b.size;
      c.fillStyle=b.plasma?(b.life>.13?'#55efff':'#763aff'):b.life>.13?'#ff9823':'#fb4113';
      c.beginPath(); c.moveTo(-2*r,0);
      c.lineTo(-r,-r); c.lineTo(r*.7,-r*.5); c.lineTo(2*r,-r*.85);
      c.lineTo(r,0); c.lineTo(r*2.4,r*.84); c.lineTo(-r,r*.63); c.fill();
      line(-1.6*r,0,r*.7,0,b.plasma?'#baffff':b.life>.18?'#fff3a8':'#ffba1e',r*.81);
      c.restore();
    } else if(b.shell || b.vx*b.vx+b.vy*b.vy>9000)
      line(x,y,x-b.vx*.021,y-b.vy*.021,b.color,b.size*.64);
    else rect(x,y,b.size,b.size,b.color);
  }
  for (const t of g.texts) {
    c.globalAlpha=Math.min(1,t.life*3);
    label(t.text,t.x,t.y-(.72-t.life)*51,t.size+Math.max(0,t.life-.57)*39,t.color,'center','900',4);
  }
  c.globalAlpha=1;
}
// The HUD keeps to flat plates in the corners so telegraphs in the middle stay readable.
const UI={ink:'#0b1416',steel:'#1d353b',white:'#edf3f0',grey:'#a9bfbf',red:'#cf2f1a',yellow:'#ffc71f',shield:'#6fd6e4'};
function type(text,x,y,size,col=UI.white,align='left',face='BT Text') {
  c.font=(face==='BT Text'?'900 ':face==='BT Number'?'700 ':'')+size+'px "'+face+'","BT Text","Microsoft YaHei","PingFang SC",sans-serif';
  c.textAlign=align; c.textBaseline='middle';
  c.fillStyle=col; c.fillText(text,x,y);
  return c.measureText(text).width;
}
const digits=(n,x,y,size,col,align)=>type(n,x,y,size,col,align,'BT Number');
// Draws a plate sized to its text and returns the width used.
function chip(text,x,y,bg,col,size=15,align='left') {
  c.font='900 '+size+'px "BT Text","Microsoft YaHei","PingFang SC",sans-serif';
  const w=c.measureText(text).width+20, h=size+13;
  const left=align==='center'?x-w/2:align==='right'?x-w:x;
  rect(left,y,w,h,bg);
  type(text,left+w/2,y+h/2+1,size,col,'center');
  return w;
}
function hudCrew(p) {
  // The enlarged plate can cover the player at fan A. Include the status tags below it.
  const near=p.x/mapScale<20+316*hudZoom+32 && p.y/mapScale<18+131*hudZoom+32;
  if (near) c.globalAlpha=.18;
  rect(20,18,316,98,UI.ink);
  c.globalAlpha=1;
  const low=p.hp<=30, w=digits(p.hp,34,44,38,low?'#ff6b54':UI.white);
  const w2=digits('/ '+maxHP(),42+w,48,21,UI.grey);
  if (p.shield) type('护盾 +'+p.shield,56+w+w2,48,15,UI.shield);
  digits('LV.'+p.level,322,46,22,UI.yellow,'right');
  if (near) c.globalAlpha=.18;
  const share=p.hp/maxHP();
  for (let i=0;i<10;i++) {
    const x=34+i*29;
    rect(x,66,26,14,'#3a2422'); rect(x,66,26*clamp(share*10-i,0,1),14,UI.red);
  }
  if (p.shield) rect(34,62,287*p.shield/(has('echo')?50:30),3,UI.shield);
  rect(34,92,287,6,UI.steel); rect(34,92,287*p.xp/xpNeeded(),6,UI.yellow);
  let x=20;
  const tag=(text,bg,col)=>{ x+=chip(text,x,122,bg,col,14)+4; };
  if (p.pending && !g.clear && !g.finish) tag('关后强化 ×'+p.pending,UI.yellow,UI.ink);
  if (getAlert()>0) tag('警戒 '+getAlert(),UI.red,UI.white);
  if (g.rawMode && !g.daily) tag('原档',UI.ink,UI.white);
  if (g.daily) tag('每日 '+g.daily.date,UI.ink,UI.white);
  if (g.evidence>0 && !g.endless && !g.rush) tag('线索 ×'+g.evidence,UI.ink,UI.white);
}
function hudCenter() {
  if (g.boss) {
    const bosses=g.endless?g.mobs.filter(e=>e.boss && e.hp>0):[g.boss];
    bosses.forEach((b,i)=>{
      // Enlarged corner plates reach the middle, so the boss bar moves below them.
      const y=(hudZoom>1?160:18)+i*60;
      const armor=b.kind!==g.stage.boss?'':b.kind===14?(b.armor?'重甲 −65%':'已破甲'):b.kind===9?(b.armor?'冰甲 −70%':'已破甲'):'';
      rect(400,y,480,54,UI.ink);
      type((b.kind===g.stage.boss?bossName():breeds[b.kind][0].replace('首领 · ','')),416,y+18,19);
      type([b.rage?'狂暴':'',armor].filter(Boolean).join('　')||waveLabel(),864,y+18,15,b.armor?UI.shield:b.rage?'#ff8a75':UI.grey,'right');
      rect(416,y+34,448,10,'#3a2422'); rect(416,y+34,448*Math.max(0,b.hp/b.max),10,UI.red);
      for (let k=1;k<8;k++) rect(416+56*k-1,y+34,2,10,UI.ink);
    });
    return;
  }
  const title=g.rush || g.endless?waveLabel():(g.route?'第 '+(g.route.act+1)+' 幕　':'')+missionName()+'　'+(g.wave+1)+' / '+(bossWave()+1);
  c.font='900 15px "BT Text","Microsoft YaHei","PingFang SC",sans-serif';
  const w=Math.max(220,c.measureText(title).width+36), limit=timeLimit();
  rect(640-w/2,18,w,limit?74:34,UI.white);
  type(title,640,36,15,UI.ink,'center');
  if (limit) {
    const seconds=Math.ceil(limit-g.elapsed);
    digits(pad(Math.floor(seconds/60))+':'+pad(seconds%60),640,69,44,seconds<=5?UI.red:UI.ink,'center');
    rect(640-w/2,92,w,6,UI.ink); rect(640-w/2,92,w*(1-g.elapsed/limit),6,UI.red);
  }
  const goal=hudGoal();
  if (goal) chip(goal,640,limit?106:60,UI.yellow,UI.ink,17,'center');
}
function hudGoal() {
  if (pendingFan()) return g.outage?'手摇风机 '+(g.wave?'B':'A')+'　'+Math.min(2,g.fanHold).toFixed(1)+' / 2 秒':g.wave?'前往右上方启动风机 B':'前往左上方启动风机 A';
  if (pendingSonar()) return g.wave?'进入右侧 B 台，击杀噪鳍解除干扰':'进入左侧 A 台，启动声呐';
  return '';
}
function hudScore(p,right) {
  const score=g.score.toLocaleString('en-US');
  c.font='700 32px "BT Number","BT Text",sans-serif';
  const sw=c.measureText(score).width, cw=c.measureText(p.coins).width, w=sw+cw+82;
  rect(right-w,18,w,52,UI.ink);
  circle(right-w+25,44,9+(g.coinFlash?3:0),UI.yellow);
  digits(p.coins,right-w+42,46,32,UI.yellow);
  digits(score,right-16,46,32,UI.white,'right');
  if (g.combo>1) {
    const nw=c.measureText(g.combo).width;
    rect(right-nw-74,78,nw+74,40,UI.red);
    digits(g.combo,right-nw-60,99,34); type('连杀',right-14,99,17,UI.white,'right');
    rect(right-nw-74,118,(nw+74)*g.chain/2.8,4,UI.white);
  }
}
function hudWeapon(p) {
  const mag=capacity(p.gun), ammo=p.ammo[p.gun], name=gunName(p.gun)+(overdrive()?' 过载':'');
  let x=20;
  if (!touchInput.active) g.armory.forEach((id,i)=>{ x+=chip((i+1)+' '+gunName(id),x,606,id===p.gun?UI.white:UI.ink,id===p.gun?UI.red:UI.white,14)+4; });
  c.font='900 24px "BT Text","Microsoft YaHei","PingFang SC",sans-serif';
  const nw=c.measureText(name).width, few=!melee(p.gun) && !device(p.gun) && mag<=12;
  const body=p.reload>0 || melee(p.gun)?96:few?mag*17+88:200;
  rect(20,640,nw+body+44,62,UI.ink);
  type(name,36,672,24,overdrive() || g.evolved.includes(p.gun)?UI.yellow:UI.white);
  x=nw+56;
  if (melee(p.gun)) type('近战',x,672,18,UI.grey);
  else if (p.reload>0) {
    const f=1-p.reload/reloadTime(p.gun);
    type(device(p.gun)?'冷却中':'换弹中',x,664,16,UI.yellow);
    rect(x,682,80,6,UI.steel); rect(x,682,80*f,6,UI.yellow);
  } else {
    if (few) for (let i=0;i<mag;i++) rect(x+i*17,656,13,30,i<ammo?UI.yellow:'#3b4c50');
    else { rect(x,664,112,14,'#3b4c50'); rect(x,664,112*ammo/mag,14,ammo<mag*.28?UI.red:UI.yellow); }
    x+=(few?mag*17:112)+10;
    const w=digits(ammo,x,673,38);
    digits('/ '+mag,x+w+6,677,22,UI.grey);
  }
}
function hudDash(p) {
  rect(1082,640,178,62,UI.ink);
  type('冲刺',1098,662,21); type(p.dashCd>0?p.dashCd.toFixed(1)+' 秒':'空格',1244,662,15,UI.grey,'right');
  rect(1098,682,146,8,UI.steel); rect(1098,682,146*(1-p.dashCd/dashDelay()),8,p.dashCd>0?UI.yellow:UI.white);
}
function hudBanner(p) {
  if (g.clear>0 || (g.finish>0 && p.hp>0)) {
    const left=g.clear || g.finish;
    const progress=1-left/(g.clear?clearDuration:bossClearDuration);
    const next=p.pending?'待选强化 ×'+p.pending:g.finish?'战绩结算':'战地商店';
    c.save();
    c.globalAlpha=Math.min(1,progress*6);
    rect(0,0,W,H,'#0b141699');
    c.translate(640,310);
    rect(-260,-66,520,132,UI.white); rect(-260,60,520*progress,6,UI.red);
    type(timeLimit()?'生存成功':'清场完毕',0,-18,54,UI.red,'center','BT Display');
    type((g.harvest?'收获 +'+g.harvest+' 金币与经验　':'')+'下一步：'+next,0,34,18,UI.ink,'center');
    c.restore();
    return;
  }
  if (g.bannerTime<=0 || g.finish || (g.boss?.kind===9 && (g.boss.wind || g.boss.rush))) return;
  const y=18+(g.boss?66+(g.endless?60:0)+(hudZoom>1?142:0):hudGoal()?128:94)*(g.boss?1:hudZoom);
  c.save();
  const near=g.p.y<(y+110)*mapScale && Math.abs(g.p.x-mapW/2)<230*mapScale;
  c.globalAlpha=Math.min(near?.24:1,g.bannerTime*3);
  c.font='900 26px "BT Text","Microsoft YaHei","PingFang SC",sans-serif';
  const w1=c.measureText(g.banner).width;
  c.font='900 15px "BT Text","Microsoft YaHei","PingFang SC",sans-serif';
  const w=Math.max(w1,c.measureText(g.sub).width)+48;
  rect(640-w/2,y,w,42,UI.red); rect(640-w/2,y+42,w,30,UI.ink);
  type(g.banner,640,y+22,26,UI.white,'center'); type(g.sub,640,y+58,15,UI.white,'center');
  c.restore();
}
// A portrait phone shows the canvas about 390px wide, so main.js enlarges the corner plates there.
let hudZoom=1;
function zoomed(x,y,draw) {
  c.save(); c.translate(x,y); c.scale(hudZoom,hudZoom); c.translate(-x,-y);
  draw(); c.restore();
}
function hud() {
  const p=g.p, touch=touchInput.active, deck=touch && isLandscapeView();
  zoomed(20,18,()=>hudCrew(p));
  if (g.boss) hudCenter(); else zoomed(640,18,hudCenter);
  // Landscape touch buttons cover the lower corners and the top right.
  const right=deck?1088:1260;
  zoomed(right,18,()=>hudScore(p,right));
  if (!deck) zoomed(20,702,()=>hudWeapon(p));
  if (!touch) hudDash(p);
  if (g.time<7 && g.stage===dock && !g.boss) {
    c.globalAlpha=clamp(7-g.time,0,1);
    const hint=controls.touch==='manual'?'左摇杆移动，拖动右摇杆瞄准射击':controls.touch==='single'?
      '单手移动，自动瞄准射击，右侧冲刺、换弹、切枪':'左摇杆移动，自动射击，拖动右摇杆接管瞄准';
    chip(touch?hint:'WASD 移动　左键射击　数字键切枪　R 换弹　Esc 暂停',640,deck?590:662,UI.ink,UI.white,16,'center');
    c.globalAlpha=1;
  }
  hudBanner(p);
}
function reticle() {
  const p=g.p;
  const ax=aim.x/mapScale, ay=aim.y/mapScale;
  if (touchInput.active) {
    if (!touchInput.aiming && !touchInput.firing) return;
    c.save();
    c.setLineDash([8,8]);
    line(p.x/mapScale,p.y/mapScale,ax,ay,p.gun===3?'#ffdc4d78':'#68faff52',2);
    if (p.gun===3) circle(ax,ay,126/mapScale,'#ffdc4d70',2);
    c.setLineDash([]);
    c.restore();
  }
  c.save(); c.translate(ax,ay);
  const r=7+p.recoil+(p.gun===1?5:0);
  for (let i=0;i<4;i++) {
    c.rotate(TAU/4);
    rect(r-1,-2,11,5,dark); rect(r,-1,9,2,p.reload?gold:ice);
    if (p.hit) {
      const k=p.kill?14:8;
      line(k,k,k+6,k+6,dark,5);
      line(k,k,k+6,k+6,p.kill?'#ff264e':'white',3);
    }
  }
  circle(0,0,3,dark); circle(0,0,1.8,'#fffef5');
  if (p.reload) circle(0,0,r+5,gold,2,TAU*(1-p.reload/reloadTime(p.gun)));
  c.restore();
}
function render() {
  c.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
  c.imageSmoothingEnabled=false;
  c.save();
  const shake=g.shake*shakeScale;
  if (shake>.05) {
    rect(0,0,W,H,dark);
    const recoil=g.p.recoil*.28*shakeScale;
    c.translate(Math.sin(g.time*84)*shake*.72-Math.cos(g.p.a)*recoil,
      Math.cos(g.time*99)*shake*.72-Math.sin(g.p.a)*recoil);
  }
  if (g.stage===dock) sea();
  c.scale(1/mapScale,1/mapScale);
  if (g.stage===cargo || g.stage?.id==='ship') c.drawImage(floor,0,0,mapW,mapH);
  if (g.stage===coldStore) coldRoom();
  if (g.stage===researchLab) labRoom();
  drawActors(); drawFX();
  if (g.stage?.id==='ship' && g.waveHaz && g.waveHaz.phase!=='idle') {
    const w=g.waveHaz, {left,right,top,bottom}=pierEdge;
    if (w.phase==='warn') {
      const pulse=.28+.24*Math.sin(g.time*18);
      const x=w.dir>0?left:right-76;
      rect(x,top,76,bottom-top,'rgba(255,48,80,'+pulse+')');
      label(w.dir>0?'>>> 巨浪 >>>':'<<< 巨浪 <<<',x+38,(top+bottom)/2,22,'#fff4a8','center','900',4);
    } else if (w.phase==='sweep') {
      const fx=w.dir>0?left+w.progress*(right-left):right-w.progress*(right-left);
      rect(fx-110,top,220,bottom-top,'rgba(64,230,255,.32)');
      rect(fx-22,top,44,bottom-top,'rgba(220,255,255,.68)');
    }
  }
  if (g.outage) rect(0,0,mapW,mapH,'#f6142a30');
  if (g.rain) {
    visibilityVeil(420,920,'13,18,55');
    for (let i=0;i<85;i++) {
      const x=(i*227+mapW-g.time*180%mapW)%mapW,y=(i*83+g.time*790)%mapH;
      line(x,y,x-7,y+30,'#a4dcff66',2);
    }
    if (g.time%11<.12) rect(0,0,mapW,mapH,'#daedff55');
  }
  if (g.node==='dark') visibilityVeil(215,485,'4,3,19');
  else if (foggy()) visibilityVeil(300,650,'100,124,152');
  // Keep the last 200 ms of a telegraph visible above dense weapon effects.
  for (const e of g.mobs) if (e.wind>0 && (e.wind<=.2 || g.node==='dark' || foggy() || g.rain) && e.hp>0 && !e.entry) drawEnemy(e);
  c.restore();
  if(g.hurt || g.p.hp<=25) {
    const fade=c.createRadialGradient(640,360,170,640,360,650);
    fade.addColorStop(0,'#ff123300'); fade.addColorStop(1,'#ff002c');
    c.globalAlpha=Math.min(1,g.hurt*2+(g.p.hp<=25?.27+Math.sin(g.time*5)*.08:0));
    rect(0,0,W,H,fade); c.globalAlpha=1;
  }
  if(g.light) rect(0,0,W,H,'rgba(255,228,185,'+g.light*2+')');
  hud(); reticle();
}

function drawCargo(e) {
  if (e.id===7 && !e.head) return;
  const {x,y}=e;
  if (e.id===7) {
    const red=(x<800)===(y<500), side=red?'#862e31':'#183e65',top=red?'#cd5c37':'#32729c';
    rect(x-39,y-42,333,88,'#070e1d'); rect(x-36,y-39,327,72,side);
    rect(x-36,y-39,327,43,top);
    for (let i=0;i<18;i++) {
      const u=x-30+i*18;
      rect(u,y-37,5,39,side); rect(u,y+7,5,25,'#080c2070');
      rect(u+5,y-37,2,39,'#ffeed549');
    }
    rect(x-36,y-39,327,3,'#f9d6a5a8'); rect(x-36,y+4,327,3,dark);
    rect(x-25,y+10,81,19,dark); label('AB–091',x+15,y+20,15,cream);
    for(let i=0;i<6;i++) line(x+209+i*12,y+29,x+219+i*12,y+11,gold,6);
  } else {
    shadow(x,y+16,43);
    for(const dx of [-24,22]) { circle(x+dx,y+17,12,dark);circle(x+dx,y+17,5,'#89798a'); }
    rect(x-43,y-25,86,44,dark);rect(x-40,y-22,80,36,e.flash?cream:'#db3026');
    rect(x-33,y-29,22,7,dark); rect(x-37,y-19,74,6,'#ff9154');
    for (const dx of [-30,24]) rect(x+dx,y-24,7,39,'#292238');
    label('!',x,y-2,27,gold,'center',900,5);
  }
}
function visibilityVeil(inner,outer,rgb) {
  const {x,y}=g.p, veil=c.createRadialGradient(x,y,inner,x,y,outer);
  veil.addColorStop(0,'rgba('+rgb+',0)'); veil.addColorStop(1,'rgba('+rgb+',.8)');
  rect(0,0,mapW,mapH,veil);
}
