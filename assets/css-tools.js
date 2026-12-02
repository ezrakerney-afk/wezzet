/* Wezzet CSS generators: move the sliders, watch the preview, copy the CSS.
   Each generator is [name, slug, group, controls, css(values) → declarations, preview kind]. */
(() => {
  const $ = (id) => document.getElementById(id);
  const R = (label, key, min, max, def, step = 1, unit = "") => ({ label, key, type: "range", min, max, def, step, unit });
  const C = (label, key, def) => ({ label, key, type: "color", def });
  const S = (label, key, options, def) => ({ label, key, type: "select", options: options.map((o) => (Array.isArray(o) ? o : [o, o])), def: def ?? (Array.isArray(options[0]) ? options[0][0] : options[0]) });
  const rgba = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${+(a / 100).toFixed(2)})`; };
  const shade = (h, amt) => { const n = parseInt(h.slice(1), 16), f = (c) => Math.max(0, Math.min(255, Math.round(c + amt * 2.55))); return "#" + [n >> 16, (n >> 8) & 255, n & 255].map((c) => f(c).toString(16).padStart(2, "0")).join(""); };
  const SHAPES = {
    triangle: "polygon(50% 0%, 0% 100%, 100% 100%)", rhombus: "polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)",
    pentagon: "polygon(50% 0%, 100% 38%, 82% 100%, 18% 100%, 0% 38%)", hexagon: "polygon(25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%)",
    octagon: "polygon(30% 0%, 70% 0%, 100% 30%, 100% 70%, 70% 100%, 30% 100%, 0% 70%, 0% 30%)",
    star: "polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)",
    "arrow right": "polygon(0% 20%, 60% 20%, 60% 0%, 100% 50%, 60% 100%, 60% 80%, 0% 80%)", chevron: "polygon(75% 0%, 100% 50%, 75% 100%, 0% 100%, 25% 50%, 0% 0%)",
    "speech bubble": "polygon(0% 0%, 100% 0%, 100% 75%, 75% 75%, 75% 100%, 50% 75%, 0% 75%)", cross: "polygon(35% 0%, 65% 0%, 65% 35%, 100% 35%, 100% 65%, 65% 65%, 65% 100%, 35% 100%, 35% 65%, 0% 65%, 0% 35%, 35% 35%)",
    circle: "circle(50% at 50% 50%)", ellipse: "ellipse(50% 35% at 50% 50%)", parallelogram: "polygon(25% 0%, 100% 0%, 75% 100%, 0% 100%)",
  };
  const GEN = [
 ['Box shadow','box-shadow','Effects',[R('Horizontal offset','x',-60,60,8,1,'px'),R('Vertical offset','y',-60,60,12,1,'px'),R('Blur','b',0,100,28,1,'px'),R('Spread','s',-40,40,0,1,'px'),C('Color','c','#000000'),R('Opacity','o',0,100,25,1,'%'),S('Type','i',[['','Outside'],['inset ','Inset']])],v=>`box-shadow: ${v.i}${v.x}px ${v.y}px ${v.b}px ${v.s}px ${rgba(v.c,v.o)};`,'box'],
 ['Text shadow','text-shadow','Effects',[R('Horizontal offset','x',-30,30,3,1,'px'),R('Vertical offset','y',-30,30,3,1,'px'),R('Blur','b',0,40,6,1,'px'),C('Color','c','#cb2a35'),R('Opacity','o',0,100,60,1,'%')],v=>`text-shadow: ${v.x}px ${v.y}px ${v.b}px ${rgba(v.c,v.o)};`,'text'],
 ['Glassmorphism','glassmorphism','Effects',[R('Blur','b',0,40,12,1,'px'),C('Tint','c','#ffffff'),R('Tint opacity','o',0,100,18,1,'%'),R('Border opacity','bo',0,100,30,1,'%'),R('Corner radius','r',0,60,18,1,'px')],v=>`background: ${rgba(v.c,v.o)};\nbackdrop-filter: blur(${v.b}px);\n-webkit-backdrop-filter: blur(${v.b}px);\nborder: 1px solid ${rgba(v.c,v.bo)};\nborder-radius: ${v.r}px;`,'glass'],
 ['Neumorphism (soft UI)','neumorphism','Effects',[C('Background','c','#e0e5ec'),R('Distance','d',2,40,12,1,'px'),R('Blur','b',2,80,24,1,'px'),R('Intensity','i',2,40,15),R('Corner radius','r',0,80,24,1,'px'),S('Shape','s',[['flat','Raised'],['pressed','Pressed']])],v=>{const lo=shade(v.c,-v.i),hi=shade(v.c,v.i),p=v.s==='pressed'?'inset ':'';return `background: ${v.c};\nborder-radius: ${v.r}px;\nbox-shadow: ${p}${v.d}px ${v.d}px ${v.b}px ${lo}, ${p}-${v.d}px -${v.d}px ${v.b}px ${hi};`;},'neu'],
 ['CSS filter','css-filter','Effects',[R('Blur','b',0,20,0,.5,'px'),R('Brightness','br',0,200,100,1,'%'),R('Contrast','co',0,200,110,1,'%'),R('Grayscale','g',0,100,0,1,'%'),R('Hue rotate','h',0,360,0,1,'deg'),R('Saturate','sa',0,300,130,1,'%'),R('Sepia','se',0,100,0,1,'%')],v=>`filter: blur(${v.b}px) brightness(${v.br}%) contrast(${v.co}%) grayscale(${v.g}%) hue-rotate(${v.h}deg) saturate(${v.sa}%) sepia(${v.se}%);`,'image'],
 ['Linear gradient','linear-gradient','Gradients',[R('Angle','a',0,360,135,1,'deg'),C('Start color','c1','#cb2a35'),C('Middle color','c2','#ff8a3d'),C('End color','c3','#ffd166'),S('Middle stop','m',[['on','Use 3 colors'],['off','Use 2 colors']])],v=>`background: linear-gradient(${v.a}deg, ${v.c1}, ${v.m==='on'?v.c2+', ':''}${v.c3});`,'box'],
 ['Radial gradient','radial-gradient','Gradients',[S('Shape','s',['circle','ellipse']),S('Center','p',['center','top','bottom','left','right','top left','bottom right']),C('Inner color','c1','#ffd166'),C('Outer color','c2','#cb2a35')],v=>`background: radial-gradient(${v.s} at ${v.p}, ${v.c1}, ${v.c2});`,'box'],
 ['Conic gradient','conic-gradient','Gradients',[R('Start angle','a',0,360,0,1,'deg'),C('Color 1','c1','#cb2a35'),C('Color 2','c2','#ffd166'),C('Color 3','c3','#4d96ff')],v=>`background: conic-gradient(from ${v.a}deg, ${v.c1}, ${v.c2}, ${v.c3}, ${v.c1});`,'box'],
 ['Gradient text','gradient-text','Gradients',[R('Angle','a',0,360,90,1,'deg'),C('Start color','c1','#cb2a35'),C('End color','c2','#ff8a3d')],v=>`background: linear-gradient(${v.a}deg, ${v.c1}, ${v.c2});\n-webkit-background-clip: text;\nbackground-clip: text;\ncolor: transparent;`,'text'],
 ['Border radius','border-radius','Shapes',[R('Top left','a',0,50,12,1,'%'),R('Top right','b',0,50,30,1,'%'),R('Bottom right','c',0,50,12,1,'%'),R('Bottom left','d',0,50,30,1,'%')],v=>`border-radius: ${v.a}% ${v.b}% ${v.c}% ${v.d}%;`,'box'],
 ['Clip-path shapes','clip-path','Shapes',[S('Shape','s',Object.keys(SHAPES))],v=>`clip-path: ${SHAPES[v.s]};`,'box'],
 ['CSS triangle','css-triangle','Shapes',[S('Points','d',['up','down','left','right']),R('Size','s',10,120,50,1,'px'),C('Color','c','#cb2a35')],v=>{const t=`${v.s}px solid ${v.c}`,z=`${v.s}px solid transparent`,m={up:['border-bottom',['border-left','border-right']],down:['border-top',['border-left','border-right']],left:['border-right',['border-top','border-bottom']],right:['border-left',['border-top','border-bottom']]}[v.d];return `width: 0;\nheight: 0;\n${m[0]}: ${t};\n${m[1][0]}: ${z};\n${m[1][1]}: ${z};`;},'raw'],
 ['Border and outline','border','Shapes',[R('Width','w',1,20,4,1,'px'),S('Style','s',['solid','dashed','dotted','double','groove','ridge']),C('Color','c','#cb2a35'),R('Outline offset','o',0,20,0,1,'px'),R('Corner radius','r',0,60,12,1,'px')],v=>`border: ${v.w}px ${v.s} ${v.c};\nborder-radius: ${v.r}px;`+(v.o?`\noutline: 2px solid ${v.c};\noutline-offset: ${v.o}px;`:''),'plain'],
 ['Button styles','css-button','Components',[C('Background','bg','#cb2a35'),C('Text color','c','#ffffff'),R('Font size','f',10,32,16,1,'px'),R('Padding, top and bottom','py',2,30,12,1,'px'),R('Padding, left and right','px',4,60,24,1,'px'),R('Corner radius','r',0,40,10,1,'px'),R('Shadow','sh',0,30,6,1,'px')],v=>`background: ${v.bg};\ncolor: ${v.c};\nfont-size: ${v.f}px;\nfont-weight: 600;\npadding: ${v.py}px ${v.px}px;\nborder: 0;\nborder-radius: ${v.r}px;\nbox-shadow: 0 ${Math.round(v.sh/2)}px ${v.sh}px ${rgba(v.bg,40)};\ncursor: pointer;`,'button'],
 ['Transform','css-transform','Layout',[R('Rotate','r',-180,180,12,1,'deg'),R('Scale','s',.2,2,1,.05),R('Skew X','kx',-45,45,0,1,'deg'),R('Skew Y','ky',-45,45,0,1,'deg'),R('Move X','tx',-80,80,0,1,'px'),R('Move Y','ty',-80,80,0,1,'px')],v=>`transform: translate(${v.tx}px, ${v.ty}px) rotate(${v.r}deg) scale(${v.s}) skew(${v.kx}deg, ${v.ky}deg);`,'box'],
 ['Grid layout','css-grid','Layout',[R('Columns','c',1,8,3),R('Rows','r',1,6,2),R('Gap','g',0,40,12,1,'px')],v=>`display: grid;\ngrid-template-columns: repeat(${v.c}, 1fr);\ngrid-template-rows: repeat(${v.r}, auto);\ngap: ${v.g}px;`,'grid'],
 ['Flexbox layout','css-flexbox','Layout',[S('Direction','d',['row','row-reverse','column','column-reverse']),S('Justify content','j',['flex-start','center','flex-end','space-between','space-around','space-evenly']),S('Align items','a',['stretch','flex-start','center','flex-end','baseline']),S('Wrap','w',['nowrap','wrap']),R('Gap','g',0,40,10,1,'px')],v=>`display: flex;\nflex-direction: ${v.d};\njustify-content: ${v.j};\nalign-items: ${v.a};\nflex-wrap: ${v.w};\ngap: ${v.g}px;`,'flex'],
 ['Cubic-bezier easing','cubic-bezier','Motion',[R('x1','a',0,1,.34,.01),R('y1','b',-1,2,1.56,.01),R('x2','c',0,1,.64,.01),R('y2','d',-1,2,1,.01),R('Duration','t',100,3000,800,50,'ms')],v=>`transition: transform ${v.t}ms cubic-bezier(${v.a}, ${v.b}, ${v.c}, ${v.d});`,'ease'],
 ['Fluid font size (clamp)','fluid-type','Typography',[R('Smallest size','a',10,40,16,1,'px'),R('Largest size','b',16,120,48,1,'px'),R('From screen width','c',280,1000,375,5,'px'),R('To screen width','d',800,2560,1440,10,'px')],v=>{const sl=(v.b-v.a)/(v.d-v.c),it=v.a-sl*v.c;return `font-size: clamp(${(v.a/16).toFixed(3)}rem, ${(it/16).toFixed(3)}rem + ${(sl*100).toFixed(3)}vw, ${(v.b/16).toFixed(3)}rem);`;},'text'],
 ['Blob shape','css-blob','Styles',[R('Shape seed','s',1,100,7,1),R('Wobble','w',10,45,30,1,'%'),C('Color','c','#cb2a35'),R('Size','z',100,320,220,10,'px')],v=>{let x=v.s*7919%233280;const r=()=>{x=(x*9301+49297)%233280;return x/233280;},p=Array.from({length:4},()=>Math.round(50-v.w+r()*v.w*2));return `width: ${v.z}px;\nheight: ${v.z}px;\nbackground: ${v.c};\nborder-radius: ${p[0]}% ${100-p[0]}% ${p[1]}% ${100-p[1]}% / ${p[2]}% ${p[3]}% ${100-p[3]}% ${100-p[2]}%;`;},'box'],
 ['Neo-brutalism button','neo-brutalism','Styles',[C('Fill','c','#ffd23f'),C('Border and shadow','b','#111111'),R('Border','w',1,8,3,1,'px'),R('Shadow offset','o',0,16,6,1,'px'),R('Corner radius','r',0,24,6,1,'px')],v=>`background: ${v.c};\ncolor: ${v.b};\nborder: ${v.w}px solid ${v.b};\nborder-radius: ${v.r}px;\nbox-shadow: ${v.o}px ${v.o}px 0 ${v.b};\nfont-weight: 800;\npadding: 14px 26px;`,'button'],
 ['Noise texture background','noise-texture','Styles',[R('Grain size','f',.2,1.5,.8,.05),R('Strength','o',5,100,35,1,'%'),C('Base color','c','#cb2a35')],v=>`background-color: ${v.c};\nbackground-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='240'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='${v.f}' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='${(v.o/100).toFixed(2)}'/%3E%3C/svg%3E");`,'box']
  ];

  const list = $("css-list"), opts = $("css-opts"), code = $("css-code"), stage = $("css-stage");
  let cur = 0, vals = {};
  let group = "";
  GEN.forEach(([name, , g], i) => {
    if (g !== group) { group = g; const h = document.createElement("h3"); h.textContent = g; list.append(h); }
    const b = document.createElement("button"); b.type = "button"; b.className = "fx-chip"; b.textContent = name; b.dataset.i = i;
    b.addEventListener("click", () => pick(i, true)); list.append(b);
  });
  function pick(i, push) {
    cur = i; const [name, slug, , ctl] = GEN[i];
    list.querySelectorAll(".fx-chip").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.i === i)));
    $("css-name").textContent = name; vals = {}; opts.replaceChildren();
    ctl.forEach((c) => {
      vals[c.key] = c.def; const l = document.createElement("label"); l.textContent = c.label; let el;
      if (c.type === "select") { el = document.createElement("select"); c.options.forEach(([v, t]) => el.add(new Option(t, v))); }
      else { el = document.createElement("input"); el.type = c.type; if (c.type === "range") { el.min = c.min; el.max = c.max; el.step = c.step; } }
      el.value = c.def; const show = document.createElement("output"); if (c.type === "range") show.textContent = c.def + c.unit;
      el.addEventListener("input", () => { vals[c.key] = c.type === "range" ? +el.value : el.value; if (c.type === "range") show.textContent = el.value + c.unit; render(); });
      l.append(el); if (c.type === "range") l.append(show); opts.append(l);
    });
    if (push) history.replaceState(null, "", location.pathname + "?g=" + slug);
    render();
  }
  function render() {
    const [, , , , fn, kind] = GEN[cur], decl = fn(vals);
    code.textContent = `.element {\n  ${decl.replace(/\n/g, "\n  ")}\n}`;
    stage.className = "css-stage css-" + kind; stage.replaceChildren();
    if (kind === "neu") stage.style.setProperty("--neu", vals.c);
    const el = document.createElement(kind === "button" ? "button" : "div"); el.className = "css-el";
    if (kind === "text") el.textContent = "Wezzet";
    else if (kind === "button") { el.type = "button"; el.textContent = "Get started"; }
    else if (kind === "grid" || kind === "flex") for (let n = 1; n <= (kind === "grid" ? vals.c * vals.r : 5); n++) { const d = document.createElement("span"); d.textContent = n; if (kind === "flex") d.style.padding = `${8 + (n % 3) * 6}px 14px`; el.append(d); }
    else if (kind === "glass") { const d = document.createElement("span"); d.textContent = "Glass card"; el.append(d); }
    else if (kind === "ease") { el.textContent = "Click to play"; el.addEventListener("click", () => el.classList.toggle("go")); }
    el.style.cssText = decl.replace(/\n/g, " ");
    stage.append(el);
  }
  $("css-copy").addEventListener("click", async () => { try { await navigator.clipboard.writeText(code.textContent); } catch (e) {} const b = $("css-copy"), t = b.textContent; b.textContent = "Copied"; setTimeout(() => (b.textContent = t), 1200); });
  const want = GEN.findIndex((g) => g[1] === new URLSearchParams(location.search).get("g"));
  pick(want >= 0 ? want : 0, false);
})();
