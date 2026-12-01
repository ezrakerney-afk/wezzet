/* HTML/CSS/JS playground. Code runs in a sandboxed iframe with no access to this page, your cookies or Wezzet. */
(() => {
  const { $, el } = DV;
  const KEY = "wz-playground";
  const DEMO = {
    html: '<main>\n  <h1>Hello, playground</h1>\n  <p>Edit the HTML, CSS and JavaScript. The preview updates as you type.</p>\n  <button id="btn">Click me</button>\n  <p id="out"></p>\n</main>',
    css: 'body { font: 16px/1.5 system-ui, sans-serif; margin: 0; padding: 24px; background: #fafafa; color: #1a1a1a; }\nh1 { color: #bd1f29; }\nbutton { padding: 8px 16px; border: 0; border-radius: 8px; background: #bd1f29; color: #fff; font-weight: 600; cursor: pointer; }',
    js: 'let clicks = 0;\ndocument.getElementById("btn").addEventListener("click", () => {\n  clicks++;\n  document.getElementById("out").textContent = `Clicked ${clicks} time${clicks === 1 ? "" : "s"}`;\n  console.log("clicks:", clicks);\n});\nconsole.log("Ready at", new Date().toLocaleTimeString());',
  };
  const ed = { html: $("#html"), css: $("#css"), js: $("#js") };
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) {}
  for (const k of Object.keys(ed)) ed[k].value = saved && typeof saved[k] === "string" ? saved[k] : DEMO[k];
  const con = $("#console"), frame = $("#frame");
  const bridge = `<script>(()=>{const send=(t,a)=>{try{parent.postMessage({wzPlay:1,t,a:a.map(x=>{try{return typeof x==="string"?x:x instanceof Error?x.stack||String(x):JSON.stringify(x,null,1)??String(x)}catch(e){return String(x)}})},"*")}catch(e){}};for(const t of["log","info","warn","error","debug","table"]){const o=console[t];console[t]=(...a)=>{send(t,a);o&&o.apply(console,a)}}addEventListener("error",e=>send("error",[e.message+(e.lineno?" (line "+e.lineno+")":"")]));addEventListener("unhandledrejection",e=>send("error",["Unhandled promise rejection: "+(e.reason&&e.reason.message||e.reason)]))})();<\/script>`;
  function run() {
    con.textContent = "";
    const doc = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${bridge}<style>${ed.css.value}</style></head><body>${ed.html.value}<script>${ed.js.value.replace(/<\/script/gi, "<\\/script")}\n<\/script></body></html>`;
    frame.srcdoc = doc;
    try { localStorage.setItem(KEY, JSON.stringify({ html: ed.html.value, css: ed.css.value, js: ed.js.value })); } catch (e) {}
  }
  addEventListener("message", (e) => {
    if (e.source !== frame.contentWindow || !e.data || !e.data.wzPlay) return;
    const line = el("div", { class: e.data.t === "error" ? "err" : e.data.t === "warn" ? "warn" : "" }, (e.data.t === "error" ? "\u2716 " : e.data.t === "warn" ? "\u26a0 " : "\u203a ") + e.data.a.join(" "));
    con.append(line); con.scrollTop = con.scrollHeight;
  });
  const later = DV.debounce(run, 500);
  Object.values(ed).forEach((t) => {
    t.addEventListener("input", () => { if ($("#auto").checked) later(); });
    t.addEventListener("keydown", (e) => {
      if (e.key === "Tab" && !e.shiftKey) { e.preventDefault(); const s = t.selectionStart; t.setRangeText("  ", s, t.selectionEnd, "end"); }
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); run(); }
    });
  });
  document.querySelectorAll('input[name="mode"]').forEach((r) => r.addEventListener("change", () => { Object.entries(ed).forEach(([k, t]) => (t.closest(".field").hidden = DV.radio("mode") !== "all" && DV.radio("mode") !== k)); }));
  $("#run").onclick = run;
  $("#reset").onclick = () => { if (confirm("Replace your code with the example?")) { for (const k of Object.keys(ed)) ed[k].value = DEMO[k]; run(); } };
  $("#clearcon").onclick = () => (con.textContent = "");
  $("#export").onclick = () => DV.download(`<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>Playground</title>\n<style>\n${ed.css.value}\n</style>\n</head>\n<body>\n${ed.html.value}\n<script>\n${ed.js.value}\n</script>\n</body>\n</html>\n`, "index.html", "text/html");
  $("#host").onclick = () => { try { localStorage.setItem("wz-host-draft", JSON.stringify({ html: `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${ed.css.value}</style></head><body>${ed.html.value}<script>${ed.js.value}</script></body></html>` })); } catch (e) {} location.href = "/host"; };
  run();
})();
