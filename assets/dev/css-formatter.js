/* CSS beautifier and minifier. Strings, comments and url() are kept intact. */
(() => {
  function parts(src) { // split into strings/comments/other so we never touch the inside of a string
    const out = [], re = /("(?:\\.|[^"\\])*"?|'(?:\\.|[^'\\])*'?)|(\/\*[\s\S]*?(?:\*\/|$))|(url\(\s*[^)'"]*\))|([^"'/u]+|[\s\S])/gy;
    let m; re.lastIndex = 0;
    while (re.lastIndex < src.length && (m = re.exec(src))) out.push({ k: m[1] ? "str" : m[2] ? "com" : m[3] ? "url" : "code", v: m[0] });
    return out;
  }
  function beautify(src, unit, o) {
    let out = "", buf = "", ind = 0, paren = 0;
    const line = (s) => { out += unit.repeat(ind) + s + "\n"; };
    const decl = () => {
      let d = buf.trim().replace(/\s+/g, " "); buf = "";
      if (!d) return;
      if (ind > 0 && !d.startsWith("@")) d = d.replace(/\s*:\s*/, ": ").replace(/\s*!\s*important/i, " !important");
      line(d + ";");
    };
    for (const p of parts(src)) {
      if (p.k !== "code") { if (p.k === "com") { if (o.comments !== false) { if (buf.trim()) buf += p.v; else line(p.v.trim()); } } else buf += p.v; continue; }
      for (const ch of p.v) {
        if (ch === "(") paren++;
        if (ch === ")") paren = Math.max(0, paren - 1);
        if (paren) { buf += ch; continue; }
        if (ch === "{") {
          const sel = buf.trim().replace(/\s+/g, " "); buf = "";
          const list = sel.startsWith("@") ? [sel] : sel.split(/\s*,\s*/);
          list.forEach((s, i) => { out += unit.repeat(ind) + s + (i < list.length - 1 ? ",\n" : " {\n"); });
          ind++;
        } else if (ch === "}") { decl(); ind = Math.max(0, ind - 1); line("}"); if (!ind) out += "\n"; }
        else if (ch === ";") decl();
        else buf += ch;
      }
    }
    if (buf.trim()) line(buf.trim());
    return out.replace(/\n{3,}/g, "\n\n").trim() + "\n";
  }
  function minify(src) {
    let out = "";
    for (const p of parts(src)) {
      if (p.k === "com") { if (/^\/\*!/.test(p.v)) out += p.v; continue; }
      if (p.k !== "code") { out += p.v; continue; }
      out += p.v.replace(/\s+/g, " ").replace(/\s*([{}:;,>~+])\s*/g, "$1").replace(/\(\s+/g, "(").replace(/\s+\)/g, ")");
    }
    // Keep a space in selectors like "a :hover" vs "a:hover" is impossible to know; restore spaces around + and - inside calc().
    return out.replace(/calc\(([^)]*)\)/g, (m, x) => "calc(" + x.replace(/([^\s(])([+-])(?=[\d.(a-z])/gi, "$1 $2 ").replace(/\s{2,}/g, " ") + ")").replace(/;}/g, "}").trim();
  }
  DV.io((src, mode, o) => {
    if (mode === "minify") { const r = minify(src); return { text: r, status: `${src.length.toLocaleString()} \u2192 ${r.length.toLocaleString()} characters (${Math.max(0, Math.round((1 - r.length / src.length) * 100))}% smaller)` }; }
    const r = beautify(src, o.indent === "tab" ? "\t" : " ".repeat(+o.indent || 2), o);
    const rules = (r.match(/\{\n/g) || []).length;
    return { text: r, status: `${rules} rule${rules === 1 ? "" : "s"}, ${r.split("\n").length - 1} lines` };
  }, {
    file: (m) => (m === "minify" ? "style.min.css" : "style.css"),
    sample: '/* buttons */\n.btn,.btn-primary{display:inline-flex;padding:.5rem 1rem;border-radius:8px;background:url("img/bg.png") no-repeat;color:#fff!important}.btn:hover{background:#9a262d}@media (max-width:600px){.btn{width:calc(100% - 2rem);font:600 14px/1.4 "Inter",sans-serif}}',
  });
})();
