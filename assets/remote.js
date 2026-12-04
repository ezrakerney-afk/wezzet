/* Wezzet Remote: list your devices, pair new ones, and view/control a device's screen over a WebRTC data channel.
   The device agent (remote-agent/) sends JPEG frames of changed areas; we ack each one, so a slow link just gets fewer frames. */
(() => {
  const $ = (id) => document.getElementById(id);
  const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); Object.assign(e, props); e.append(...kids); return e; };
  const call = (path, body) => fetch("/api/chat/remote/" + path, { credentials: "same-origin", method: body ? "POST" : "GET", headers: body ? { "content-type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined })
    .then((r) => r.json().then((j) => ({ ...j, status: r.status })).catch(() => ({ error: "Server error (" + r.status + ")" }))).catch(() => ({ error: "Network error. Check your connection." }));
  const ago = (t) => { const s = (Date.now() - t) / 1000; return s < 90 ? "just now" : s < 3600 ? Math.round(s / 60) + " min ago" : s < 86400 ? Math.round(s / 3600) + " h ago" : Math.round(s / 86400) + " days ago"; };
  const me = () => (window.wzAccount ? window.wzAccount.ready.then(() => window.wzAccount.me) : Promise.resolve(null));
  const note = (box, t, bad) => { box.textContent = t; box.className = "note" + (bad ? " error" : ""); box.hidden = !t; };
  const pro = (text) => import("/assets/limits.js?v=2").then((m) => m.wzProPopup({ text })).catch(() => alert(text));
  async function copy(text, btn) {
    try { await navigator.clipboard.writeText(text); } catch (e) { const t = el("textarea", { value: text }); document.body.append(t); t.select(); document.execCommand("copy"); t.remove(); }
    const l = btn.textContent; btn.textContent = "Copied"; setTimeout(() => (btn.textContent = l), 1200);
  }
  const svg = (d) => { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("class", "si"); s.setAttribute("aria-hidden", "true"); const p = document.createElementNS("http://www.w3.org/2000/svg", "path"); p.setAttribute("d", d); s.append(p); return s; };

  // ---- sections ----
  const tabs = [...document.querySelectorAll(".ac-tab")], links = [...document.querySelectorAll(".ac-nav a")];
  let tab = "welcome";
  function showTab(id) {
    if (!tabs.some((t) => t.id === id)) id = "welcome";
    tab = id;
    tabs.forEach((t) => (t.hidden = t.id !== id));
    links.forEach((a) => (a.hash === "#" + id ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
    document.body.classList.toggle("rd-viewing", id === "view");
    if (id !== "view") load();
  }
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || !tabs.some((t) => t.id === a.hash.slice(1))) return;
    e.preventDefault(); history.pushState(null, "", a.hash); showTab(a.hash.slice(1)); scrollTo({ top: 0 });
  });
  addEventListener("popstate", () => showTab(location.hash.slice(1)));
  const go = (id) => { history.pushState(null, "", "#" + id); showTab(id); scrollTo({ top: 0 }); };

  // ---- devices ----
  let st = { devices: [], agents: [], max: 1 }, signed = false;
  async function load() {
    signed = !!(await me());
    if (signed) { const r = await call("devices"); if (!r.error) st = r; else note($("d-msg"), r.error, true); }
    else st = { devices: [], agents: [], max: 1 };
    draw(); drawAI();
  }
  function draw() {
    const n = st.devices.length;
    $("d-n").textContent = signed ? n + " of " + st.max + (st.max === 1 ? " device" : " devices") : "";
    $("a-slots").textContent = signed ? n + " of " + st.max + " used" : "";
    const items = st.devices.map((d) => {
      const log = el("ul", { className: "rd-log", hidden: true });
      const btn = (t, f, cls = "btn btn-quiet") => el("button", { type: "button", className: cls, textContent: t, onclick: f });
      const conn = btn("Connect", () => connect(d), "btn");
      conn.disabled = !d.online;
      return el("li", { className: "rd-dev" + (d.online ? " on" : "") },
        el("div", { className: "rd-dev-top" }, el("span", { className: "rd-ico" }, svg("M3 5h18v11H3zM8 20h8M12 16v4")),
          el("div", { className: "rd-dev-name" }, el("b", { textContent: d.name }), el("small", { textContent: (d.os === "windows" ? "Windows" : d.os || "Device") + (d.ver ? " · v" + d.ver : "") })),
          el("span", { className: "rd-pill", textContent: d.online ? "Online" : "Offline" })),
        el("p", { className: "h-soft", textContent: d.online ? "Ready to connect" : d.seen ? "Last seen " + ago(d.seen) : "Waiting for its first check-in" }),
        d.agents.length ? el("p", { className: "h-soft rd-agents", textContent: "AI access: " + d.agents.join(", ") }) : "",
        el("div", { className: "btn-row" }, conn,
          btn("Activity", async () => {
            if (!log.hidden) return (log.hidden = true);
            const r = await call("log?id=" + d.id);
            log.replaceChildren(...(r.log && r.log.length ? r.log.map((x) => el("li", {}, el("b", { textContent: x.who }), " " + x.what, el("small", { textContent: ago(x.ts) }))) : [el("li", { textContent: r.error || "Nothing yet." })]));
            log.hidden = false;
          }),
          btn("Rename", async () => { const v = prompt("New name for this device", d.name); if (v && v.trim()) { const r = await call("rename", { id: d.id, name: v }); if (r.error) alert(r.error); load(); } }),
          btn("Remove", async () => { if (!confirm("Remove " + d.name + "? It stops accepting connections and uninstalls itself the next time it checks in.")) return; const r = await call("remove", { id: d.id }); if (r.error) alert(r.error); if (S && S.d.id === d.id) end(); load(); })),
        log);
    });
    items.push(el("li", { className: "rd-dev rd-add" }, el("a", { href: "#add" }, el("span", { className: "rd-plus", textContent: "＋" }), el("b", { textContent: "Add a device" }), el("small", { textContent: signed ? (n >= st.max ? "All " + st.max + " slots used" : "Pair a Windows PC") : "Sign in first" }))));
    $("d-list").replaceChildren(...items);
  }

  // ---- pairing ----
  let watch = 0;
  $("a-go").onclick = async () => {
    if (!(await me())) return note($("a-msg"), "Sign in first, then get a code.", true);
    const before = st.devices.length;
    const r = await call("pair", {});
    if (r.error) { if (r.limit) pro(r.error); return note($("a-msg"), r.error, true); }
    note($("a-msg"), "");
    $("a-code").hidden = false; $("a-code").textContent = r.code;
    $("a-cmd").textContent = r.command; $("a-copy").disabled = false;
    try { await navigator.clipboard.writeText(r.command); note($("a-msg"), "Copied the command with your code. Paste it into PowerShell on the PC."); } catch (e) {}
    $("a-wait").textContent = "Waiting for your device… keep this page open.";
    clearInterval(watch);
    watch = setInterval(async () => {
      if (Date.now() > r.expires) { clearInterval(watch); $("a-wait").textContent = "The code expired. Get a new one."; return; }
      const d = await call("devices");
      if (d.devices && d.devices.length > before) {
        clearInterval(watch); st = d; draw(); drawAI();
        const nu = d.devices[d.devices.length - 1];
        $("a-wait").replaceChildren("✓ " + nu.name + " is paired. ", el("a", { href: "#devices", textContent: "Open My devices" }));
        $("a-code").hidden = true;
      }
    }, 3000);
  };
  $("a-copy").onclick = (e) => copy($("a-cmd").textContent, e.currentTarget);

  // ---- AI access ----
  function drawAI() {
    const box = $("ai-list");
    if (!signed) return box.replaceChildren(el("p", { className: "h-soft", textContent: "Sign in to choose which agents can use your devices." }));
    if (!st.devices.length) return box.replaceChildren(el("p", { className: "h-soft" }, "Add a device first. ", el("a", { href: "#add", textContent: "Add a device" })));
    if (!st.agents.length) return box.replaceChildren(el("p", { className: "h-soft" }, "You haven't linked an AI agent yet. ", el("a", { href: "/aicomms#connect", textContent: "Add one in AI Comms" }), ", then come back here."));
    box.replaceChildren(...st.devices.map((d) => el("div", { className: "rd-ai-dev" }, el("b", { textContent: d.name }),
      el("div", { className: "rd-ai-ag" }, ...st.agents.map((a) => {
        const cb = el("input", { type: "checkbox", checked: d.agents.includes(a) });
        cb.onchange = async () => {
          const want = st.agents.filter((x) => (x === a ? cb.checked : d.agents.includes(x)));
          const r = await call("agents", { id: d.id, agents: want });
          if (r.error) { alert(r.error); cb.checked = !cb.checked; } else d.agents = r.agents;
        };
        return el("label", { className: "check" }, cb, " " + a);
      })))));
  }

  // ---- viewer ----
  const cv = $("v-canvas"), cx = cv.getContext("2d"), stage = $("v-stage");
  let S = null;
  const over = (t, link) => { $("v-over").hidden = !t; $("v-over-t").replaceChildren(t || "", ...(link ? [" ", link] : [])); };
  const send = (m) => { if (S && S.dc.readyState === "open") S.dc.send(JSON.stringify(m)); };
  const Q = { auto: { q: 60, w: 1920 }, high: { q: 85, w: 0 }, fast: { q: 40, w: 1280 } };
  const settings = () => send({ t: "set", i: +$("v-disp").value || 0, ...Q[$("v-q").value] });
  $("v-q").onchange = settings; $("v-disp").onchange = settings;

  async function connect(d) {
    if (S) end();
    go("view");
    $("v-name").textContent = d.name; $("v-dot").className = "rd-dot"; $("v-stat").textContent = "";
    over("Connecting to " + d.name + "…");
    const ir = await call("ice"), ice = ir.iceServers || [{ urls: "stun:stun.cloudflare.com:3478" }];
    const blocked = "Couldn't reach " + d.name + ". " + (ir.relay ? "Both networks block connections, even through the relay." : "One of the networks blocks direct connections, and the relay isn't set up yet.");
    const pc = new RTCPeerConnection({ iceServers: ice });
    const dc = pc.createDataChannel("rd", { ordered: true });
    dc.binaryType = "arraybuffer";
    const s = (S = { pc, dc, d, hdr: null, parts: [], got: 0, frames: 0, bytes: 0, first: false, draw: Promise.resolve(), keys: new Set() });
    const alive = () => S === s;
    const fail = (t) => { if (!alive()) return; end(true); over(t, el("a", { href: "#", textContent: "Try again", onclick: (e) => { e.preventDefault(); connect(d); } })); };
    dc.onopen = () => { if (!alive()) return; $("v-dot").className = "rd-dot on"; over(d.name + " is connected. Waiting for the picture…"); route(); };
    dc.onclose = () => alive() && fail("The connection to " + d.name + " closed.");
    dc.onmessage = (e) => {
      if (!alive()) return;
      if (typeof e.data === "string") {
        let m; try { m = JSON.parse(e.data); } catch { return; }
        if (m.t === "hello") {
          const sel = $("v-disp");
          sel.replaceChildren(...m.displays.map((x, i) => el("option", { value: i, textContent: "Display " + (i + 1) + " · " + x.w + "×" + x.h })));
          sel.hidden = m.displays.length < 2;
          settings();
        } else if (m.t === "f") { s.hdr = m; s.parts = []; s.got = 0; }
        return;
      }
      if (!s.hdr) return;
      s.parts.push(e.data); s.got += e.data.byteLength;
      if (s.got < s.hdr.n) return;
      const h = s.hdr, blob = new Blob(s.parts, { type: "image/jpeg" });
      s.hdr = null; s.parts = []; s.frames++; s.bytes += h.n;
      send({ t: "ack" });
      s.draw = s.draw.then(() => createImageBitmap(blob)).then((b) => {
        if (!alive()) return b.close();
        if (cv.width !== h.W || cv.height !== h.H) { cv.width = h.W; cv.height = h.H; }
        cx.drawImage(b, h.x, h.y); b.close();
        if (!s.first) { s.first = true; over(""); stage.focus(); }
      }).catch(() => {});
    };
    pc.onconnectionstatechange = () => { if (pc.connectionState === "failed") fail(blocked); };
    try {
      await pc.setLocalDescription(await pc.createOffer());
      await new Promise((res) => { if (pc.iceGatheringState === "complete") return res(); const t = setTimeout(res, ir.relay ? 6000 : 3000); pc.addEventListener("icegatheringstatechange", () => { if (pc.iceGatheringState === "complete") { clearTimeout(t); res(); } }); });
    } catch { return fail("Your browser couldn't start a connection."); }
    if (!alive()) return;
    const o = await call("offer", { id: d.id, sdp: pc.localDescription.sdp, ice });
    if (o.error) return fail(o.error);
    s.sess = o.sess;
    let a = { wait: true };
    for (let i = 0; i < 3 && a.wait && alive(); i++) a = await call("answer?sess=" + o.sess);
    if (!alive()) return;
    if (a.wait) return fail(d.name + " didn't answer. Make sure it's awake and online.");
    if (a.error) return fail(a.error);
    try { await pc.setRemoteDescription({ type: "answer", sdp: a.sdp }); } catch { return fail("The connection setup failed."); }
    setTimeout(() => { if (alive() && dc.readyState !== "open") fail(blocked); }, 30000);
  }
  // Show whether the link is direct or relayed, and the frame rate.
  async function route() {
    const s = S;
    try {
      const st = await s.pc.getStats(); let pair, loc;
      st.forEach((r) => { if (r.type === "candidate-pair" && r.nominated && r.state === "succeeded") pair = r; });
      if (pair) loc = [st.get(pair.localCandidateId), st.get(pair.remoteCandidateId)];
      s.route = loc && loc.some((c) => c && c.candidateType === "relay") ? "relayed" : "direct";
    } catch {}
  }
  setInterval(() => {
    if (!S || S.dc.readyState !== "open") return;
    $("v-stat").textContent = S.frames + " fps · " + Math.round(S.bytes / 1024) + " KB/s" + (S.route ? " · " + S.route : "");
    S.frames = 0; S.bytes = 0;
  }, 1000);
  function end(quiet) {
    const s = S; if (!s) return;
    S = null;
    for (const k of s.keys) try { s.dc.send(JSON.stringify({ t: "k", c: k, d: false })); } catch {}
    if (s.sess) call("bye", { id: s.d.id, sess: s.sess });
    try { s.pc.close(); } catch {}
    $("v-dot").className = "rd-dot"; $("v-stat").textContent = "";
    if (!quiet) over("Disconnected from " + s.d.name + ".", el("a", { href: "#devices", textContent: "Back to My devices" }));
  }
  $("v-end").onclick = () => end();
  addEventListener("pagehide", () => { if (S && S.sess) navigator.sendBeacon("/api/chat/remote/bye", new Blob([JSON.stringify({ id: S.d.id, sess: S.sess })], { type: "application/json" })); });

  // Mouse, touch and wheel. Positions are 0..1 within the picture.
  const pos = (e) => { const r = cv.getBoundingClientRect(); return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) }; };
  let mv = null;
  cv.addEventListener("pointermove", (e) => { if (!S) return; const first = !mv; mv = pos(e); if (first) requestAnimationFrame(() => { if (mv) send({ t: "m", ...mv }); mv = null; }); });
  cv.addEventListener("pointerdown", (e) => { if (!S) return; e.preventDefault(); stage.focus(); cv.setPointerCapture(e.pointerId); send({ t: "m", ...pos(e) }); send({ t: "b", b: e.button, d: true }); });
  cv.addEventListener("pointerup", (e) => { if (!S) return; send({ t: "m", ...pos(e) }); send({ t: "b", b: e.button, d: false }); });
  cv.addEventListener("contextmenu", (e) => e.preventDefault());
  cv.addEventListener("wheel", (e) => {
    if (!S) return; e.preventDefault();
    const k = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? 800 : 1, c = (v) => Math.max(-1200, Math.min(1200, Math.round(v * k * 1.2)));
    send({ t: "w", dy: -c(e.deltaY), dx: c(e.deltaX) });
  }, { passive: false });
  // Keys go to the remote computer while the screen has focus.
  stage.addEventListener("keydown", (e) => { if (!S || !e.code) return; e.preventDefault(); S.keys.add(e.code); send({ t: "k", c: e.code, d: true }); });
  stage.addEventListener("keyup", (e) => { if (!S || !e.code) return; e.preventDefault(); S.keys.delete(e.code); send({ t: "k", c: e.code, d: false }); });
  stage.addEventListener("blur", () => { if (!S) return; for (const k of S.keys) send({ t: "k", c: k, d: false }); S.keys.clear(); });

  $("v-fit").onclick = (e) => { const on = stage.classList.toggle("actual"); e.currentTarget.setAttribute("aria-pressed", String(!on)); e.currentTarget.textContent = on ? "Actual size" : "Fit"; };
  $("v-full").onclick = async () => {
    if (document.fullscreenElement) return document.exitFullscreen();
    try { await stage.requestFullscreen(); if (navigator.keyboard && navigator.keyboard.lock) navigator.keyboard.lock().catch(() => {}); stage.focus(); } catch {}
  };
  $("v-keys").onclick = () => ($("v-keymenu").hidden = !$("v-keymenu").hidden);
  $("v-keymenu").onclick = (e) => {
    const b = e.target.closest("button[data-k]"); if (!b) return;
    const ks = b.dataset.k.split("+");
    ks.forEach((c) => send({ t: "k", c, d: true })); ks.reverse().forEach((c) => send({ t: "k", c, d: false }));
    $("v-keymenu").hidden = true; stage.focus();
  };
  $("v-paste").onclick = async () => {
    if (!S) return;
    let clip = ""; try { clip = await navigator.clipboard.readText(); } catch {}
    const t = prompt("Text to type on " + S.d.name, clip);
    if (t) send({ t: "tx", s: t.slice(0, 5000) });
    stage.focus();
  };

  // ---- account link and refresh ----
  const acct = $("rd-account");
  const setAcct = () => { const m = window.wzAccount && window.wzAccount.me; acct.textContent = m ? m.name : "Sign in →"; acct.href = m ? "#devices" : "/signin"; };
  document.addEventListener("wz-account", () => { setAcct(); load(); });
  me().then(setAcct);
  setInterval(() => { if (!document.hidden && signed && (tab === "devices" || tab === "ai")) load(); }, 15000);
  showTab(location.hash.slice(1));
})();
