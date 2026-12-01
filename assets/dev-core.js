/* Wezzet developer tools: shared helpers. Every tool runs in the browser; nothing is sent anywhere unless the tool says so. */
(() => {
  const d = document;
  const $ = (s, r = d) => r.querySelector(s), $$ = (s, r = d) => [...r.querySelectorAll(s)];
  const DV = (window.DV = { $, $$ });
  DV.esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  DV.el = (tag, attrs = {}, ...kids) => {
    const e = d.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === "class") e.className = v; else if (k === "text") e.textContent = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? "" : v);
    }
    for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : String(k));
    return e;
  };
  let toastEl;
  DV.toast = (t) => { if (toastEl) toastEl.remove(); toastEl = DV.el("div", { class: "wz-toast", role: "status", text: t }); d.body.append(toastEl); setTimeout(() => toastEl && toastEl.remove(), 1600); };
  DV.copy = async (text, btn) => {
    try { await navigator.clipboard.writeText(text); }
    catch (e) { const t = DV.el("textarea"); t.value = text; d.body.append(t); t.select(); d.execCommand("copy"); t.remove(); }
    if (btn) { const l = btn.textContent; btn.textContent = "Copied"; setTimeout(() => (btn.textContent = l), 1100); } else DV.toast("Copied");
  };
  DV.download = (data, name, type = "text/plain") => {
    const blob = data instanceof Blob ? data : new Blob([data], { type: type + ";charset=utf-8" });
    const a = DV.el("a", { href: URL.createObjectURL(blob), download: name }); d.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  DV.debounce = (fn, ms = 150) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  DV.param = (k) => new URLSearchParams(location.search).get(k);
  DV.status = (text, kind = "") => { const s = $("#st"); if (s) { s.textContent = text || ""; s.className = "dv-st" + (kind ? " " + kind : ""); } };
  DV.radio = (name) => { const r = $(`input[name="${name}"]:checked`); return r ? r.value : ""; };
  DV.opts = () => {
    const o = {};
    $$("[data-opt]").forEach((x) => { o[x.dataset.opt] = x.type === "checkbox" ? x.checked : x.type === "radio" ? (x.checked ? x.value : o[x.dataset.opt]) : x.value; });
    return o;
  };
  DV.bytes = (n) => (n < 1024 ? n + " B" : n < 1048576 ? (n / 1024).toFixed(1) + " KB" : (n / 1048576).toFixed(2) + " MB");
  DV.rand = (n) => { const a = new Uint32Array(n); crypto.getRandomValues(a); return a; };
  // Unbiased random index below max.
  DV.randInt = (max) => { const lim = Math.floor(0x100000000 / max) * max; const a = new Uint32Array(1); do crypto.getRandomValues(a); while (a[0] >= lim); return a[0] % max; };
  // Click on a .dv-copy or a card value copies it.
  d.addEventListener("click", (e) => {
    const c = e.target.closest(".dv-copy, .dv-card b, [data-copy]");
    if (!c || getSelection().toString()) return;
    const t = c.dataset.copy != null ? c.dataset.copy : c.textContent;
    if (t) DV.copy(t);
  });

  /* Standard input \u2192 output tool.
     fn(input, mode, opts) returns a string, or {text, status, kind}, and may throw for errors. */
  DV.io = (fn, cfg = {}) => {
    const inp = $("#in"), out = $("#out");
    const pm = DV.param("mode");
    if (pm) { const r = $(`input[name="mode"][value="${CSS.escape(pm)}"]`); if (r) r.checked = true; }
    const run = () => {
      const mode = DV.radio("mode");
      if (!inp.value.trim() && !cfg.allowEmpty) { out.value = ""; DV.status(cfg.empty || ""); return; }
      try {
        const r = fn(inp.value, mode, DV.opts());
        const res = typeof r === "string" ? { text: r } : r || { text: "" };
        out.value = res.text;
        DV.status(res.status != null ? res.status : res.text ? `${res.text.length.toLocaleString()} characters` : "", res.kind || "");
      } catch (err) { out.value = ""; DV.status(err.message || String(err), "bad"); }
    };
    const later = DV.debounce(run, cfg.delay || 120);
    inp.addEventListener("input", later);
    $$('input[name="mode"], [data-opt]').forEach((x) => x.addEventListener(x.tagName === "INPUT" && x.type === "text" ? "input" : "change", run));
    const cp = $("#copy"); if (cp) cp.onclick = () => DV.copy(out.value, cp);
    const dl = $("#dl"); if (dl) dl.onclick = () => DV.download(out.value, (typeof cfg.file === "function" ? cfg.file(DV.radio("mode")) : cfg.file) || "output.txt");
    const sw = $("#swap"); if (sw) sw.onclick = () => { if (out.value) { inp.value = out.value; if (cfg.swap) cfg.swap(); run(); } };
    const sm = $("#sample"); if (sm) sm.onclick = () => { inp.value = typeof cfg.sample === "function" ? cfg.sample(DV.radio("mode")) : cfg.sample || ""; run(); };
    const cl = $("#clear"); if (cl) cl.onclick = () => { inp.value = ""; run(); inp.focus(); };
    const fi = $("#file"); if (fi) fi.onchange = async () => { const f = fi.files[0]; if (f) { inp.value = await f.text(); run(); } };
    if (!inp.value && cfg.sample) inp.value = typeof cfg.sample === "function" ? cfg.sample(DV.radio("mode")) : cfg.sample;
    run();
    return run;
  };

  // Simple filterable reference table. rows: arrays of cells (strings); cols: header labels.
  DV.table = (host, cols, rows, { filter, cell } = {}) => {
    const tb = DV.el("tbody");
    const draw = (q = "") => {
      tb.textContent = "";
      const words = q.toLowerCase().split(/\s+/).filter(Boolean);
      let n = 0;
      for (const r of rows) {
        const hay = (r._hay ||= r.join(" ").toLowerCase());
        if (words.length && !words.every((w) => hay.includes(w))) continue;
        n++;
        const tr = DV.el("tr");
        r.forEach((c, i) => { const td = DV.el("td"); if (cell) cell(td, c, i, r); else td.textContent = c; tr.append(td); });
        tb.append(tr);
      }
      if (!n) tb.append(DV.el("tr", {}, DV.el("td", { colspan: cols.length, class: "soft", text: "Nothing matches." })));
      DV.status(`${n} of ${rows.length}`);
    };
    host.textContent = "";
    host.append(DV.el("div", { class: "dv-tablewrap" }, DV.el("table", { class: "dv-table" }, DV.el("thead", {}, DV.el("tr", {}, cols.map((c) => DV.el("th", { text: c })))), tb)));
    if (filter) { filter.addEventListener("input", () => draw(filter.value)); const q = DV.param("q"); if (q) filter.value = q; }
    draw(filter ? filter.value : "");
  };
})();
