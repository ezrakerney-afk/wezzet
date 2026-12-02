/* Wezzet PDF page tools: delete, extract, reorder, number, stamp, watermark, resize, n-up and more, with pdf-lib in your browser.
   Each tool is [name, slug, group, controls, run(files, values) → {pdf, name} | {text}]. Files never leave your device. */
(() => {
  const $ = (id) => document.getElementById(id);
  const { PDFDocument, StandardFonts, rgb, degrees } = window.PDFLib;
  const T = (label, key, def = "") => ({ label, key, type: "text", def });
  const N = (label, key, def, min = 0, max = 100000) => ({ label, key, type: "number", def, min, max });
  const S = (label, key, options, def) => ({ label, key, type: "select", options, def: def ?? options[0][0] });
  const POS = S("Position", "p", [["bc", "Bottom center"], ["br", "Bottom right"], ["bl", "Bottom left"], ["tc", "Top center"], ["tr", "Top right"], ["tl", "Top left"]]);
  const SIZES = { A4: [595.28, 841.89], Letter: [612, 792], Legal: [612, 1008], A5: [419.53, 595.28], A3: [841.89, 1190.55] };
  const load = (f) => PDFDocument.load(f.bytes, { ignoreEncryption: true, updateMetadata: false });
  function range(str, n) {
    const out = [];
    for (const part of String(str).split(/[,;\s]+/).filter(Boolean)) {
      const m = part.match(/^(\d*)\s*-\s*(\d*)$/);
      const [a, b] = m ? [m[1] ? +m[1] : 1, m[2] ? +m[2] : n] : [+part, +part];
      if (!Number.isInteger(a) || !Number.isInteger(b) || a < 1 || b > n || a > b) throw Error(`"${part}" is not a page range in this ${n}-page PDF.`);
      for (let i = a; i <= b; i++) out.push(i - 1);
    }
    if (!out.length) throw Error("Type the pages, like 1-3, 5.");
    return out;
  }
  async function pick(src, idx) { const out = await PDFDocument.create(); (await out.copyPages(src, idx)).forEach((p) => out.addPage(p)); return out; }
  const all = (d) => [...Array(d.getPageCount()).keys()];
  const need = (f, n = 1) => { if (f.length < n) throw Error(n === 1 ? "Choose a PDF first." : `Choose ${n} PDFs for this tool.`); };
  // Draw a short text line at one of six spots on each page.
  async function stamp(doc, textFor, v, size = 10) {
    const font = await doc.embedFont(StandardFonts.Helvetica), pages = doc.getPages(), m = 24;
    pages.forEach((pg, i) => {
      const t = textFor(i, pages.length); if (!t) return;
      const { width: w, height: h } = pg.getSize(), tw = font.widthOfTextAtSize(t, size), p = v.p || "bc";
      const x = p[1] === "l" ? m : p[1] === "r" ? w - m - tw : (w - tw) / 2, y = p[0] === "t" ? h - m - size : m;
      pg.drawText(t, { x, y, size, font, color: rgb(.1, .1, .1) });
    });
    return doc;
  }
  async function layout(src, bytes, sheet, place) { // n-up and friends: embed pages and draw them onto new sheets
    const out = await PDFDocument.create(), emb = await out.embedPdf(bytes, all(src));
    await place(out, emb, sheet); return out;
  }
  const fit = (pg, e, x, y, w, h) => { const k = Math.min(w / e.width, h / e.height); pg.drawPage(e, { x: x + (w - e.width * k) / 2, y: y + (h - e.height * k) / 2, width: e.width * k, height: e.height * k }); };
  const fmtDate = (d) => d ? d.toISOString().slice(0, 10) : "—";
  const pdfOut = async (doc) => ({ pdf: await doc.save() });

  const TOOLS = [
 ['Delete pages','delete-pages','Pages',[T('Pages to delete','r','2, 4-5')],async(f,v)=>{need(f);const d=await load(f[0]),del=new Set(range(v.r,d.getPageCount())),keep=all(d).filter(i=>!del.has(i));if(!keep.length)throw Error('That would delete every page.');return pdfOut(await pick(d,keep));}],
 ['Extract pages','extract-pages','Pages',[T('Pages to keep','r','1-3')],async(f,v)=>{need(f);const d=await load(f[0]);return pdfOut(await pick(d,range(v.r,d.getPageCount())));}],
 ['Reorder pages','reorder-pages','Pages',[T('New page order','r','3, 1, 2'),S('Pages you leave out','m',[['end','Add them at the end'],['drop','Drop them']])],async(f,v)=>{need(f);const d=await load(f[0]),o=range(v.r,d.getPageCount()),s=new Set(o);return pdfOut(await pick(d,v.m==='end'?[...o,...all(d).filter(i=>!s.has(i))]:o));}],
 ['Reverse page order','reverse-pages','Pages',[],async(f)=>{need(f);const d=await load(f[0]);return pdfOut(await pick(d,all(d).reverse()));}],
 ['Duplicate pages','duplicate-pages','Pages',[N('Copies','n',2,2,50),S('How','m',[['each','Repeat each page (1,1,2,2)'],['doc','Repeat the whole PDF (1,2,1,2)']])],async(f,v)=>{need(f);const d=await load(f[0]),a=all(d);return pdfOut(await pick(d,v.m==='each'?a.flatMap(i=>Array(v.n).fill(i)):Array.from({length:v.n},()=>a).flat()));}],
 ['Odd or even pages only','odd-even-pages','Pages',[S('Keep','k',[['odd','Odd pages (1, 3, 5…)'],['even','Even pages (2, 4, 6…)']])],async(f,v)=>{need(f);const d=await load(f[0]),k=all(d).filter(i=>v.k==='odd'?i%2===0:i%2===1);if(!k.length)throw Error('There are no even pages in a 1-page PDF.');return pdfOut(await pick(d,k));}],
 ['Interleave two PDFs (front and back scans)','interleave-pdfs','Pages',[S('Second PDF','r',[['rev','Reverse it (back sides scanned last page first)'],['as','Keep its order']])],async(f,v)=>{need(f,2);const a=await load(f[0]),b=await load(f[1]),out=await PDFDocument.create(),pa=await out.copyPages(a,all(a)),pb=await out.copyPages(b,all(b));if(v.r==='rev')pb.reverse();for(let i=0;i<Math.max(pa.length,pb.length);i++){if(pa[i])out.addPage(pa[i]);if(pb[i])out.addPage(pb[i]);}return pdfOut(out);}],
 ['Insert blank pages','insert-blank-pages','Pages',[S('Where','w',[['every','After every page'],['start','At the start'],['end','At the end'],['after','After page…']]),N('After page (for "After page…")','n',1,1,100000)],async(f,v)=>{need(f);const d=await load(f[0]),n=d.getPageCount(),blank=(i)=>{const s=d.getPage(Math.min(i,n-1)).getSize();return [s.width,s.height];};if(v.w==='start')d.insertPage(0,blank(0));else if(v.w==='end')d.addPage(blank(n-1));else if(v.w==='after'){if(v.n>n)throw Error(`This PDF has ${n} pages.`);d.insertPage(v.n,blank(v.n-1));}else for(let i=n-1;i>=0;i--)d.insertPage(i+1,blank(i));return pdfOut(d);}],
 ['Add page numbers','page-numbers','Stamp',[POS,T('Format','t','{n} / {total}'),N('Start at','s',1,0,100000),N('Text size','z',10,5,40)],async(f,v)=>{need(f);return pdfOut(await stamp(await load(f[0]),(i,n)=>v.t.replace(/\{n\}/g,i+v.s).replace(/\{total\}/g,n+v.s-1),v,v.z));}],
 ['Header and footer text','header-footer','Stamp',[T('Header','h','Wezzet'),T('Footer','f','Confidential'),N('Text size','z',10,5,40)],async(f,v)=>{need(f);const d=await load(f[0]);if(v.h)await stamp(d,()=>v.h,{p:'tc'},v.z);if(v.f)await stamp(d,()=>v.f,{p:'bc'},v.z);return pdfOut(d);}],
 ['Bates numbering','bates-numbering','Stamp',[T('Prefix','x','ABC'),N('Start number','s',1,0,1e9),N('Digits','g',6,1,12),{...POS,def:'br'}],async(f,v)=>{need(f);return pdfOut(await stamp(await load(f[0]),(i)=>v.x+String(v.s+i).padStart(v.g,'0'),v,10));}],
 ['Add a date stamp','date-stamp','Stamp',[T('Text','t',new Date().toISOString().slice(0,10)),{...POS,def:'tr'}],async(f,v)=>{need(f);return pdfOut(await stamp(await load(f[0]),()=>v.t,v,10));}],
 ['Text watermark','text-watermark','Stamp',[T('Watermark','t','CONFIDENTIAL'),N('Opacity (%)','o',15,1,100),N('Text size','z',60,8,200),S('Angle','a',[['45','Diagonal'],['0','Flat']])],async(f,v)=>{need(f);const d=await load(f[0]),font=await d.embedFont(StandardFonts.HelveticaBold);d.getPages().forEach(pg=>{const{width:w,height:h}=pg.getSize(),tw=font.widthOfTextAtSize(v.t,v.z),r=v.a*Math.PI/180;pg.drawText(v.t,{x:w/2-Math.cos(r)*tw/2+Math.sin(r)*v.z/3,y:h/2-Math.sin(r)*tw/2-Math.cos(r)*v.z/3,size:v.z,font,color:rgb(.6,.1,.15),opacity:v.o/100,rotate:degrees(+v.a)});});return pdfOut(d);}],
 ['Add margins','add-margins','Layout',[N('Margin (points, 72 = 1 inch)','m',36,1,400)],async(f,v)=>{need(f);const s=await load(f[0]);return pdfOut(await layout(s,f[0].bytes,null,async(out,emb)=>emb.forEach(e=>out.addPage([e.width+2*v.m,e.height+2*v.m]).drawPage(e,{x:v.m,y:v.m}))));}],
 ['Resize pages to A4, Letter and more','resize-pages','Layout',[S('Paper','s',Object.keys(SIZES).map(k=>[k,k])),S('Orientation','o',[['auto','Match each page'],['portrait','Portrait'],['landscape','Landscape']])],async(f,v)=>{need(f);const s=await load(f[0]);return pdfOut(await layout(s,f[0].bytes,null,async(out,emb)=>emb.forEach(e=>{let[W,H]=SIZES[v.s];if(v.o==='landscape'||(v.o==='auto'&&e.width>e.height))[W,H]=[H,W];fit(out.addPage([W,H]),e,0,0,W,H);})));}],
 ['Crop page edges','crop-pages','Layout',[N('Trim from each side (points)','t',36,1,1000)],async(f,v)=>{need(f);const d=await load(f[0]);d.getPages().forEach(pg=>{const b=pg.getMediaBox();if(b.width<=2*v.t||b.height<=2*v.t)throw Error('That would trim away the whole page.');pg.setCropBox(b.x+v.t,b.y+v.t,b.width-2*v.t,b.height-2*v.t);});return pdfOut(d);}],
 ['Pages per sheet (2-up, 4-up)','n-up','Layout',[S('Pages per sheet','n',[['2','2 per sheet'],['4','4 per sheet'],['6','6 per sheet'],['9','9 per sheet']])],async(f,v)=>{need(f);const s=await load(f[0]),n=+v.n,{width:pw,height:ph}=s.getPage(0).getSize(),[c,r]={2:[2,1],4:[2,2],6:[3,2],9:[3,3]}[n],land=n===2||n===6,W=land?Math.max(pw,ph):Math.min(pw,ph),H=land?Math.min(pw,ph):Math.max(pw,ph);return pdfOut(await layout(s,f[0].bytes,null,async(out,emb)=>{for(let i=0;i<emb.length;i+=n){const pg=out.addPage([W,H]);emb.slice(i,i+n).forEach((e,k)=>fit(pg,e,(k%c)*W/c+6,H-(Math.floor(k/c)+1)*H/r+6,W/c-12,H/r-12));}}));}],
 ['Booklet (print and fold)','booklet','Layout',[],async(f)=>{need(f);const s=await load(f[0]),{width:pw,height:ph}=s.getPage(0).getSize(),W=Math.max(pw,ph)*2>0?Math.max(pw,ph):pw,H=Math.min(pw,ph);return pdfOut(await layout(s,f[0].bytes,null,async(out,emb)=>{const n=Math.ceil(emb.length/4)*4,side=(a,b)=>{const pg=out.addPage([W,H]);if(emb[a])fit(pg,emb[a],0,0,W/2,H);if(emb[b])fit(pg,emb[b],W/2,0,W/2,H);};for(let i=0;i<n/2;i+=2){side(n-1-i,i);side(i+1,n-2-i);}}));}],
 ['Flatten form fields','flatten-form','Document',[],async(f)=>{need(f);const d=await load(f[0]),form=d.getForm(),n=form.getFields().length;if(!n)throw Error('This PDF has no form fields to flatten.');form.flatten();return pdfOut(d);}],
 ['Remove PDF metadata','remove-metadata','Document',[],async(f)=>{need(f);const d=await load(f[0]);d.setTitle('');d.setAuthor('');d.setSubject('');d.setKeywords([]);d.setCreator('');d.setProducer('');d.setCreationDate(new Date(0));d.setModificationDate(new Date(0));return pdfOut(d);}],
 ['Edit PDF title and author','edit-metadata','Document',[T('Title','t',''),T('Author','a',''),T('Subject','s',''),T('Keywords (comma separated)','k','')],async(f,v)=>{need(f);const d=await load(f[0]);if(v.t)d.setTitle(v.t);if(v.a)d.setAuthor(v.a);if(v.s)d.setSubject(v.s);if(v.k)d.setKeywords(v.k.split(',').map(x=>x.trim()).filter(Boolean));return pdfOut(d);}],
 ['PDF info','pdf-info','Document',[],async(f)=>{need(f);const out=[];for(const x of f){const d=await load(x),head=new TextDecoder().decode(new Uint8Array(x.bytes.slice(0,16))),ver=(head.match(/%PDF-(\d\.\d)/)||[])[1]||'?',s=d.getPage(0).getSize();let fields=0;try{fields=d.getForm().getFields().length;}catch(e){}out.push([`File: ${x.name}`,`Size: ${(x.bytes.byteLength/1024).toFixed(1)} KB`,`PDF version: ${ver}`,`Pages: ${d.getPageCount()}`,`First page: ${s.width.toFixed(0)} × ${s.height.toFixed(0)} pt (${(s.width/72*25.4).toFixed(0)} × ${(s.height/72*25.4).toFixed(0)} mm)`,`Title: ${d.getTitle()||'—'}`,`Author: ${d.getAuthor()||'—'}`,`Subject: ${d.getSubject()||'—'}`,`Creator: ${d.getCreator()||'—'}`,`Producer: ${d.getProducer()||'—'}`,`Created: ${fmtDate(d.getCreationDate())}`,`Modified: ${fmtDate(d.getModificationDate())}`,`Form fields: ${fields}`,`Encrypted: ${d.isEncrypted?'yes':'no'}`].join('\n'));}return {text:out.join('\n\n')};}],
 ['Page sizes','page-sizes','Document',[],async(f)=>{need(f);const d=await load(f[0]),rows=[];let prev='',from=1;const name=(w,h)=>Object.entries(SIZES).find(([,s])=>(Math.abs(s[0]-w)<3&&Math.abs(s[1]-h)<3)||(Math.abs(s[1]-w)<3&&Math.abs(s[0]-h)<3))?.[0]||'custom';d.getPages().forEach((pg,i)=>{const{width:w,height:h}=pg.getSize(),k=`${w.toFixed(0)} × ${h.toFixed(0)} pt · ${(w/72*25.4).toFixed(0)} × ${(h/72*25.4).toFixed(0)} mm · ${(w/72).toFixed(2)} × ${(h/72).toFixed(2)} in · ${name(w,h)} ${w>h?'landscape':'portrait'}`;if(k!==prev){if(prev)rows.push(`Pages ${from}–${i}: ${prev}`);prev=k;from=i+1;}});rows.push(`Pages ${from}–${d.getPageCount()}: ${prev}`);return {text:rows.join('\n').replace(/Pages (\d+)–\1:/g,'Page $1:')};}],
 ['List fonts in a PDF','pdf-fonts','Document',[],async(f)=>{need(f);const {PDFName,PDFDict}=window.PDFLib,d=await load(f[0]),ctx=d.context,fonts=new Map(),N_=(k)=>PDFName.of(k);for(const [,o] of ctx.enumerateIndirectObjects()){if(!(o instanceof PDFDict)||o.get(N_('Type'))!==N_('Font'))continue;const st=String(o.get(N_('Subtype'))||'').replace(/^\//,'');if(st==='CIDFontType0'||st==='CIDFontType2')continue;const bf=String(o.get(N_('BaseFont'))||'/(no name)').replace(/^\//,'');let desc=o.get(N_('FontDescriptor'));if(!desc&&st==='Type0'){const df=ctx.lookup(o.get(N_('DescendantFonts')));const first=df&&df.get?ctx.lookup(df.get(0)):null;desc=first&&first.get(N_('FontDescriptor'));}const fd=desc?ctx.lookup(desc):null,emb=!!(fd&&(fd.get(N_('FontFile'))||fd.get(N_('FontFile2'))||fd.get(N_('FontFile3'))));fonts.set(bf,[st,emb,/^[A-Z]{6}\+/.test(bf)]);}if(!fonts.size)return {text:'No fonts found. This PDF may be scanned images only.'};return {text:`${fonts.size} font${fonts.size>1?"s":""} in ${f[0].name}\n\n`+[...fonts].map(([n,[st,emb,sub]])=>`${n.replace(/^[A-Z]{6}\+/,'')}  ·  ${st||'font'}  ·  ${emb?(sub?'embedded (subset)':'embedded'):'not embedded'}`).join('\n')+'\n\nFonts that are not embedded depend on the fonts installed on the computer that opens the PDF.'};}],
 ['List attachments in a PDF','pdf-attachments','Document',[],async(f)=>{need(f);const {PDFName,PDFDict}=window.PDFLib,d=await load(f[0]),ctx=d.context,N_=(k)=>PDFName.of(k),out=[];for(const [,o] of ctx.enumerateIndirectObjects()){if(!(o instanceof PDFDict)||o.get(N_('Type'))!==N_('Filespec'))continue;const nm=o.get(N_('UF'))||o.get(N_('F')),name=nm&&nm.decodeText?nm.decodeText():String(nm||'(no name)');const ef=ctx.lookup(o.get(N_('EF'))),st=ef&&ef.get?ctx.lookup(ef.get(N_('F'))||ef.get(N_('UF'))):null;let size='';try{const p=st&&st.dict?ctx.lookup(st.dict.get(N_('Params'))):null,sz=p&&p.get?p.get(N_('Size')):null;size=sz?` · ${sz.asNumber()<1024?sz.asNumber()+" bytes":(sz.asNumber()/1024).toFixed(1)+" KB"}`:st&&st.contents?` · ${(st.contents.length/1024).toFixed(1)} KB (compressed)`:'';}catch(e){}out.push(`${name}${size}`);}return {text:out.length?`${out.length} attached file${out.length>1?'s':''} in ${f[0].name}\n\n${out.join('\n')}`:'This PDF has no attached files.'};}]
  ];

  const list = $("pt-list"), opts = $("pt-opts"), input = $("files"), filesEl = $("pt-files"), msg = $("msg"), info = $("pt-info");
  let cur = 0, vals = {}, files = [];
  let group = "";
  TOOLS.forEach(([name, , g], i) => {
    if (g !== group) { group = g; const h = document.createElement("h3"); h.textContent = g; list.append(h); }
    const b = document.createElement("button"); b.type = "button"; b.className = "fx-chip"; b.textContent = name; b.dataset.i = i;
    b.addEventListener("click", () => pickTool(i, true)); list.append(b);
  });
  function pickTool(i, push) {
    cur = i; const [name, slug, , ctl] = TOOLS[i];
    list.querySelectorAll(".fx-chip").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.i === i)));
    $("pt-name").textContent = name; vals = {}; opts.replaceChildren();
    ctl.forEach((c) => {
      vals[c.key] = c.def; const l = document.createElement("label"); l.textContent = c.label; let el;
      if (c.type === "select") { el = document.createElement("select"); c.options.forEach(([v, t]) => el.add(new Option(t, v))); }
      else { el = document.createElement("input"); el.type = c.type; if (c.type === "number") { el.min = c.min; el.max = c.max; } }
      el.value = c.def; el.addEventListener("input", () => { vals[c.key] = c.type === "number" ? Number(el.value) : el.value; });
      l.append(el); opts.append(l);
    });
    $("pt-run").textContent = /info|sizes/.test(slug) ? "Show details" : "Make PDF";
    info.hidden = true; msg.hidden = true;
    if (push) history.replaceState(null, "", location.pathname + "?t=" + slug);
  }
  function showFiles() {
    filesEl.replaceChildren(...files.map((f, i) => { const li = document.createElement("li"); li.textContent = `${i + 1}. ${f.name} · ${(f.bytes.byteLength / 1024).toFixed(0)} KB `; const x = document.createElement("button"); x.type = "button"; x.className = "linkish"; x.textContent = "remove"; x.onclick = () => { files.splice(i, 1); showFiles(); }; li.append(x); return li; }));
    $("pt-empty").hidden = files.length > 0;
  }
  async function add(list) {
    for (const f of list) { if (!/\.pdf$/i.test(f.name) && f.type !== "application/pdf") { msg.textContent = `${f.name} is not a PDF.`; msg.hidden = false; continue; } files.push({ name: f.name, bytes: await f.arrayBuffer() }); }
    showFiles();
  }
  $("pt-run").addEventListener("click", async () => {
    const b = $("pt-run"); msg.hidden = true; info.hidden = true; b.disabled = true;
    try {
      const r = await TOOLS[cur][4](files, vals);
      if (r.text) { info.textContent = r.text; info.hidden = false; }
      else { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([r.pdf], { type: "application/pdf" })); a.download = (files[0]?.name || "document.pdf").replace(/\.pdf$/i, "") + "-" + TOOLS[cur][1] + ".pdf"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6000); }
    } catch (e) { msg.textContent = /WinAnsi|cannot encode/i.test(e.message) ? "The built-in PDF font only has Latin letters. Remove emoji or other scripts from the text." : /encrypt/i.test(e.message) ? "This PDF is password-protected. Remove the password first." : e.message; msg.hidden = false; }
    b.disabled = false;
  });
  $("choose").addEventListener("click", () => input.click());
  input.addEventListener("change", () => { if (input.files.length) add([...input.files]); input.value = ""; });
  const drop = $("drop");
  ["dragenter", "dragover"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add("dragging"); }));
  ["dragleave", "drop"].forEach((t) => drop.addEventListener(t, () => drop.classList.remove("dragging")));
  drop.addEventListener("drop", (e) => { e.preventDefault(); add([...e.dataTransfer.files]); });
  // A small two-page sample so every tool can be tried without a file.
  $("pt-sample").addEventListener("click", async () => {
    const d = await PDFDocument.create(), font = await d.embedFont(StandardFonts.HelveticaBold);
    for (let i = 1; i <= 6; i++) { const pg = d.addPage([595.28, 841.89]); pg.drawRectangle({ x: 40, y: 40, width: 515, height: 761, borderColor: rgb(.8, .16, .2), borderWidth: 3 }); pg.drawText(`Sample page ${i}`, { x: 170, y: 420, size: 36, font, color: rgb(.1, .1, .1) }); }
    files.push({ name: "sample.pdf", bytes: (await d.save()).slice().buffer }); showFiles();
  });
  const want = TOOLS.findIndex((t) => t[1] === new URLSearchParams(location.search).get("t"));
  pickTool(want >= 0 ? want : 0, false);
})();
