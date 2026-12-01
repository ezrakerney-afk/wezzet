/* Browser HTTP client. Requests go straight from this browser to the URL; nothing passes through Wezzet. */
(() => {
  const { $, $$, el } = DV;
  const hist = (() => { try { return JSON.parse(localStorage.getItem("wz-http-hist") || "[]"); } catch (e) { return []; } })();
  const save = () => { try { localStorage.setItem("wz-http-hist", JSON.stringify(hist.slice(0, 15))); } catch (e) {} };
  function parseHeaders(text) { return text.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#")).map((l) => { const i = l.indexOf(":"); return i > 0 ? [l.slice(0, i).trim(), l.slice(i + 1).trim()] : null; }).filter(Boolean); }
  function req() { return { method: $("#m").value, url: $("#url").value.trim(), headers: parseHeaders($("#h").value), body: ["GET", "HEAD"].includes($("#m").value) || !$("#b").value ? null : $("#b").value, form: null, user: null }; }
  function drawHist() {
    const ul = $("#hist"); ul.textContent = "";
    $("#histwrap").hidden = !hist.length;
    hist.forEach((h, i) => ul.append(el("li", {}, el("span", { text: `${h.method} ${h.url}` }), el("button", { class: "btn btn-quiet", type: "button", text: "Load", onclick: () => { $("#m").value = h.method; $("#url").value = h.url; $("#h").value = h.headers; $("#b").value = h.body || ""; sync(); } }))));
  }
  function sync() { $("#bwrap").hidden = ["GET", "HEAD"].includes($("#m").value); }
  async function send(e) {
    e.preventDefault();
    const r = req();
    if (!/^https?:\/\//i.test(r.url)) { DV.status("Enter a full URL starting with https://", "bad"); return; }
    const btn = $("#send"); btn.disabled = true; btn.textContent = "Sending\u2026";
    $("#res").hidden = true;
    const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 30000);
    const t0 = performance.now();
    try {
      const res = await fetch(r.url, { method: r.method, headers: r.headers, body: r.body, signal: ctl.signal, credentials: $("#cred").checked ? "include" : "omit", redirect: "follow", cache: "no-store" });
      const buf = await res.arrayBuffer();
      const ms = Math.round(performance.now() - t0);
      const ct = res.headers.get("content-type") || "";
      let text = new TextDecoder().decode(buf);
      if (/json/.test(ct) || /^\s*[[{]/.test(text)) { try { text = JSON.stringify(JSON.parse(text), null, 2); } catch (x) {} }
      $("#status").textContent = `${res.status} ${res.statusText}`;
      $("#status").className = "dv-tag c" + String(res.status)[0];
      $("#meta").textContent = `${ms} ms \u00B7 ${DV.bytes(buf.byteLength)}${res.redirected ? " \u00B7 redirected to " + res.url : ""}`;
      $("#rbody").textContent = /^(image|audio|video|application\/(octet|pdf|zip))/.test(ct) ? `(${ct}, ${DV.bytes(buf.byteLength)} of binary data)` : text.slice(0, 500000) || "(empty body)";
      const hl = $("#rheaders"); hl.textContent = "";
      res.headers.forEach((v, k) => hl.append(el("tr", {}, el("td", { class: "m", text: k }), el("td", { class: "m", text: v }))));
      if (!hl.children.length) hl.append(el("tr", {}, el("td", { colspan: 2, class: "soft", text: "The server didn't expose any headers to the browser." })));
      $("#res").hidden = false;
      DV.status("");
      hist.unshift({ method: r.method, url: r.url, headers: $("#h").value, body: r.body }); for (let i = hist.length - 1; i > 0; i--) if (hist.findIndex((h) => h.method === hist[i].method && h.url === hist[i].url) < i) hist.splice(i, 1);
      save(); drawHist();
    } catch (err) {
      DV.status(err.name === "AbortError" ? "Timed out after 30 seconds." : "The browser blocked or couldn't complete the request. The most common reason is that the server doesn't allow requests from other websites (CORS). The server may still be up: check it with the URL status checker, or copy the request as cURL and run it in a terminal.", "bad");
    } finally { clearTimeout(timer); btn.disabled = false; btn.textContent = "Send"; }
  }
  $("#form").addEventListener("submit", send);
  $("#m").addEventListener("change", sync);
  $("#ascurl").onclick = () => DV.copy(DV.reqCode(req(), "curl"), $("#ascurl"));
  $("#asfetch").onclick = () => DV.copy(DV.reqCode(req(), "fetch"), $("#asfetch"));
  $("#copybody").onclick = () => DV.copy($("#rbody").textContent, $("#copybody"));
  $("#clearhist").onclick = () => { hist.length = 0; save(); drawHist(); };
  sync(); drawHist();
})();
