/* XML formatter, minifier and validator. Validation uses the browser's own XML parser. */
(() => {
  const RE = /(<!--[\s\S]*?-->)|(<!\[CDATA\[[\s\S]*?\]\]>)|(<\?[\s\S]*?\?>)|(<!DOCTYPE(?:[^[>]|\[[\s\S]*?\])*>)|(<\/[^>]+>)|(<[^>]+?\/>)|(<[^>]+>)|([^<]+)/gy;
  const tokens = (s) => { const t = []; let m; RE.lastIndex = 0; while (RE.lastIndex < s.length && (m = RE.exec(s))) { const k = m[1] ? "comment" : m[2] ? "cdata" : m[3] ? "pi" : m[4] ? "doctype" : m[5] ? "close" : m[6] ? "empty" : m[7] ? "open" : "text"; t.push({ k, v: m[0] }); } return t; };
  function check(src) {
    const doc = new DOMParser().parseFromString(src, "application/xml");
    const err = doc.getElementsByTagName("parsererror")[0];
    if (!err) return { doc };
    const msg = (err.textContent || "").replace(/\s+/g, " ").replace(/^.*?error[^:]*:\s*/i, "").replace(/Below is a rendering.*$/i, "").trim();
    return { error: msg || "The XML is not well-formed." };
  }
  function pretty(src, unit) {
    const t = tokens(src).filter((x) => !(x.k === "text" && !x.v.trim()));
    let out = [], ind = 0;
    for (let i = 0; i < t.length; i++) {
      const x = t[i];
      if (x.k === "close") { ind = Math.max(0, ind - 1); out.push(unit.repeat(ind) + x.v); continue; }
      if (x.k === "open" && t[i + 1] && t[i + 2] && (t[i + 1].k === "text" || t[i + 1].k === "cdata") && t[i + 2].k === "close") {
        out.push(unit.repeat(ind) + x.v + (t[i + 1].k === "text" ? t[i + 1].v.trim() : t[i + 1].v) + t[i + 2].v); i += 2; continue;
      }
      if (x.k === "open" && t[i + 1] && t[i + 1].k === "close") { out.push(unit.repeat(ind) + x.v + t[i + 1].v); i++; continue; }
      out.push(unit.repeat(ind) + (x.k === "text" ? x.v.trim() : x.v));
      if (x.k === "open") ind++;
    }
    return out.join("\n") + "\n";
  }
  const minify = (src, keepComments) => tokens(src).filter((x) => !(x.k === "text" && !x.v.trim()) && (keepComments || x.k !== "comment")).map((x) => (x.k === "text" ? x.v.trim() : x.v)).join("");
  DV.io((src, mode, o) => {
    const c = check(src);
    if (c.error) throw new Error("Not well-formed: " + c.error);
    const n = c.doc.getElementsByTagName("*").length;
    const ok = `Well-formed XML, ${n.toLocaleString()} element${n === 1 ? "" : "s"}, root <${c.doc.documentElement.nodeName}>`;
    if (mode === "minify") { const r = minify(src, o.comments); return { text: r, status: `${ok}. ${src.length.toLocaleString()} \u2192 ${r.length.toLocaleString()} characters`, kind: "good" }; }
    return { text: pretty(src, o.indent === "tab" ? "\t" : " ".repeat(+o.indent || 2)), status: ok, kind: "good" };
  }, {
    file: (m) => (m === "minify" ? "data.min.xml" : "data.xml"),
    sample: '<?xml version="1.0" encoding="UTF-8"?><catalog><book id="bk101"><author>Gambardella, Matthew</author><title>XML Developer\'s Guide</title><price currency="USD">44.95</price><tags><tag>xml</tag><tag>reference</tag></tags></book><book id="bk102"><author>Ralls, Kim</author><title>Midnight Rain</title><price currency="USD">5.95</price><!-- out of print --><tags/></book></catalog>',
  });
})();
