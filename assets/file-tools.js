/* Wezzet file tools: batch rename, file type detector, file compare, folder and size reports, and password encryption.
   Files are read in your browser and never uploaded. Each tool is [name, slug, group, controls, run(files, values) → {text, file}]. */
(() => {
  const $ = (id) => document.getElementById(id);
  const T = (label, key, def = "") => ({ label, key, type: "text", def });
  const N = (label, key, def, min = 0, max = 1e9) => ({ label, key, type: "number", def, min, max });
  const S = (label, key, options, def) => ({ label, key, type: "select", options, def: def ?? options[0][0] });
  const P = (label, key) => ({ label, key, type: "password", def: "" });
  const size = (b) => b < 1024 ? b + " B" : b < 1048576 ? (b / 1024).toFixed(1) + " KB" : b < 1073741824 ? (b / 1048576).toFixed(2) + " MB" : (b / 1073741824).toFixed(2) + " GB";
  const need = (f, n = 1) => { if (f.length < n) throw Error(n === 1 ? "Choose a file first." : `Choose ${n} files for this tool.`); };
  const hexOf = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  const sha = async (f, alg = "SHA-256") => hexOf(await crypto.subtle.digest(alg, await f.arrayBuffer()));
  const MAGIC = [
    ["89504E47", "PNG image", "png"], ["FFD8FF", "JPEG image", "jpg"], ["47494638", "GIF image", "gif"], ["52494646????????57454250", "WebP image", "webp"], ["424D", "BMP image", "bmp"],
    ["49492A00", "TIFF image", "tif"], ["4D4D002A", "TIFF image", "tif"], ["00000100", "Windows icon", "ico"], ["????????66747970686569", "HEIC image", "heic"], ["????????6674797061766966", "AVIF image", "avif"],
    ["25504446", "PDF document", "pdf"], ["504B0304", "ZIP archive (also DOCX, XLSX, PPTX, EPUB, JAR, APK)", "zip"], ["526172211A07", "RAR archive", "rar"], ["377ABCAF271C", "7-Zip archive", "7z"],
    ["1F8B", "Gzip archive", "gz"], ["425A68", "Bzip2 archive", "bz2"], ["FD377A585A00", "XZ archive", "xz"], ["7573746172", "TAR archive (at byte 257)", "tar"],
    ["494433", "MP3 audio (ID3 tag)", "mp3"], ["FFFB", "MP3 audio", "mp3"], ["FFF3", "MP3 audio", "mp3"], ["52494646????????57415645", "WAV audio", "wav"], ["664C6143", "FLAC audio", "flac"], ["4F676753", "Ogg audio or video", "ogg"],
    ["????????667479704D3441", "M4A audio", "m4a"], ["????????66747970", "MP4 / MOV video (ISO media)", "mp4"], ["1A45DFA3", "WebM or MKV video", "webm"], ["52494646????????41564920", "AVI video", "avi"],
    ["D0CF11E0A1B11AE1", "Old Microsoft Office file (DOC, XLS, PPT, MSI)", "doc"], ["7B5C727466", "Rich Text Format", "rtf"], ["4D5A", "Windows program (EXE or DLL)", "exe"], ["7F454C46", "Linux program (ELF)", "elf"],
    ["CAFEBABE", "Java class or macOS universal binary", "class"], ["CFFAEDFE", "macOS program (Mach-O)", "macho"], ["0061736D", "WebAssembly module", "wasm"], ["53514C69746520666F726D6174203300", "SQLite database", "sqlite"],
    ["774F4646", "WOFF font", "woff"], ["774F4632", "WOFF2 font", "woff2"], ["00010000", "TrueType font", "ttf"], ["4F54544F", "OpenType font", "otf"], ["3C3F786D6C", "XML document", "xml"], ["3C737667", "SVG image", "svg"], ["EFBBBF", "Text with a UTF-8 byte order mark", "txt"],
  ];
  const match = (bytes, sig, at = 0) => { for (let i = 0; i < sig.length / 2; i++) { const h = sig.substr(i * 2, 2); if (h !== "??" && bytes[at + i] !== parseInt(h, 16)) return false; } return true; };
  // AES-GCM with a key from PBKDF2. File layout: "WZENC1" | salt(16) | iv(12) | ciphertext.
  const MAGIC_ENC = new TextEncoder().encode("WZENC1");
  async function key(pw, salt) { if (!pw) throw Error("Type a password."); const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveKey"]); return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: 310000, hash: "SHA-256" }, k, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]); }

  const TOOLS = [
 ['Batch rename files','batch-rename','Organize',[T('New name pattern','p','photo-{n}'),N('Start numbering at','s',1,0),N('Number digits','d',3,1,8),S('Case','c',[['keep','Keep'],['lower','lowercase'],['upper','UPPERCASE']]),T('Find (optional)','f',''),T('Replace with','r','')],async(f,v)=>{need(f);const used=new Set(),names=f.map((x,i)=>{const m=x.name.match(/^(.*?)(\.[^.]*)?$/),base=m[1],ext=m[2]||'';let n=v.p.replace(/\{n\}/g,String(v.s+i).padStart(v.d,'0')).replace(/\{name\}/g,base).replace(/\{ext\}/g,ext.slice(1)).replace(/\{date\}/g,new Date(x.lastModified).toISOString().slice(0,10));if(v.f)n=n.split(v.f).join(v.r);if(v.c==='lower')n=n.toLowerCase();if(v.c==='upper')n=n.toUpperCase();n=n.replace(/[\\/:*?"<>|]/g,'-')||'file';let full=n+ext,k=2;while(used.has(full.toLowerCase()))full=`${n}-${k++}${ext}`;used.add(full.toLowerCase());return full;});const z={};for(let i=0;i<f.length;i++)z[names[i]]=new Uint8Array(await f[i].arrayBuffer());return {text:f.map((x,i)=>`${x.name}  →  ${names[i]}`).join('\n'),file:new Blob([window.fflate.zipSync(z,{level:0})],{type:'application/zip'}),name:'renamed-files.zip'};}],
 ['File type detector','file-type-detector','Inspect',[],async(f)=>{need(f);const out=[];for(const x of f){const b=new Uint8Array(await x.slice(0,300).arrayBuffer());let hit=MAGIC.find(([s])=>s==='7573746172'?match(b,s,257):match(b,s));if(!hit&&b.length&&[...b.slice(0,256)].every(c=>c===9||c===10||c===13||(c>=32&&c<127)||c>=128))hit=['','Plain text','txt'];const ext=(x.name.match(/\.([^.]+)$/)||[])[1]?.toLowerCase()||'(none)';out.push([`${x.name}`,`Detected: ${hit?hit[1]:'Unknown type'}`,`Extension: .${ext}${hit&&hit[2]!==ext&&!(hit[2]==='zip'&&/docx|xlsx|pptx|epub|jar|apk|odt/.test(ext))&&!(hit[2]==='jpg'&&ext==='jpeg')&&!(hit[2]==='mp4'&&/mov|m4v|3gp/.test(ext))&&!(hit[2]==='tif'&&ext==='tiff')?'  ⚠ does not match the content':''}`,`Browser says: ${x.type||'unknown'}`,`First bytes: ${hexOf(b.slice(0,16)).replace(/(..)/g,'$1 ').trim().toUpperCase()}`,`Size: ${size(x.size)}`].join('\n'));}return {text:out.join('\n\n')+'\n\nThe type is read from the file\'s first bytes (its "magic number"), so a renamed file is still recognized.'};}],
 ['Compare two files','file-compare','Inspect',[],async(f)=>{need(f,2);const [a,b]=f,[A,B]=await Promise.all([a.arrayBuffer(),b.arrayBuffer()]).then(r=>r.map(x=>new Uint8Array(x)));let first=-1;const n=Math.min(A.length,B.length);for(let i=0;i<n;i++)if(A[i]!==B[i]){first=i;break;}if(first<0&&A.length!==B.length)first=n;let diff=0;for(let i=0;i<n;i++)if(A[i]!==B[i])diff++;const [ha,hb]=await Promise.all([sha(a),sha(b)]);return {text:[first<0?'✓ The files are identical, byte for byte.':'✗ The files are different.',``,`${a.name}: ${size(a.size)}\nSHA-256 ${ha}`,`${b.name}: ${size(b.size)}\nSHA-256 ${hb}`,first<0?'':`\nFirst difference at byte ${first.toLocaleString()} (0x${first.toString(16)}).\n${diff.toLocaleString()} of the first ${n.toLocaleString()} bytes differ${A.length!==B.length?`, and the sizes differ by ${size(Math.abs(A.length-B.length))}`:''}.`].join('\n')};}],
 ['Folder and file size report','folder-inspector','Inspect',[N('Show the largest','n',20,1,1000)],(f,v)=>{need(f);const tot=f.reduce((s,x)=>s+x.size,0),by={};f.forEach(x=>{const e=((x.name.match(/\.([^.]+)$/)||[])[1]||'(none)').toLowerCase();(by[e]=by[e]||[0,0]);by[e][0]++;by[e][1]+=x.size;});const dirs=new Set(f.map(x=>(x.webkitRelativePath||'').split('/').slice(0,-1).join('/')).filter(Boolean));return {text:[`${f.length.toLocaleString()} files · ${size(tot)} in total${dirs.size?` · ${dirs.size} folders`:''}`,`Average file: ${size(Math.round(tot/f.length))}`,``,`By type:`,...Object.entries(by).sort((a,b)=>b[1][1]-a[1][1]).map(([e,[n,s]])=>`  .${e.padEnd(8)} ${String(n).padStart(6)} files  ${size(s).padStart(10)}  ${(s/tot*100).toFixed(1).padStart(5)}%`),``,`Largest files:`,...[...f].sort((a,b)=>b.size-a.size).slice(0,v.n).map(x=>`  ${size(x.size).padStart(10)}  ${x.webkitRelativePath||x.name}`),``,`Newest: ${[...f].sort((a,b)=>b.lastModified-a.lastModified)[0].name} (${new Date(Math.max(...f.map(x=>x.lastModified))).toLocaleString()})`].join('\n')};}],
 ['Encrypt a file with a password','encrypt-file','Protect',[P('Password','p'),P('Type it again','q')],async(f,v)=>{need(f);if(v.p!==v.q)throw Error('The two passwords are not the same.');if(v.p.length<8)throw Error('Use a password of at least 8 characters.');const x=f[0],salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),name=new TextEncoder().encode(x.name),body=new Uint8Array(2+name.length+x.size);body[0]=name.length>>8;body[1]=name.length&255;body.set(name,2);body.set(new Uint8Array(await x.arrayBuffer()),2+name.length);const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},await key(v.p,salt),body);return {text:`Encrypted ${x.name} with AES-256-GCM.\nKeep the password safe: without it the file cannot be opened, by you or by us.\nDecrypt it later with the Decrypt a file tool on this page.`,file:new Blob([MAGIC_ENC,salt,iv,ct]),name:x.name+'.wzenc'};}],
 ['Decrypt a file','decrypt-file','Protect',[P('Password','p')],async(f,v)=>{need(f);const b=new Uint8Array(await f[0].arrayBuffer());if(!MAGIC_ENC.every((c,i)=>b[i]===c))throw Error('This is not a file encrypted with Wezzet (.wzenc).');let pt;try{pt=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(22,34)},await key(v.p,b.slice(6,22)),b.slice(34)));}catch(e){throw Error('Wrong password, or the file was changed.');}const n=(pt[0]<<8)|pt[1],name=new TextDecoder().decode(pt.slice(2,2+n));return {text:`Decrypted: ${name} (${size(pt.length-2-n)})`,file:new Blob([pt.slice(2+n)]),name};}]
  ];

  const list = $("ft-list"), opts = $("ft-opts"), out = $("ft-out"), msg = $("msg"), input = $("files"), dir = $("folder");
  let cur = 0, vals = {}, files = [], url = null, group = "";
  TOOLS.forEach(([name, , g], i) => {
    if (g !== group) { group = g; const h = document.createElement("h3"); h.textContent = g; list.append(h); }
    const b = document.createElement("button"); b.type = "button"; b.className = "fx-chip"; b.textContent = name; b.dataset.i = i;
    b.addEventListener("click", () => pickTool(i, true)); list.append(b);
  });
  function pickTool(i, push) {
    cur = i; const [name, slug, , ctl] = TOOLS[i];
    list.querySelectorAll(".fx-chip").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.i === i)));
    $("ft-name").textContent = name; vals = {}; opts.replaceChildren(); out.replaceChildren(); msg.hidden = true;
    ctl.forEach((c) => {
      vals[c.key] = c.def; const l = document.createElement("label"); l.textContent = c.label; let el;
      if (c.type === "select") { el = document.createElement("select"); c.options.forEach(([v, t]) => el.add(new Option(t, v))); }
      else { el = document.createElement("input"); el.type = c.type; if (c.type === "number") { el.min = c.min; el.max = c.max; } if (c.type === "password") el.autocomplete = "new-password"; }
      el.value = c.def; el.addEventListener("input", () => { vals[c.key] = c.type === "number" ? Number(el.value) : el.value; });
      l.append(el); opts.append(l);
    });
    $("ft-run").textContent = /rename/.test(slug) ? "Rename and download ZIP" : /encrypt/.test(slug) ? "Encrypt" : /decrypt/.test(slug) ? "Decrypt" : "Check";
    if (push) history.replaceState(null, "", location.pathname + "?t=" + slug);
  }
  function show() {
    $("ft-empty").hidden = files.length > 0;
    const shown = files.slice(0, 50);
    $("ft-files").replaceChildren(...shown.map((f, i) => { const li = document.createElement("li"); li.textContent = `${i + 1}. ${f.webkitRelativePath || f.name} · ${size(f.size)} `; const x = document.createElement("button"); x.type = "button"; x.className = "linkish"; x.textContent = "remove"; x.onclick = () => { files.splice(i, 1); show(); }; li.append(x); return li; }), ...(files.length > 50 ? [Object.assign(document.createElement("li"), { textContent: `…and ${files.length - 50} more` })] : []));
  }
  $("ft-run").addEventListener("click", async () => {
    const b = $("ft-run"); msg.hidden = true; b.disabled = true; out.replaceChildren();
    try {
      const r = await TOOLS[cur][4](files, vals);
      if (url) URL.revokeObjectURL(url); url = null;
      if (r.file) { url = URL.createObjectURL(r.file); const a = document.createElement("a"); a.className = "btn"; a.href = url; a.download = r.name; a.textContent = `Download ${r.name} (${size(r.file.size)})`; const d = document.createElement("div"); d.className = "fx-actions"; d.append(a); out.append(d); }
      if (r.text) { const p = document.createElement("pre"); p.className = "pt-info"; p.textContent = r.text; out.append(p); }
    } catch (e) { msg.textContent = e.message; msg.hidden = false; }
    b.disabled = false;
  });
  $("choose").addEventListener("click", () => input.click());
  $("choose-folder").addEventListener("click", () => dir.click());
  input.addEventListener("change", () => { files.push(...input.files); input.value = ""; show(); });
  dir.addEventListener("change", () => { files.push(...dir.files); dir.value = ""; show(); });
  $("ft-clear").addEventListener("click", () => { files = []; show(); });
  const drop = $("drop");
  ["dragenter", "dragover"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add("dragging"); }));
  ["dragleave", "drop"].forEach((t) => drop.addEventListener(t, () => drop.classList.remove("dragging")));
  drop.addEventListener("drop", (e) => { e.preventDefault(); files.push(...e.dataTransfer.files); show(); });
  $("ft-sample").addEventListener("click", () => {
    files.push(new File(["Hello from Wezzet.\n"], "notes.txt", { type: "text/plain", lastModified: Date.now() - 864e5 }), new File(["Hello from Wezzet!\n"], "notes-copy.txt", { type: "text/plain" }), new File([new Uint8Array([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 13])], "renamed-picture.jpg", { type: "image/jpeg" }));
    show();
  });
  const want = TOOLS.findIndex((t) => t[1] === new URLSearchParams(location.search).get("t"));
  pickTool(want >= 0 ? want : 0, false); show();
})();
