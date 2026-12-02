/* Wezzet audio tools: trim, reverse, speed, volume, echo, reverb, filters, channels, waveform images and tone, noise and
   click-track generators. Everything runs with the Web Audio API in your browser and saves WAV files. Nothing is uploaded.
   Each tool is [name, slug, group, controls, run(buffers, values) → AudioBuffer | {canvas} | {text}]. */
(() => {
  const $ = (id) => document.getElementById(id);
  const SR = 44100;
  const N = (label, key, def, min = 0, max = 100000, step = "any") => ({ label, key, type: "number", def, min, max, step });
  const T = (label, key, def = "") => ({ label, key, type: "text", def });
  const S = (label, key, options, def) => ({ label, key, type: "select", options, def: def ?? options[0][0] });
  const buf = (ch, len, sr = SR) => new AudioBuffer({ numberOfChannels: ch, length: Math.max(1, Math.round(len)), sampleRate: sr });
  const chans = (b) => Array.from({ length: b.numberOfChannels }, (_, c) => b.getChannelData(c));
  const fromChans = (arr, sr = SR) => { const b = buf(arr.length, arr[0].length, sr); arr.forEach((d, c) => b.copyToChannel(d, c)); return b; };
  const need = (b) => { if (!b.length) throw Error("Choose an audio file first."); return b[0]; };
  const secs = (b) => b.length / b.sampleRate;
  const dB = (x) => (x > 0 ? 20 * Math.log10(x) : -Infinity);
  function fft(re, im) { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } } for (let len = 2; len <= n; len <<= 1) { const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a); for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++) { const p = i + k, q = p + len / 2, tr = re[q] * cr - im[q] * ci, ti = re[q] * ci + im[q] * cr; re[q] = re[p] - tr; im[q] = im[p] - ti; re[p] += tr; im[p] += ti; const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr; } } } }
  const map = (b, fn) => fromChans(chans(b).map((d, c) => d.map((x, i) => fn(x, i, c))), b.sampleRate);
  // Run the audio through a Web Audio graph offline. build(ctx, src) returns the node to record.
  async function fx(b, build, extra = 0, rate = 1) {
    const ctx = new OfflineAudioContext(Math.max(2, b.numberOfChannels), Math.ceil((b.length / rate) + extra * b.sampleRate), b.sampleRate);
    const src = ctx.createBufferSource(); src.buffer = b; src.playbackRate.value = rate;
    build(ctx, src).connect(ctx.destination); src.start(); return ctx.startRendering();
  }
  const filter = (type, freq, gain = 0, q = 0.7) => (b) => fx(b, (ctx, src) => { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.gain.value = gain; f.Q.value = q; src.connect(f); return f; });
  const gen = (sec, fn, ch = 1) => { if (!(sec > 0) || sec > 600) throw Error("Choose a length between 0 and 600 seconds."); const n = Math.round(sec * SR); return fromChans(Array.from({ length: ch }, (_, c) => { const d = new Float32Array(n); for (let i = 0; i < n; i++) d[i] = fn(i / SR, c, i); return d; })); };
  const wave = { sine: (p) => Math.sin(2 * Math.PI * p), square: (p) => (p % 1 < .5 ? 1 : -1), sawtooth: (p) => 2 * (p % 1) - 1, triangle: (p) => 1 - 4 * Math.abs((p % 1) - .5) };
  const WAVES = [["sine", "Sine"], ["square", "Square"], ["sawtooth", "Sawtooth"], ["triangle", "Triangle"]];
  const DTMF = { 1: [697, 1209], 2: [697, 1336], 3: [697, 1477], A: [697, 1633], 4: [770, 1209], 5: [770, 1336], 6: [770, 1477], B: [770, 1633], 7: [852, 1209], 8: [852, 1336], 9: [852, 1477], C: [852, 1633], "*": [941, 1209], 0: [941, 1336], "#": [941, 1477], D: [941, 1633] };

  const TOOLS = [
 ['Trim audio','trim-audio','Edit',[N('Start (seconds)','a',0,0),N('End (seconds, 0 = to the end)','b',0,0)],(f,v)=>{const b=need(f),sr=b.sampleRate,a=Math.round(v.a*sr),e=v.b?Math.min(b.length,Math.round(v.b*sr)):b.length;if(e<=a)throw Error('The end must come after the start.');return fromChans(chans(b).map(d=>d.slice(a,e)),sr);}],
 ['Reverse audio','reverse-audio','Edit',[],(f)=>{const b=need(f);return fromChans(chans(b).map(d=>d.slice().reverse()),b.sampleRate);}],
 ['Change volume','change-volume','Edit',[N('Change (dB, negative is quieter)','g',6,-40,40)],(f,v)=>{const k=10**(v.g/20);return map(need(f),x=>Math.max(-1,Math.min(1,x*k)));}],
 ['Normalize volume','normalize-audio','Edit',[N('Loudest peak (dB)','p',-1,-30,0)],(f,v)=>{const b=need(f);let pk=0;chans(b).forEach(d=>{for(const x of d)pk=Math.max(pk,Math.abs(x));});if(!pk)throw Error('This audio is silent.');const k=10**(v.p/20)/pk;return map(b,x=>x*k);}],
 ['Fade in and fade out','fade-audio','Edit',[N('Fade in (seconds)','a',2,0),N('Fade out (seconds)','b',3,0)],(f,v)=>{const b=need(f),sr=b.sampleRate,n=b.length,fi=v.a*sr,fo=v.b*sr;return map(b,(x,i)=>x*Math.min(1,fi?i/fi:1,fo?(n-1-i)/fo:1));}],
 ['Change speed (pitch follows)','change-speed','Edit',[N('Speed (0.25 to 4, 1 = normal)','r',1.25,.25,4)],(f,v)=>fx(need(f),(ctx,src)=>src,0,v.r)],
 ['Remove silence','remove-silence','Edit',[N('Silence below (dB)','t',-45,-90,-10),N('Shortest silence to cut (seconds)','m',.4,.05,30)],(f,v)=>{const b=need(f),sr=b.sampleRate,c=chans(b),win=Math.round(sr*.01),thr=10**(v.t/20),keep=[];let run=0;for(let s=0;s<b.length;s+=win){let pk=0;for(const d of c)for(let i=s;i<Math.min(b.length,s+win);i++)pk=Math.max(pk,Math.abs(d[i]));if(pk<thr)run++;else{if(run*win>=v.m*sr){const pad=Math.round(sr*.05);keep.push([s-run*win+pad,s-pad]);}run=0;}}if(run*win>=v.m*sr)keep.push([b.length-run*win+Math.round(sr*.05),b.length]);const cut=keep.filter(([a,e])=>e>a);if(!cut.length)throw Error('No silence that long was found. Try a higher dB value.');const mask=new Uint8Array(b.length);cut.forEach(([a,e])=>mask.fill(1,a,e));return fromChans(c.map(d=>d.filter((_,i)=>!mask[i])),sr);}],
 ['Loop audio','loop-audio','Edit',[N('Times','n',3,2,100,1)],(f,v)=>{const b=need(f);if(secs(b)*v.n>1800)throw Error('That would be longer than 30 minutes.');return fromChans(chans(b).map(d=>{const o=new Float32Array(d.length*v.n);for(let k=0;k<v.n;k++)o.set(d,k*d.length);return o;}),b.sampleRate);}],
 ['Join audio files','join-audio','Edit',[N('Gap between files (seconds)','g',0,0,60)],(f,v)=>{if(f.length<2)throw Error('Choose two or more audio files to join.');const ch=Math.max(...f.map(b=>b.numberOfChannels)),gap=Math.round(v.g*SR),n=f.reduce((s,b)=>s+b.length,0)+gap*(f.length-1),out=Array.from({length:ch},()=>new Float32Array(n));let at=0;f.forEach(b=>{for(let c=0;c<ch;c++)out[c].set(b.getChannelData(Math.min(c,b.numberOfChannels-1)),at);at+=b.length+gap;});return fromChans(out);}],
 ['Add silence','add-silence','Edit',[N('At the start (seconds)','a',1,0,600),N('At the end (seconds)','b',1,0,600)],(f,v)=>{const b=need(f),sr=b.sampleRate,a=Math.round(v.a*sr),e=Math.round(v.b*sr);return fromChans(chans(b).map(d=>{const o=new Float32Array(d.length+a+e);o.set(d,a);return o;}),sr);}],
 ['Stereo to mono','stereo-to-mono','Channels',[],(f)=>{const b=need(f),c=chans(b);return fromChans([c[0].map((x,i)=>c.reduce((s,d)=>s+d[i],0)/c.length)],b.sampleRate);}],
 ['Mono to stereo','mono-to-stereo','Channels',[],(f)=>{const b=need(f),d=b.getChannelData(0);return fromChans([d.slice(),d.slice()],b.sampleRate);}],
 ['Swap left and right','swap-channels','Channels',[],(f)=>{const b=need(f);if(b.numberOfChannels<2)throw Error('This audio is mono, so there is nothing to swap.');const c=chans(b);return fromChans([c[1].slice(),c[0].slice()],b.sampleRate);}],
 ['Keep one channel','single-channel-audio','Channels',[S('Keep','c',[['0','Left'],['1','Right']])],(f,v)=>{const b=need(f);return fromChans([b.getChannelData(Math.min(+v.c,b.numberOfChannels-1)).slice()],b.sampleRate);}],
 ['Auto-pan (8D audio)','auto-pan','Channels',[N('Rotations per minute','r',12,1,240)],(f,v)=>{const b=need(f),c=chans(b),sr=b.sampleRate,L=new Float32Array(b.length),R=new Float32Array(b.length);for(let i=0;i<b.length;i++){const m=c.reduce((s,d)=>s+d[i],0)/c.length,p=(Math.sin(2*Math.PI*v.r/60*i/sr)+1)*Math.PI/4;L[i]=m*Math.cos(p);R[i]=m*Math.sin(p);}return fromChans([L,R],sr);}],
 ['Echo','echo','Effects',[N('Delay (seconds)','d',.35,.02,4),N('Feedback (%)','fb',40,0,90),N('Echo level (%)','w',50,0,100)],(f,v)=>fx(need(f),(ctx,src)=>{const out=ctx.createGain(),dl=ctx.createDelay(5),fb=ctx.createGain(),wet=ctx.createGain();dl.delayTime.value=v.d;fb.gain.value=v.fb/100;wet.gain.value=v.w/100;src.connect(out);src.connect(dl);dl.connect(fb);fb.connect(dl);dl.connect(wet);wet.connect(out);return out;},Math.min(20,v.d*8))],
 ['Reverb','reverb','Effects',[N('Room size (seconds of tail)','s',2.5,.2,10),N('Reverb level (%)','w',35,0,100)],(f,v)=>fx(need(f),(ctx,src)=>{const n=Math.round(ctx.sampleRate*v.s),ir=ctx.createBuffer(2,n,ctx.sampleRate);for(let c=0;c<2;c++){const d=ir.getChannelData(c);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n)**3;}const cv=ctx.createConvolver();cv.buffer=ir;const out=ctx.createGain(),dry=ctx.createGain(),wet=ctx.createGain();dry.gain.value=1-v.w/200;wet.gain.value=v.w/100*.5;src.connect(dry);dry.connect(out);src.connect(cv);cv.connect(wet);wet.connect(out);return out;},v.s)],
 ['Bass boost','bass-boost','Effects',[N('Boost (dB)','g',8,-20,24)],(f,v)=>filter('lowshelf',200,v.g)(need(f))],
 ['Treble boost or cut','treble','Effects',[N('Change (dB)','g',6,-24,24)],(f,v)=>filter('highshelf',3500,v.g)(need(f))],
 ['Low-pass filter (muffle)','low-pass-filter','Effects',[N('Cut above (Hz)','h',1200,40,20000)],(f,v)=>filter('lowpass',v.h)(need(f))],
 ['High-pass filter (remove rumble)','high-pass-filter','Effects',[N('Cut below (Hz)','h',120,10,10000)],(f,v)=>filter('highpass',v.h)(need(f))],
 ['Telephone voice effect','telephone-effect','Effects',[],(f)=>fx(need(f),(ctx,src)=>{const a=ctx.createBiquadFilter(),b=ctx.createBiquadFilter(),g=ctx.createGain();a.type='highpass';a.frequency.value=400;b.type='lowpass';b.frequency.value=3200;g.gain.value=1.6;src.connect(a);a.connect(b);b.connect(g);return g;})],
 ['Audio waveform image','audio-waveform','Look',[S('Size','s',[['1600x300','Wide (1600 × 300)'],['1080x1080','Square (1080 × 1080)'],['1920x400','Banner (1920 × 400)']]),{label:'Wave color',key:'c',type:'color',def:'#cb2a35'},{label:'Background',key:'bg',type:'color',def:'#ffffff'}],(f,v)=>{const b=need(f),[W,H]=v.s.split('x').map(Number),cv=document.createElement('canvas');cv.width=W;cv.height=H;const x=cv.getContext('2d');x.fillStyle=v.bg;x.fillRect(0,0,W,H);x.fillStyle=v.c;const c=chans(b),step=b.length/W;for(let px=0;px<W;px++){let lo=0,hi=0;for(let i=Math.floor(px*step);i<Math.floor((px+1)*step);i++)for(const d of c){if(d[i]<lo)lo=d[i];if(d[i]>hi)hi=d[i];}x.fillRect(px,H/2-hi*H*.45,1,Math.max(1,(hi-lo)*H*.45));}return {canvas:cv};}],
 ['Spectrogram image','audio-spectrogram','Look',[S('Size','s',[['1600x500','Wide (1600 × 500)'],['1080x1080','Square (1080 × 1080)']]),S('Colors','c',[['heat','Heat'],['gray','Grayscale']])],(f,v)=>{const b=need(f),[W,H]=v.s.split('x').map(Number),d=chans(b)[0],M=2048,half=M/2,cv=document.createElement('canvas');cv.width=W;cv.height=H;const x=cv.getContext('2d'),img=x.createImageData(W,H),re=new Float32Array(M),im=new Float32Array(M),win=Float32Array.from({length:M},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/(M-1))),step=Math.max(0,(d.length-M)/W),cl=t=>Math.max(0,Math.min(1,t));for(let px=0;px<W;px++){const st=Math.floor(px*step);for(let i=0;i<M;i++){re[i]=(d[st+i]||0)*win[i];im[i]=0;}fft(re,im);for(let y=0;y<H;y++){const k=Math.min(half-1,Math.max(1,Math.floor(half**(1-y/H)))),t=cl((20*Math.log10(Math.hypot(re[k],im[k])+1e-9)+30)/75),o=(y*W+px)*4;if(v.c==='gray'){img.data[o]=img.data[o+1]=img.data[o+2]=t*255;}else{img.data[o]=255*cl(t*3);img.data[o+1]=255*cl(t*3-1);img.data[o+2]=255*cl(t*3-2);}img.data[o+3]=255;}}x.putImageData(img,0,0);return {canvas:cv};}],
 ['Audio info and loudness','audio-info','Look',[],(f)=>{if(!f.length)throw Error('Choose an audio file first.');return {text:f.map((b,k)=>{let pk=0,sq=0;const c=chans(b);c.forEach(d=>{for(const x of d){pk=Math.max(pk,Math.abs(x));sq+=x*x;}});const rms=Math.sqrt(sq/(b.length*c.length)),t=secs(b);return [`File: ${files[k].name}`,`Length: ${Math.floor(t/60)}:${(t%60).toFixed(2).padStart(5,'0')} (${t.toFixed(2)} s)`,`Channels: ${b.numberOfChannels===1?'1 (mono)':b.numberOfChannels===2?'2 (stereo)':b.numberOfChannels}`,`Sample rate: ${b.sampleRate} Hz (as decoded)`,`Peak level: ${dB(pk).toFixed(1)} dBFS`,`Average level (RMS): ${dB(rms).toFixed(1)} dBFS`].join('\n');}).join('\n\n')};}],
 ['Tone generator','tone-generator','Generate',[N('Frequency (Hz)','f',440,1,22000),S('Wave','w',WAVES),N('Length (seconds)','s',3,.1,600),N('Volume (%)','g',50,1,100)],(f,v)=>gen(v.s,t=>wave[v.w](v.f*t)*v.g/100*Math.min(1,t/.01,(v.s-t)/.01))],
 ['Noise generator (white, pink, brown)','noise-generator','Generate',[S('Color','c',[['white','White noise'],['pink','Pink noise'],['brown','Brown noise']]),N('Length (seconds)','s',30,.1,600),N('Volume (%)','g',40,1,100)],(f,v)=>{let b0=0,b1=0,b2=0,br=0;return gen(v.s,()=>{const w=Math.random()*2-1;if(v.c==='white')return w*v.g/100;if(v.c==='pink'){b0=.99765*b0+w*.099046;b1=.963*b1+w*.2965164;b2=.57*b2+w*1.0526913;return (b0+b1+b2+w*.1848)*.11*v.g/100;}br=(br+.02*w)/1.02;return br*3.5*v.g/100;});}],
 ['Frequency sweep','frequency-sweep','Generate',[N('From (Hz)','a',20,1,22000),N('To (Hz)','b',20000,1,22000),N('Length (seconds)','s',10,.5,600),S('Sweep','m',[['log','Logarithmic'],['lin','Linear']])],(f,v)=>{let ph=0;return gen(v.s,t=>{const k=t/v.s,fr=v.m==='log'?v.a*(v.b/v.a)**k:v.a+(v.b-v.a)*k;ph+=fr/SR;return Math.sin(2*Math.PI*ph)*.5;});}],
 ['Binaural beats','binaural-beats','Generate',[N('Base tone (Hz)','f',200,20,1500),N('Beat (Hz)','d',10,.5,40),N('Length (seconds)','s',60,1,600)],(f,v)=>gen(v.s,(t,c)=>Math.sin(2*Math.PI*(v.f+(c?v.d:0))*t)*.4*Math.min(1,t/.5,(v.s-t)/.5),2)],
 ['DTMF phone tones','dtmf-tones','Generate',[T('Digits (0–9, *, #, A–D)','d','555 0100'),N('Tone length (ms)','t',120,20,2000),N('Gap (ms)','g',80,0,2000)],(f,v)=>{const keys=[...v.d.toUpperCase()].filter(k=>DTMF[k]);if(!keys.length)throw Error('Type some phone keys, like 555 0100.');const tl=v.t/1000,gl=v.g/1000,step=tl+gl;return gen(keys.length*step,t=>{const k=Math.floor(t/step),p=t-k*step;if(p>tl||!keys[k])return 0;const[a,b]=DTMF[keys[k]];return (Math.sin(2*Math.PI*a*p)+Math.sin(2*Math.PI*b*p))*.25;});}],
 ['Metronome click track','metronome-track','Generate',[N('Tempo (BPM)','b',120,20,400),N('Beats per bar','n',4,1,16,1),N('Bars','r',8,1,500,1)],(f,v)=>{const beat=60/v.b;return gen(beat*v.n*v.r,t=>{const k=Math.floor(t/beat),p=t-k*beat;if(p>.03)return 0;const hz=k%v.n===0?1600:1000;return Math.sin(2*Math.PI*hz*p)*(1-p/.03)*.7;});}],
 ['Silence generator','silence-generator','Generate',[N('Length (seconds)','s',5,.1,600)],(f,v)=>gen(v.s,()=>0)]
  ];

  function wav(b) {
    const ch = b.numberOfChannels, n = b.length, dv = new DataView(new ArrayBuffer(44 + n * ch * 2)), c = chans(b);
    const w = (o, s) => [...s].forEach((x, i) => dv.setUint8(o + i, x.charCodeAt(0)));
    w(0, "RIFF"); dv.setUint32(4, 36 + n * ch * 2, true); w(8, "WAVEfmt "); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, ch, true);
    dv.setUint32(24, b.sampleRate, true); dv.setUint32(28, b.sampleRate * ch * 2, true); dv.setUint16(32, ch * 2, true); dv.setUint16(34, 16, true); w(36, "data"); dv.setUint32(40, n * ch * 2, true);
    let o = 44; for (let i = 0; i < n; i++) for (let k = 0; k < ch; k++) { const s = Math.max(-1, Math.min(1, c[k][i])); dv.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true); o += 2; }
    return new Blob([dv], { type: "audio/wav" });
  }

  const list = $("at-list"), opts = $("at-opts"), input = $("files"), msg = $("msg");
  let cur = 0, vals = {}, files = [], buffers = [], outUrl = null;
  let group = "";
  TOOLS.forEach(([name, , g], i) => {
    if (g !== group) { group = g; const h = document.createElement("h3"); h.textContent = g; list.append(h); }
    const b = document.createElement("button"); b.type = "button"; b.className = "fx-chip"; b.textContent = name; b.dataset.i = i;
    b.addEventListener("click", () => pickTool(i, true)); list.append(b);
  });
  function pickTool(i, push) {
    cur = i; const [name, slug, g, ctl] = TOOLS[i];
    list.querySelectorAll(".fx-chip").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.i === i)));
    $("at-name").textContent = name; vals = {}; opts.replaceChildren();
    ctl.forEach((c) => {
      vals[c.key] = c.def; const l = document.createElement("label"); l.textContent = c.label; let el;
      if (c.type === "select") { el = document.createElement("select"); c.options.forEach(([v, t]) => el.add(new Option(t, v))); }
      else { el = document.createElement("input"); el.type = c.type; if (c.type === "number") { el.min = c.min; el.max = c.max; el.step = c.step; } }
      el.value = c.def; el.addEventListener("input", () => { vals[c.key] = c.type === "number" ? Number(el.value) : el.value; });
      l.append(el); opts.append(l);
    });
    $("at-run").textContent = g === "Generate" ? "Generate audio" : g === "Look" ? (slug === "audio-info" ? "Show details" : "Make image") : "Apply";
    $("at-input").hidden = g === "Generate";
    if (push) history.replaceState(null, "", location.pathname + "?t=" + slug);
  }
  function showFiles() {
    document.querySelector("#at-input .fx-empty").hidden = files.length > 0;
    $("at-files").replaceChildren(...files.map((f, i) => { const li = document.createElement("li"); li.textContent = `${i + 1}. ${f.name} · ${secs(buffers[i]).toFixed(1)} s `; const x = document.createElement("button"); x.type = "button"; x.className = "linkish"; x.textContent = "remove"; x.onclick = () => { files.splice(i, 1); buffers.splice(i, 1); showFiles(); }; li.append(x); return li; }));
  }
  async function add(list) {
    msg.hidden = true;
    for (const f of list) {
      try { const ctx = new OfflineAudioContext(1, 1, SR); buffers.push(await ctx.decodeAudioData(await f.arrayBuffer())); files.push({ name: f.name }); }
      catch (e) { msg.textContent = `${f.name} couldn't be read as audio. Try MP3, WAV, M4A, OGG or FLAC.`; msg.hidden = false; }
    }
    showFiles();
  }
  $("at-run").addEventListener("click", async () => {
    const b = $("at-run"); msg.hidden = true; b.disabled = true; const out = $("at-out"); out.replaceChildren();
    try {
      const r = await TOOLS[cur][4](buffers, vals), base = (files[0]?.name || "audio").replace(/\.[^.]+$/, "") + "-" + TOOLS[cur][1];
      if (outUrl) URL.revokeObjectURL(outUrl);
      if (r.text) { const p = document.createElement("pre"); p.className = "pt-info"; p.textContent = r.text; out.append(p); }
      else if (r.canvas) { r.canvas.style.maxWidth = "100%"; r.canvas.style.borderRadius = "8px"; outUrl = r.canvas.toDataURL("image/png"); const a = document.createElement("a"); a.className = "btn"; a.href = outUrl; a.download = base + ".png"; a.textContent = "Download PNG"; out.append(r.canvas, a); outUrl = null; }
      else { outUrl = URL.createObjectURL(wav(r)); const au = document.createElement("audio"); au.controls = true; au.src = outUrl; au.style.width = "100%"; const a = document.createElement("a"); a.className = "btn"; a.href = outUrl; a.download = base + ".wav"; a.textContent = `Download WAV (${secs(r).toFixed(1)} s)`; out.append(au, a); }
    } catch (e) { msg.textContent = e.message; msg.hidden = false; }
    b.disabled = false;
  });
  $("choose").addEventListener("click", () => input.click());
  input.addEventListener("change", () => { if (input.files.length) add([...input.files]); input.value = ""; });
  const drop = $("drop");
  ["dragenter", "dragover"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add("dragging"); }));
  ["dragleave", "drop"].forEach((t) => drop.addEventListener(t, () => drop.classList.remove("dragging")));
  drop.addEventListener("drop", (e) => { e.preventDefault(); add([...e.dataTransfer.files]); });
  $("at-sample").addEventListener("click", () => { buffers.push(gen(4, (t, c) => (Math.sin(2 * Math.PI * (c ? 440 : 330) * t) * .3 + Math.sin(2 * Math.PI * 495 * t) * .2) * (t % 1 < .5 ? 1 : 0), 2)); files.push({ name: "sample-tone.wav" }); showFiles(); });
  const want = TOOLS.findIndex((t) => t[1] === new URLSearchParams(location.search).get("t"));
  pickTool(want >= 0 ? want : 0, false);
})();
