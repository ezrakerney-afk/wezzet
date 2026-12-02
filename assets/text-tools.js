/* Wezzet text and data tools: paste text, pick a tool, copy the result. Everything runs in your browser.
   Each tool is [name, slug, group, controls, run(text, values) → text]. The page picks a set with data-set. */
(() => {
  const $ = (id) => document.getElementById(id);
  const T = (label, key, def = "") => ({ label, key, type: "text", def });
  const N = (label, key, def, min = 0, max = 1000) => ({ label, key, type: "number", def, min, max });
  const S = (label, key, options, def) => ({ label, key, type: "select", options, def: def ?? options[0][0] });
  const lines = (t) => t.split(/\r?\n/);
  const perLine = (fn) => (t, v) => lines(t).map((l, i) => fn(l, v, i)).join("\n");
  const uniq = (a) => [...new Set(a)];
  const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const found = (a, what) => { if (!a || !a.length) throw Error(`No ${what} found.`); return uniq(a).join("\n"); };
  // Unicode letter styles (Mathematical Alphanumeric Symbols and friends)
  const alpha = (A, a, d, exc = {}) => (t) => [...t].map((ch) => {
    if (exc[ch]) return exc[ch]; const c = ch.codePointAt(0);
    if (c >= 65 && c <= 90 && A) return String.fromCodePoint(A + c - 65);
    if (c >= 97 && c <= 122 && a) return String.fromCodePoint(a + c - 97);
    if (c >= 48 && c <= 57 && d) return String.fromCodePoint(d + c - 48);
    return ch; }).join("");
  const table = (from, to) => { const f = [...from], o = [...to]; return (t) => [...t].map((ch) => { const i = f.indexOf(ch); return i < 0 ? ch : o[i]; }).join(""); };
  const ABC = "abcdefghijklmnopqrstuvwxyz";
  const circled = (() => { const e = { 0: "⓪" }; for (let n = 1; n <= 9; n++) e[n] = String.fromCodePoint(0x2460 + n - 1); return alpha(0x24b6, 0x24d0, 0, e); })();
  const combine = (mark) => (t) => [...t].map((ch) => (ch === "\n" ? ch : ch + mark)).join("");
  // CSV
  function parseCSV(t, d) {
    d = d || (/\t/.test(t.split("\n")[0]) && !/,/.test(t.split("\n")[0]) ? "\t" : /;/.test(t.split("\n")[0]) && !/,/.test(t.split("\n")[0]) ? ";" : ",");
    const rows = []; let row = [], f = "", q = false;
    for (let i = 0; i < t.length; i++) { const c = t[i];
      if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true; else if (c === d) { row.push(f); f = ""; }
      else if (c === "\n" || c === "\r") { if (c === "\r" && t[i + 1] === "\n") i++; row.push(f); rows.push(row); row = []; f = ""; }
      else f += c; }
    if (f !== "" || row.length) { row.push(f); rows.push(row); }
    const out = rows.filter((r) => r.some((x) => x !== "")); if (!out.length) throw Error("Paste CSV data first."); out.delim = d; return out;
  }
  const toCSV = (rows, d = ",") => rows.map((r) => r.map((x) => (x == null ? "" : String(x))).map((x) => (x.includes(d) || /["\n\r]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x)).join(d)).join("\n");
  const col = (rows, n) => { const i = n - 1; if (i < 0 || i >= Math.max(...rows.map((r) => r.length))) throw Error(`There is no column ${n}.`); return i; };
  const DELIMS = [[",", "Comma"], [";", "Semicolon"], ["\t", "Tab"], ["|", "Pipe"]];
  // JSON
  const J = (t) => { try { return JSON.parse(t); } catch (e) { throw Error("That isn't valid JSON: " + e.message); } };
  const out = (v) => JSON.stringify(v, null, 2);
  function unflatten(o) {
    const root = {};
    for (const [k, val] of Object.entries(o)) { const parts = k.split(/\.|\[(\d+)\]/).filter((p) => p !== undefined && p !== ""); let cur = root;
      parts.forEach((p, i) => { if (i === parts.length - 1) cur[p] = val; else { if (cur[p] == null || typeof cur[p] !== "object") cur[p] = /^\d+$/.test(parts[i + 1]) ? [] : {}; cur = cur[p]; } }); }
    return root;
  }
  const clean = (v) => { if (Array.isArray(v)) return v.map(clean).filter((x) => !(x == null || x === "" || (typeof x === "object" && !Object.keys(x).length)));
    if (v && typeof v === "object") { const o = {}; for (const [k, x] of Object.entries(v)) { const c = clean(x); if (!(c == null || c === "" || (typeof c === "object" && !Object.keys(c).length))) o[k] = c; } return o; } return v; };
  function paths(v, p = "$", acc = []) { if (v && typeof v === "object") { for (const [k, x] of Object.entries(v)) paths(x, Array.isArray(v) ? `${p}[${k}]` : /^[A-Za-z_$][\w$]*$/.test(k) ? `${p}.${k}` : `${p}[${JSON.stringify(k)}]`, acc); if (!Object.keys(v).length) acc.push(p); } else acc.push(p); return acc; }
  function toQuery(v, prefix, acc = []) { if (v && typeof v === "object") { for (const [k, x] of Object.entries(v)) toQuery(x, prefix ? `${prefix}[${k}]` : k, acc); } else acc.push(encodeURIComponent(prefix) + "=" + encodeURIComponent(v == null ? "" : v)); return acc; }
  // Numbers
  const nums = (t) => { const a = (t.replace(/(\d),(?=\d{3}\b)/g, "$1").match(/-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) || []).map(Number).filter(Number.isFinite); if (!a.length) throw Error("No numbers found. Put one number per line or separate them with spaces or commas."); return a; };
  const fmt = (x) => String(+x.toPrecision(12));
  const sum = (a) => a.reduce((s, x) => s + x, 0), mean = (a) => sum(a) / a.length;
  const median = (a) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const sd = (a, sample) => { if (sample && a.length < 2) throw Error("A sample needs at least two numbers."); const m = mean(a); return Math.sqrt(sum(a.map((x) => (x - m) ** 2)) / (a.length - (sample ? 1 : 0))); };
  const twoLists = (t) => { const p = t.split(/^\s*---\s*$/m); if (p.length < 2) throw Error("Put the first list, then a line with --- on it, then the second list."); return p.slice(0, 2).map((x) => lines(x).map((l) => l.trim()).filter(Boolean)); };

  // SVG optimizer: parse, drop editor junk and unused ids, round numbers, minify
  function svgo(t, v) {
    const doc = new DOMParser().parseFromString(t.trim(), "image/svg+xml"), svg = doc.documentElement;
    if (doc.querySelector("parsererror") || svg.nodeName.toLowerCase() !== "svg") throw Error("Paste the code of an SVG file, starting with <svg.");
    const before = new Blob([t]).size, p = Math.max(0, Math.min(6, v.p | 0)), JUNK = /^(inkscape|sodipodi|sketch|serif|figma|xlink|dc|cc|rdf|adobe|i|x|graph)$/i;
    const round = (s) => s.replace(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi, (n) => { let r = String(+(+n).toFixed(p)); if (r === "-0") r = "0"; return r.replace(/^(-?)0\./, "$1."); });
    const refs = new Set(); svg.querySelectorAll("*").forEach((e) => [...e.attributes].forEach((a) => { for (const m of a.value.matchAll(/url\(\s*['"]?#([^'")\s]+)|^#(.+)$/g)) refs.add(m[1] || m[2]); }));
    svg.querySelectorAll("style").forEach((st) => { for (const m of st.textContent.matchAll(/#([\w-]+)/g)) refs.add(m[1]); });
    const walk = (n) => [...n.childNodes].forEach((c) => {
      if (c.nodeType === 8 || c.nodeType === 7) return c.remove();
      if (c.nodeType === 3) { if (!c.textContent.trim() && !/^(text|tspan|textPath)$/i.test(n.nodeName)) c.remove(); return; }
      if (c.nodeType !== 1) return;
      const name = c.nodeName;
      if (/^(metadata|sodipodi:namedview|inkscape:\w+)$/i.test(name) || (name.includes(":") && JUNK.test(name.split(":")[0]))) return c.remove();
      if (/^(title|desc)$/i.test(name) && v.meta === "remove") return c.remove();
      [...c.attributes].forEach((a) => {
        const an = a.name;
        if (an.includes(":") && !/^(xlink:href|xml:space|xmlns:xlink)$/.test(an) && JUNK.test(an.split(":")[0]) && !an.startsWith("xmlns")) return c.removeAttribute(an);
        if (/^xmlns:(inkscape|sodipodi|sketch|serif|figma|dc|cc|rdf)$/.test(an)) return c.removeAttribute(an);
        if (/^data-name$|^enable-background$|^version$/.test(an) || (an === "xml:space" && c !== svg && c.nodeName !== "text")) return c.removeAttribute(an);
        if (an === "id" && (v.id === "none" || (v.id === "used" && !refs.has(a.value)))) return c.removeAttribute(an);
        if (/^(d|points|transform|viewBox|x|y|x1|y1|x2|y2|cx|cy|r|rx|ry|width|height|stroke-width|font-size|offset|opacity|fill-opacity|stroke-opacity|stroke-dasharray|stroke-dashoffset|gradientTransform|patternTransform|dx|dy)$/.test(an)) {
          let val = round(a.value);
          if (an === "d") val = val.replace(/,/g, " ").replace(/\s+/g, " ").replace(/\s*([a-zA-Z])\s*/g, "$1").replace(/ -/g, "-").replace(/(\.\d+) (?=\.)/g, "$1").trim();
          else if (an === "points" || an === "viewBox") val = val.replace(/,/g, " ").replace(/\s+/g, " ").trim();
          c.setAttribute(an, val);
        }
        if (an === "style") c.setAttribute(an, round(a.value).replace(/\s*;\s*/g, ";").replace(/\s*:\s*/g, ":").replace(/;$/, ""));
      });
      walk(c);
      if (/^(g|defs)$/i.test(name) && !c.childNodes.length) return c.remove();
      if (name === "g" && !c.attributes.length) c.replaceWith(...c.childNodes);
    });
    const wrap = doc.createElementNS("http://www.w3.org/2000/svg", "g"); doc.replaceChild(wrap, svg); wrap.appendChild(svg); walk(wrap);
    [...svg.attributes].forEach((a) => { if (/^(x|y)$/.test(a.name) && parseFloat(a.value) === 0) svg.removeAttribute(a.name); });
    if (!svg.innerHTML.includes("xlink:")) svg.removeAttribute("xmlns:xlink");
    let out = new XMLSerializer().serializeToString(svg).replace(/>\s*\n\s*</g, "><").replace(/ xmlns:NS\d+=""/g, "").replace(/ NS\d+:/g, " ");
    if (v.f === "pretty") out = out.replace(/></g, ">\n<");
    const after = new Blob([out]).size;
    if (v.f === "report") return `Before: ${before.toLocaleString()} bytes\nAfter: ${after.toLocaleString()} bytes\nSaved: ${(100 - after / before * 100).toFixed(1)}%`;
    return out;
  }

  const SETS = {
    text: { bySlug: { "markdown-toc": "# Wezzet guide\n## Getting started\n### Convert a file\n## Tools\n### PDF tools\n### Audio tools", "markdown-links": "Try [Wezzet](https://wezzet.com) and the [PDF tools](https://wezzet.com/pdf-tools).\n![Logo](https://wezzet.com/logo.png \"Wezzet\")", "thread-splitter": "Wezzet is a free toolbox for the work in front of you. Convert files, edit PDFs, trim audio, make invoices and much more, right in your browser. There is no sign-up, no watermark and your files stay on your device. Most tools have no limits at all, and the few heavy ones have really high daily limits. If you want no limits at all, Wezzet Pro is five dollars a month. Try it at wezzet.com and tell a friend who still pays for this stuff.", "fancy-to-plain": "𝐇𝐞𝐥𝐥𝐨 𝓯𝓻𝓸𝓶 𝕎𝕖𝕫𝕫𝕖𝕥 ⓕⓡⓔⓔ ｔｏｏｌｓ", "hex-to-text": "57 65 7a 7a 65 74 20 69 73 20 66 72 65 65", "extract-between": "Tags: <html> <body> <main> and [notes]" }, sample: "Hello from Wezzet! Email us at hello@example.com or visit https://wezzet.com.\nhello from wezzet\n\n   Café crème costs $4.50 today 😀   \nFollow @wezzet and use #freetools. Call +1 (555) 010-7788, server 192.168.0.1\nHello from Wezzet! Email us at hello@example.com or visit https://wezzet.com.", tools: [
 ['Remove duplicate lines','remove-duplicate-lines','Lines',[S('Compare','c',[['exact','Exactly'],['ci','Ignoring case']])],(t,v)=>{const seen=new Set();return lines(t).filter(l=>{const k=v.c==='ci'?l.toLowerCase():l;if(seen.has(k))return false;seen.add(k);return true;}).join('\n');}],
 ['Remove empty lines','remove-empty-lines','Lines',[],t=>lines(t).filter(l=>l.trim()).join('\n')],
 ['Trim spaces on each line','trim-lines','Lines',[],perLine(l=>l.trim())],
 ['Sort lines Z to A','sort-lines-z-a','Lines',[],t=>lines(t).sort((a,b)=>b.localeCompare(a)).join('\n')],
 ['Sort lines by length','sort-lines-by-length','Lines',[S('Order','o',[['asc','Shortest first'],['desc','Longest first']])],(t,v)=>lines(t).sort((a,b)=>v.o==='asc'?a.length-b.length:b.length-a.length).join('\n')],
 ['Shuffle lines','shuffle-lines','Lines',[],t=>shuffle(lines(t)).join('\n')],
 ['Reverse line order','reverse-lines','Lines',[],t=>lines(t).reverse().join('\n')],
 ['Number each line','number-lines','Lines',[N('Start at','s',1,-1e6,1e6),T('After the number','sep','. ')],(t,v)=>lines(t).map((l,i)=>(v.s+i)+v.sep+l).join('\n')],
 ['Add text to the start and end of lines','prefix-suffix-lines','Lines',[T('Start of each line','p','- '),T('End of each line','s','')],perLine((l,v)=>v.p+l+v.s)],
 ['Wrap lines in quotes','quote-lines','Lines',[S('Quotes','q',[['"','"Double"'],["'","'Single'"],['`','`Backticks`']]),S('Then','j',[['\n','One per line'],[', ','Join with commas']])],(t,v)=>lines(t).filter(l=>l.trim()).map(l=>v.q+l+v.q).join(v.j)],
 ['Keep lines that contain','keep-lines-containing','Lines',[T('Contains','f','wezzet'),S('Case','c',[['ci','Ignore case'],['cs','Match case']])],(t,v)=>lines(t).filter(l=>v.c==='ci'?l.toLowerCase().includes(v.f.toLowerCase()):l.includes(v.f)).join('\n')],
 ['Remove lines that contain','remove-lines-containing','Lines',[T('Contains','f','wezzet'),S('Case','c',[['ci','Ignore case'],['cs','Match case']])],(t,v)=>lines(t).filter(l=>!(v.c==='ci'?l.toLowerCase().includes(v.f.toLowerCase()):l.includes(v.f))).join('\n')],
 ['Join lines','join-lines','Lines',[T('Join with','j',', ')],(t,v)=>lines(t).filter(l=>l.trim()).join(v.j.replace(/\\n/g,'\n').replace(/\\t/g,'\t'))],
 ['Split text into lines','split-to-lines','Lines',[T('Split at','d',',')],(t,v)=>{if(!v.d)throw Error('Type what to split at.');return t.split(v.d.replace(/\\t/g,'\t')).map(x=>x.trim()).join('\n');}],
 ['Wrap text at a width','wrap-text','Lines',[N('Characters per line','w',60,5,500)],(t,v)=>lines(t).map(p=>{const out=[];let cur='';p.split(/\s+/).filter(Boolean).forEach(w=>{if(cur&&(cur+' '+w).length>v.w){out.push(cur);cur=w;}else cur=cur?cur+' '+w:w;});out.push(cur);return out.join('\n');}).join('\n')],
 ['Remove line breaks','remove-line-breaks','Lines',[S('Replace with','r',[[' ','A space'],['','Nothing']])],(t,v)=>t.replace(/\s*\r?\n\s*/g,v.r).trim()],
 ['Find and replace','find-and-replace','Clean up',[T('Find','f','Wezzet'),T('Replace with','r','Wezzet.com'),S('Case','c',[['gi','Ignore case'],['g','Match case']])],(t,v)=>v.f?t.replace(new RegExp(v.f.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),v.c),v.r):t],
 ['Remove extra spaces','remove-extra-spaces','Clean up',[],perLine(l=>l.replace(/[ \t ]+/g,' ').trim())],
 ['Remove all spaces','remove-all-spaces','Clean up',[],t=>t.replace(/[ \t ]+/g,'')],
 ['Tabs to spaces','tabs-to-spaces','Clean up',[N('Spaces per tab','n',4,1,16)],(t,v)=>t.replace(/\t/g,' '.repeat(v.n))],
 ['Spaces to tabs','spaces-to-tabs','Clean up',[N('Spaces per tab','n',4,1,16)],(t,v)=>t.replace(new RegExp(' {'+v.n+'}','g'),'\t')],
 ['Remove punctuation','remove-punctuation','Clean up',[],t=>t.replace(/[\p{P}\p{S}]/gu,'').replace(/[ \t]{2,}/g,' ')],
 ['Remove numbers','remove-numbers','Clean up',[],t=>t.replace(/\d+/g,'')],
 ['Remove emojis','remove-emojis','Clean up',[],t=>t.replace(/[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}‍️]/gu,'')],
 ['Remove accents','remove-accents','Clean up',[],t=>t.normalize('NFD').replace(/[̀-ͯ]/g,'')],
 ['Remove non-ASCII characters','remove-non-ascii','Clean up',[],t=>t.replace(/[^\x00-\x7F]/g,'')],
 ['Strip HTML tags','strip-html-tags','Clean up',[],t=>new DOMParser().parseFromString(t,'text/html').body.textContent||''],
 ['Smart quotes to straight quotes','straight-quotes','Clean up',[],t=>t.replace(/[‘’‚′]/g,"'").replace(/[“”„″]/g,'"').replace(/[–—]/g,'-').replace(/…/g,'...')],
 ['Reverse text','reverse-text','Transform',[],t=>[...t].reverse().join('')],
 ['Reverse each word','reverse-each-word','Transform',[],t=>t.replace(/\S+/g,w=>[...w].reverse().join(''))],
 ['Reverse word order','reverse-word-order','Transform',[],perLine(l=>l.split(/\s+/).filter(Boolean).reverse().join(' '))],
 ['aLtErNaTiNg case','alternating-case','Transform',[],t=>{let i=0;return [...t].map(c=>/\p{L}/u.test(c)?(i++%2?c.toUpperCase():c.toLowerCase()):c).join('');}],
 ['iNVERSE case','inverse-case','Transform',[],t=>[...t].map(c=>c===c.toUpperCase()?c.toLowerCase():c.toUpperCase()).join('')],
 ['rAnDoM case','random-case','Transform',[],t=>[...t].map(c=>Math.random()<.5?c.toLowerCase():c.toUpperCase()).join('')],
 ['Text to URL slug','text-to-slug','Transform',[S('Separator','s',[['-','Hyphen (-)'],['_','Underscore (_)']])],(t,v)=>lines(t).map(l=>l.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,v.s).replace(new RegExp('^\\'+v.s+'+|\\'+v.s+'+$','g'),'')).join('\n')],
 ['Leetspeak','leetspeak','Transform',[],table('aeiostlbgAEIOSTLBG','431057189431057189')],
 ['Pig Latin','pig-latin','Transform',[],t=>t.replace(/[A-Za-z]+/g,w=>{const m=w.match(/^([^aeiouAEIOU]*)(.*)$/);const r=m[1]?(m[2]||'')+m[1]+'ay':w+'way';return w[0]===w[0].toUpperCase()?r[0].toUpperCase()+r.slice(1).toLowerCase():r;})],
 ['Repeat text','repeat-text','Transform',[N('Times','n',3,1,1000),T('Between copies','j','\\n')],(t,v)=>Array(v.n).fill(t).join(v.j.replace(/\\n/g,'\n'))],
 ['Remove vowels','remove-vowels','Transform',[],t=>t.replace(/[aeiouAEIOU]/g,'')],
 ['Bold text (𝐁𝐨𝐥𝐝)','bold-text','Fancy text',[],alpha(0x1d400,0x1d41a,0x1d7ce)],
 ['Italic text (𝐼𝑡𝑎𝑙𝑖𝑐)','italic-text','Fancy text',[],alpha(0x1d434,0x1d44e,0,{h:'ℎ'})],
 ['Bold italic text','bold-italic-text','Fancy text',[],alpha(0x1d468,0x1d482,0x1d7ce)],
 ['Bold sans text (𝗕𝗼𝗹𝗱)','bold-sans-text','Fancy text',[],alpha(0x1d5d4,0x1d5ee,0x1d7ec)],
 ['Cursive text (𝓒𝓾𝓻𝓼𝓲𝓿𝓮)','cursive-text','Fancy text',[],alpha(0x1d4d0,0x1d4ea,0)],
 ['Gothic text (𝕲𝖔𝖙𝖍𝖎𝖈)','gothic-text','Fancy text',[],alpha(0x1d56c,0x1d586,0)],
 ['Double-struck text (𝔻𝕠𝕦𝕓𝕝𝕖)','double-struck-text','Fancy text',[],alpha(0x1d538,0x1d552,0x1d7d8,{C:'ℂ',H:'ℍ',N:'ℕ',P:'ℙ',Q:'ℚ',R:'ℝ',Z:'ℤ'})],
 ['Monospace text (𝚖𝚘𝚗𝚘)','monospace-text','Fancy text',[],alpha(0x1d670,0x1d68a,0x1d7f6)],
 ['Bubble text (Ⓑⓤⓑⓑⓛⓔ)','bubble-text','Fancy text',[],circled],
 ['Square text (🅂🅀🅄🄰🅁🄴)','square-text','Fancy text',[],t=>alpha(0x1f130,0,0)(t.toUpperCase())],
 ['Small caps (ꜱᴍᴀʟʟ ᴄᴀᴘꜱ)','small-caps','Fancy text',[],t=>table(ABC,'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ')(t.toLowerCase())],
 ['Wide text (Ｗｉｄｅ)','wide-text','Fancy text',[],t=>[...t].map(c=>{const n=c.codePointAt(0);return n===32?'　':n>32&&n<127?String.fromCodePoint(n+0xfee0):c;}).join('')],
 ['Superscript text (ˢᵘᵖᵉʳ)','superscript-text','Fancy text',[],t=>table(ABC+'0123456789+-=()','ᵃᵇᶜᵈᵉᶠᵍʰⁱʲᵏˡᵐⁿᵒᵖqʳˢᵗᵘᵛʷˣʸᶻ⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾')(t.toLowerCase())],
 ['Strikethrough text (s̶t̶r̶i̶k̶e̶)','strikethrough-text','Fancy text',[],combine('̶')],
 ['Underline text (u̲n̲d̲e̲r̲)','underline-text','Fancy text',[],combine('̲')],
 ['Glitch text (zalgo)','glitch-text','Fancy text',[N('Intensity','n',4,1,20)],(t,v)=>[...t].map(c=>/\s/.test(c)?c:c+Array.from({length:v.n},()=>String.fromCharCode(0x300+Math.floor(Math.random()*0x70))).join('')).join('')],
 ['Extract email addresses','extract-emails','Extract',[],t=>found(t.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g),'email addresses')],
 ['Extract URLs','extract-urls','Extract',[],t=>found(t.match(/\bhttps?:\/\/[^\s<>"')\]]+[^\s<>"')\].,;:!?]/gi),'links')],
 ['Extract numbers','extract-numbers','Extract',[],t=>found(t.match(/-?\d+(?:[.,]\d+)*/g),'numbers')],
 ['Extract hashtags','extract-hashtags','Extract',[],t=>found(t.match(/#[\p{L}\p{N}_]+/gu),'hashtags')],
 ['Extract @mentions','extract-mentions','Extract',[],t=>found(t.match(/(?<![\w.])@[A-Za-z0-9_]+/g),'mentions')],
 ['Extract phone numbers','extract-phone-numbers','Extract',[],t=>found((t.match(/\+?\(?\d[\d\s().-]{6,}\d/g)||[]).map(s=>s.trim()).filter(s=>s.replace(/\D/g,'').length>=7),'phone numbers')],
 ['Extract IP addresses','extract-ip-addresses','Extract',[],t=>found((t.match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g)||[]).filter(ip=>ip.split('.').every(n=>+n<256)),'IP addresses')],
 ['HTML escape','html-escape','Encode',[],t=>t.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;')],
 ['HTML unescape','html-unescape','Encode',[],t=>{const d=document.createElement('textarea');d.innerHTML=t;return d.value;}],
 ['Text to hex','text-to-hex','Encode',[S('Separator','s',[[' ','Space'],['','None']])],(t,v)=>[...new TextEncoder().encode(t)].map(b=>b.toString(16).padStart(2,'0')).join(v.s)],
 ['Hex to text','hex-to-text','Encode',[],t=>{const h=t.replace(/0x|[^0-9a-f]/gi,'');if(h.length%2)throw Error('Hex needs an even number of digits.');return new TextDecoder().decode(Uint8Array.from(h.match(/../g)||[],x=>parseInt(x,16)));}],
 ['Character frequency','character-frequency','Count',[S('Letters','c',[['ci','Ignore case'],['cs','Match case']])],(t,v)=>{const m=new Map();for(const c of (v.c==='ci'?t.toLowerCase():t))if(!/\s/.test(c))m.set(c,(m.get(c)||0)+1);const tot=[...m.values()].reduce((a,b)=>a+b,0);return [...m].sort((a,b)=>b[1]-a[1]).map(([c,n])=>`${c}\t${n}\t${(n/tot*100).toFixed(1)}%`).join('\n');}],
 ['Count lines, words and characters','text-stats','Count',[],t=>{const w=t.trim()?t.trim().split(/\s+/).length:0;return [`Characters: ${[...t].length}`,`Characters without spaces: ${[...t.replace(/\s/g,'')].length}`,`Words: ${w}`,`Lines: ${lines(t).length}`,`Non-empty lines: ${lines(t).filter(l=>l.trim()).length}`,`Sentences: ${(t.match(/[^.!?]+[.!?]+/g)||[]).length}`,`Paragraphs: ${t.split(/\n\s*\n/).filter(p=>p.trim()).length}`,`Reading time: about ${Math.max(1,Math.round(w/230))} min`,`Speaking time: about ${Math.max(1,Math.round(w/140))} min`].join('\n');}],
 ['Sort words alphabetically','sort-words','Lines',[],t=>t.split(/\s+/).filter(Boolean).sort((a,b)=>a.localeCompare(b,undefined,{sensitivity:'base'})).join(' ')],
 ['Remove duplicate words','remove-duplicate-words','Clean up',[],perLine(l=>{const s=new Set();return l.split(/(\s+)/).filter(w=>{if(/^\s+$/.test(w)||!w)return true;const k=w.toLowerCase();if(s.has(k))return false;s.add(k);return true;}).join('').replace(/\s{2,}/g,' ');})],
 ['Remove zero-width and invisible characters','remove-invisible-characters','Clean up',[],t=>t.replace(/[​-‏⁠-⁤﻿­‪-‮]/g,'')],
 ['Remove text in brackets','remove-brackets','Clean up',[S('Brackets','b',[['all','All kinds'],['round','(Round)'],['square','[Square]'],['curly','{Curly}']])],(t,v)=>{const re={all:/\s*(\([^()]*\)|\[[^\]]*\]|\{[^}]*\})/g,round:/\s*\([^()]*\)/g,square:/\s*\[[^\]]*\]/g,curly:/\s*\{[^}]*\}/g}[v.b];return t.replace(re,'');}],
 ['Extract text between two markers','extract-between','Extract',[T('Start marker','a','<'),T('End marker','b','>')],(t,v)=>{if(!v.a||!v.b)throw Error('Type a start and an end marker.');const out=[];let i=0;for(;;){const s=t.indexOf(v.a,i);if(s<0)break;const e=t.indexOf(v.b,s+v.a.length);if(e<0)break;out.push(t.slice(s+v.a.length,e));i=e+v.b.length;}return found(out,'text between those markers');}],
 ['Remove first or last characters','remove-characters-per-line','Lines',[N('From the start','a',0,0,1000),N('From the end','b',1,0,1000)],perLine((l,v)=>[...l].slice(v.a,Math.max(v.a,[...l].length-v.b)).join(''))],
 ['Truncate lines','truncate-lines','Lines',[N('Maximum characters','n',40,1,10000),T('Add when cut','e','…')],perLine((l,v)=>[...l].length>v.n?[...l].slice(0,v.n).join('')+v.e:l)],
 ['Pad lines to a width','pad-lines','Lines',[N('Width','n',20,1,500),S('Side','s',[['end','Pad the end'],['start','Pad the start']]),T('Pad with','c',' ')],perLine((l,v)=>v.s==='end'?l.padEnd(v.n,v.c||' '):l.padStart(v.n,v.c||' '))],
 ['Center text','center-text','Lines',[N('Line width','n',60,10,500)],perLine((l,v)=>{const t=l.trim(),p=Math.max(0,Math.floor((v.n-t.length)/2));return ' '.repeat(p)+t;})],
 ['Capitalize first letter of each line','capitalize-lines','Transform',[],perLine(l=>l.replace(/^(\s*)(\p{L})/u,(m,s,c)=>s+c.toUpperCase()))],
 ['Count words on each line','words-per-line','Count',[],perLine(l=>`${l.trim()?l.trim().split(/\s+/).length:0}\t${l}`)],
 ['Insert a line break every N characters','break-every-n','Lines',[N('Characters','n',20,1,1000)],(t,v)=>lines(t).map(l=>([...l].join('').match(new RegExp('.{1,'+v.n+'}','gu'))||['']).join('\n')).join('\n')],
 ['Text to HTML paragraphs','text-to-html-paragraphs','Encode',[],t=>t.split(/\n\s*\n/).map(p=>p.trim()).filter(Boolean).map(p=>'<p>'+p.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\n/g,'<br>\n')+'</p>').join('\n')],
 ['Lines to a bulleted list','lines-to-bullets','Lines',[S('Style','s',[['• ','• Bullet'],['- ','- Dash'],['* ','* Markdown'],['1','1. Numbers'],['html','HTML <ul>']])],(t,v)=>{const a=lines(t).map(l=>l.trim()).filter(Boolean);if(v.s==='1')return a.map((l,i)=>`${i+1}. ${l}`).join('\n');if(v.s==='html')return '<ul>\n'+a.map(l=>'  <li>'+l.replace(/&/g,'&amp;').replace(/</g,'&lt;')+'</li>').join('\n')+'\n</ul>';return a.map(l=>v.s+l).join('\n');}],
 ['Unicode normalize (NFC, NFD, NFKC)','unicode-normalize','Encode',[S('Form','f',[['NFC','NFC (composed)'],['NFD','NFD (decomposed)'],['NFKC','NFKC (compatible)'],['NFKD','NFKD']])],(t,v)=>t.normalize(v.f)],
 ['Text to Unicode code points','text-to-code-points','Encode',[],t=>[...t].map(c=>'U+'+c.codePointAt(0).toString(16).toUpperCase().padStart(4,'0')).join(' ')],
 ['Random words from text','random-words','Transform',[N('How many','n',5,1,1000)],(t,v)=>shuffle(uniq(t.match(/[\p{L}'-]+/gu)||[])).slice(0,v.n).join('\n')],
 ['Longest and shortest words','longest-words','Count',[],t=>{const w=uniq((t.match(/[\p{L}\p{N}'-]+/gu)||[]));if(!w.length)throw Error('No words found.');w.sort((a,b)=>b.length-a.length);return `Longest: ${w.slice(0,5).join(', ')}\nShortest: ${w.slice(-5).reverse().join(', ')}\nAverage word length: ${(w.reduce((s,x)=>s+x.length,0)/w.length).toFixed(1)} letters`;}],
 ['Reading and speaking time','reading-time','Writing',[N('Reading speed (words a minute)','r',238,50,1000),N('Speaking speed (words a minute)','s',150,50,400)],(t,v)=>{const w=(t.match(/[\p{L}\p{N}'’-]+/gu)||[]).length,f=m=>{const s=Math.round(m*60);return s<60?`${s} seconds`:`${Math.floor(s/60)} min ${s%60} s`;};return `Words: ${w}\nReading time: ${f(w/v.r)}\nSpeaking time: ${f(w/v.s)}`;}],
 ['Repeated phrase finder','repeated-phrases','Writing',[N('Words in a phrase','n',3,2,10),N('Seen at least','m',2,2,1000)],(t,v)=>{const w=t.toLowerCase().match(/[\p{L}\p{N}'’-]+/gu)||[],c=new Map();for(let i=0;i+v.n<=w.length;i++){const p=w.slice(i,i+v.n).join(' ');c.set(p,(c.get(p)||0)+1);}const r=[...c].filter(([,n])=>n>=v.m).sort((a,b)=>b[1]-a[1]);return r.length?r.map(([p,n])=>`${n}×  ${p}`).join('\n'):'No repeated phrases found.';}],
 ['Markdown table of contents','markdown-toc','Markdown',[S('Levels','l',[['3','Headings 1 to 3'],['2','Headings 1 and 2'],['6','All headings']])],(t,v)=>{const out=[],seen={};let fence=false,min=7;const hs=[];lines(t).forEach(l=>{if(/^```/.test(l.trim()))fence=!fence;const m=!fence&&l.match(/^(#{1,6})\s+(.+?)\s*#*$/);if(m&&m[1].length<=+v.l){hs.push(m);min=Math.min(min,m[1].length);}});if(!hs.length)throw Error('No Markdown headings found. Headings start with #.');hs.forEach(m=>{let s=m[2].toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu,'').trim().replace(/\s/g,'-');if(seen[s]!=null)s=`${s}-${++seen[s]}`;else seen[s]=0;out.push(`${'  '.repeat(m[1].length-min)}- [${m[2].replace(/[\[\]]/g,'')}](#${s})`);});return out.join('\n');}],
 ['Extract Markdown links','markdown-links','Markdown',[S('Show','s',[['md','Text and link'],['url','Links only'],['csv','CSV']])],(t,v)=>{const r=[...t.matchAll(/!?\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)].map(m=>[m[1],m[2]]);if(!r.length)throw Error('No Markdown links found. Links look like [text](https://example.com).');return (v.s==='csv'?'text,url\n':'')+r.map(([a,b])=>v.s==='url'?b:v.s==='csv'?`"${a.replace(/"/g,'""')}",${b}`:`${a} → ${b}`).join('\n');}],
 ['Thread splitter for X, Threads and Bluesky','thread-splitter','Social',[N('Characters per post','n',280,50,5000),S('Numbering','k',[['1','Add 1/5 to each post'],['0','No numbers']])],(t,v)=>{const words=t.trim().split(/ +/).filter(Boolean);if(!words.length)throw Error('Paste the text to split.');const pack=(lim)=>{const posts=[];let cur='';words.forEach(w=>{while(w.length>lim){if(cur){posts.push(cur);cur='';}posts.push(w.slice(0,lim));w=w.slice(lim);}const tr=cur?cur+' '+w:w;if(tr.length>lim){posts.push(cur);cur=w;}else cur=tr;});if(cur)posts.push(cur);return posts;};let p=pack(v.n);if(+v.k){for(let k=0;k<3;k++){const tag=` ${p.length}/${p.length}`.length;p=pack(v.n-tag);}p=p.map((x,i)=>`${x} ${i+1}/${p.length}`);}return p.map(x=>x.trim()).join('\n\n---\n\n');}],
 ['Fancy text to plain text','fancy-to-plain','Social',[],t=>t.normalize('NFKC').replace(/[\u0332\u0336\u0335\u0338\u20e3\u0489]/g,'')],
 ['Redact emails, phone numbers and more','redact-text','Privacy',[S('Replace with','r',[['█████','█████'],['[REDACTED]','[REDACTED]'],['***','***']]),S('Hide','w',[['all','Emails, phones, cards, IPs and links'],['email','Emails only'],['phone','Phone numbers only']])],(t,v)=>{let s=t;const R=v.r;if(v.w!=='phone')s=s.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g,R);if(v.w==='all')s=s.replace(/https?:\/\/\S+/g,R).replace(/\b(?:\d[ -]?){13,19}\b/g,R).replace(/\b\d{1,3}(\.\d{1,3}){3}\b/g,R);if(v.w!=='email')s=s.replace(/\+?\d[\d\s().-]{6,}\d/g,m=>(m.match(/\d/g)||[]).length>=7?R:m);return s;}],
 ['PIN code generator','pin-generator','Generate',[N('Digits','d',4,3,12),N('How many','n',10,1,1000),S('Skip easy PINs (1234, 1111, 1212)','w',[['1','Yes'],['0','No']])],(t,v)=>{const dig=()=>{const b=new Uint8Array(1);do crypto.getRandomValues(b);while(b[0]>=250);return b[0]%10;},weak=p=>/^(\d)\1+$/.test(p)||'0123456789012'.includes(p)||'9876543210987'.includes(p)||/^(\d\d)\1+$/.test(p)||/^(19|20)\d\d$/.test(p),out=[];while(out.length<v.n){const p=Array.from({length:v.d},dig).join('');if(+v.w&&weak(p))continue;out.push(p);}return out.join('\n');}]
    ] },
    data: { bySlug: { "svg-optimizer": "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<!-- Generator: Some Editor 1.0 -->\n<svg xmlns=\"http://www.w3.org/2000/svg\" xmlns:inkscape=\"http://www.inkscape.org/namespaces/inkscape\" version=\"1.1\" x=\"0px\" y=\"0px\" width=\"120.000000\" height=\"120.000000\" viewBox=\"0, 0, 120.000000, 120.000000\">\n  <metadata>made with an editor</metadata>\n  <g id=\"layer1\" inkscape:label=\"Layer 1\">\n    <g>\n      <circle id=\"circle12\" cx=\"60.000000\" cy=\"60.000000\" r=\"50.123456\" fill=\"#cb2a35\" />\n      <path id=\"path14\" d=\"M 35.501234,60.004321 L 52.333333,77.666667 L 85.250000,42.750000\" fill=\"none\" stroke=\"#ffffff\" stroke-width=\"10.000000\" />\n    </g>\n  </g>\n</svg>", "prime-checker": "2\n17\n91\n97\n561\n7919", "prime-factors": "360\n97\n1001\n65536", "gcd-lcm": "84\n36\n120", "json-sort-array": "[\n  { \"name\": \"Grace\", \"city\": \"New York\", \"score\": 85 },\n  { \"name\": \"Ada\", \"city\": \"London\", \"score\": 91 },\n  { \"name\": \"Linus\", \"city\": \"Helsinki\", \"score\": 78 },\n  { \"name\": \"Ada\", \"city\": \"London\", \"score\": 91 }\n]", "json-count-by": "[\n  { \"name\": \"Grace\", \"city\": \"New York\", \"score\": 85 },\n  { \"name\": \"Ada\", \"city\": \"London\", \"score\": 91 },\n  { \"name\": \"Linus\", \"city\": \"Helsinki\", \"score\": 78 },\n  { \"name\": \"Ada\", \"city\": \"London\", \"score\": 91 }\n]", "json-unique": "[\n  { \"name\": \"Grace\", \"city\": \"New York\", \"score\": 85 },\n  { \"name\": \"Ada\", \"city\": \"London\", \"score\": 91 },\n  { \"name\": \"Linus\", \"city\": \"Helsinki\", \"score\": 78 },\n  { \"name\": \"Ada\", \"city\": \"London\", \"score\": 91 }\n]", "json-pick-keys": "[\n  { \"name\": \"Grace\", \"city\": \"New York\", \"score\": 85 },\n  { \"name\": \"Ada\", \"city\": \"London\", \"score\": 91 },\n  { \"name\": \"Linus\", \"city\": \"Helsinki\", \"score\": 78 },\n  { \"name\": \"Ada\", \"city\": \"London\", \"score\": 91 }\n]", "json-merge": "{ \"name\": \"Wezzet\", \"tools\": { \"count\": 600 } }\n---\n{ \"tools\": { \"free\": true }, \"site\": \"wezzet.com\" }", "json-unflatten": "{ \"user.name\": \"Ada\", \"user.langs[0]\": \"en\", \"user.langs[1]\": \"fr\", \"plan\": \"free\" }", "weighted-average": "90 2\n80 1\n70 1", "correlation": "1 2.1\n2 3.9\n3 6.2\n4 7.8\n5 10.1", "csv-split-column": "name,score\nAda Lovelace,91\nGrace Hopper,85" }, sample: "name,city,score\nAda,London,91\nLinus,Helsinki,78\nGrace,New York,85\nAda,London,91\nMargaret,Boston,88", samples: { JSON: '{\n  "name": "Wezzet",\n  "free": true,\n  "tools": { "count": 600, "top": ["convert", "pdf", null] },\n  "owner": { "names": ["Ezra", "Noah"], "site": "" }\n}', Numbers: "12\n7\n3.5\n21\n7\n15\n9", Lists: "apple\nbanana\ncherry\ndate\n---\nbanana\ndate\nfig\ngrape" }, tools: [
 ['Remove duplicate CSV rows','csv-remove-duplicates','CSV',[],t=>{const r=parseCSV(t),s=new Set();return toCSV(r.filter(x=>{const k=JSON.stringify(x);if(s.has(k))return false;s.add(k);return true;}),r.delim);}],
 ['Transpose CSV (swap rows and columns)','csv-transpose','CSV',[],t=>{const r=parseCSV(t),n=Math.max(...r.map(x=>x.length));return toCSV(Array.from({length:n},(_,i)=>r.map(x=>x[i]??'')),r.delim);}],
 ['Sort CSV by a column','csv-sort','CSV',[N('Column number','c',3,1,500),S('Order','o',[['asc','Low to high, A to Z'],['desc','High to low, Z to A']]),S('First row','h',[['y','Is a header'],['n','Is data']])],(t,v)=>{const r=parseCSV(t),i=col(r,v.c),head=v.h==='y'?r.slice(0,1):[],body=r.slice(head.length);body.sort((a,b)=>{const x=a[i]??'',y=b[i]??'',nx=parseFloat(x),ny=parseFloat(y),c=!isNaN(nx)&&!isNaN(ny)?nx-ny:x.localeCompare(y,undefined,{numeric:true});return v.o==='asc'?c:-c;});return toCSV([...head,...body],r.delim);}],
 ['Extract CSV columns','csv-extract-columns','CSV',[T('Column numbers','c','1,3')],(t,v)=>{const r=parseCSV(t),cs=v.c.split(/[,\s]+/).filter(Boolean).map(n=>col(r,+n));return toCSV(r.map(x=>cs.map(i=>x[i]??'')),r.delim);}],
 ['Remove CSV columns','csv-remove-columns','CSV',[T('Column numbers','c','2')],(t,v)=>{const r=parseCSV(t),cs=new Set(v.c.split(/[,\s]+/).filter(Boolean).map(n=>col(r,+n)));return toCSV(r.map(x=>x.filter((_,i)=>!cs.has(i))),r.delim);}],
 ['Filter CSV rows','csv-filter-rows','CSV',[T('Keep rows that contain','f','London'),S('Header','h',[['y','Keep the first row'],['n','No header']])],(t,v)=>{const r=parseCSV(t),q=v.f.toLowerCase(),head=v.h==='y'?r.slice(0,1):[];return toCSV([...head,...r.slice(head.length).filter(x=>x.some(c=>c.toLowerCase().includes(q)))],r.delim);}],
 ['Change CSV delimiter','csv-change-delimiter','CSV',[S('New delimiter','d',DELIMS,';')],(t,v)=>toCSV(parseCSV(t),v.d)],
 ['Add row numbers to CSV','csv-add-row-numbers','CSV',[S('Header','h',[['y','First row is a header'],['n','No header']])],(t,v)=>{const r=parseCSV(t);return toCSV(r.map((x,i)=>[v.h==='y'?(i?i:'#'):i+1,...x]),r.delim);}],
 ['Trim spaces in CSV cells','csv-trim-cells','CSV',[],t=>{const r=parseCSV(t);return toCSV(r.map(x=>x.map(c=>c.trim())),r.delim);}],
 ['CSV column summary','csv-summary','CSV',[],t=>{const r=parseCSV(t),h=r[0],body=r.slice(1);return [`Rows: ${body.length} (plus a header row)`,`Columns: ${h.length}`,'',...h.map((name,i)=>{const vals=body.map(x=>x[i]??'').filter(x=>x!==''),n=vals.map(Number).filter(x=>!isNaN(x));return `${i+1}. ${name||'(no name)'}: ${vals.length} values, ${new Set(vals).size} unique`+(n.length===vals.length&&n.length?`, numbers from ${Math.min(...n)} to ${Math.max(...n)}, average ${fmt(mean(n))}`:'');})].join('\n');}],
 ['CSV to plain text table','csv-to-text-table','CSV',[],t=>{const r=parseCSV(t),w=r[0].map((_,i)=>Math.max(...r.map(x=>(x[i]??'').length)));const line=x=>'| '+w.map((n,i)=>(x[i]??'').padEnd(n)).join(' | ')+' |',sep='+-'+w.map(n=>'-'.repeat(n)).join('-+-')+'-+';return [sep,line(r[0]),sep,...r.slice(1).map(line),sep].join('\n');}],
 ['JSON unflatten (dotted keys to nested)','json-unflatten','JSON',[],t=>out(unflatten(J(t)))],
 ['Remove empty values from JSON','json-remove-empty','JSON',[],t=>out(clean(J(t)))],
 ['List every JSON path','json-paths','JSON',[],t=>paths(J(t)).join('\n')],
 ['JSON to query string','json-to-query-string','JSON',[],t=>toQuery(J(t)).join('&')],
 ['Query string to JSON','query-string-to-json','JSON',[],t=>{const o={};new URLSearchParams(t.trim().replace(/^[^?]*\?/,'')).forEach((v,k)=>{o[k]=k in o?[].concat(o[k],v):v;});return out(o);}],
 ['JSON structure summary','json-summary','JSON',[],t=>{const c={objects:0,arrays:0,strings:0,numbers:0,booleans:0,nulls:0};let depth=0;const walk=(v,d)=>{depth=Math.max(depth,d);if(v===null)c.nulls++;else if(Array.isArray(v)){c.arrays++;v.forEach(x=>walk(x,d+1));}else if(typeof v==='object'){c.objects++;Object.values(v).forEach(x=>walk(x,d+1));}else c[typeof v==='string'?'strings':typeof v==='number'?'numbers':'booleans']++;};walk(J(t),0);return Object.entries(c).map(([k,n])=>`${k[0].toUpperCase()+k.slice(1)}: ${n}`).concat(`Deepest nesting: ${depth} levels`).join('\n');}],
 ['JSON keys to camelCase','json-keys-camel-case','JSON',[],t=>{const f=v=>Array.isArray(v)?v.map(f):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k.replace(/[-_\s]+(.)?/g,(_,c)=>c?c.toUpperCase():''),f(x)])):v;return out(f(J(t)));}],
 ['JSON keys to snake_case','json-keys-snake-case','JSON',[],t=>{const f=v=>Array.isArray(v)?v.map(f):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k.replace(/([a-z0-9])([A-Z])/g,'$1_$2').replace(/[-\s]+/g,'_').toLowerCase(),f(x)])):v;return out(f(J(t)));}],
 ['Sum of numbers','sum-numbers','Numbers',[],t=>fmt(sum(nums(t)))],
 ['Average (mean)','average','Numbers',[],t=>fmt(mean(nums(t)))],
 ['Median','median','Numbers',[],t=>fmt(median(nums(t)))],
 ['Mode (most common)','mode','Numbers',[],t=>{const m=new Map();nums(t).forEach(x=>m.set(x,(m.get(x)||0)+1));const top=Math.max(...m.values());if(top===1)return 'No mode: every number appears once.';return [...m].filter(([,n])=>n===top).map(([x])=>fmt(x)).join(', ')+` (appears ${top} times)`;}],
 ['Standard deviation','standard-deviation','Numbers',[S('Type','s',[['s','Sample (n − 1)'],['p','Population (n)']])],(t,v)=>fmt(sd(nums(t),v.s==='s'))],
 ['Variance','variance','Numbers',[S('Type','s',[['s','Sample (n − 1)'],['p','Population (n)']])],(t,v)=>fmt(sd(nums(t),v.s==='s')**2)],
 ['Minimum, maximum and range','min-max-range','Numbers',[],t=>{const a=nums(t),lo=Math.min(...a),hi=Math.max(...a);return `Minimum: ${fmt(lo)}\nMaximum: ${fmt(hi)}\nRange: ${fmt(hi-lo)}`;}],
 ['Number list statistics','number-statistics','Numbers',[],t=>{const a=nums(t),s=[...a].sort((x,y)=>x-y),q=p=>{const i=(s.length-1)*p,lo=Math.floor(i);return s[lo]+(s[Math.ceil(i)]-s[lo])*(i-lo);};return [`Count: ${a.length}`,`Sum: ${fmt(sum(a))}`,`Mean: ${fmt(mean(a))}`,`Median: ${fmt(median(a))}`,`Minimum: ${fmt(s[0])}`,`Maximum: ${fmt(s[s.length-1])}`,`Lower quartile: ${fmt(q(.25))}`,`Upper quartile: ${fmt(q(.75))}`,`Standard deviation (population): ${fmt(sd(a,false))}`].concat(a.length>1?[`Standard deviation (sample): ${fmt(sd(a,true))}`]:[]).join('\n');}],
 ['Sort numbers','sort-numbers','Numbers',[S('Order','o',[['asc','Smallest first'],['desc','Largest first']])],(t,v)=>nums(t).sort((a,b)=>v.o==='asc'?a-b:b-a).map(fmt).join('\n')],
 ['Percent of total','percent-of-total','Numbers',[],t=>{const a=nums(t),s=sum(a);if(!s)throw Error('The numbers add up to zero.');return a.map(x=>`${fmt(x)}\t${(x/s*100).toFixed(2)}%`).join('\n');}],
 ['Running total','running-total','Numbers',[],t=>{let s=0;return nums(t).map(x=>`${fmt(x)}\t${fmt(s+=x)}`).join('\n');}],
 ['Round numbers','round-numbers','Numbers',[N('Decimal places','d',2,0,12)],(t,v)=>nums(t).map(x=>x.toFixed(v.d)).join('\n')],
 ['Z-scores','z-scores','Numbers',[],t=>{const a=nums(t),m=mean(a),s=sd(a,false);if(!s)throw Error('All the numbers are the same.');return a.map(x=>`${fmt(x)}\t${((x-m)/s).toFixed(3)}`).join('\n');}],
 ['Random number list','random-numbers','Numbers',[N('How many','n',10,1,10000),N('From','a',1,-1e9,1e9),N('To','b',100,-1e9,1e9),S('Kind','k',[['i','Whole numbers'],['d','Decimals']])],(t,v)=>{const lo=Math.min(v.a,v.b),hi=Math.max(v.a,v.b);return Array.from({length:v.n},()=>v.k==='i'?Math.ceil(lo)+Math.floor(Math.random()*(Math.floor(hi)-Math.ceil(lo)+1)):fmt(lo+Math.random()*(hi-lo))).join('\n');}],
 ['Items in both lists','list-intersection','Lists',[],t=>{const [a,b]=twoLists(t),s=new Set(b);return uniq(a.filter(x=>s.has(x))).join('\n')||'No items in common.';}],
 ['Items only in the first list','list-difference','Lists',[],t=>{const [a,b]=twoLists(t),s=new Set(b);return uniq(a.filter(x=>!s.has(x))).join('\n')||'Every item is also in the second list.';}],
 ['Merge lists without duplicates','list-merge','Lists',[],t=>{const [a,b]=twoLists(t);return uniq([...a,...b]).join('\n');}],
 ['Compare two lists','list-compare','Lists',[],t=>{const [a,b]=twoLists(t),A=new Set(a),B=new Set(b);return [`In both (${[...A].filter(x=>B.has(x)).length}):`,...[...A].filter(x=>B.has(x)),'',`Only in the first (${[...A].filter(x=>!B.has(x)).length}):`,...[...A].filter(x=>!B.has(x)),'',`Only in the second (${[...B].filter(x=>!A.has(x)).length}):`,...[...B].filter(x=>!A.has(x))].join('\n');}],
 ['Random pick from a list','random-pick','Lists',[N('How many to pick','n',1,1,1000)],(t,v)=>shuffle(lines(t).map(l=>l.trim()).filter(l=>l&&l!=='---')).slice(0,v.n).join('\n')],
 ['Count items in a list','count-list-items','Lists',[],t=>{const a=lines(t).map(l=>l.trim()).filter(l=>l&&l!=='---'),m=new Map();a.forEach(x=>m.set(x,(m.get(x)||0)+1));return [`Items: ${a.length}`,`Unique: ${m.size}`,'',...[...m].sort((x,y)=>y[1]-x[1]).map(([x,n])=>`${n}\t${x}`)].join('\n');}],
 ['JSON sort array by key','json-sort-array','JSON',[T('Key','k','name'),S('Order','o',[['asc','A to Z, low to high'],['desc','Z to A, high to low']])],(t,v)=>{const a=J(t);if(!Array.isArray(a))throw Error('Paste a JSON array of objects.');const g=o=>o&&typeof o==='object'?o[v.k]:o;return out([...a].sort((x,y)=>{const p=g(x),q=g(y),c=typeof p==='number'&&typeof q==='number'?p-q:String(p??'').localeCompare(String(q??''),undefined,{numeric:true});return v.o==='asc'?c:-c;}));}],
 ['JSON pick keys','json-pick-keys','JSON',[T('Keys to keep','k','name, free')],(t,v)=>{const ks=v.k.split(',').map(x=>x.trim()).filter(Boolean),f=o=>o&&typeof o==='object'&&!Array.isArray(o)?Object.fromEntries(ks.filter(k=>k in o).map(k=>[k,o[k]])):o,d=J(t);return out(Array.isArray(d)?d.map(f):f(d));}],
 ['JSON remove keys','json-omit-keys','JSON',[T('Keys to remove','k','owner')],(t,v)=>{const ks=new Set(v.k.split(',').map(x=>x.trim()).filter(Boolean)),f=x=>Array.isArray(x)?x.map(f):x&&typeof x==='object'?Object.fromEntries(Object.entries(x).filter(([k])=>!ks.has(k)).map(([k,y])=>[k,f(y)])):x;return out(f(J(t)));}],
 ['JSON merge two objects','json-merge','JSON',[],t=>{const p=t.split(/^\s*---\s*$/m);if(p.length<2)throw Error('Paste one JSON object, a line with ---, then the second object.');const deep=(a,b)=>{if(a&&b&&typeof a==='object'&&typeof b==='object'&&!Array.isArray(a)&&!Array.isArray(b)){const o={...a};for(const[k,v]of Object.entries(b))o[k]=k in a?deep(a[k],v):v;return o;}return b;};return out(deep(J(p[0]),J(p[1])));}],
 ['JSON group and count by key','json-count-by','JSON',[T('Key','k','city')],(t,v)=>{const a=J(t);if(!Array.isArray(a))throw Error('Paste a JSON array of objects.');const m={};a.forEach(o=>{const k=String(o&&typeof o==='object'?o[v.k]??'(missing)':o);m[k]=(m[k]||0)+1;});return out(Object.fromEntries(Object.entries(m).sort((x,y)=>y[1]-x[1])));}],
 ['JSON array remove duplicates','json-unique','JSON',[],t=>{const a=J(t);if(!Array.isArray(a))throw Error('Paste a JSON array.');const s=new Set();return out(a.filter(x=>{const k=JSON.stringify(x);if(s.has(k))return false;s.add(k);return true;}));}],
 ['CSV to JSON lines (NDJSON)','csv-to-ndjson','CSV',[],t=>{const r=parseCSV(t),h=r[0];return r.slice(1).map(x=>JSON.stringify(Object.fromEntries(h.map((k,i)=>[k,x[i]??''])))).join('\n');}],
 ['Split a CSV column','csv-split-column','CSV',[N('Column number','c',1,1,500),T('Split at','d',' ')],(t,v)=>{const r=parseCSV(t),i=col(r,v.c);if(!v.d)throw Error('Type what to split at.');const n=Math.max(...r.map(x=>(x[i]??'').split(v.d).length));return toCSV(r.map(x=>{const p=(x[i]??'').split(v.d);return [...x.slice(0,i),...Array.from({length:n},(_,k)=>p[k]??''),...x.slice(i+1)];}),r.delim);}],
 ['Merge CSV columns','csv-merge-columns','CSV',[T('Column numbers','c','1,2'),T('Join with','j',' ')],(t,v)=>{const r=parseCSV(t),cs=v.c.split(/[,\s]+/).filter(Boolean).map(n=>col(r,+n));const first=Math.min(...cs);return toCSV(r.map(x=>{const merged=cs.map(i=>x[i]??'').join(v.j);const rest=x.filter((_,i)=>!cs.includes(i));rest.splice(first,0,merged);return rest;}),r.delim);}],
 ['Geometric mean','geometric-mean','Numbers',[],t=>{const a=nums(t);if(a.some(x=>x<=0))throw Error('The geometric mean needs positive numbers.');return fmt(Math.exp(a.reduce((s,x)=>s+Math.log(x),0)/a.length));}],
 ['Harmonic mean','harmonic-mean','Numbers',[],t=>{const a=nums(t);if(a.some(x=>x<=0))throw Error('The harmonic mean needs positive numbers.');return fmt(a.length/a.reduce((s,x)=>s+1/x,0));}],
 ['Product of numbers','product','Numbers',[],t=>fmt(nums(t).reduce((p,x)=>p*x,1))],
 ['Percentile','percentile','Numbers',[N('Percentile (0–100)','p',90,0,100)],(t,v)=>{const s=nums(t).sort((x,y)=>x-y),i=(s.length-1)*v.p/100,lo=Math.floor(i);return fmt(s[lo]+(s[Math.ceil(i)]-s[lo])*(i-lo));}],
 ['Moving average','moving-average','Numbers',[N('Window size','w',3,1,1000)],(t,v)=>{const a=nums(t);if(v.w>a.length)throw Error('The window is bigger than the list.');return a.map((x,i)=>i+1<v.w?`${fmt(x)}\t`:`${fmt(x)}\t${fmt(mean(a.slice(i+1-v.w,i+1)))}`).join('\n');}],
 ['Differences between numbers','differences','Numbers',[S('Show','s',[['abs','Difference'],['pct','Percent change']])],(t,v)=>{const a=nums(t);return a.slice(1).map((x,i)=>v.s==='abs'?fmt(x-a[i]):a[i]?((x-a[i])/Math.abs(a[i])*100).toFixed(2)+'%':'n/a').join('\n');}],
 ['Scale numbers to 0–1','normalize-numbers','Numbers',[],t=>{const a=nums(t),lo=Math.min(...a),hi=Math.max(...a);if(hi===lo)throw Error('All the numbers are the same.');return a.map(x=>fmt((x-lo)/(hi-lo))).join('\n');}],
 ['Weighted average (value and weight pairs)','weighted-average','Numbers',[],t=>{const p=lines(t).map(l=>(l.match(/-?\d*\.?\d+/g)||[]).map(Number)).filter(x=>x.length>=2);if(!p.length)throw Error('Put a value and its weight on each line, like: 90 2');const w=p.reduce((s,x)=>s+x[1],0);if(!w)throw Error('The weights add up to zero.');return fmt(p.reduce((s,x)=>s+x[0]*x[1],0)/w);}],
 ['Correlation and trend line (x y pairs)','correlation','Numbers',[],t=>{const p=lines(t).map(l=>(l.match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi)||[]).map(Number)).filter(x=>x.length>=2);if(p.length<3)throw Error('Put an x and a y value on each line (at least 3 lines), like: 1 2.5');const n=p.length,mx=mean(p.map(x=>x[0])),my=mean(p.map(x=>x[1]));let sxy=0,sxx=0,syy=0;p.forEach(([x,y])=>{sxy+=(x-mx)*(y-my);sxx+=(x-mx)**2;syy+=(y-my)**2;});if(!sxx||!syy)throw Error('x or y never changes.');const m=sxy/sxx,b=my-m*mx,r=sxy/Math.sqrt(sxx*syy);return `Pairs: ${n}\nCorrelation (r): ${r.toFixed(4)}\nR²: ${(r*r).toFixed(4)}\nTrend line: y = ${fmt(m)}x ${b<0?'−':'+'} ${fmt(Math.abs(b))}`;}],
 ['Number sequence','number-sequence','Numbers',[N('Start','a',1,-1e9,1e9),N('End','b',10,-1e9,1e9),N('Step','s',1,-1e9,1e9)],(t,v)=>{if(!v.s)throw Error('Step cannot be zero.');const n=Math.floor((v.b-v.a)/v.s)+1;if(n<1)throw Error('That step never reaches the end.');if(n>100000)throw Error('That would be more than 100,000 numbers.');return Array.from({length:n},(_,i)=>fmt(v.a+i*v.s)).join('\n');}],
 ['Items only in the second list','list-difference-second','Lists',[],t=>{const [a,b]=twoLists(t),s=new Set(a);return uniq(b.filter(x=>!s.has(x))).join('\n')||'Every item is also in the first list.';}],
 ['Split a list into groups','list-chunk','Lists',[N('Items per group','n',3,1,10000)],(t,v)=>{const a=lines(t).map(l=>l.trim()).filter(l=>l&&l!=='---'),g=[];for(let i=0;i<a.length;i+=v.n)g.push(`Group ${g.length+1}\n`+a.slice(i,i+v.n).join('\n'));return g.join('\n\n');}],
 ['Make random teams','random-teams','Lists',[N('Number of teams','n',2,1,1000)],(t,v)=>{const a=shuffle(lines(t).map(l=>l.trim()).filter(l=>l&&l!=='---')),g=Array.from({length:v.n},()=>[]);a.forEach((x,i)=>g[i%v.n].push(x));return g.map((m,i)=>`Team ${i+1}\n`+m.join('\n')).join('\n\n');}],
 ['Prime number checker','prime-checker','Numbers',[],t=>{const a=nums(t);if(!a.length)throw Error('Type some whole numbers.');return a.map(n=>{if(!Number.isInteger(n)||n<2)return `${n}: not prime (primes are whole numbers above 1)`;if(n>9e15)return `${n}: too big to check here`;for(let d=2;d*d<=n;d++)if(n%d===0)return `${n}: not prime, divisible by ${d} (${d} × ${n/d})`;return `${n}: prime`;}).join('\n');}],
 ['Prime factorization','prime-factors','Numbers',[],t=>{const a=nums(t);if(!a.length)throw Error('Type some whole numbers.');const sup=n=>String(n).replace(/\d/g,d=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[d]);return a.map(n0=>{if(!Number.isInteger(n0)||n0<2)return `${n0}: use a whole number above 1`;if(n0>9e15)return `${n0}: too big to factor here`;let n=n0;const f=[];for(let d=2;d*d<=n;d++){let k=0;while(n%d===0){n/=d;k++;}if(k)f.push(k>1?d+sup(k):String(d));}if(n>1)f.push(String(n));return `${n0} = ${f.join(' × ')}`;}).join('\n');}],
 ['GCD and LCM of a list','gcd-lcm','Numbers',[],t=>{const a=nums(t).map(x=>Math.round(Math.abs(x))).filter(Boolean);if(a.length<2)throw Error('Type two or more whole numbers.');const g=(x,y)=>y?g(y,x%y):x,G=a.reduce(g),L=a.reduce((x,y)=>x/g(x,y)*y);return `Numbers: ${a.join(', ')}\nGreatest common divisor (GCD): ${G}\nLeast common multiple (LCM): ${Number.isSafeInteger(L)?L:L.toExponential(6)}`;}],
 ['SVG optimizer and minifier','svg-optimizer','Developer',[N('Decimal places','p',2,0,6),S('IDs','id',[['used','Keep only ones in use'],['all','Keep all'],['none','Remove all']]),S('Titles and descriptions','meta',[['keep','Keep (better for screen readers)'],['remove','Remove']]),S('Output','f',[['min','Minified SVG'],['pretty','One tag per line'],['report','Just show the savings']])],(t,v)=>svgo(t,v)],
    ] }
  };

  const root = $("tt"), set = SETS[root.dataset.set], TOOLS = set.tools;
  const list = $("tt-list"), opts = $("tt-opts"), inp = $("tt-in"), res = $("tt-out"), err = $("tt-err");
  let cur = 0, vals = {}, lastSample = "";
  const sampleFor = (g, slug) => (set.bySlug && set.bySlug[slug]) || (set.samples && set.samples[g]) || set.sample;
  [...new Set(TOOLS.map((t) => t[2]))].forEach((g) => {
    const h = document.createElement("h3"); h.textContent = g; list.append(h);
    TOOLS.forEach(([name, , tg], i) => {
      if (tg !== g) return;
      const b = document.createElement("button"); b.type = "button"; b.className = "fx-chip"; b.textContent = name; b.dataset.i = i;
      b.addEventListener("click", () => pick(i, true)); list.append(b);
    });
  });
  function pick(i, push) {
    cur = i; const [name, slug, g, ctl] = TOOLS[i];
    list.querySelectorAll(".fx-chip").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.i === i)));
    $("tt-name").textContent = name; vals = {}; opts.replaceChildren();
    ctl.forEach((c) => {
      vals[c.key] = c.def; const l = document.createElement("label"); l.textContent = c.label; let el;
      if (c.type === "select") { el = document.createElement("select"); c.options.forEach(([v, t]) => el.add(new Option(t, v))); }
      else { el = document.createElement("input"); el.type = c.type; if (c.type === "number") { el.min = c.min; el.max = c.max; } }
      el.value = c.def; el.addEventListener("input", () => { vals[c.key] = c.type === "number" ? Number(el.value) : el.value; run(); });
      l.append(el); opts.append(l);
    });
    if (!inp.value || inp.value === lastSample) { lastSample = inp.value = sampleFor(g, slug); }
    if (push) history.replaceState(null, "", location.pathname + "?t=" + slug);
    run();
  }
  function run() {
    try { res.value = TOOLS[cur][4](inp.value, vals); err.hidden = true; }
    catch (e) { res.value = ""; err.textContent = e.message; err.hidden = false; }
    $("tt-count").textContent = res.value ? `${[...res.value].length.toLocaleString()} characters · ${res.value.split("\n").length.toLocaleString()} lines` : "";
  }
  inp.addEventListener("input", run);
  $("tt-copy").addEventListener("click", async () => { try { await navigator.clipboard.writeText(res.value); } catch (e) { res.select(); document.execCommand("copy"); } const b = $("tt-copy"), t = b.textContent; b.textContent = "Copied"; setTimeout(() => (b.textContent = t), 1200); });
  $("tt-use").addEventListener("click", () => { inp.value = res.value; lastSample = ""; run(); });
  $("tt-clear").addEventListener("click", () => { inp.value = ""; lastSample = ""; run(); inp.focus(); });
  $("tt-save").addEventListener("click", () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([res.value], { type: "text/plain" })); a.download = TOOLS[cur][1] + (/^csv/.test(TOOLS[cur][1]) ? ".csv" : /^json|to-json/.test(TOOLS[cur][1]) ? ".json" : ".txt"); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); });
  // Open a text file into the input
  const file = $("tt-file"); $("tt-open").addEventListener("click", () => file.click());
  file.addEventListener("change", async () => { const f = file.files[0]; if (f) { inp.value = await f.text(); lastSample = ""; run(); } file.value = ""; });
  const want = TOOLS.findIndex((t) => t[1] === new URLSearchParams(location.search).get("t"));
  pick(want >= 0 ? want : 0, false);
})();
