/* JSON diff: compares two documents by structure, so key order and formatting don't matter. */
(() => {
  const { $, el } = DV;
  const a = $("#a"), b = $("#b"), res = $("#res");
  const isObj = (v) => v !== null && typeof v === "object";
  const key = (p, k, arr) => (arr ? `${p}[${k}]` : /^[A-Za-z_$][\w$]*$/.test(k) ? `${p}.${k}` : `${p}[${JSON.stringify(k)}]`);
  const show = (v) => { const s = JSON.stringify(v); return s.length > 120 ? s.slice(0, 117) + "\u2026" : s; };
  function diff(x, y, p, out, o) {
    if (o.loose && !isObj(x) && !isObj(y) && x != y === false && String(x) === String(y)) return;
    if (Array.isArray(x) && Array.isArray(y)) {
      if (o.anyOrder) {
        const ys = y.map((v) => JSON.stringify(v)), used = new Set();
        x.forEach((v, i) => { const j = ys.findIndex((s, k) => !used.has(k) && s === JSON.stringify(v)); if (j >= 0) used.add(j); else out.push(["del", key(p, i, true), v]); });
        y.forEach((v, j) => { if (!used.has(j)) out.push(["add", key(p, j, true), v]); });
        return;
      }
      const n = Math.max(x.length, y.length);
      for (let i = 0; i < n; i++) {
        if (i >= x.length) out.push(["add", key(p, i, true), y[i]]);
        else if (i >= y.length) out.push(["del", key(p, i, true), x[i]]);
        else diff(x[i], y[i], key(p, i, true), out, o);
      }
      return;
    }
    if (isObj(x) && isObj(y) && !Array.isArray(x) && !Array.isArray(y)) {
      for (const k of Object.keys(x)) { if (!(k in y)) out.push(["del", key(p, k), x[k]]); else diff(x[k], y[k], key(p, k), out, o); }
      for (const k of Object.keys(y)) if (!(k in x)) out.push(["add", key(p, k), y[k]]);
      return;
    }
    if (JSON.stringify(x) !== JSON.stringify(y)) out.push(["chg", p, x, y]);
  }
  function run() {
    res.textContent = "";
    if (!a.value.trim() || !b.value.trim()) return DV.status("Paste JSON on both sides to compare.");
    let x, y;
    try { x = JSON.parse(a.value); } catch (e) { return DV.status("Left side is not valid JSON: " + e.message, "bad"); }
    try { y = JSON.parse(b.value); } catch (e) { return DV.status("Right side is not valid JSON: " + e.message, "bad"); }
    const out = []; diff(x, y, "$", out, DV.opts());
    if (!out.length) return DV.status("No differences. The two documents are equal (key order ignored).", "good");
    const c = { add: 0, del: 0, chg: 0 }; out.forEach((d) => c[d[0]]++);
    DV.status(`${out.length} difference${out.length === 1 ? "" : "s"}: ${c.add} added, ${c.del} removed, ${c.chg} changed`);
    for (const [t, p, v, w] of out.slice(0, 2000)) {
      res.append(el("div", { class: t }, el("b", { class: "dv-copy", "data-copy": p, title: "Click to copy path", text: (t === "add" ? "+ " : t === "del" ? "\u2212 " : "~ ") + p }), "  ", t === "chg" ? `${show(v)} \u2192 ${show(w)}` : show(v)));
    }
    if (out.length > 2000) res.append(el("div", { text: `\u2026and ${out.length - 2000} more` }));
  }
  const later = DV.debounce(run, 200);
  [a, b].forEach((t) => t.addEventListener("input", later));
  document.querySelectorAll("[data-opt]").forEach((x) => x.addEventListener("change", run));
  $("#swap").onclick = () => { [a.value, b.value] = [b.value, a.value]; run(); };
  $("#sample").onclick = () => {
    a.value = JSON.stringify({ id: 7, name: "Ada", roles: ["admin", "dev"], plan: { tier: "pro", seats: 5 }, active: true }, null, 2);
    b.value = JSON.stringify({ active: false, name: "Ada L.", id: 7, roles: ["admin", "dev", "ops"], plan: { seats: 8, tier: "pro" }, region: "eu" }, null, 2);
    run();
  };
  $("#copy").onclick = () => DV.copy([...res.children].map((d) => d.textContent).join("\n"), $("#copy"));
  if (!a.value && !b.value) $("#sample").click(); else run();
})();
