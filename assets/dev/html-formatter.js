/* HTML beautifier and minifier. Inline elements stay in the flow of text; pre, textarea, script and style keep their content. */
(() => {
  const VOID = new Set("area base br col embed hr img input link meta param source track wbr".split(" "));
  const INLINE = new Set("a abbr b bdi bdo br cite code data dfn em i kbd mark q s samp small span strong sub sup time u var img wbr button label select option output meter progress".split(" "));
  const RAW = new Set(["script", "style", "pre", "textarea"]);
  function tokens(s) {
    const t = [], re = /<!--[\s\S]*?-->|<!doctype[^>]*>|<\/?([a-zA-Z][\w:-]*)(?:\s(?:[^>"']|"[^"]*"|'[^']*')*)?\/?>|[^<]+|</gyi;
    let m;
    re.lastIndex = 0;
    while (re.lastIndex < s.length && (m = re.exec(s))) {
      const v = m[0];
      if (v.startsWith("<!--")) t.push({ k: "comment", v });
      else if (/^<!doctype/i.test(v)) t.push({ k: "doctype", v });
      else if (m[1]) {
        const name = m[1].toLowerCase(), close = v[1] === "/";
        t.push({ k: close ? "close" : "open", name, v, self: !close && (VOID.has(name) || /\/>$/.test(v)) });
        if (!close && RAW.has(name)) {
          const end = s.toLowerCase().indexOf("</" + name, re.lastIndex);
          const stop = end < 0 ? s.length : end;
          t.push({ k: "raw", name, v: s.slice(re.lastIndex, stop) });
          re.lastIndex = stop;
        }
      } else t.push({ k: "text", v });
    }
    return t;
  }
  function beautify(src, unit) {
    const out = []; let ind = 0, line = "";
    const flush = () => { const l = line.trim(); if (l) out.push(unit.repeat(ind) + l); line = ""; };
    const t = tokens(src);
    for (let i = 0; i < t.length; i++) {
      const x = t[i];
      if (x.k === "text") { line += x.v.replace(/\s+/g, " "); continue; }
      if (x.k === "comment" || x.k === "doctype") { flush(); out.push(unit.repeat(ind) + x.v.trim()); continue; }
      if (x.k === "raw") {
        if (x.name === "pre" || x.name === "textarea") { line += x.v; continue; }
        const lines = x.v.replace(/^\s*\n|\s+$/g, "").split("\n");
        const lead = Math.min(...lines.filter((l) => l.trim()).map((l) => l.match(/^\s*/)[0].length));
        if (lines.some((l) => l.trim())) lines.forEach((l) => out.push(l.trim() ? unit.repeat(ind) + l.slice(isFinite(lead) ? lead : 0).trimEnd() : ""));
        continue;
      }
      const inl = INLINE.has(x.name) || x.name === "pre" || x.name === "textarea";
      if (inl && x.name !== "pre") { line += x.v; continue; }
      if (x.name === "pre") { if (x.k === "open") { flush(); line = x.v; } else { line += x.v; out.push(unit.repeat(ind) + line); line = ""; } continue; }
      if (x.k === "open") {
        flush();
        // Short elements holding only text stay on one line: <title>Home</title>
        if (!x.self && t[i + 1] && t[i + 2] && t[i + 1].k === "text" && t[i + 2].k === "close" && t[i + 2].name === x.name && t[i + 1].v.trim().length < 80 && !t[i + 1].v.includes("\n")) {
          out.push(unit.repeat(ind) + x.v + t[i + 1].v.trim() + t[i + 2].v); i += 2; continue;
        }
        if (!x.self && t[i + 1] && t[i + 1].k === "close" && t[i + 1].name === x.name) { out.push(unit.repeat(ind) + x.v + t[i + 1].v); i++; continue; }
        out.push(unit.repeat(ind) + x.v);
        if (!x.self) ind++;
      } else { flush(); ind = Math.max(0, ind - 1); out.push(unit.repeat(ind) + x.v); }
    }
    flush();
    return out.join("\n").replace(/\n{3,}/g, "\n\n") + "\n";
  }
  function minify(src, o) {
    const t = tokens(src), out = [];
    for (let i = 0; i < t.length; i++) {
      const x = t[i];
      if (x.k === "comment") { if (o.comments || /^<!--\[if/.test(x.v)) out.push(x.v); continue; }
      if (x.k === "raw") { out.push(x.name === "pre" || x.name === "textarea" ? x.v : x.v.trim()); continue; }
      if (x.k === "text") {
        let v = x.v.replace(/\s+/g, " ");
        const p = t[i - 1], n = t[i + 1];
        const blockish = (y) => !y || y.k === "doctype" || y.k === "comment" || ((y.k === "open" || y.k === "close") && !INLINE.has(y.name));
        if (!v.trim()) { if (blockish(p) || blockish(n)) continue; v = " "; }
        else { if (blockish(p)) v = v.replace(/^ /, ""); if (blockish(n)) v = v.replace(/ $/, ""); }
        out.push(v); continue;
      }
      out.push(x.k === "open" || x.k === "close" ? x.v.replace(/\s+/g, " ").replace(/\s+(\/?>)$/, "$1") : x.v);
    }
    return out.join("");
  }
  DV.io((src, mode, o) => {
    if (mode === "minify") { const r = minify(src, o); return { text: r, status: `${src.length.toLocaleString()} \u2192 ${r.length.toLocaleString()} characters (${Math.round((1 - r.length / src.length) * 100)}% smaller)` }; }
    const r = beautify(src, o.indent === "tab" ? "\t" : " ".repeat(+o.indent || 2));
    return { text: r, status: `${r.split("\n").length - 1} lines` };
  }, {
    file: (m) => (m === "minify" ? "page.min.html" : "page.html"),
    sample: '<!doctype html><html><head><meta charset="utf-8"><title>Demo</title><style>body{font:16px system-ui}.card{padding:1rem}</style></head><body><!-- main card --><div class="card"><h1>Hello</h1><p>This is <b>bold</b> and <a href="/docs">a link</a>.</p><ul><li>One</li><li>Two</li></ul><img src="a.png" alt=""><pre>  keep   this\n    spacing</pre></div><script>document.querySelector("h1").onclick=()=>alert("hi")</script></body></html>',
  });
})();
