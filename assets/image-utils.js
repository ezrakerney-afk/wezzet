/* Wezzet image utilities: EXIF viewer and remover, palette, compare, redact, split, stitch, meme maker, text, green screen,
   color-blindness preview, device mockups, video frames and barcodes. Everything is drawn on a canvas in your browser.
   Each tool is [name, slug, group, controls, run(files, values) → {canvas, text, zip, type}]. Nothing is uploaded. */
(() => {
  const $ = (id) => document.getElementById(id);
  const N = (label, key, def, min = 0, max = 100000, step = "any") => ({ label, key, type: "number", def, min, max, step });
  const T = (label, key, def = "") => ({ label, key, type: "text", def });
  const C = (label, key, def) => ({ label, key, type: "color", def });
  const S = (label, key, options, def) => ({ label, key, type: "select", options, def: def ?? options[0][0] });
  const YN = (label, key, def = "1") => S(label, key, [["1", "Yes"], ["0", "No"]], def);
  const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const ctx2 = (c) => c.getContext("2d", { willReadFrequently: true });
  const imgs = (f, n = 1) => { const a = f.filter((x) => x.img); if (a.length < n) throw Error(n === 1 ? "Choose an image first." : `Choose ${n} images for this tool.`); return a; };
  const vid = (f) => { const v = f.find((x) => x.video); if (!v) throw Error("Choose a video file first (MP4, WebM or MOV)."); return v; };
  const copy = (im) => { const c = canvas(im.width, im.height); ctx2(c).drawImage(im, 0, 0); return c; };
  const rr = (x, X, Y, W, H, r) => { x.beginPath(); x.roundRect ? x.roundRect(X, Y, W, H, r) : x.rect(X, Y, W, H); };
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const hex = (r, g, b) => "#" + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
  const rgbOf = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

  // ---- EXIF: read the TIFF block inside a JPEG's APP1 segment
  function exif(buf) {
    const v = new DataView(buf); if (v.byteLength < 4 || v.getUint16(0) !== 0xFFD8) return null;
    let o = 2;
    while (o < v.byteLength - 10) {
      const m = v.getUint16(o), len = v.getUint16(o + 2);
      if (m === 0xFFE1 && v.getUint32(o + 4) === 0x45786966) return tiff(v, o + 10);
      if ((m & 0xFF00) !== 0xFF00 || m === 0xFFDA) break; o += 2 + len;
    }
    return null;
  }
  function tiff(v, s) {
    const le = v.getUint16(s) === 0x4949, u16 = (p) => v.getUint16(p, le), u32 = (p) => v.getUint32(p, le), out = {};
    const TAGS = { 0x010F: "Camera make", 0x0110: "Camera model", 0x0112: "Orientation", 0x0131: "Software", 0x0132: "Date modified", 0x013B: "Artist", 0x8298: "Copyright", 0x829A: "Exposure time", 0x829D: "F-number", 0x8827: "ISO", 0x9003: "Date taken", 0x920A: "Focal length", 0x9209: "Flash", 0xA002: "Pixel width", 0xA003: "Pixel height", 0xA434: "Lens", 0xA433: "Lens make" };
    const GPS = { 1: "latRef", 2: "lat", 3: "lonRef", 4: "lon", 6: "alt" };
    const val = (type, cnt, p) => {
      const sz = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 }[type] || 1, at = sz * cnt > 4 ? s + u32(p) : p;
      if (type === 2) { let t = ""; for (let i = 0; i < cnt - 1 && at + i < v.byteLength; i++) t += String.fromCharCode(v.getUint8(at + i)); return t.replace(/\0/g, "").trim(); }
      const one = (i) => type === 3 ? u16(at + i * 2) : type === 4 ? u32(at + i * 4) : type === 5 ? u32(at + i * 8) / u32(at + i * 8 + 4) : type === 10 ? v.getInt32(at + i * 8, le) / v.getInt32(at + i * 8 + 4, le) : type === 9 ? v.getInt32(at + i * 4, le) : v.getUint8(at + i);
      return cnt === 1 ? one(0) : Array.from({ length: Math.min(cnt, 4) }, (_, i) => one(i));
    };
    const ifd = (p, map, dst, depth = 0) => {
      if (depth > 3 || p + 2 > v.byteLength) return; const n = u16(p);
      for (let i = 0; i < n && p + 2 + i * 12 + 12 <= v.byteLength; i++) {
        const e = p + 2 + i * 12, tag = u16(e), type = u16(e + 2), cnt = u32(e + 4);
        try { if (tag === 0x8769) ifd(s + u32(e + 8), map, dst, depth + 1); else if (tag === 0x8825) ifd(s + u32(e + 8), GPS, (dst.gps = {}), depth + 1); else if (map[tag]) dst[map[tag]] = val(type, cnt, e + 8); } catch (x) {}
      }
    };
    ifd(s + u32(s + 4), TAGS, out); return out;
  }
  const dms = (a, ref) => Array.isArray(a) ? ((a[0] + a[1] / 60 + (a[2] || 0) / 3600) * (/[SW]/.test(ref) ? -1 : 1)) : null;

  // ---- Barcodes
  const L = ["0001101", "0011001", "0010011", "0111101", "0100011", "0110001", "0101111", "0111011", "0110111", "0001011"];
  const R = L.map((p) => [...p].map((b) => (b === "0" ? "1" : "0")).join(""));
  const G = R.map((p) => [...p].reverse().join(""));
  const PAR = ["LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG", "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL"];
  const check = (d) => { let s = 0; [...d].reverse().forEach((c, i) => (s += +c * (i % 2 ? 1 : 3))); return String((10 - (s % 10)) % 10); };
  function gtin(raw, len) {
    const d = String(raw).replace(/[\s-]/g, ""); if (!/^\d+$/.test(d)) throw Error("Barcodes like this use digits only.");
    if (d.length === len - 1) return d + check(d);
    if (d.length !== len) throw Error(`Type ${len - 1} digits (the check digit is added for you) or all ${len}.`);
    if (check(d.slice(0, -1)) !== d.slice(-1)) throw Error(`The last digit should be ${check(d.slice(0, -1))}. Check the number.`);
    return d;
  }
  function drawBars(bits, guards, v, labels, top = "") {
    const m = v.m, q = 11 * m, h = v.h, th = v.t === "1" ? Math.round(m * 9) : 0, tt = top ? Math.round(m * 10) : 0;
    const c = canvas(bits.length * m + q * 2, h + th + m * 5 + tt + m * 4), x = ctx2(c);
    x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.fillStyle = "#000";
    [...bits].forEach((b, i) => { if (b === "1") x.fillRect(q + i * m, m * 2 + tt, m, h + (guards.has(i) ? m * 5 : 0)); });
    x.font = `${Math.round(m * 9)}px "OCR-B", Consolas, monospace`; x.textBaseline = "top"; x.textAlign = "center";
    if (top) { x.font = `${Math.round(m * 8)}px system-ui, sans-serif`; x.fillText(top, c.width / 2, m); x.font = `${Math.round(m * 9)}px Consolas, monospace`; }
    if (th) labels.forEach(([t, at]) => x.fillText(t, q + at * m, m * 2 + tt + h + m));
    return { canvas: c, text: labels.map((l) => l[0]).join(" ").trim() };
  }
  function ean13(d, v, top) {
    let bits = "101"; const p = PAR[+d[0]];
    for (let i = 1; i <= 6; i++) bits += (p[i - 1] === "L" ? L : G)[+d[i]];
    bits += "01010"; for (let i = 7; i <= 12; i++) bits += R[+d[i]]; bits += "101";
    const guards = new Set([0, 1, 2, 45, 46, 47, 48, 49, 92, 93, 94]);
    return drawBars(bits, guards, v, [[d[0], -6], [d.slice(1, 7), 24], [d.slice(7), 71]], top);
  }

  // ---- Mockups
  function frame(im, v, kind) {
    const s = Math.max(1, im.width / 1400), pad = v.p * s, dark = v.th === "dark";
    let W, H, x0, y0, sw = im.width, sh = im.height, cv, x;
    if (kind === "phone" || kind === "laptop") {
      if (kind === "phone") {
        const bw = 26 * s, sw2 = Math.min(im.width, im.height * 9 / 19.5), sh2 = sw2 * 19.5 / 9;
        W = sw2 + bw * 2 + pad * 2; H = sh2 + bw * 2 + pad * 2; cv = canvas(W, H); x = ctx2(cv); bg(x, W, H, v);
        shadow(x, v, s); x.fillStyle = dark ? "#1b1b1f" : "#e9e9ee"; rr(x, pad, pad, sw2 + bw * 2, sh2 + bw * 2, 70 * s); x.fill(); x.shadowColor = "transparent";
        x.save(); rr(x, pad + bw, pad + bw, sw2, sh2, 46 * s); x.clip(); const k = Math.max(sw2 / im.width, sh2 / im.height); x.drawImage(im, pad + bw + (sw2 - im.width * k) / 2, pad + bw + (sh2 - im.height * k) / 2, im.width * k, im.height * k); x.restore();
        x.fillStyle = "#000"; rr(x, pad + bw + sw2 / 2 - 60 * s, pad + bw + 16 * s, 120 * s, 34 * s, 17 * s); x.fill();
        return cv;
      }
      const bz = 22 * s, base = 34 * s; W = im.width + bz * 2 + pad * 2 + 120 * s; H = im.height + bz * 2 + base + pad * 2;
      cv = canvas(W, H); x = ctx2(cv); bg(x, W, H, v); const lx = pad + 60 * s;
      shadow(x, v, s); x.fillStyle = "#1c1c20"; rr(x, lx, pad, im.width + bz * 2, im.height + bz * 2, 18 * s); x.fill(); x.shadowColor = "transparent";
      x.drawImage(im, lx + bz, pad + bz);
      x.fillStyle = dark ? "#3a3a40" : "#cfd0d6"; x.beginPath(); const by = pad + im.height + bz * 2;
      x.moveTo(pad, by); x.lineTo(W - pad, by); x.lineTo(W - pad - 20 * s, by + base); x.lineTo(pad + 20 * s, by + base); x.closePath(); x.fill();
      x.fillStyle = dark ? "#2a2a2f" : "#b5b6bd"; rr(x, W / 2 - 80 * s, by, 160 * s, 9 * s, 4 * s); x.fill();
      return cv;
    }
    const bar = (kind === "browser" ? 52 : kind === "mac" ? 34 : 36) * s;
    W = sw + pad * 2; H = sh + bar + pad * 2; cv = canvas(W, H); x = ctx2(cv); bg(x, W, H, v);
    x0 = pad; y0 = pad; const r = (kind === "windows" ? 8 : 12) * s;
    shadow(x, v, s); x.fillStyle = dark ? "#2b2b30" : "#ececf0"; rr(x, x0, y0, sw, sh + bar, r); x.fill(); x.shadowColor = "transparent";
    x.save(); rr(x, x0, y0, sw, sh + bar, r); x.clip(); x.drawImage(im, x0, y0 + bar); x.restore();
    const fg = dark ? "#d8d8de" : "#3a3a40"; x.textBaseline = "middle";
    if (kind !== "windows") ["#ff5f57", "#febc2e", "#28c840"].forEach((c, i) => { x.fillStyle = c; x.beginPath(); x.arc(x0 + (20 + i * 20) * s, y0 + bar / 2, 6 * s, 0, 7); x.fill(); });
    if (kind === "browser") {
      const ux = x0 + 90 * s, uw = Math.max(80 * s, sw - 180 * s); x.fillStyle = dark ? "#1d1d21" : "#fff"; rr(x, ux, y0 + 11 * s, uw, bar - 22 * s, 9 * s); x.fill();
      x.fillStyle = dark ? "#a8a8b0" : "#5b5b63"; x.font = `${13 * s}px system-ui, sans-serif`; x.fillText("🔒 " + (v.u || ""), ux + 14 * s, y0 + bar / 2, uw - 28 * s);
    } else if (kind === "mac") {
      x.fillStyle = fg; x.font = `600 ${13 * s}px system-ui, sans-serif`; x.textAlign = "center"; x.fillText(v.u || "", x0 + sw / 2, y0 + bar / 2, sw - 160 * s); x.textAlign = "left";
    } else {
      x.fillStyle = fg; x.font = `${12 * s}px "Segoe UI", system-ui, sans-serif`; x.fillText(v.u || "", x0 + 14 * s, y0 + bar / 2, sw - 170 * s);
      x.strokeStyle = fg; x.lineWidth = 1.2 * s; const cy = y0 + bar / 2, e = x0 + sw;
      x.beginPath(); x.moveTo(e - 128 * s, cy); x.lineTo(e - 118 * s, cy); x.stroke(); x.strokeRect(e - 79 * s, cy - 5 * s, 10 * s, 10 * s);
      x.beginPath(); x.moveTo(e - 28 * s, cy - 5 * s); x.lineTo(e - 18 * s, cy + 5 * s); x.moveTo(e - 18 * s, cy - 5 * s); x.lineTo(e - 28 * s, cy + 5 * s); x.stroke();
    }
    return cv;
  }
  function bg(x, W, H, v) { if (v.bg === "none") return; x.fillStyle = v.c; x.fillRect(0, 0, W, H); }
  function shadow(x, v, s) { if (v.sh === "1") { x.shadowColor = "rgba(0,0,0,.35)"; x.shadowBlur = 40 * s; x.shadowOffsetY = 14 * s; } }
  const MOCK = [S("Theme", "th", [["light", "Light"], ["dark", "Dark"]]), N("Padding (px)", "p", 60, 0, 400), C("Background", "c", "#cb2a35"), S("Fill behind the frame", "bg", [["color", "Background color"], ["none", "Nothing (transparent)"]]), YN("Shadow", "sh")];

  // ---- Video frames
  function loadVideo(f) {
    return new Promise((res, rej) => { const v = document.createElement("video"); v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = f.url; v.onloadeddata = () => res(v); v.onerror = () => rej(Error("This video can't be played in your browser. Try MP4 or WebM.")); });
  }
  const seek = (v, t) => new Promise((res) => { v.onseeked = () => res(); v.currentTime = Math.min(Math.max(0, t), Math.max(0, v.duration - 0.05)); });
  const grab = (v, maxW = 1920) => { const k = Math.min(1, maxW / v.videoWidth), c = canvas(v.videoWidth * k, v.videoHeight * k); ctx2(c).drawImage(v, 0, 0, c.width, c.height); return c; };
  const blob = (c, type = "image/png", q = 0.92) => new Promise((r) => c.toBlob(r, type, q));
  async function zipOf(list) { const files = {}; for (const [name, c, type] of list) files[name] = new Uint8Array(await (await blob(c, type, 0.9)).arrayBuffer()); return window.fflate.zipSync(files, { level: 0 }); }
  function sheet(list, cols = 5) {
    const w = 240, h = Math.round(w * list[0].height / list[0].width), rows = Math.ceil(list.length / cols), c = canvas(cols * (w + 6) + 6, rows * (h + 6) + 6), x = ctx2(c);
    x.fillStyle = "#111"; x.fillRect(0, 0, c.width, c.height); list.forEach((f, i) => x.drawImage(f, 6 + (i % cols) * (w + 6), 6 + Math.floor(i / cols) * (h + 6), w, h)); return c;
  }
  const CB = { protanopia: [.567, .433, 0, .558, .442, 0, 0, .242, .758], deuteranopia: [.625, .375, 0, .7, .3, 0, 0, .3, .7], tritanopia: [.95, .05, 0, 0, .433, .567, 0, .475, .525], achromatopsia: [.299, .587, .114, .299, .587, .114, .299, .587, .114] };
  let rects = [];

  const TOOLS = [
 ['EXIF viewer (camera, date, GPS)','exif-viewer','Info',[],(f)=>{const a=imgs(f);return {text:a.map(x=>{const e=exif(x.bytes);if(!e||!Object.keys(e).length)return `${x.name}\nNo EXIF data found. Photos saved by apps, screenshots and PNGs usually have none.`;const g=e.gps||{},lat=dms(g.lat,g.latRef),lon=dms(g.lon,g.lonRef);delete e.gps;const f2=(k,v)=>k==='Exposure time'?(v<1?`1/${Math.round(1/v)} s`:`${v} s`):k==='F-number'?`f/${(+v).toFixed(1)}`:k==='Focal length'?`${(+v).toFixed(1)} mm`:Array.isArray(v)?v.join(', '):v;return [x.name,...Object.entries(e).map(([k,v])=>`${k}: ${f2(k,v)}`),lat!=null&&lon!=null?`GPS location: ${lat.toFixed(6)}, ${lon.toFixed(6)}${g.alt!=null?` · altitude ${(+g.alt).toFixed(0)} m`:''}\nMap: https://www.openstreetmap.org/?mlat=${lat.toFixed(6)}&mlon=${lon.toFixed(6)}&zoom=15`:'GPS location: none'].join('\n');}).join('\n\n')};}],
 ['Remove EXIF and location data','remove-exif','Info',[S('Save as','f',[['same','Same format'],['image/jpeg','JPG'],['image/png','PNG'],['image/webp','WebP']])],(f,v)=>{const x=imgs(f)[0],type=v.f==='same'?(/png|webp/.test(x.type)?x.type:'image/jpeg'):v.f;return {canvas:copy(x.img),type,text:`Saved a clean copy with no EXIF, GPS or camera data. Only the pixels are kept.`};}],
 ['Image size and info','image-info','Info',[],(f)=>({text:imgs(f).map(x=>{const w=x.img.width,h=x.img.height,g=gcd(w,h),c=copy(x.img),d=ctx2(c).getImageData(0,0,w,h).data;let alpha=false;for(let i=3;i<d.length;i+=4)if(d[i]<255){alpha=true;break;}return [x.name,`Dimensions: ${w} × ${h} pixels`,`Aspect ratio: ${w/g}:${h/g} (${(w/h).toFixed(3)})`,`Megapixels: ${(w*h/1e6).toFixed(2)}`,`File size: ${(x.size/1024).toFixed(1)} KB · ${x.type||'unknown type'}`,`Print size at 300 DPI: ${(w/300).toFixed(2)} × ${(h/300).toFixed(2)} in (${(w/300*2.54).toFixed(1)} × ${(h/300*2.54).toFixed(1)} cm)`,`Transparent pixels: ${alpha?'yes':'no'}`].join('\n');}).join('\n\n')})],
 ['Color palette extractor','color-palette','Info',[N('Colors','n',8,2,24,1)],(f,v)=>{const x=imgs(f)[0],k=Math.min(1,96/Math.max(x.img.width,x.img.height)),c=canvas(x.img.width*k,x.img.height*k);ctx2(c).drawImage(x.img,0,0,c.width,c.height);const d=ctx2(c).getImageData(0,0,c.width,c.height).data,px=[];for(let i=0;i<d.length;i+=4)if(d[i+3]>128)px.push([d[i],d[i+1],d[i+2]]);let boxes=[px];while(boxes.length<v.n){boxes.sort((a,b)=>b.length-a.length);const b=boxes.shift();if(b.length<2){boxes.push(b);break;}const rg=[0,1,2].map(ch=>Math.max(...b.map(p=>p[ch]))-Math.min(...b.map(p=>p[ch]))),ch=rg.indexOf(Math.max(...rg));b.sort((p,q)=>p[ch]-q[ch]);boxes.push(b.slice(0,b.length>>1),b.slice(b.length>>1));}const cols=boxes.filter(b=>b.length).sort((a,b)=>b.length-a.length).map(b=>hex(...[0,1,2].map(ch=>b.reduce((s,p)=>s+p[ch],0)/b.length)));const sw=canvas(cols.length*120,160),sx=ctx2(sw);cols.forEach((h,i)=>{sx.fillStyle=h;sx.fillRect(i*120,0,120,120);sx.fillStyle='#fff';sx.fillRect(i*120,120,120,40);sx.fillStyle='#222';sx.font='16px Consolas, monospace';sx.textAlign='center';sx.fillText(h,i*120+60,146);});return {canvas:sw,text:cols.join('\n')+'\n\nCSS:\n'+cols.map((h,i)=>`--color-${i+1}: ${h};`).join('\n')};}],
 ['Compare two images','image-compare','Info',[N('Ignore differences under (%)','t',8,0,100)],(f,v)=>{const [a,b]=imgs(f,2),W=a.img.width,H=a.img.height,ca=copy(a.img),cb=canvas(W,H);ctx2(cb).drawImage(b.img,0,0,W,H);const A=ctx2(ca).getImageData(0,0,W,H),B=ctx2(cb).getImageData(0,0,W,H).data,d=A.data,th=v.t/100*441;let n=0;for(let i=0;i<d.length;i+=4){const dist=Math.hypot(d[i]-B[i],d[i+1]-B[i+1],d[i+2]-B[i+2]);if(dist>th){n++;d[i]=255;d[i+1]=30;d[i+2]=60;d[i+3]=255;}else{const g=(d[i]+d[i+1]+d[i+2])/3*.35+160;d[i]=d[i+1]=d[i+2]=g;}}ctx2(ca).putImageData(A,0,0);return {canvas:ca,text:`${(n/(W*H)*100).toFixed(2)}% of pixels are different (shown in red).${a.img.width!==b.img.width||a.img.height!==b.img.height?'\nThe second image was stretched to the size of the first, because the sizes differ.':''}`};}],
 ['Redact or blur parts of an image','image-redact','Edit',[S('Cover with','m',[['black','Black boxes'],['pixel','Pixelation'],['blur','Blur']])],(f,v)=>{const x=imgs(f)[0],c=copy(x.img),g=ctx2(c);rects.forEach(([X,Y,W,H])=>{if(W<2||H<2)return;if(v.m==='black'){g.fillStyle='#000';g.fillRect(X,Y,W,H);}else if(v.m==='pixel'){const k=Math.max(8,Math.round(Math.max(c.width,c.height)/60)),t=canvas(Math.max(1,W/k),Math.max(1,H/k));ctx2(t).drawImage(c,X,Y,W,H,0,0,t.width,t.height);g.imageSmoothingEnabled=false;g.drawImage(t,0,0,t.width,t.height,X,Y,W,H);g.imageSmoothingEnabled=true;}else{g.save();g.beginPath();g.rect(X,Y,W,H);g.clip();g.filter=`blur(${Math.max(8,Math.round(Math.max(c.width,c.height)/80))}px)`;g.drawImage(c,0,0);g.restore();}});return {canvas:c,draw:true,text:rects.length?`${rects.length} area${rects.length>1?'s':''} covered. Drag on the picture to add more.`:'Drag on the picture to cover a part of it.'};}],
 ['Split image into a grid','image-split','Edit',[N('Columns','c',3,1,20,1),N('Rows','r',3,1,20,1)],(f,v)=>{const x=imgs(f)[0],W=x.img.width,H=x.img.height,tw=W/v.c,th=H/v.r,tiles=[];for(let r=0;r<v.r;r++)for(let c=0;c<v.c;c++){const t=canvas(tw,th);ctx2(t).drawImage(x.img,c*tw,r*th,tw,th,0,0,t.width,t.height);tiles.push([`${x.base}-r${r+1}-c${c+1}.png`,t,'image/png']);}const p=copy(x.img),g=ctx2(p);g.strokeStyle='#cb2a35';g.lineWidth=Math.max(2,W/300);for(let c=1;c<v.c;c++){g.beginPath();g.moveTo(c*tw,0);g.lineTo(c*tw,H);g.stroke();}for(let r=1;r<v.r;r++){g.beginPath();g.moveTo(0,r*th);g.lineTo(W,r*th);g.stroke();}return {canvas:p,tiles,text:`${tiles.length} tiles of ${Math.round(tw)} × ${Math.round(th)} px. Great for Instagram grid posts.`};}],
 ['Stitch screenshots vertically','stitch-vertical','Edit',[N('Gap (px)','g',0,0,500),C('Gap color','c','#ffffff'),YN('Make all the same width','s')],(f,v)=>stitch(imgs(f,2),v,true)],
 ['Stitch images side by side','stitch-horizontal','Edit',[N('Gap (px)','g',0,0,500),C('Gap color','c','#ffffff'),YN('Make all the same height','s')],(f,v)=>stitch(imgs(f,2),v,false)],
 ['Green screen remover','green-screen-remover','Edit',[C('Background color to remove','k','#00ff00'),N('Tolerance (%)','t',30,1,100),N('Soft edge (%)','s',10,0,50),YN('Pick the color from the top-left corner instead','auto','0')],(f,v)=>{const x=imgs(f)[0],c=copy(x.img),g=ctx2(c),D=g.getImageData(0,0,c.width,c.height),d=D.data;const k=v.auto==='1'?[d[0],d[1],d[2]]:rgbOf(v.k),t=v.t/100*441,s=Math.max(1,v.s/100*441);for(let i=0;i<d.length;i+=4){const dist=Math.hypot(d[i]-k[0],d[i+1]-k[1],d[i+2]-k[2]);if(dist<t)d[i+3]=0;else if(dist<t+s){d[i+3]=Math.round(d[i+3]*(dist-t)/s);}}g.putImageData(D,0,0);return {canvas:c,type:'image/png',text:`Removed ${hex(...k)} and colors close to it. Saved as PNG to keep the transparency.`};}],
 ['Color blindness simulator','color-blindness-simulator','Edit',[S('Type','t',[['deuteranopia','Deuteranopia (no green cones, most common)'],['protanopia','Protanopia (no red cones)'],['tritanopia','Tritanopia (no blue cones)'],['achromatopsia','Achromatopsia (no color)']]),YN('Show the original beside it','b','0')],(f,v)=>{const x=imgs(f)[0],c=copy(x.img),g=ctx2(c),D=g.getImageData(0,0,c.width,c.height),d=D.data,m=CB[v.t];for(let i=0;i<d.length;i+=4){const r=d[i],gg=d[i+1],b=d[i+2];d[i]=m[0]*r+m[1]*gg+m[2]*b;d[i+1]=m[3]*r+m[4]*gg+m[5]*b;d[i+2]=m[6]*r+m[7]*gg+m[8]*b;}g.putImageData(D,0,0);if(v.b!=='1')return {canvas:c,text:'An approximate simulation. Real color vision varies from person to person.'};const o=canvas(c.width*2+20,c.height),og=ctx2(o);og.fillStyle='#fff';og.fillRect(0,0,o.width,o.height);og.drawImage(x.img,0,0);og.drawImage(c,c.width+20,0);return {canvas:o,text:'Left: original. Right: simulated. An approximation; real color vision varies.'};}],
 ['Signature extractor (transparent PNG)','signature-extractor','Edit',[N('Sensitivity','t',55,1,100,1),YN('Keep the ink color','k','1'),C('Or recolor the ink','c','#1a2b8c'),YN('Trim empty space','trim','1')],(f,v)=>signature(imgs(f)[0].img,v)],
 ['Meme generator','meme-generator','Text',[T('Top text','a','When the converter is free'),T('Bottom text','b','And has no sign-up'),N('Text size (% of width)','s',9,2,30),S('Style','st',[['classic','White with black outline'],['black','Black on white bar']])],(f,v)=>{const x=imgs(f)[0];let c=copy(x.img),g=ctx2(c);const W=c.width,fs=Math.round(W*v.s/100),wrap=(t)=>{g.font=`900 ${fs}px Impact, "Anton", "Arial Black", sans-serif`;const out=[];let line='';t.toUpperCase().split(/\s+/).filter(Boolean).forEach(w=>{const tr=line?line+' '+w:w;if(g.measureText(tr).width>W*.92&&line){out.push(line);line=w;}else line=tr;});if(line)out.push(line);return out;};const A=wrap(v.a),B=wrap(v.b);if(v.st==='black'){const bar=(n)=>n?n*fs*1.15+fs*.5:0,ta=bar(A.length),tb=bar(B.length),n=canvas(W,c.height+ta+tb),ng=ctx2(n);ng.fillStyle='#fff';ng.fillRect(0,0,W,n.height);ng.drawImage(c,0,ta);c=n;g=ng;g.font=`900 ${fs}px Impact, "Anton", "Arial Black", sans-serif`;g.fillStyle='#000';g.textAlign='center';g.textBaseline='top';A.forEach((l,i)=>g.fillText(l,W/2,fs*.25+i*fs*1.15));B.forEach((l,i)=>g.fillText(l,W/2,c.height-tb+fs*.25+i*fs*1.15));return {canvas:c};}g.textAlign='center';g.textBaseline='top';g.lineJoin='round';g.lineWidth=fs/7;g.strokeStyle='#000';g.fillStyle='#fff';const draw=(l,y)=>{g.strokeText(l,W/2,y);g.fillText(l,W/2,y);};A.forEach((l,i)=>draw(l,fs*.3+i*fs*1.1));B.forEach((l,i)=>draw(l,c.height-fs*.3-(B.length-i)*fs*1.1));return {canvas:c};}],
 ['Add text to an image','add-text-to-image','Text',[T('Text','t','Made with Wezzet'),N('Size (% of width)','s',6,1,40),C('Color','c','#ffffff'),S('Font','f',[['system-ui, sans-serif','Sans'],['Georgia, serif','Serif'],['Impact, "Arial Black", sans-serif','Impact'],['"Courier New", monospace','Typewriter'],['"Brush Script MT", "Segoe Script", cursive','Script']]),N('Across (%)','x',50,0,100),N('Down (%)','y',88,0,100),YN('Outline','o'),YN('Bold','b')],(f,v)=>{const x=imgs(f)[0],c=copy(x.img),g=ctx2(c),fs=Math.round(c.width*v.s/100);g.font=`${v.b==='1'?'700 ':''}${fs}px ${v.f}`;g.textAlign='center';g.textBaseline='middle';const X=c.width*v.x/100,Y=c.height*v.y/100;if(v.o==='1'){g.lineWidth=fs/8;g.lineJoin='round';g.strokeStyle=v.c.toLowerCase()==='#000000'?'#fff':'#000';g.strokeText(v.t,X,Y);}g.fillStyle=v.c;g.fillText(v.t,X,Y);return {canvas:c};}],
 ['Browser window mockup','browser-mockup','Mockups',[T('Address','u','wezzet.com')].concat(MOCK),(f,v)=>({canvas:frame(imgs(f)[0].img,v,'browser'),type:'image/png'})],
 ['macOS window frame','macos-window-frame','Mockups',[T('Window title','u','Wezzet')].concat(MOCK),(f,v)=>({canvas:frame(imgs(f)[0].img,v,'mac'),type:'image/png'})],
 ['Windows window frame','windows-window-frame','Mockups',[T('Window title','u','Wezzet')].concat(MOCK),(f,v)=>({canvas:frame(imgs(f)[0].img,v,'windows'),type:'image/png'})],
 ['Phone mockup','phone-mockup','Mockups',MOCK,(f,v)=>({canvas:frame(imgs(f)[0].img,v,'phone'),type:'image/png'})],
 ['Laptop mockup','laptop-mockup','Mockups',MOCK,(f,v)=>({canvas:frame(imgs(f)[0].img,v,'laptop'),type:'image/png'})],
 ['Video thumbnail grabber','video-thumbnail','Video',[N('Time (seconds)','t',1,0)],async(f,v)=>{const x=vid(f),vd=await loadVideo(x);await seek(vd,v.t);return {canvas:grab(vd,3840),type:'image/jpeg',text:`Frame at ${vd.currentTime.toFixed(2)} s of ${vd.duration.toFixed(1)} s · ${vd.videoWidth} × ${vd.videoHeight}`};}],
 ['Extract frames from a video','video-frames','Video',[N('One frame every (seconds)','e',1,.1,600),N('Most frames','n',60,1,300,1)],async(f,v)=>{const x=vid(f),vd=await loadVideo(x),list=[];for(let t=0;t<vd.duration&&list.length<v.n;t+=v.e){await seek(vd,t);list.push(grab(vd,1280));}const zip=await zipOf(list.map((c,i)=>[`${x.base}-frame-${String(i+1).padStart(3,'0')}.jpg`,c,'image/jpeg']));return {canvas:sheet(list),zip,text:`${list.length} frames. The download is a ZIP of JPG images.`};}],
 ['GIF maker from pictures','gif-maker','Video',[N('Seconds per frame','d',.5,.02,10),N('Width (px)','w',480,16,1600,1),S('Shape','fit',[['contain','Fit each picture'],['cover','Crop to fill']]),C('Background','bg','#ffffff'),YN('Play forward then back','b','0'),YN('Loop forever','l','1')],async(f,v)=>gifMake(imgs(f,2).map(x=>x.img),v)],
 ['Split a GIF into frames','gif-frames','Video',[N('Most frames','n',200,1,1000,1)],async(f,v)=>{const x=f.find(y=>/gif$/i.test(y.type)||/\.gif$/i.test(y.name));if(!x)throw Error('Choose a GIF file first.');if(!window.ImageDecoder)throw Error('Your browser cannot read GIF frames. Try Chrome or Edge.');const dec=new ImageDecoder({data:x.bytes,type:'image/gif'});await dec.tracks.ready;const n=Math.min(v.n,dec.tracks.selectedTrack.frameCount),list=[];for(let i=0;i<n;i++){const {image}=await dec.decode({frameIndex:i}),c=canvas(image.displayWidth,image.displayHeight);ctx2(c).drawImage(image,0,0);image.close();list.push(c);}const zip=await zipOf(list.map((c,i)=>[`${x.base}-frame-${String(i+1).padStart(3,'0')}.png`,c,'image/png']));return {canvas:sheet(list,8),zip,text:`${n} frames. The download is a ZIP of PNG images.`};}],
 ['EAN-13 barcode generator','ean-barcode','Barcodes',[T('12 or 13 digits','d','590123412345'),N('Bar height (px)','h',140,20,1000),N('Bar width (px)','m',3,1,10,1),YN('Show the numbers','t')],(f,v)=>{const d=gtin(v.d,13);return ean13(d,v);}],
 ['UPC-A barcode generator','upc-barcode','Barcodes',[T('11 or 12 digits','d','03600029145'),N('Bar height (px)','h',140,20,1000),N('Bar width (px)','m',3,1,10,1),YN('Show the numbers','t')],(f,v)=>{const d=gtin(v.d,12),r=ean13('0'+d,{...v,t:'0'});if(v.t==='1'){const c=r.canvas,x=ctx2(c),m=v.m,q=11*m;x.fillStyle='#000';x.font=`${Math.round(m*9)}px Consolas, monospace`;x.textAlign='center';x.textBaseline='top';const y=m*2+v.h+m;[[d[0],-5],[d.slice(1,6),27],[d.slice(6,11),68],[d[11],100]].forEach(([t,at])=>x.fillText(t,q+at*m,y));const h=canvas(c.width,c.height+m*9);ctx2(h).fillStyle='#fff';ctx2(h).fillRect(0,0,h.width,h.height);ctx2(h).drawImage(c,0,0);ctx2(h).fillStyle='#000';ctx2(h).font=x.font;ctx2(h).textAlign='center';ctx2(h).textBaseline='top';[[d[0],-5],[d.slice(1,6),27],[d.slice(6,11),68],[d[11],100]].forEach(([t,at])=>ctx2(h).fillText(t,q+at*m,y));return {canvas:h,text:d};}return {canvas:r.canvas,text:d};}],
 ['EAN-8 barcode generator','ean8-barcode','Barcodes',[T('7 or 8 digits','d','9638507'),N('Bar height (px)','h',120,20,1000),N('Bar width (px)','m',3,1,10,1),YN('Show the numbers','t')],(f,v)=>{const d=gtin(v.d,8);let bits='101';for(let i=0;i<4;i++)bits+=L[+d[i]];bits+='01010';for(let i=4;i<8;i++)bits+=R[+d[i]];bits+='101';return drawBars(bits,new Set([0,1,2,31,32,33,34,35,64,65,66]),v,[[d.slice(0,4),17],[d.slice(4),50]]);}],
 ['ITF-14 shipping carton barcode','itf14-barcode','Barcodes',[T('13 or 14 digits','d','1540014128876'),N('Bar height (px)','h',120,20,1000),N('Narrow bar width (px)','m',3,1,10,1),YN('Show the numbers','t')],(f,v)=>{const d=gtin(v.d,14),P=['nnwwn','wnnnw','nwnnw','wwnnn','nnwnw','wnwnn','nwwnn','nnnww','wnnwn','nwnwn'];let seq='nnnn';for(let i=0;i<14;i+=2){const a=P[+d[i]],b=P[+d[i+1]];for(let k=0;k<5;k++)seq+=a[k]+b[k];}seq+='wnn';let bits='';[...seq].forEach((e,i)=>bits+=(i%2?'0':'1').repeat(e==='w'?3:1));const r=drawBars(bits,new Set(),v,[[d,bits.length/2]]);const x=ctx2(r.canvas),m=v.m,q=11*m;x.lineWidth=m*3;x.strokeRect(q-m*6,m*2-m*1.5,bits.length*m+m*12,v.h+m*3);return {canvas:r.canvas,text:d};}],
 ['ISBN barcode generator','isbn-barcode','Barcodes',[T('ISBN-10 or ISBN-13','d','978-0-306-40615-7'),N('Bar height (px)','h',140,20,1000),N('Bar width (px)','m',3,1,10,1),YN('Show the numbers','t')],(f,v)=>{let s=v.d.replace(/[\s-]/g,'').toUpperCase();if(/^\d{9}[\dX]$/.test(s))s='978'+s.slice(0,9);else if(/^97[89]\d{10}$/.test(s))s=s.slice(0,12);else if(!/^97[89]\d{9}$/.test(s))throw Error('Type an ISBN-10 or ISBN-13, like 978-0-306-40615-7.');const d=s+check(s);return ean13(d,v,'ISBN '+d.slice(0,3)+'-'+d.slice(3,12)+'-'+d[12]);}]
  ];
  function stitch(a, v, vert) {
    const ims = a.map((x) => x.img), same = v.s === "1";
    const T0 = vert ? Math.max(...ims.map((i) => i.width)) : Math.max(...ims.map((i) => i.height));
    const sz = ims.map((i) => { const k = same ? T0 / (vert ? i.width : i.height) : 1; return [i.width * k, i.height * k]; });
    const W = vert ? Math.max(...sz.map((s) => s[0])) : sz.reduce((t, s) => t + s[0], 0) + v.g * (ims.length - 1);
    const H = vert ? sz.reduce((t, s) => t + s[1], 0) + v.g * (ims.length - 1) : Math.max(...sz.map((s) => s[1]));
    if (W * H > 120e6) throw Error("The result would be too big. Use fewer or smaller images.");
    const c = canvas(W, H), g = ctx2(c); g.fillStyle = v.c; g.fillRect(0, 0, W, H); let at = 0;
    ims.forEach((im, i) => { const [w, h] = sz[i]; if (vert) { g.drawImage(im, (W - w) / 2, at, w, h); at += h + v.g; } else { g.drawImage(im, at, (H - h) / 2, w, h); at += w + v.g; } });
    return { canvas: c, text: `${ims.length} images joined: ${Math.round(W)} × ${Math.round(H)} px. They are joined in the order of the list.` };
  }

  // ---- GIF maker (gifenc) and signature extractor
  async function gifMake(ims, v) {
    const { GIFEncoder, quantize, applyPalette } = await import("/vendor/gifenc-1.0.3.esm.js");
    const W = Math.max(16, Math.round(v.w)), H = Math.max(16, Math.round(W * ims[0].height / ims[0].width));
    const seq = v.b === "1" && ims.length > 2 ? ims.concat(ims.slice(1, -1).reverse()) : ims;
    if (W * H * seq.length > 80e6) throw Error("That GIF would be very large. Pick a smaller width or fewer pictures.");
    const enc = GIFEncoder(), c = canvas(W, H), g = ctx2(c);
    for (const im of seq) {
      g.fillStyle = v.bg; g.fillRect(0, 0, W, H);
      const k = (v.fit === "cover" ? Math.max : Math.min)(W / im.width, H / im.height), w = im.width * k, h = im.height * k;
      g.drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
      const d = g.getImageData(0, 0, W, H).data, pal = quantize(d, 256), idx = applyPalette(d, pal);
      enc.writeFrame(idx, W, H, { palette: pal, delay: Math.round(v.d * 1000), repeat: v.l === "1" ? 0 : -1 });
      await new Promise((r) => setTimeout(r, 0));
    }
    enc.finish();
    return { file: { bytes: enc.bytes(), type: "image/gif", ext: "gif" }, text: `${seq.length} frames · ${W} × ${H} px · ${(seq.length * v.d).toFixed(1)} seconds per loop${v.l === "1" ? ", loops forever" : ", plays once"}. Frames follow the order of the list above.` };
  }
  function signature(im, v) {
    const c = copy(im), g = ctx2(c), W = c.width, H = c.height, d = g.getImageData(0, 0, W, H), px = d.data, lum = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) lum[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];
    const sorted = Float32Array.from(lum).sort(), paper = Math.max(40, sorted[Math.floor(sorted.length * 0.85)]);
    const cut = 0.06 + (100 - v.t) / 100 * 0.5, ink = rgbOf(v.c); let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let i = 0; i < W * H; i++) {
      const dark = (paper - lum[i]) / paper, a = Math.max(0, Math.min(1, (dark - cut * 0.55) / (cut * 0.9)));
      const o = i * 4;
      if (v.k === "0") { px[o] = ink[0]; px[o + 1] = ink[1]; px[o + 2] = ink[2]; }
      else { const f = Math.min(1, 0.55 + 0.45 * (1 - dark)); px[o] *= f; px[o + 1] *= f; px[o + 2] *= f; }
      px[o + 3] = Math.round(a * 255);
      if (a > 0.25) { const x = i % W, y = (i / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    if (x1 < 0) throw Error("No ink found. Raise the sensitivity, or use a photo with darker ink on lighter paper.");
    g.putImageData(d, 0, 0);
    if (v.trim !== "1") return { canvas: c, type: "image/png", text: "Saved as a PNG with a transparent background." };
    const pad = Math.round(Math.max(W, H) * 0.02), X = Math.max(0, x0 - pad), Y = Math.max(0, y0 - pad), w = Math.min(W, x1 + pad + 1) - X, h = Math.min(H, y1 + pad + 1) - Y, t = canvas(w, h);
    ctx2(t).drawImage(c, X, Y, w, h, 0, 0, w, h);
    return { canvas: t, type: "image/png", text: `Signature cut out at ${w} × ${h} px on a transparent background. Paste it into documents, or use it with the PDF signing tools.` };
  }

  const list = $("iu-list"), opts = $("iu-opts"), out = $("iu-out"), msg = $("msg"), input = $("files");
  let cur = 0, vals = {}, files = [], urls = [], group = "", timer = 0, busy = 0;
  TOOLS.forEach(([name, , g], i) => {
    if (g !== group) { group = g; const h = document.createElement("h3"); h.textContent = g; list.append(h); }
    const b = document.createElement("button"); b.type = "button"; b.className = "fx-chip"; b.textContent = name; b.dataset.i = i;
    b.addEventListener("click", () => pickTool(i, true)); list.append(b);
  });
  const noInput = () => TOOLS[cur][2] === "Barcodes";
  function pickTool(i, push) {
    cur = i; const [name, slug, g, ctl] = TOOLS[i]; rects = [];
    list.querySelectorAll(".fx-chip").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.i === i)));
    $("iu-name").textContent = name; vals = {}; opts.replaceChildren();
    ctl.forEach((c) => {
      vals[c.key] = c.def; const l = document.createElement("label"); l.textContent = c.label; let el;
      if (c.type === "select") { el = document.createElement("select"); c.options.forEach(([v, t]) => el.add(new Option(t, v))); }
      else { el = document.createElement("input"); el.type = c.type; if (c.type === "number") { el.min = c.min; el.max = c.max; el.step = c.step; } }
      el.value = c.def; el.addEventListener("input", () => { vals[c.key] = c.type === "number" ? Number(el.value) : el.value; schedule(); });
      l.append(el); opts.append(l);
    });
    $("iu-input").hidden = noInput();
    $("iu-hint").textContent = g === "Video" && slug !== "gif-maker" ? "Add a video" + (slug === "gif-frames" ? " or GIF" : "") + " above." : /compare|stitch|gif-maker/.test(slug) ? "Add two or more images above." : "Add an image above.";
    if (push) history.replaceState(null, "", location.pathname + "?t=" + slug);
    schedule(0);
  }
  function schedule(ms = 200) { clearTimeout(timer); timer = setTimeout(go, ms); }
  async function go() {
    msg.hidden = true;
    if (!noInput() && !files.length) { out.replaceChildren(); return; }
    const id = ++busy;
    try {
      const r = await TOOLS[cur][4](files, vals); if (id !== busy) return;
      const old = urls; urls = []; const box = document.createElement("div");
      const base = (files[0]?.base || "wezzet") + "-" + TOOLS[cur][1], acts = document.createElement("div"); acts.className = "fx-actions";
      const dl = (href, name, label, quiet) => { const a = document.createElement("a"); a.className = "btn" + (quiet ? " btn-quiet" : ""); a.href = href; a.download = name; a.textContent = label; acts.append(a); };
      if (r.canvas) {
        const c = r.canvas; c.className = "iu-canvas"; box.append(c);
        if (r.draw) enableDraw(c);
        const type = r.type || (files[0]?.type === "image/jpeg" ? "image/jpeg" : "image/png"), ext = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[type] || "png";
        const b = await blob(c, type, 0.95); const u = URL.createObjectURL(b); urls.push(u);
        if (!r.zip) dl(u, `${base}.${ext}`, `Download ${ext.toUpperCase()} (${(b.size / 1024).toFixed(0)} KB)`);
        if (r.zip) { const z = URL.createObjectURL(new Blob([r.zip], { type: "application/zip" })); urls.push(z); dl(z, `${base}.zip`, `Download ZIP (${r.zip.length < 1048576 ? (r.zip.length / 1024).toFixed(0) + " KB" : (r.zip.length / 1048576).toFixed(1) + " MB"})`); }
        if (r.tiles) { const zb = await zipOf(r.tiles), z = URL.createObjectURL(new Blob([zb], { type: "application/zip" })); urls.push(z); dl(z, `${base}-tiles.zip`, `Download all ${r.tiles.length} tiles (ZIP)`, true); }
        if (r.draw && rects.length) { const u2 = document.createElement("button"); u2.type = "button"; u2.className = "btn btn-quiet"; u2.textContent = "Undo last area"; u2.onclick = () => { rects.pop(); schedule(0); }; acts.append(u2); }
        box.append(acts);
      }
      if (r.file) {
        const b = new Blob([r.file.bytes], { type: r.file.type }), u = URL.createObjectURL(b); urls.push(u);
        const im = document.createElement("img"); im.src = u; im.className = "iu-canvas"; im.alt = "Result"; box.append(im);
        dl(u, `${base}.${r.file.ext}`, `Download ${r.file.ext.toUpperCase()} (${b.size < 1048576 ? (b.size / 1024).toFixed(0) + " KB" : (b.size / 1048576).toFixed(1) + " MB"})`); box.append(acts);
      }
      if (r.text) { const p = document.createElement("pre"); p.className = "pt-info"; p.textContent = r.text; box.append(p); }
      if (id !== busy) { urls.forEach(URL.revokeObjectURL); urls = old; return; }
      old.forEach(URL.revokeObjectURL); out.replaceChildren(...box.childNodes);
    } catch (e) { if (id === busy) { out.replaceChildren(); msg.textContent = e.message; msg.hidden = false; } }
  }
  function enableDraw(c) {
    let start = null, box = null;
    const pt = (e) => { const b = c.getBoundingClientRect(); return [(e.clientX - b.left) * c.width / b.width, (e.clientY - b.top) * c.height / b.height]; };
    c.style.cursor = "crosshair"; c.style.touchAction = "none";
    c.addEventListener("pointerdown", (e) => { start = pt(e); c.setPointerCapture(e.pointerId); });
    c.addEventListener("pointermove", (e) => { if (!start) return; const p = pt(e); box = [Math.min(start[0], p[0]), Math.min(start[1], p[1]), Math.abs(p[0] - start[0]), Math.abs(p[1] - start[1])]; const g = ctx2(c); g.strokeStyle = "#cb2a35"; g.lineWidth = Math.max(2, c.width / 400); g.strokeRect(...box); });
    c.addEventListener("pointerup", () => { if (box && box[2] > 3 && box[3] > 3) rects.push(box.map(Math.round)); start = box = null; schedule(0); });
  }
  async function add(list) {
    msg.hidden = true;
    for (const f of list) {
      const base = f.name.replace(/\.[^.]+$/, "") || "image", url = URL.createObjectURL(f), entry = { name: f.name, base, type: f.type, size: f.size, url, bytes: await f.arrayBuffer() };
      if (/^video\//.test(f.type) || /\.(mp4|webm|mov|m4v|mkv)$/i.test(f.name)) entry.video = true;
      else { try { entry.img = await createImageBitmap(f); } catch (e) { msg.textContent = `${f.name} couldn't be opened as an image.`; msg.hidden = false; continue; } }
      files.push(entry);
    }
    showFiles(); schedule(0);
  }
  function showFiles() {
    $("iu-empty").hidden = files.length > 0;
    $("iu-files").replaceChildren(...files.map((f, i) => { const li = document.createElement("li"); li.textContent = `${i + 1}. ${f.name} · ${f.img ? `${f.img.width} × ${f.img.height}` : "video"} `; const x = document.createElement("button"); x.type = "button"; x.className = "linkish"; x.textContent = "remove"; x.onclick = () => { files.splice(i, 1); rects = []; showFiles(); schedule(0); }; li.append(x); return li; }));
  }
  $("choose").addEventListener("click", () => input.click());
  input.addEventListener("change", () => { if (input.files.length) add([...input.files]); input.value = ""; });
  const drop = $("drop");
  ["dragenter", "dragover"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add("dragging"); }));
  ["dragleave", "drop"].forEach((t) => drop.addEventListener(t, () => drop.classList.remove("dragging")));
  drop.addEventListener("drop", (e) => { e.preventDefault(); add([...e.dataTransfer.files]); });
  document.addEventListener("paste", (e) => { const f = [...(e.clipboardData?.files || [])].filter((x) => /^image\//.test(x.type)); if (f.length) add(f); });
  $("iu-sample").addEventListener("click", async () => {
    for (const [n, hue] of [["sample-1", 350], ["sample-2", 210]]) {
      const c = canvas(1200, 800), g = ctx2(c), gr = g.createLinearGradient(0, 0, 1200, 800);
      gr.addColorStop(0, `hsl(${hue} 70% 55%)`); gr.addColorStop(1, `hsl(${hue + 60} 70% 35%)`); g.fillStyle = gr; g.fillRect(0, 0, 1200, 800);
      g.fillStyle = "#fff"; g.beginPath(); g.arc(300, 400, 160, 0, 7); g.fill(); g.fillStyle = "#00ff00"; g.fillRect(700, 200, 300, 400);
      g.fillStyle = "#111"; g.font = "700 72px system-ui, sans-serif"; g.fillText("wezzet", 520, 720);
      const b = await blob(c); await add([new File([b], n + ".png", { type: "image/png" })]);
    }
  });
  const want = TOOLS.findIndex((t) => t[1] === new URLSearchParams(location.search).get("t"));
  pickTool(want >= 0 ? want : 0, false);
})();
