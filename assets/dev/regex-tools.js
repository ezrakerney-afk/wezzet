/* Regex escape, and regex extract/split (data-tool picks one). */
(() => {
  const { $ } = DV;
  const tool = $("#app").dataset.tool;
  if (tool === "escape") {
    DV.io((src, mode) => {
      if (mode === "unescape") return src.replace(/\\([\\^$.*+?()[\]{}|/\-])/g, "$1");
      const body = src.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&").replace(/-/g, "\\x2d");
      const lines = body.split("\n");
      if (mode === "js") return lines.map((l) => "/" + l.replace(/\//g, "\\/") + "/").join("\n");
      if (mode === "string") return lines.map((l) => JSON.stringify(l)).join("\n");
      return body.replace(/\\x2d/g, "\\-");
    }, { sample: "price: $9.99 (USD) [sale] *today* a+b=c? path/to/file", swap: true });
    return;
  }
  // extract / split
  const run = () => {
    const out = $("#out"); out.value = "";
    const pat = $("#re").value, fl = $("#fl").value.replace(/[^dgimsuvy]/g, "");
    if (!pat) return DV.status("");
    let re;
    try { re = new RegExp(pat, fl.includes("g") ? fl : fl + "g"); } catch (e) { return DV.status(e.message, "bad"); }
    const text = $("#in").value, mode = DV.radio("mode"), o = DV.opts();
    let items = [];
    if (mode === "split") items = text.split(new RegExp(pat, fl.replace("g", "")));
    else {
      for (const m of text.matchAll(re)) {
        if (m[0] === "" && re.lastIndex === m.index) { /* matchAll advances itself */ }
        if (mode === "groups") items.push(m.length > 1 ? m.slice(1).map((g) => g ?? "").join(o.sep === "tab" ? "\t" : o.sep === "comma" ? "," : " | ") : m[0]);
        else if (mode === "named") items.push(JSON.stringify(m.groups || {}));
        else items.push(m[0]);
        if (items.length >= 100000) break;
      }
    }
    const total = items.length;
    if (o.trim) items = items.map((x) => x.trim());
    if (o.empty) items = items.filter((x) => x !== "");
    if (o.unique) items = [...new Set(items)];
    if (o.sort) items.sort(new Intl.Collator(undefined, { numeric: true }).compare);
    out.value = mode === "named" ? "[\n  " + items.join(",\n  ") + "\n]" : items.join("\n");
    DV.status(`${total.toLocaleString()} ${mode === "split" ? "pieces" : "matches"}${items.length !== total ? `, ${items.length.toLocaleString()} after filters` : ""}`, total ? "good" : "");
  };
  $("#app").addEventListener("input", DV.debounce(run, 150));
  $("#app").addEventListener("change", run);
  document.querySelectorAll("[data-ex]").forEach((b) => b.addEventListener("click", () => { $("#re").value = b.dataset.ex; $("#fl").value = b.dataset.fl || "g"; run(); }));
  $("#copy").onclick = () => DV.copy($("#out").value, $("#copy"));
  $("#dl").onclick = () => DV.download($("#out").value, "matches.txt");
  $("#file").onchange = async (e) => { const f = e.target.files[0]; if (f) { $("#in").value = await f.text(); run(); } };
  if (!$("#in").value) $("#in").value = "Contact ada@example.com or grace@navy.mil.\nOrders: #1042 shipped 2026-11-30, #1043 pending, #1050 shipped 2026-12-01.\nSee https://wezzet.com/regex and https://wezzet.com/developer for more.";
  run();
})();
