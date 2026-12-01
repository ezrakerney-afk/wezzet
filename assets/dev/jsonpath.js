/* JSONPath tester. A small, safe evaluator: no eval, filters are parsed. */
(() => {
  const { $ } = DV;
  // ---- path parser ----
  function parsePath(p) {
    p = p.trim();
    if (!p.startsWith("$")) throw new Error("A JSONPath starts with $");
    let i = 1; const steps = [];
    const ident = () => { const m = /^[A-Za-z_$\u00A0-\uFFFF][\w$\u00A0-\uFFFF-]*/.exec(p.slice(i)); if (!m) throw new Error("Expected a name at position " + i); i += m[0].length; return m[0]; };
    while (i < p.length) {
      if (p.startsWith("..", i)) {
        i += 2;
        if (p[i] === "*") { i++; steps.push({ t: "desc", sel: { t: "wild" } }); }
        else if (p[i] === "[") steps.push({ t: "desc", sel: bracket() });
        else steps.push({ t: "desc", sel: { t: "names", v: [ident()] } });
      } else if (p[i] === ".") {
        i++;
        if (p[i] === "*") { i++; steps.push({ t: "child", sel: { t: "wild" } }); }
        else steps.push({ t: "child", sel: { t: "names", v: [ident()] } });
      } else if (p[i] === "[") steps.push({ t: "child", sel: bracket() });
      else if (/\s/.test(p[i])) i++;
      else throw new Error(`Unexpected \u201C${p[i]}\u201D at position ${i}`);
    }
    return steps;
    function bracket() {
      i++;
      while (p[i] === " ") i++;
      if (p[i] === "*") { i++; close(); return { t: "wild" }; }
      if (p[i] === "?") {
        i++; while (p[i] === " ") i++;
        let depth = 0, start = i, q = null;
        for (; i < p.length; i++) {
          const c = p[i];
          if (q) { if (c === "\\") i++; else if (c === q) q = null; continue; }
          if (c === "'" || c === '"') q = c; else if (c === "(") depth++; else if (c === ")") depth--; else if (c === "]" && depth <= 0) break;
        }
        const expr = p.slice(start, i).trim().replace(/^\((.*)\)$/s, "$1");
        close();
        return { t: "filter", fn: parseExpr(expr) };
      }
      const items = [];
      while (true) {
        while (p[i] === " ") i++;
        if (p[i] === "'" || p[i] === '"') { const q = p[i++]; let s = ""; while (i < p.length && p[i] !== q) { if (p[i] === "\\") i++; s += p[i++]; } i++; items.push({ name: s }); }
        else {
          const m = /^(-?\d*)\s*(?::\s*(-?\d*)\s*(?::\s*(-?\d*))?)?/.exec(p.slice(i));
          if (!m || !m[0]) throw new Error("Expected an index, slice or 'name' at position " + i);
          i += m[0].length;
          if (m[0].includes(":")) items.push({ slice: [m[1] === "" ? null : +m[1], m[2] === "" || m[2] == null ? null : +m[2], m[3] === "" || m[3] == null ? 1 : +m[3]] });
          else items.push({ idx: +m[1] });
        }
        while (p[i] === " ") i++;
        if (p[i] === ",") { i++; continue; }
        close(); break;
      }
      return { t: "list", v: items };
    }
    function close() { while (p[i] === " ") i++; if (p[i] !== "]") throw new Error("Missing ] at position " + i); i++; }
  }
  // ---- filter expressions: @.a.b, @['x'], literals, == != < <= > >= =~, && || !, () ----
  function parseExpr(src) {
    const toks = []; const re = /\s*(?:(@(?:\.[A-Za-z_$][\w$]*|\[\s*(?:'[^']*'|"[^"]*"|\d+)\s*\])*|\$(?:\.[A-Za-z_$][\w$]*|\[\s*(?:'[^']*'|"[^"]*"|\d+)\s*\])*)|('(?:\\.|[^'])*'|"(?:\\.|[^"])*")|(-?\d+(?:\.\d+)?(?:e[+-]?\d+)?)|(true|false|null)\b|(\/(?:\\.|[^/])+\/[a-z]*)|(==|!=|<=|>=|=~|&&|\|\||[<>!()]))/gy;
    let m, k = 0;
    while (k < src.length) { re.lastIndex = k; m = re.exec(src); if (!m) { if (!src.slice(k).trim()) break; throw new Error("Can't read the filter near \u201C" + src.slice(k, k + 10) + "\u201D"); } k = re.lastIndex; toks.push(m[1] ? { t: "path", v: m[1] } : m[2] ? { t: "lit", v: m[2][0] === "'" ? m[2].slice(1, -1).replace(/\\'/g, "'") : JSON.parse(m[2]) } : m[3] ? { t: "lit", v: +m[3] } : m[4] ? { t: "lit", v: JSON.parse(m[4]) } : m[5] ? { t: "re", v: m[5] } : { t: "op", v: m[6] }); }
    let pos = 0;
    const peek = () => toks[pos], eat = (v) => (toks[pos] && toks[pos].v === v ? (pos++, true) : false);
    const or = () => { let l = and(); while (eat("||")) { const a = l, b = and(); l = (c) => a(c) || b(c); } return l; };
    const and = () => { let l = not(); while (eat("&&")) { const a = l, b = not(); l = (c) => a(c) && b(c); } return l; };
    const not = () => { if (eat("!")) { const a = not(); return (c) => !a(c); } return cmp(); };
    const cmp = () => {
      const l = prim(); const t = peek();
      if (t && t.t === "op" && ["==", "!=", "<", "<=", ">", ">=", "=~"].includes(t.v)) {
        pos++;
        if (t.v === "=~") { const r = toks[pos++]; if (!r || r.t !== "re") throw new Error("=~ needs a /regex/"); const mm = /^\/(.*)\/([a-z]*)$/s.exec(r.v); const rx = new RegExp(mm[1], mm[2]); return (c) => { const v = l(c); return typeof v === "string" && rx.test(v); }; }
        const r = prim(), op = t.v;
        return (c) => { const a = l(c), b = r(c); switch (op) { case "==": return a === b; case "!=": return a !== b; case "<": return a < b; case "<=": return a <= b; case ">": return a > b; default: return a >= b; } };
      }
      return (c) => { const v = l(c); return v !== undefined && v !== false && v !== null; };
    };
    const prim = () => {
      const t = toks[pos++];
      if (!t) throw new Error("The filter ends too early");
      if (t.v === "(" && t.t === "op") { const e = or(); if (!eat(")")) throw new Error("Missing ) in filter"); return e; }
      if (t.t === "lit") return () => t.v;
      if (t.t === "path") {
        const parts = [...t.v.slice(1).matchAll(/\.([A-Za-z_$][\w$]*)|\[\s*(?:'([^']*)'|"([^"]*)"|(\d+))\s*\]/g)].map((x) => x[1] ?? x[2] ?? x[3] ?? +x[4]);
        const fromRoot = t.v[0] === "$";
        return (c) => parts.reduce((o, k) => (o != null && typeof o === "object" ? o[k] : undefined), fromRoot ? c.root : c.node);
      }
      throw new Error("Unexpected \u201C" + t.v + "\u201D in filter");
    };
    const fn = or();
    if (pos < toks.length) throw new Error("Unexpected \u201C" + toks[pos].v + "\u201D in filter");
    return fn;
  }
  // ---- evaluation ----
  const isObj = (v) => v !== null && typeof v === "object";
  function children(node, path, sel, root) {
    const out = [];
    const push = (k, arr) => out.push([node[k], arr ? `${path}[${k}]` : /^[A-Za-z_$][\w$]*$/.test(k) ? `${path}.${k}` : `${path}['${String(k).replace(/'/g, "\\'")}']`]);
    if (!isObj(node)) return out;
    const arr = Array.isArray(node);
    if (sel.t === "wild") (arr ? node.map((_, i) => i) : Object.keys(node)).forEach((k) => push(k, arr));
    else if (sel.t === "names") sel.v.forEach((k) => { if (!arr && Object.prototype.hasOwnProperty.call(node, k)) push(k, false); });
    else if (sel.t === "filter") (arr ? node.map((_, i) => i) : Object.keys(node)).forEach((k) => { let ok = false; try { ok = sel.fn({ node: node[k], root }); } catch (e) {} if (ok) push(k, arr); });
    else for (const it of sel.v) {
      if (it.name != null) { if (!arr && Object.prototype.hasOwnProperty.call(node, it.name)) push(it.name, false); }
      else if (it.idx != null) { if (arr) { const k = it.idx < 0 ? node.length + it.idx : it.idx; if (k >= 0 && k < node.length) push(k, true); } }
      else if (arr) {
        const n = node.length; let [a, b, s] = it.slice; s = s || 1;
        const norm = (x, d) => (x == null ? d : x < 0 ? Math.max(0, n + x) : Math.min(n, x));
        if (s > 0) for (let k = norm(a, 0); k < norm(b, n); k += s) push(k, true);
        else for (let k = a == null ? n - 1 : norm(a, n - 1); k > (b == null ? -1 : norm(b, -1)); k += s) push(k, true);
      }
    }
    return out;
  }
  function evaluate(data, steps) {
    let cur = [[data, "$"]];
    for (const st of steps) {
      const next = [];
      for (const [node, path] of cur) {
        if (st.t === "child") next.push(...children(node, path, st.sel, data));
        else {
          const walk = (n, p) => { next.push(...children(n, p, st.sel, data)); if (isObj(n)) (Array.isArray(n) ? n.map((_, i) => [n[i], `${p}[${i}]`]) : Object.keys(n).map((k) => [n[k], /^[A-Za-z_$][\w$]*$/.test(k) ? `${p}.${k}` : `${p}['${k}']`])).forEach(([c, cp]) => walk(c, cp)); };
          walk(node, path);
        }
      }
      cur = next;
    }
    return cur;
  }
  const inp = $("#in"), path = $("#path"), out = $("#out");
  function run() {
    let data;
    out.value = "";
    if (!inp.value.trim()) return DV.status("");
    try { data = JSON.parse(inp.value); } catch (e) { return DV.status("Not valid JSON: " + e.message, "bad"); }
    try {
      const res = evaluate(data, parsePath(path.value || "$"));
      const showPaths = DV.radio("mode") === "paths";
      out.value = JSON.stringify(showPaths ? res.map((r) => r[1]) : res.map((r) => r[0]), null, 2);
      DV.status(`${res.length} match${res.length === 1 ? "" : "es"}`, res.length ? "good" : "");
    } catch (e) { DV.status(e.message, "bad"); }
  }
  const later = DV.debounce(run, 120);
  inp.addEventListener("input", later); path.addEventListener("input", later);
  document.querySelectorAll('input[name="mode"]').forEach((r) => r.addEventListener("change", run));
  document.querySelectorAll("[data-ex]").forEach((b) => b.addEventListener("click", () => { path.value = b.dataset.ex; run(); }));
  $("#copy").onclick = () => DV.copy(out.value, $("#copy"));
  $("#file").onchange = async (e) => { const f = e.target.files[0]; if (f) { inp.value = await f.text(); run(); } };
  if (DV.param("path")) path.value = DV.param("path");
  if (!inp.value) inp.value = JSON.stringify({ store: { book: [{ category: "reference", author: "Nigel Rees", title: "Sayings of the Century", price: 8.95 }, { category: "fiction", author: "Evelyn Waugh", title: "Sword of Honour", price: 12.99 }, { category: "fiction", author: "Herman Melville", title: "Moby Dick", isbn: "0-553-21311-3", price: 8.99 }, { category: "fiction", author: "J. R. R. Tolkien", title: "The Lord of the Rings", isbn: "0-395-19395-8", price: 22.99 }], bicycle: { color: "red", price: 19.95 } }, expensive: 10 }, null, 2);
  run();
})();
