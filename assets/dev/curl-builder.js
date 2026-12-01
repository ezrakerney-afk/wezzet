/* Build a request with a form and get it as cURL, fetch, Axios, Python, HTTPie and more. */
(() => {
  const { $, $$, el } = DV;
  const rows = $("#hdrs");
  const addRow = (k = "", v = "") => {
    const r = el("div", { class: "dv-row", style: "margin-bottom:6px" },
      el("input", { type: "text", class: "hk mono", placeholder: "Header", value: k, style: "flex:1 1 140px", "aria-label": "Header name" }),
      el("input", { type: "text", class: "hv mono", placeholder: "Value", value: v, style: "flex:2 1 200px", "aria-label": "Header value" }),
      el("button", { class: "btn btn-quiet", type: "button", text: "Remove", onclick: () => { r.remove(); run(); } }));
    rows.append(r);
  };
  function model() {
    const r = { method: $("#m").value, url: $("#url").value.trim() || "https://api.example.com/", headers: [], body: null, form: null, user: null, follow: $("#follow").checked, insecure: $("#insecure").checked, compressed: false };
    // query params
    const qp = $("#qp").value.split("\n").map((l) => l.trim()).filter(Boolean);
    if (qp.length) { try { const u = new URL(r.url); qp.forEach((l) => { const i = l.indexOf("="); u.searchParams.append(i < 0 ? l : l.slice(0, i), i < 0 ? "" : l.slice(i + 1)); }); r.url = u.toString(); } catch (e) {} }
    $$("#hdrs .dv-row").forEach((x) => { const k = $(".hk", x).value.trim(), v = $(".hv", x).value.trim(); if (k) r.headers.push([k, v]); });
    const auth = $("#auth").value, tok = $("#tok").value;
    if (auth === "bearer" && tok) r.headers.push(["Authorization", "Bearer " + tok]);
    if (auth === "basic" && tok) r.user = tok;
    if (auth === "apikey" && tok) r.headers.push(["X-API-Key", tok]);
    const bt = $("#bt").value, body = $("#body").value;
    const has = (k) => r.headers.some(([h]) => h.toLowerCase() === k);
    if (bt !== "none" && !["GET", "HEAD"].includes(r.method)) {
      if (bt === "json") { r.body = body; if (!has("content-type")) r.headers.push(["Content-Type", "application/json"]); }
      else if (bt === "form") { r.body = body.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => { const i = l.indexOf("="); return i < 0 ? encodeURIComponent(l) : encodeURIComponent(l.slice(0, i)) + "=" + encodeURIComponent(l.slice(i + 1)); }).join("&"); if (!has("content-type")) r.headers.push(["Content-Type", "application/x-www-form-urlencoded"]); }
      else if (bt === "multipart") r.form = body.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => { const i = l.indexOf("="); const v = i < 0 ? "" : l.slice(i + 1); return [i < 0 ? l : l.slice(0, i), v.replace(/^@/, ""), v.startsWith("@")]; });
      else r.body = body;
    }
    return r;
  }
  function run() {
    $("#bodywrap").hidden = $("#bt").value === "none" || ["GET", "HEAD"].includes($("#m").value);
    $("#tokwrap").hidden = $("#auth").value === "none";
    $("#tok").placeholder = { bearer: "Token", basic: "user:password", apikey: "API key" }[$("#auth").value] || "";
    $("#body").placeholder = { json: '{"name": "Ada"}', form: "name=Ada\nrole=admin", multipart: "title=Report\nfile=@report.pdf", raw: "Any text" }[$("#bt").value] || "";
    const lang = DV.radio("mode");
    const r = model();
    try { $("#out").value = DV.reqCode(r, lang); DV.status(""); } catch (e) { DV.status(e.message, "bad"); }
    if ($("#bt").value === "json" && r.body) { try { JSON.parse(r.body); } catch (e) { DV.status("The JSON body isn't valid yet: " + e.message, "bad"); } }
  }
  $("#add").onclick = () => { addRow(); run(); };
  $("#app").addEventListener("input", DV.debounce(run, 100));
  $("#app").addEventListener("change", run);
  $("#copy").onclick = () => DV.copy($("#out").value, $("#copy"));
  addRow("Accept", "application/json");
  $("#m").value = "POST";
  run();
})();
