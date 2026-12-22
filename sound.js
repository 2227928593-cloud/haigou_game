// Sound effects and the score share a limiter. All samples are synthesized locally.
const sound = (() => {
  let ctx, master, mix, noiseBuffer, muted = false, beat = 0, nextBeat = 0;
  function unlock() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      if (!ctx) {
        ctx = new AudioCtx();
        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -13;
        limiter.knee.value = 9;
        limiter.ratio.value = 6;
        limiter.attack.value = .002;
        limiter.release.value = .14;
        master = ctx.createGain();
        master.gain.value = muted ? 0 : .75;
        mix = ctx.createGain();
        mix.connect(limiter).connect(master).connect(ctx.destination);
        noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i=0; i<data.length; i++) data[i] = 2*Math.random()-1;
      }
      if (ctx.state === 'suspended') ctx.resume().catch(()=>{});
    } catch {}
  }
  function toggle() {
    muted = !muted;
    unlock();
    if (ctx) master.gain.setTargetAtTime(muted ? 0 : .75,ctx.currentTime,.01);
    return muted;
  }
  function envelope(src,vol,t,len) {
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0,t);
    amp.gain.linearRampToValueAtTime(vol,t+.002);
    amp.gain.exponentialRampToValueAtTime(.0001,t+len);
    src.connect(amp).connect(mix);
  }
  function tone(freq,end,vol,len,type='sine',delay=0) {
    const osc = ctx.createOscillator(), t = ctx.currentTime+delay;
    osc.type=type;
    osc.frequency.setValueAtTime(freq,t);
    osc.frequency.exponentialRampToValueAtTime(end,t+len*.82);
    envelope(osc,vol,t,len);
    osc.start(t); osc.stop(t+len);
  }
  function noise(freq,end,vol,len,delay=0,kind='lowpass') {
    const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), t = ctx.currentTime+delay;
    n.buffer = noiseBuffer;
    f.type = kind;
    f.frequency.setValueAtTime(freq,t);
    f.frequency.exponentialRampToValueAtTime(end,t+len*.85);
    n.connect(f);
    envelope(f,vol,t,len);
    n.start(t,Math.random()*.15); n.stop(t+len);
  }
  function fx(name) {
    if (!ctx || muted) return;
    const r = .91 + Math.random()*.18;
    switch (name) {
      case 'shot':
      case 'buck': {
        const heavy = name==='buck';
        noise(9800*r,430,.68,heavy?.21:.093);
        noise(2000,100,heavy?1.45:.78,heavy?.51:.22,.008);
        tone(heavy?165:230*r,heavy?33:59,heavy?.93:.59,heavy?.34:.145);
        tone(1040*r,96,.22,.058,'triangle');
        if (heavy) {
          tone(84,30,.74,.42,'sine',.028);
          noise(900,160,.7,.35,.062,'bandpass');
          noise(4560,120,.63,.3,.036);
          noise(5700,960,.3,.1,.32,'bandpass');
          noise(2800,430,.39,.12,.39);
        }
        tone(3800*r,3500*r,.032,.081,'sine',.23);
        tone(4900*r,4400*r,.021,.05,'sine',.30);
        break;
      }
      case 'crunch':
        tone(208,42,.58,.205,'triangle',.033);
        for (let i=0;i<5;i++) {
          const t=.021+i*.037;
          noise((3200-i*440)*r,130,.65,.16,t,'bandpass');
          tone((530-i*61)*r,72,.26,.086,'triangle',t);
        }
        break;
      case 'rail':
        tone(1560,96,.22,.34,'sawtooth');
        tone(214,34,.62,.27);
        noise(7900,450,.44,.31,0,'bandpass'); break;
      case 'lob':
        noise(1800,110,.81,.25);
        tone(280,52,.68,.18,'triangle'); tone(780,204,.1,.21,'sine',.04); break;
      case 'flame':
        noise(1340*r,420,.47,.31);
        noise(4800,930,.17,.18,.01,'bandpass'); break;
      case 'hit':
      case 'kill':
        noise(2700,220,.55,.1,.014,'bandpass');
        tone(350*r,73,.33,.095,'triangle',.012);
        tone(1480*r,920,.066,.06,'sine',.018);
        if (name==='kill') {
          noise(3600,90,.54,.225,.04);
          tone(660,120,.29,.12,'triangle',.03);
          tone(2150,1830,.063,.14,'sine',.033);
        }
        break;
      case 'explode':
        noise(9100,70,1.3,.78);
        noise(1250,170,1.1,.65,.07);
        tone(147,23,1,.6); break;
      case 'wood': noise(3200,270,.56,.24); tone(203,85,.23,.2,'triangle'); break;
      case 'hurt': tone(176,39,.36,.28,'sawtooth'); noise(800,300,.52,.25); break;
      case 'dash': noise(3700,180,.52,.265,0,'bandpass'); tone(510,90,.23,.17,'triangle'); break;
      case 'rack':
        noise(5800,800,.42,.09);
        noise(3200,620,.49,.13,.08);
        tone(290,120,.21,.11,'triangle',.077); break;
      case 'reload': noise(4300,900,.36,.18); tone(650,360,.19,.13,'triangle'); break;
      case 'warn': tone(420,900,.13,.18,'square'); break;
      case 'slash': noise(5200,480,.6,.22,0,'bandpass'); tone(900,85,.19,.14,'triangle'); break;
      case 'turret': tone(660,132,.15,.09,'square'); noise(4300,700,.3,.09); break;
      case 'knock':
        noise(1700,95,.8,.18); tone(122,36,1,.56);
        tone(370,132,.31,.27,'triangle'); tone(74,49,.27,.4,'sine',.09); break;
      case 'fan':
        noise(320,4800,.42,1.1); tone(190,710,.15,.48,'triangle'); break;
      case 'shatter':
        noise(9600,1700,.48,.34,0,'highpass');
        for (let i=0;i<5;i++) tone(2200*r+i*700,1050+i*280,.09,.21,'sine',i*.025);
        break;
      case 'sonar':
        for(let i=0;i<3;i++) tone(1050,950,.23/(i+1),.64,'sine',i*.22);
        break;
      case 'jam': noise(1350,230,.32,.51,0,'bandpass'); tone(260,66,.16,.6,'sawtooth'); break;
      case 'summon': tone(74,110,.24,2.6,'sawtooth'); tone(111,165,.19,2.8,'triangle'); break;
      case 'interrupt': noise(5800,500,.45,.35); tone(480,92,.34,.49,'square'); break;
      case 'crystal': tone(1840,760,.1,.22,'triangle'); tone(2140,920,.1,.25,'sine',.05); break;
      case 'radio': noise(6500,950,.43,.55,0,'bandpass'); tone(960,960,.12,.1,'square',.23); break;
      case 'horn':
        tone(97,96,.21,2.6,'sawtooth',.5); tone(145,143,.12,2.4,'triangle',.56); break;
      case 'spit': tone(670,185,.1,.19,'triangle'); noise(2500,600,.19,.18); break;
      case 'roar':
        noise(900,130,.79,.84);
        tone(96,33,.28,.96,'sawtooth'); tone(104,28,.24,.82,'sawtooth',.04); break;
      case 'level': [523,659,784,1046].forEach((n,i)=>tone(n,n,.16,.28,'triangle',.06*i)); break;
      case 'buy': [988,1319].forEach((n,i)=>tone(n,n,.17,.25,'sine',.08*i)); break;
      case 'supply': [622,932,622].forEach((n,i)=>tone(n,n,.11,.12,'triangle',i*.1)); break;
      case 'coins': [1047,1568,2093].forEach((n,i)=>tone(n,n,.14,.21,'sine',i*.06)); break;
      case 'evolve': [330,495,660,990,1320].forEach((n,i)=>tone(n,n*1.02,.17,.4,'triangle',i*.085)); break;
      case 'overdrive': tone(160,1220,.15,.3,'sawtooth'); break;
      case 'blades': noise(3700,930,.29,.32,0,'bandpass'); tone(930,310,.09,.21,'triangle'); break;
      case 'plasma': tone(1500,290,.13,.23,'square'); tone(840,160,.11,.24,'triangle',.035); break;
      case 'cluster': noise(560,70,.54,.31); tone(125,35,.32,.28,'triangle'); break;
      case 'chain': noise(4100,880,.2,.13,0,'highpass'); tone(880,184,.08,.12,'sawtooth'); break;
      case 'wave': noise(720,3900,.37,.29,0,'bandpass'); tone(190,520,.18,.2,'triangle'); break;
      case 'flash': noise(9200,1800,.42,.18,0,'highpass'); tone(1850,420,.2,.16,'sine'); break;
      case 'revive': [330,440,659,880].forEach((n,i)=>tone(n,n*1.04,.22,.32,'triangle',i*.06)); break;
      case 'tesla': [245,490,735].forEach((n,i)=>tone(n,n*.5,.09,.36,'sawtooth',i*.04)); break;
      case 'med': [440,660,880].forEach((n,i)=>tone(n,n,.23,.24,'sine',.08*i)); break;
      case 'click': tone(660,830,.095,.08,'square'); break;
      case 'win': [220,330,440,523,660,880].forEach((n,i)=>tone(n,n,.19,.7,'triangle',i*.105)); break;
      case 'lose': [196,147,110,55].forEach((n,i)=>tone(n,n*.85,.18,.91,'triangle',i*.19)); break;
    }
  }
  function music(boss,cold) {
    if (!ctx || muted) return;
    const now = ctx.currentTime;
    if (nextBeat < now) nextBeat = now;
    if (nextBeat-now > .066) return;
    const t = nextBeat-now, n = beat%16;
    const root = (cold?[49,46.25,36.71,41.2]:[55,55,43.65,49])[Math.floor(beat/16)%4];
    if (n%4===0) tone(124,36,.29,.25,'sine',t);
    if (n%8===4) noise(3400,700,.105,.17,t,'bandpass');
    if (n%2 || boss) noise(10400,5100,.048,.064,t,'highpass');
    if (n%2===0 || boss) {
      tone(root,root,.12,.24,'triangle',t);
      tone(root*2,root*2,.037,.155,'sawtooth',t);
    }
    if (n%2===1) {
      const note = root*[4,6,8,12,9,8,6,8][(n-1)/2];
      tone(note,note,.038,.31,'triangle',t);
      tone(note*1.007,note,.016,.33,'sine',t+.096);
    }
    beat++;
    nextBeat += boss ? .108 : .125;
  }
  return { unlock, toggle, fx, music };
})();
