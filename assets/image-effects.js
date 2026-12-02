/* Wezzet image effects: original pixel effects and social media sizes, all drawn on a canvas in your browser.
   Every effect is listed below as [name, slug, group, controls, apply]. Nothing is uploaded. */
(() => {
  const $ = (id) => document.getElementById(id);
  const mk = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const ctx = (c) => c.getContext("2d", { willReadFrequently: true });
  const clone = (s) => { const c = mk(s.width, s.height); ctx(c).drawImage(s, 0, 0); return c; };
  const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);
  const lum = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  // Run fn on every pixel; fn returns [r, g, b] (or [r, g, b, a]) or nothing to keep it.
  const map = (s, fn) => {
    const c = clone(s), x = ctx(c), d = x.getImageData(0, 0, c.width, c.height), a = d.data;
    for (let i = 0; i < a.length; i += 4) { const o = fn(a[i], a[i + 1], a[i + 2], i, a); if (o) { a[i] = o[0]; a[i + 1] = o[1]; a[i + 2] = o[2]; if (o.length > 3) a[i + 3] = o[3]; } }
    x.putImageData(d, 0, 0); return c;
  };
  const matrix = (s, m, amt = 1) => map(s, (r, g, b) => {
    const R = m[0] * r + m[1] * g + m[2] * b, G = m[3] * r + m[4] * g + m[5] * b, B = m[6] * r + m[7] * g + m[8] * b;
    return [r + (R - r) * amt, g + (G - g) * amt, b + (B - b) * amt];
  });
  const satM = (v) => [.213 + .787 * v, .715 - .715 * v, .072 - .072 * v, .213 - .213 * v, .715 + .285 * v, .072 - .072 * v, .213 - .213 * v, .715 - .715 * v, .072 + .928 * v];
  const SEPIA = [.393, .769, .189, .349, .686, .168, .272, .534, .131];
  // Box blur, three passes (close to a Gaussian), done separately across rows and columns.
  function blur(s, radius) {
    const r = Math.round(radius); if (r < 1) return clone(s);
    const c = clone(s), x = ctx(c), w = c.width, h = c.height, d = x.getImageData(0, 0, w, h);
    let a = Float32Array.from(d.data), b = new Float32Array(a.length);
    const pass = (src, dst, horiz) => {
      const n = horiz ? w : h, m = horiz ? h : w, step = horiz ? 4 : 4 * w, line = horiz ? 4 * w : 4, k = 2 * r + 1;
      for (let j = 0; j < m; j++) { const base = j * line;
        for (let ch = 0; ch < 4; ch++) {
          const at = (i) => base + (i < 0 ? 0 : i >= n ? n - 1 : i) * step + ch;
          let sum = 0; for (let i = -r; i <= r; i++) sum += src[at(i)];
          for (let i = 0; i < n; i++) { dst[base + i * step + ch] = sum / k; sum += src[at(i + r + 1)] - src[at(i - r)]; }
        } }
    };
    for (let p = 0; p < 3; p++) { pass(a, b, true); pass(b, a, false); }
    d.data.set(a); x.putImageData(d, 0, 0); return c;
  }
  // 3 × 3 convolution on the color channels.
  function conv(s, k, bias = 0) {
    const c = clone(s), x = ctx(c), w = c.width, h = c.height, src = x.getImageData(0, 0, w, h).data, out = x.createImageData(w, h), o = out.data;
    for (let y = 0; y < h; y++) for (let X = 0; X < w; X++) {
      const i = (y * w + X) * 4;
      for (let ch = 0; ch < 3; ch++) { let v = bias;
        for (let ky = -1; ky <= 1; ky++) { const yy = Math.min(h - 1, Math.max(0, y + ky));
          for (let kx = -1; kx <= 1; kx++) { const xx = Math.min(w - 1, Math.max(0, X + kx)); v += src[(yy * w + xx) * 4 + ch] * k[(ky + 1) * 3 + kx + 1]; } }
        o[i + ch] = v; }
      o[i + 3] = src[i + 3];
    }
    x.putImageData(out, 0, 0); return c;
  }
  const gray = (s) => map(s, (r, g, b) => { const v = lum(r, g, b); return [v, v, v]; });
  function edges(s) { // Sobel edge strength
    const g = gray(s), w = g.width, h = g.height, src = ctx(g).getImageData(0, 0, w, h).data, c = mk(w, h), x = ctx(c), out = x.createImageData(w, h), o = out.data;
    const at = (X, y) => src[(Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, X))) * 4];
    for (let y = 0; y < h; y++) for (let X = 0; X < w; X++) {
      const gx = -at(X - 1, y - 1) - 2 * at(X - 1, y) - at(X - 1, y + 1) + at(X + 1, y - 1) + 2 * at(X + 1, y) + at(X + 1, y + 1);
      const gy = -at(X - 1, y - 1) - 2 * at(X, y - 1) - at(X + 1, y - 1) + at(X - 1, y + 1) + 2 * at(X, y + 1) + at(X + 1, y + 1);
      const v = clamp(Math.hypot(gx, gy)), i = (y * w + X) * 4; o[i] = o[i + 1] = o[i + 2] = v; o[i + 3] = 255;
    }
    x.putImageData(out, 0, 0); return c;
  }
  const draw = (w, h, fn) => { const c = mk(w, h), x = ctx(c); fn(x, c); return c; };
  const flip = (s, hz, vt) => draw(s.width, s.height, (x) => { x.translate(hz ? s.width : 0, vt ? s.height : 0); x.scale(hz ? -1 : 1, vt ? -1 : 1); x.drawImage(s, 0, 0); });
  const vignette = (s, amt) => draw(s.width, s.height, (x) => {
    x.drawImage(s, 0, 0); const w = s.width, h = s.height, g = x.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .25, w / 2, h / 2, Math.hypot(w, h) / 2);
    g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, `rgba(0,0,0,${amt / 100})`); x.fillStyle = g; x.fillRect(0, 0, w, h);
  });
  const noise = (s, amt) => map(s, (r, g, b) => { const n = (Math.random() - .5) * amt * 2.55; return [r + n, g + n, b + n]; });
  const roundPath = (x, w, h, r) => { x.beginPath(); x.moveTo(r, 0); x.arcTo(w, 0, w, h, r); x.arcTo(w, h, 0, h, r); x.arcTo(0, h, 0, 0, r); x.arcTo(0, 0, w, 0, r); x.closePath(); };
  // Fill a w × h frame with the image (crop to fit), or fit inside it on a background.
  const sized = (s, w, h, mode, bg) => draw(w, h, (x) => {
    const k = mode === "fit" ? Math.min(w / s.width, h / s.height) : Math.max(w / s.width, h / s.height);
    if (mode === "fit") { x.fillStyle = bg; x.fillRect(0, 0, w, h); }
    x.imageSmoothingQuality = "high"; x.drawImage(s, (w - s.width * k) / 2, (h - s.height * k) / 2, s.width * k, s.height * k);
  });
  const R = (label, key, min, max, def, step = 1) => ({ label, key, type: "range", min, max, def, step });
  const C = (label, key, def) => ({ label, key, type: "color", def });
  const S = (label, key, options, def) => ({ label, key, type: "select", options, def: def ?? options[0][0] });
  const FRAME = [S("Fill the frame", "mode", [["crop", "Crop to fill"], ["fit", "Fit with a background"]]), C("Background (fit)", "bg", "#ffffff")];
  const size = (w, h) => [FRAME, (s, v) => sized(s, w, h, v.mode, v.bg)];

  const EFFECTS = [
 ['Grayscale','grayscale','Color',[R('Amount','a',0,100,100)],(s,v)=>matrix(s,satM(0),v.a/100)],
 ['Sepia','sepia','Color',[R('Amount','a',0,100,100)],(s,v)=>matrix(s,SEPIA,v.a/100)],
 ['Invert colors','invert','Color',[],(s)=>map(s,(r,g,b)=>[255-r,255-g,255-b])],
 ['Brightness','brightness','Color',[R('Brightness','a',-100,100,25)],(s,v)=>map(s,(r,g,b)=>[r+v.a*2.55,g+v.a*2.55,b+v.a*2.55])],
 ['Contrast','contrast','Color',[R('Contrast','a',-100,100,30)],(s,v)=>{const c=v.a*2.55,f=259*(c+255)/(255*(259-c));return map(s,(r,g,b)=>[f*(r-128)+128,f*(g-128)+128,f*(b-128)+128]);}],
 ['Saturation','saturation','Color',[R('Saturation (%)','a',0,300,160)],(s,v)=>matrix(s,satM(v.a/100))],
 ['Hue shift','hue-shift','Color',[R('Degrees','a',0,360,120)],(s,v)=>{const t=v.a*Math.PI/180,c=Math.cos(t),n=Math.sin(t);return matrix(s,[.213+c*.787-n*.213,.715-c*.715-n*.715,.072-c*.072+n*.928,.213-c*.213+n*.143,.715+c*.285+n*.14,.072-c*.072-n*.283,.213-c*.213-n*.787,.715-c*.715+n*.715,.072+c*.928+n*.072]);}],
 ['Warm or cool (temperature)','temperature','Color',[R('Cool ← → warm','a',-100,100,40)],(s,v)=>map(s,(r,g,b)=>[r+v.a*.6,g+v.a*.1,b-v.a*.6])],
 ['Color tint','tint','Color',[C('Tint color','c','#ff3c78'),R('Strength','a',0,100,35)],(s,v)=>{const [tr,tg,tb]=hex(v.c),k=v.a/100;return map(s,(r,g,b)=>[r+(tr-r)*k,g+(tg-g)*k,b+(tb-b)*k]);}],
 ['Duotone','duotone','Color',[C('Shadows','c1','#1b1464'),C('Highlights','c2','#ffd166')],(s,v)=>{const a=hex(v.c1),b2=hex(v.c2);return map(s,(r,g,b)=>{const t=lum(r,g,b)/255;return [a[0]+(b2[0]-a[0])*t,a[1]+(b2[1]-a[1])*t,a[2]+(b2[2]-a[2])*t];});}],
 ['Posterize','posterize','Color',[R('Levels','a',2,16,4)],(s,v)=>{const st=255/(v.a-1);return map(s,(r,g,b)=>[Math.round(r/st)*st,Math.round(g/st)*st,Math.round(b/st)*st]);}],
 ['Black and white (threshold)','threshold','Color',[R('Threshold','a',0,255,128)],(s,v)=>map(s,(r,g,b)=>{const o=lum(r,g,b)>=v.a?255:0;return [o,o,o];})],
 ['Solarize','solarize','Color',[R('Threshold','a',0,255,128)],(s,v)=>map(s,(r,g,b)=>[r>v.a?255-r:r,g>v.a?255-g:g,b>v.a?255-b:b])],
 ['Vintage photo','vintage','Color',[R('Strength','a',0,100,70)],(s,v)=>noise(vignette(map(matrix(s,SEPIA,v.a/100*.7),(r,g,b)=>[r+10,g+4,b-6]),v.a*.6),v.a*.12)],
 ['Blur','blur','Detail',[R('Radius (px)','a',1,40,6)],(s,v)=>blur(s,v.a)],
 ['Sharpen','sharpen','Detail',[R('Amount','a',1,100,40)],(s,v)=>{const t=v.a/50;return conv(s,[0,-t,0,-t,1+4*t,-t,0,-t,0]);}],
 ['Emboss','emboss','Detail',[],(s)=>gray(conv(s,[-2,-1,0,-1,1,1,0,1,2]))],
 ['Edge detect','edge-detect','Detail',[],(s)=>edges(s)],
 ['Outline drawing','outline','Detail',[R('Line strength','a',50,300,140)],(s,v)=>map(edges(s),(r)=>{const o=255-clamp(r*v.a/100);return [o,o,o];})],
 ['Photo to pencil sketch','pencil-sketch','Detail',[R('Softness','a',2,30,10)],(s,v)=>{const g=gray(s),inv=blur(map(g,(r)=>[255-r,255-r,255-r]),v.a),d=ctx(inv).getImageData(0,0,g.width,g.height).data;return map(g,(r,_g,_b,i)=>{const o=d[i]>=255?255:clamp(r*255/(255-d[i]));return [o,o,o];});}],
 ['Film grain (noise)','film-grain','Detail',[R('Amount','a',1,100,20)],(s,v)=>noise(s,v.a)],
 ['Pixelate','pixelate','Stylize',[R('Block size (px)','a',2,80,12)],(s,v)=>{const t=sized(s,Math.max(1,s.width/v.a),Math.max(1,s.height/v.a),'crop');return draw(s.width,s.height,(x)=>{x.imageSmoothingEnabled=false;x.drawImage(t,0,0,s.width,s.height);});}],
 ['Halftone dots','halftone','Stylize',[R('Dot spacing (px)','a',4,40,10),C('Dot color','c','#111111'),C('Paper color','p','#ffffff')],(s,v)=>{const d=ctx(clone(s)).getImageData(0,0,s.width,s.height).data,st=v.a;return draw(s.width,s.height,(x)=>{x.fillStyle=v.p;x.fillRect(0,0,s.width,s.height);x.fillStyle=v.c;for(let y=st/2;y<s.height;y+=st)for(let X=st/2;X<s.width;X+=st){const i=(Math.floor(y)*s.width+Math.floor(X))*4,l=lum(d[i],d[i+1],d[i+2])/255,r=st/2*Math.sqrt(1-l)*1.3;if(r>.3){x.beginPath();x.arc(X,y,r,0,7);x.fill();}}});}],
 ['Vignette','vignette','Stylize',[R('Strength','a',0,100,60)],(s,v)=>vignette(s,v.a)],
 ['RGB split (glitch)','rgb-split','Stylize',[R('Offset (px)','a',1,60,10)],(s,v)=>{const d=ctx(clone(s)).getImageData(0,0,s.width,s.height).data,w=s.width,o=Math.round(v.a);return map(s,(r,g,b,i)=>{const p=i/4,X=p%w,a=(p-X+Math.max(0,X-o))*4,c=(p-X+Math.min(w-1,X+o))*4;return [d[a],g,d[c+2]];});}],
 ['Mirror (symmetry)','mirror','Stylize',[S('Mirror','m',[['lr','Left half onto right'],['rl','Right half onto left'],['tb','Top half onto bottom']])],(s,v)=>draw(s.width,s.height,(x)=>{const w=s.width,h=s.height;x.drawImage(s,0,0);if(v.m==='tb'){x.save();x.translate(0,h);x.scale(1,-1);x.drawImage(s,0,0,w,h/2,0,0,w,h/2);x.restore();}else if(v.m==='lr'){x.save();x.translate(w,0);x.scale(-1,1);x.drawImage(s,0,0,w/2,h,0,0,w/2,h);x.restore();}else{x.save();x.translate(w,0);x.scale(-1,1);x.drawImage(s,w/2,0,w/2,h,w/2,0,w/2,h);x.restore();}})],
 ['Flip horizontal','flip-horizontal','Arrange',[],(s)=>flip(s,true,false)],
 ['Flip vertical','flip-vertical','Arrange',[],(s)=>flip(s,false,true)],
 ['Rotate image','rotate','Arrange',[S('Rotate','r',[['90','90° clockwise'],['180','180°'],['270','90° counterclockwise']])],(s,v)=>{const q=+v.r,sw=q!==180;return draw(sw?s.height:s.width,sw?s.width:s.height,(x,c)=>{x.translate(c.width/2,c.height/2);x.rotate(q*Math.PI/180);x.drawImage(s,-s.width/2,-s.height/2);});}],
 ['Add a border','border','Arrange',[R('Width (px)','a',1,200,24),C('Color','c','#ffffff')],(s,v)=>draw(s.width+2*v.a,s.height+2*v.a,(x,c)=>{x.fillStyle=v.c;x.fillRect(0,0,c.width,c.height);x.drawImage(s,v.a,v.a);})],
 ['Rounded corners','rounded-corners','Arrange',[R('Corner radius (%)','a',1,50,8)],(s,v)=>draw(s.width,s.height,(x)=>{roundPath(x,s.width,s.height,Math.min(s.width,s.height)*v.a/100);x.clip();x.drawImage(s,0,0);})],
 ['Circle crop','circle-crop','Arrange',[],(s)=>{const d=Math.min(s.width,s.height);return draw(d,d,(x)=>{x.beginPath();x.arc(d/2,d/2,d/2,0,7);x.clip();x.drawImage(s,(d-s.width)/2,(d-s.height)/2);});}],
 ['Square image (pad to square)','square','Arrange',[C('Background','bg','#ffffff')],(s,v)=>{const d=Math.max(s.width,s.height);return sized(s,d,d,'fit',v.bg);}],
 ['Drop shadow','drop-shadow','Arrange',[R('Shadow size (px)','a',2,80,24),C('Background','bg','#ffffff')],(s,v)=>{const p=v.a*2;return draw(s.width+2*p,s.height+2*p,(x,c)=>{x.fillStyle=v.bg;x.fillRect(0,0,c.width,c.height);x.shadowColor='rgba(0,0,0,.35)';x.shadowBlur=v.a;x.shadowOffsetY=v.a/3;x.drawImage(s,p,p);});}],
 ['Polaroid frame','polaroid','Arrange',[],(s)=>{const m=Math.round(Math.min(s.width,s.height)*.05);return draw(s.width+2*m,s.height+m*5,(x,c)=>{x.fillStyle='#fbfaf6';x.fillRect(0,0,c.width,c.height);x.drawImage(s,m,m);});}],
 ['Instagram post (1080 × 1080)','instagram-post','Social sizes',...size(1080,1080)],
 ['Instagram portrait (1080 × 1350)','instagram-portrait','Social sizes',...size(1080,1350)],
 ['Instagram and TikTok story (1080 × 1920)','story','Social sizes',...size(1080,1920)],
 ['YouTube thumbnail (1280 × 720)','youtube-thumbnail','Social sizes',...size(1280,720)],
 ['YouTube channel banner (2560 × 1440)','youtube-banner','Social sizes',...size(2560,1440)],
 ['X post image (1600 × 900)','x-post','Social sizes',...size(1600,900)],
 ['X header (1500 × 500)','x-header','Social sizes',...size(1500,500)],
 ['Facebook post (1200 × 630)','facebook-post','Social sizes',...size(1200,630)],
 ['Facebook cover (1640 × 624)','facebook-cover','Social sizes',...size(1640,624)],
 ['LinkedIn post (1200 × 627)','linkedin-post','Social sizes',...size(1200,627)],
 ['LinkedIn banner (1584 × 396)','linkedin-banner','Social sizes',...size(1584,396)],
 ['Pinterest pin (1000 × 1500)','pinterest-pin','Social sizes',...size(1000,1500)],
 ['Profile picture (400 × 400)','profile-picture','Social sizes',...size(400,400)],
 ['Open Graph link preview (1200 × 630)','og-image','Social sizes',...size(1200,630)],
 ['Discord server banner (960 × 540)','discord-banner','Social sizes',...size(960,540)],
 ['Twitch banner (1200 × 480)','twitch-banner','Social sizes',...size(1200,480)],
 ['Color splash (keep one color)','color-splash','Color',[S('Keep','k',[['r','Reds'],['g','Greens'],['b','Blues'],['y','Yellows']]),R('Tolerance','a',10,100,45)],(s,v)=>map(s,(r,g,b)=>{const mx=Math.max(r,g,b),mn=Math.min(r,g,b),sat=mx?(mx-mn)/mx:0;let h=0;if(mx!==mn){h=mx===r?((g-b)/(mx-mn))%6:mx===g?(b-r)/(mx-mn)+2:(r-g)/(mx-mn)+4;h=(h*60+360)%360;}const c={r:0,y:55,g:120,b:220}[v.k],d=Math.min(Math.abs(h-c),360-Math.abs(h-c));if(sat>.25&&d<=v.a)return;const l=lum(r,g,b);return [l,l,l];})],
 ['Swap color channels','channel-swap','Color',[S('Order','o',[['bgr','RGB → BGR'],['grb','RGB → GRB'],['brg','RGB → BRG']])],(s,v)=>map(s,(r,g,b)=>({bgr:[b,g,r],grb:[g,r,b],brg:[b,r,g]})[v.o])],
 ['Single color channel','single-channel','Color',[S('Channel','c',[['r','Red'],['g','Green'],['b','Blue']]),S('Show as','m',[['gray','Gray'],['color','Color']])],(s,v)=>map(s,(r,g,b)=>{const x={r,g,b}[v.c];return v.m==='gray'?[x,x,x]:[v.c==='r'?x:0,v.c==='g'?x:0,v.c==='b'?x:0];})],
 ['Night vision','night-vision','Color',[R('Brightness','a',50,200,130)],(s,v)=>noise(map(s,(r,g,b)=>{const l=lum(r,g,b)*v.a/100;return [l*.25,l,l*.3];}),12)],
 ['Heat map (thermal look)','thermal','Color',[],(s)=>map(s,(r,g,b)=>{const t=lum(r,g,b)/255,st=[[0,0,40],[90,0,160],[230,30,60],[255,160,0],[255,255,210]],p=t*4,i=Math.min(3,Math.floor(p)),f=p-i,a=st[i],c=st[i+1];return [a[0]+(c[0]-a[0])*f,a[1]+(c[1]-a[1])*f,a[2]+(c[2]-a[2])*f];})],
 ['Faded (matte) look','faded','Color',[R('Fade','a',0,100,40)],(s,v)=>{const k=v.a/100;return map(s,(r,g,b)=>[r*(1-k*.35)+k*40,g*(1-k*.35)+k*38,b*(1-k*.35)+k*44]);}],
 ['Cross-process','cross-process','Color',[],(s)=>map(s,(r,g,b)=>[clamp(1.18*r-12),clamp(1.05*g+6),clamp(.78*b+38)])],
 ['Noir (black and white with grain)','noir','Color',[R('Contrast','a',0,100,60)],(s,v)=>{const c=v.a*2.55,f=259*(c+255)/(255*(259-c));return noise(vignette(map(s,(r,g,b)=>{const l=f*(lum(r,g,b)-128)+128;return [l,l,l];}),55),10);}],
 ['Pop art','pop-art','Stylize',[R('Levels','a',2,6,3)],(s,v)=>{const st=255/(v.a-1);return map(matrix(s,satM(2.2)),(r,g,b)=>[Math.round(r/st)*st,Math.round(g/st)*st,Math.round(b/st)*st]);}],
 ['Comic book','comic','Stylize',[],(s)=>{const e=ctx(edges(s)).getImageData(0,0,s.width,s.height).data,st=255/2;return map(matrix(s,satM(1.6)),(r,g,b,i)=>e[i]>70?[20,20,20]:[Math.round(r/st)*st,Math.round(g/st)*st,Math.round(b/st)*st]);}],
 ['Dither (1-bit)','dither','Stylize',[],(s)=>{const c=clone(s),x=ctx(c),w=c.width,h=c.height,d=x.getImageData(0,0,w,h),a=d.data,L=new Float32Array(w*h);for(let i=0;i<w*h;i++)L[i]=lum(a[i*4],a[i*4+1],a[i*4+2]);for(let y=0;y<h;y++)for(let X=0;X<w;X++){const i=y*w+X,o=L[i]<128?0:255,e=L[i]-o;L[i]=o;if(X+1<w)L[i+1]+=e*7/16;if(y+1<h){if(X)L[i+w-1]+=e*3/16;L[i+w]+=e*5/16;if(X+1<w)L[i+w+1]+=e/16;}}for(let i=0;i<w*h;i++)a[i*4]=a[i*4+1]=a[i*4+2]=L[i];x.putImageData(d,0,0);return c;}],
 ['Old TV scanlines','scanlines','Stylize',[R('Line spacing (px)','a',2,12,4),R('Darkness','b',0,100,45)],(s,v)=>map(s,(r,g,b,i)=>{const y=Math.floor(i/4/s.width);if(y%v.a)return;const k=1-v.b/100;return [r*k,g*k,b*k];})],
 ['Glow','glow','Stylize',[R('Glow size','a',2,40,12),R('Strength','b',0,100,60)],(s,v)=>{const bl=ctx(blur(s,v.a)).getImageData(0,0,s.width,s.height).data,k=v.b/100;return map(s,(r,g,b,i)=>[255-(255-r)*(255-bl[i]*k)/255,255-(255-g)*(255-bl[i+1]*k)/255,255-(255-b)*(255-bl[i+2]*k)/255]);}],
 ['Tilt-shift (miniature)','tilt-shift','Detail',[R('Blur','a',2,30,10),R('Sharp band (%)','b',10,80,35)],(s,v)=>{const bl=blur(s,v.a);return draw(s.width,s.height,(x)=>{x.drawImage(bl,0,0);const h=s.height,band=h*v.b/100,top=(h-band)/2,fadeH=h*.12,m=mk(s.width,h),mx=ctx(m),g=mx.createLinearGradient(0,0,0,h);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(Math.max(0,(top-fadeH)/h),'rgba(0,0,0,0)');g.addColorStop(top/h,'#000');g.addColorStop((top+band)/h,'#000');g.addColorStop(Math.min(1,(top+band+fadeH)/h),'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,0)');mx.fillStyle=g;mx.fillRect(0,0,s.width,h);mx.globalCompositeOperation='source-in';mx.drawImage(s,0,0);x.drawImage(m,0,0);});}],
 ['Motion blur','motion-blur','Detail',[R('Length (px)','a',2,60,16)],(s,v)=>draw(s.width,s.height,(x)=>{const n=Math.min(24,v.a);for(let i=0;i<n;i++){x.globalAlpha=1/(i+1);x.drawImage(s,(i/(n-1||1)-.5)*v.a,0);}})],
 ['Rule of thirds grid','thirds-grid','Arrange',[C('Line color','c','#ffffff'),R('Line width','a',1,10,2)],(s,v)=>draw(s.width,s.height,(x)=>{x.drawImage(s,0,0);x.strokeStyle=v.c;x.lineWidth=v.a;x.globalAlpha=.8;for(let k=1;k<3;k++){x.beginPath();x.moveTo(s.width*k/3,0);x.lineTo(s.width*k/3,s.height);x.moveTo(0,s.height*k/3);x.lineTo(s.width,s.height*k/3);x.stroke();}})],
 ['Add a text caption','text-caption','Arrange',[{label:'Caption',key:'t',type:'text',def:'Made with Wezzet'},R('Text size (% of width)','a',2,15,6),C('Text color','c','#ffffff'),S('Position','p',[['bottom','Bottom'],['top','Top'],['center','Center']])],(s,v)=>draw(s.width,s.height,(x)=>{x.drawImage(s,0,0);const fs=s.width*v.a/100;x.font=`700 ${fs}px system-ui, sans-serif`;x.textAlign='center';x.textBaseline='middle';const y=v.p==='top'?fs:v.p==='center'?s.height/2:s.height-fs;x.lineWidth=fs/8;x.strokeStyle='rgba(0,0,0,.65)';x.strokeText(v.t,s.width/2,y);x.fillStyle=v.c;x.fillText(v.t,s.width/2,y);})],
 ['Text watermark','text-watermark','Arrange',[{label:'Watermark text',key:'t',type:'text',def:'© Your name'},R('Opacity (%)','a',5,100,35),S('Style','m',[['corner','Bottom right corner'],['tile','Repeated across the image']])],(s,v)=>draw(s.width,s.height,(x)=>{x.drawImage(s,0,0);const fs=Math.max(12,s.width/28);x.font=`600 ${fs}px system-ui, sans-serif`;x.fillStyle=`rgba(255,255,255,${v.a/100})`;x.strokeStyle=`rgba(0,0,0,${v.a/200})`;x.lineWidth=fs/14;if(v.m==='corner'){x.textAlign='right';x.textBaseline='bottom';x.strokeText(v.t,s.width-fs*.6,s.height-fs*.5);x.fillText(v.t,s.width-fs*.6,s.height-fs*.5);}else{x.textAlign='center';x.rotate(-Math.PI/6);for(let y=-s.height;y<s.height*2;y+=fs*4)for(let X=-s.width;X<s.width*2;X+=x.measureText(v.t).width+fs*3){x.strokeText(v.t,X,y);x.fillText(v.t,X,y);}}})],
 ['Desktop wallpaper (1920 × 1080)','wallpaper-hd','Sizes',...size(1920,1080)],
 ['4K wallpaper (3840 × 2160)','wallpaper-4k','Sizes',...size(3840,2160)],
 ['Phone wallpaper (1179 × 2556)','phone-wallpaper','Sizes',...size(1179,2556)],
 ['App icon (1024 × 1024)','app-icon','Sizes',...size(1024,1024)],
 ['Email header (600 × 200)','email-header','Sizes',...size(600,200)],
 ['Passport-style photo (600 × 600)','passport-photo','Sizes',...size(600,600)],
 ['Etsy shop banner (3360 × 840)','etsy-banner','Sizes',...size(3360,840)]
  ];

  const list = $("fx-list"), opts = $("fx-opts"), stage = $("fx-stage"), input = $("files"), empty = $("fx-empty");
  let src = null, out = null, cur = 0, vals = {}, fname = "image", queued = false;
  const bySlug = (slug) => EFFECTS.findIndex((e) => e[1] === slug);
  // Effect picker, grouped.
  let group = "";
  EFFECTS.forEach(([name, slug, g], i) => {
    if (g !== group) { group = g; const h = document.createElement("h3"); h.textContent = g; list.append(h); }
    const b = document.createElement("button"); b.type = "button"; b.className = "fx-chip"; b.textContent = name; b.dataset.i = i;
    b.addEventListener("click", () => pick(i, true)); list.append(b);
  });
  function pick(i, push) {
    cur = i; const [name, slug, , ctl] = EFFECTS[i];
    list.querySelectorAll(".fx-chip").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.i === i)));
    $("fx-name").textContent = name; vals = {}; opts.replaceChildren();
    ctl.forEach((c) => {
      vals[c.key] = c.def; const l = document.createElement("label"); l.textContent = c.label; let el;
      if (c.type === "select") { el = document.createElement("select"); c.options.forEach(([v, t]) => el.add(new Option(t, v))); }
      else { el = document.createElement("input"); el.type = c.type; if (c.type === "range") { el.min = c.min; el.max = c.max; el.step = c.step; } }
      el.value = c.def;
      const show = document.createElement("output"); if (c.type === "range") show.textContent = c.def;
      el.addEventListener("input", () => { vals[c.key] = c.type === "range" ? +el.value : el.value; show.textContent = c.type === "range" ? el.value : ""; render(); });
      l.append(el); if (c.type === "range") l.append(show); opts.append(l);
    });
    if (push) history.replaceState(null, "", location.pathname + "?fx=" + slug);
    render();
  }
  function render() {
    if (!src || queued) return; queued = true;
    requestAnimationFrame(() => { queued = false;
      try { out = EFFECTS[cur][4](src, vals); } catch (e) { out = clone(src); }
      stage.width = out.width; stage.height = out.height; ctx(stage).drawImage(out, 0, 0);
      $("fx-size").textContent = `${out.width} × ${out.height} px`;
    });
  }
  async function load(file) {
    if (!file || !/^image\//.test(file.type) && !/\.(png|jpe?g|webp|gif|bmp|avif|svg)$/i.test(file.name)) { $("msg").textContent = "Choose an image file (JPG, PNG, WebP, GIF, BMP or SVG)."; $("msg").hidden = false; return; }
    $("msg").hidden = true; fname = file.name.replace(/\.[^.]+$/, "") || "image";
    const url = URL.createObjectURL(file), img = new Image(); img.src = url;
    try { await img.decode(); } catch (e) { $("msg").textContent = "That image couldn't be opened. Try a JPG or PNG."; $("msg").hidden = false; return; }
    const k = Math.min(1, 4096 / Math.max(img.naturalWidth, img.naturalHeight));
    src = draw(img.naturalWidth * k, img.naturalHeight * k, (x, c) => x.drawImage(img, 0, 0, c.width, c.height)); URL.revokeObjectURL(url);
    ready();
  }
  function sample() { // a colorful test picture, drawn here
    fname = "sample";
    src = draw(1200, 800, (x) => { const g = x.createLinearGradient(0, 0, 1200, 800); g.addColorStop(0, "#ff6b6b"); g.addColorStop(.5, "#ffd93d"); g.addColorStop(1, "#4d96ff"); x.fillStyle = g; x.fillRect(0, 0, 1200, 800);
      x.fillStyle = "#2b2d42"; x.beginPath(); x.arc(380, 420, 190, 0, 7); x.fill(); x.fillStyle = "#ffffff"; x.fillRect(640, 240, 340, 340); x.fillStyle = "#06d6a0"; x.beginPath(); x.moveTo(810, 270); x.lineTo(950, 540); x.lineTo(670, 540); x.fill();
      x.fillStyle = "#111"; x.font = "bold 72px system-ui, sans-serif"; x.fillText("wezzet", 70, 130); });
    ready();
  }
  function ready() { empty.hidden = true; $("fx-work").hidden = false; render(); }
  const save = (type) => {
    if (!out) return; let c = out;
    if (type === "image/jpeg") c = draw(out.width, out.height, (x) => { x.fillStyle = "#fff"; x.fillRect(0, 0, out.width, out.height); x.drawImage(out, 0, 0); });
    c.toBlob((b) => { const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = `${fname}-${EFFECTS[cur][1]}.${type === "image/png" ? "png" : "jpg"}`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }, type, .92);
  };
  $("dl-png").addEventListener("click", () => save("image/png"));
  $("dl-jpg").addEventListener("click", () => save("image/jpeg"));
  $("fx-sample").addEventListener("click", sample);
  // Hold to compare with the original.
  const cmp = $("fx-compare"), showSrc = (on) => { if (!src || !out) return; const c = on ? src : out; stage.width = c.width; stage.height = c.height; ctx(stage).drawImage(c, 0, 0); };
  ["pointerdown", "keydown"].forEach((t) => cmp.addEventListener(t, (e) => { if (t === "keydown" && e.key !== " " && e.key !== "Enter") return; showSrc(true); }));
  ["pointerup", "pointerleave", "keyup", "blur"].forEach((t) => cmp.addEventListener(t, () => showSrc(false)));
  $("choose").addEventListener("click", () => input.click());
  input.addEventListener("change", () => { if (input.files.length) load(input.files[0]); input.value = ""; });
  const drop = $("drop");
  ["dragenter", "dragover"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add("dragging"); }));
  ["dragleave", "drop"].forEach((t) => drop.addEventListener(t, () => drop.classList.remove("dragging")));
  drop.addEventListener("drop", (e) => { e.preventDefault(); if (e.dataTransfer.files.length) load(e.dataTransfer.files[0]); });
  addEventListener("paste", (e) => { const f = [...(e.clipboardData?.files || [])][0]; if (f) { e.preventDefault(); load(f); } });
  const want = bySlug(new URLSearchParams(location.search).get("fx") || "");
  pick(want >= 0 ? want : 0, false);
})();
