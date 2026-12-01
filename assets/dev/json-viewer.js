/* JSON viewer: collapsible tree, search, and click a key to copy its path. */
(() => {
  const { $, el } = DV;
  const inp = $("#in"), tree = $("#tree"), q = $("#q");
  const isId = (k) => /^[A-Za-z_$][\w$]*$/.test(k);
  const pathOf = (base, k, arr) => (arr ? `${base}[${k}]` : isId(k) ? `${base}.${k}` : `${base}[${JSON.stringify(k)}]`);
  const typeOf = (v) => (v === null ? "null" : Array.isArray(v) ? "array" : typeof v);
  let count = 0;
  function node(key, v, p, arr, depth) {
    count++;
    const t = typeOf(v);
    const keyEl = key == null ? null : el("span", { class: "k", title: "Click to copy path " + p, "data-copy": p, text: arr ? key : JSON.stringify(key) });
    if (t === "object" || t === "array") {
      const entries = t === "array" ? v.map((x, i) => [i, x]) : Object.entries(v);
      const det = el("details", depth < 2 || entries.length < 8 && depth < 4 ? { open: true } : {});
      det.append(el("summary", {}, keyEl, keyEl ? ": " : "", el("span", { class: "soft", text: t === "array" ? `[${entries.length}]` : `{${entries.length}}` })));
      const ul = el("ul");
      // Large arrays: render the first 500 children, then a button for more.
      const render = (from) => {
        const stop = Math.min(entries.length, from + 500);
        for (let i = from; i < stop; i++) ul.append(el("li", {}, node(entries[i][0], entries[i][1], pathOf(p, entries[i][0], t === "array"), t === "array", depth + 1)));
        if (stop < entries.length) { const more = el("li", {}, el("button", { class: "btn btn-quiet", type: "button", text: `Show ${Math.min(500, entries.length - stop)} more of ${entries.length - stop}` })); more.firstChild.onclick = () => { more.remove(); render(stop); }; ul.append(more); }
      };
      render(0);
      det.append(ul);
      return det;
    }
    const cls = { string: "s", number: "n", boolean: "b", null: "z" }[t];
    return el("div", { class: "leaf" }, keyEl, keyEl ? ": " : "", el("span", { class: cls + " dv-copy", title: "Click to copy value", "data-copy": t === "string" ? v : JSON.stringify(v), text: JSON.stringify(v) }));
  }
  function draw() {
    tree.textContent = "";
    if (!inp.value.trim()) { DV.status(""); return; }
    let data;
    try { data = JSON.parse(inp.value); } catch (e) { DV.status("Not valid JSON: " + e.message, "bad"); return; }
    count = 0;
    const ul = el("ul");
    ul.append(el("li", {}, node(null, data, "$", false, 0)));
    tree.append(ul);
    DV.status(`Valid JSON \u00B7 ${count.toLocaleString()} values \u00B7 ${DV.bytes(new Blob([inp.value]).size)} \u00B7 click a key to copy its path`, "good");
    filter();
  }
  function filter() {
    const s = q.value.trim().toLowerCase();
    tree.querySelectorAll(".dv-hit").forEach((x) => x.classList.remove("dv-hit"));
    if (!s) return;
    let n = 0;
    tree.querySelectorAll(".k, .leaf > span:last-child").forEach((x) => {
      if (x.textContent.toLowerCase().includes(s)) {
        n++; x.classList.add("dv-hit"); x.style.outline = "2px solid var(--accent)"; x.style.borderRadius = "4px";
        for (let d = x.closest("details"); d; d = d.parentElement.closest("details")) d.open = true;
      } else x.style.outline = "";
    });
    DV.status(`${n} match${n === 1 ? "" : "es"} for \u201C${q.value.trim()}\u201D`);
  }
  inp.addEventListener("input", DV.debounce(draw, 200));
  q.addEventListener("input", DV.debounce(() => { tree.querySelectorAll("[style]").forEach((x) => (x.style.outline = "")); filter(); }, 150));
  $("#expand").onclick = () => tree.querySelectorAll("details").forEach((d) => (d.open = true));
  $("#collapse").onclick = () => tree.querySelectorAll("details").forEach((d, i) => (d.open = i === 0));
  $("#sample").onclick = () => { inp.value = JSON.stringify({ id: 42, name: "Ada Lovelace", active: true, roles: ["admin", "editor"], address: { city: "London", postcode: "W1", geo: { lat: 51.51, lng: -0.13 } }, orders: [{ id: "A-100", total: 19.99, items: 2 }, { id: "A-101", total: 5, items: 1, note: null }] }, null, 2); draw(); };
  $("#file").onchange = async (e) => { const f = e.target.files[0]; if (f) { inp.value = await f.text(); draw(); } };
  $("#fmt").onclick = () => { try { inp.value = JSON.stringify(JSON.parse(inp.value), null, 2); } catch (e) {} };
  if (!inp.value) $("#sample").click(); else draw();
})();
