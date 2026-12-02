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

  const SETS = {
    text: { sample: "Hello from Wezzet! Email us at hello@example.com or visit https://wezzet.com.\nhello from wezzet\n\n   Café crème costs $4.50 today 😀   \nFollow @wezzet and use #freetools. Call +1 (555) 010-7788, server 192.168.0.1\nHello from Wezzet! Email us at hello@example.com or visit https://wezzet.com.", tools: [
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
 ['Count lines, words and characters','text-stats','Count',[],t=>{const w=t.trim()?t.trim().split(/\s+/).length:0;return [`Characters: ${[...t].length}`,`Characters without spaces: ${[...t.replace(/\s/g,'')].length}`,`Words: ${w}`,`Lines: ${lines(t).length}`,`Non-empty lines: ${lines(t).filter(l=>l.trim()).length}`,`Sentences: ${(t.match(/[^.!?]+[.!?]+/g)||[]).length}`,`Paragraphs: ${t.split(/\n\s*\n/).filter(p=>p.trim()).length}`,`Reading time: about ${Math.max(1,Math.round(w/230))} min`,`Speaking time: about ${Math.max(1,Math.round(w/140))} min`].join('\n');}]
    ] },
    data: { sample: "name,city,score\nAda,London,91\nLinus,Helsinki,78\nGrace,New York,85\nAda,London,91\nMargaret,Boston,88", samples: { JSON: '{\n  "name": "Wezzet",\n  "free": true,\n  "tools": { "count": 600, "top": ["convert", "pdf", null] },\n  "owner": { "names": ["Ezra", "Noah"], "site": "" }\n}', Numbers: "12\n7\n3.5\n21\n7\n15\n9", Lists: "apple\nbanana\ncherry\ndate\n---\nbanana\ndate\nfig\ngrape" }, tools: [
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
 ['Count items in a list','count-list-items','Lists',[],t=>{const a=lines(t).map(l=>l.trim()).filter(l=>l&&l!=='---'),m=new Map();a.forEach(x=>m.set(x,(m.get(x)||0)+1));return [`Items: ${a.length}`,`Unique: ${m.size}`,'',...[...m].sort((x,y)=>y[1]-x[1]).map(([x,n])=>`${n}\t${x}`)].join('\n');}]
    ] }
  };

  const root = $("tt"), set = SETS[root.dataset.set], TOOLS = set.tools;
  const list = $("tt-list"), opts = $("tt-opts"), inp = $("tt-in"), res = $("tt-out"), err = $("tt-err");
  let cur = 0, vals = {}, lastSample = "";
  const sampleFor = (g) => (set.samples && set.samples[g]) || set.sample;
  let group = "";
  TOOLS.forEach(([name, , g], i) => {
    if (g !== group) { group = g; const h = document.createElement("h3"); h.textContent = g; list.append(h); }
    const b = document.createElement("button"); b.type = "button"; b.className = "fx-chip"; b.textContent = name; b.dataset.i = i;
    b.addEventListener("click", () => pick(i, true)); list.append(b);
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
    if (!inp.value || inp.value === lastSample) { lastSample = inp.value = sampleFor(g); }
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
