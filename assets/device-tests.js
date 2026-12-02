/* Wezzet device tests: keyboard, mouse, clicks, scroll wheel, screen, touch, speakers and game controllers.
   Each test is [name, slug, group, description, start(stage) → stop]. Everything runs in your browser. */
(() => {
  const $ = (id) => document.getElementById(id);
  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const btn = (text, fn, quiet) => el("button", { type: "button", className: "btn" + (quiet ? " btn-quiet" : ""), textContent: text, onclick: fn });
  const stat = (label, id, value = "0") => el("div", { className: "dv-stat" }, el("span", { textContent: label }), el("strong", { id, textContent: value }));
  const store = { get: (k) => { try { return JSON.parse(localStorage.getItem("wz-dev-" + k)); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem("wz-dev-" + k, JSON.stringify(v)); } catch (e) {} } };
  const on = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); return () => t.removeEventListener(ev, fn, o); };
  const fmt = (n, d = 0) => Number(n).toLocaleString(undefined, { maximumFractionDigits: d, minimumFractionDigits: d });

  // ---------- Keyboard
  const U = (code, label, w = 1) => [code, label, w];
  const F = (n) => U("F" + n, "F" + n);
  const MAIN = [
    [U("Escape", "Esc"), U("", "", 1), F(1), F(2), F(3), F(4), U("", "", .5), F(5), F(6), F(7), F(8), U("", "", .5), F(9), F(10), F(11), F(12)],
    [U("Backquote", "`"), ..."1234567890".split("").map((d) => U("Digit" + d, d)), U("Minus", "-"), U("Equal", "="), U("Backspace", "Backspace", 2)],
    [U("Tab", "Tab", 1.5), ..."QWERTYUIOP".split("").map((k) => U("Key" + k, k)), U("BracketLeft", "["), U("BracketRight", "]"), U("Backslash", "\\", 1.5)],
    [U("CapsLock", "Caps Lock", 1.75), ..."ASDFGHJKL".split("").map((k) => U("Key" + k, k)), U("Semicolon", ";"), U("Quote", "'"), U("Enter", "Enter", 2.25)],
    [U("ShiftLeft", "Shift", 2.25), ..."ZXCVBNM".split("").map((k) => U("Key" + k, k)), U("Comma", ","), U("Period", "."), U("Slash", "/"), U("ShiftRight", "Shift", 2.75)],
    [U("ControlLeft", "Ctrl", 1.25), U("MetaLeft", "Win ⌘", 1.25), U("AltLeft", "Alt", 1.25), U("Space", "Space", 6.25), U("AltRight", "Alt", 1.25), U("MetaRight", "Win ⌘", 1.25), U("ContextMenu", "Menu", 1.25), U("ControlRight", "Ctrl", 1.25)],
  ];
  const NAV = [
    [U("PrintScreen", "PrtSc"), U("ScrollLock", "ScrLk"), U("Pause", "Pause")],
    [U("Insert", "Ins"), U("Home", "Home"), U("PageUp", "PgUp")],
    [U("Delete", "Del"), U("End", "End"), U("PageDown", "PgDn")],
    [],
    [U("", "", 1), U("ArrowUp", "↑"), U("", "", 1)],
    [U("ArrowLeft", "←"), U("ArrowDown", "↓"), U("ArrowRight", "→")],
  ];
  const PAD = [["NumLock", "Num", 1, 1, 1, 1], ["NumpadDivide", "/", 1, 2, 1, 1], ["NumpadMultiply", "*", 1, 3, 1, 1], ["NumpadSubtract", "-", 1, 4, 1, 1],
    ["Numpad7", "7", 2, 1], ["Numpad8", "8", 2, 2], ["Numpad9", "9", 2, 3], ["NumpadAdd", "+", 2, 4, 2, 1], ["Numpad4", "4", 3, 1], ["Numpad5", "5", 3, 2], ["Numpad6", "6", 3, 3],
    ["Numpad1", "1", 4, 1], ["Numpad2", "2", 4, 2], ["Numpad3", "3", 4, 3], ["NumpadEnter", "Enter", 4, 4, 2, 1], ["Numpad0", "0", 5, 1, 1, 2], ["NumpadDecimal", ".", 5, 3]];
  const LOC = ["Standard", "Left side", "Right side", "Number pad"];
  function keyboard(stage) {
    const keys = new Map(), tested = new Set(), held = new Set(), other = new Set(); let maxHeld = 0, total = 0;
    const opts = el("div", { className: "fx-opts" });
    const sw = stage.clientWidth || innerWidth, navBox = el("input", { type: "checkbox", checked: sw >= 600 }), padBox = el("input", { type: "checkbox", checked: sw >= 760 });
    opts.append(el("label", { className: "dv-check" }, navBox, " Arrow and navigation keys"), el("label", { className: "dv-check" }, padBox, " Number pad"));
    const kb = el("div", { className: "kb", "aria-hidden": "true" });
    const mk = (code, label, w) => { const k = el("span", { className: "kb-key" + (code ? "" : " kb-gap"), textContent: label }); k.style.setProperty("--w", w); if (code) keys.set(code, k); return k; };
    const main = el("div", { className: "kb-block" }, ...MAIN.map((r, i) => el("div", { className: "kb-row" + (i === 0 ? " kb-frow" : "") }, ...r.map((k) => mk(...k)))));
    const nav = el("div", { className: "kb-block" }, ...NAV.map((r, i) => el("div", { className: "kb-row" + (i === 0 ? " kb-frow" : "") }, ...r.map((k) => mk(...k)))));
    const pad = el("div", { className: "kb-pad" }); pad.append(el("span", { className: "kb-key kb-gap kb-padtop" }));
    PAD.forEach(([code, label, r, c, rs = 1, cs = 1]) => { const k = mk(code, label, 1); k.style.gridArea = `${r + 1} / ${c} / span ${rs} / span ${cs}`; pad.append(k); });
    kb.append(main, nav, pad);
    const fit = () => { nav.hidden = !navBox.checked; pad.hidden = !padBox.checked; const units = 15 + (navBox.checked ? 3.4 : 0) + (padBox.checked ? 4.4 : 0), gaps = 64 + (navBox.checked ? 8 : 0) + (padBox.checked ? 12 : 0); kb.style.setProperty("--u", Math.max(20, Math.min(46, (stage.clientWidth - 6 - gaps) / units)) + "px"); };
    navBox.onchange = padBox.onchange = fit;
    const last = el("div", { className: "dv-last" }, el("div", { className: "dv-key", id: "kb-big", textContent: "Press any key" }), el("dl", { className: "qs-rows", id: "kb-info" }));
    const stats = el("div", { className: "dv-stats" }, stat("Keys tested", "kb-tested"), stat("Held right now", "kb-held"), stat("Most held at once", "kb-max"), stat("Key presses", "kb-total"));
    const log = el("ol", { className: "dv-log", id: "kb-log", reversed: true }), oth = el("p", { className: "dv-other", id: "kb-other" });
    stage.append(opts, el("div", { className: "kb-wrap" }, kb), stats, last, oth, el("div", { className: "fx-actions" }, btn("Reset", () => { tested.clear(); held.clear(); other.clear(); maxHeld = total = 0; keys.forEach((k) => k.classList.remove("down", "done")); log.replaceChildren(); oth.textContent = ""; upd(); }, true)), el("h3", { className: "dv-h", textContent: "Key events" }), log);
    fit();
    const upd = () => { $("kb-tested").textContent = `${tested.size} of ${keys.size}`; $("kb-held").textContent = held.size; $("kb-max").textContent = maxHeld; $("kb-total").textContent = total; };
    const row = (e, type) => { const li = el("li", { textContent: `${type}  key "${e.key === " " ? "Space" : e.key}"  code ${e.code || "(none)"}  keyCode ${e.keyCode}${e.repeat ? "  (repeat)" : ""}` }); log.prepend(li); while (log.children.length > 14) log.lastChild.remove(); };
    const down = (e) => {
      if (e.isComposing || e.target.matches?.("input:not([type=checkbox]), textarea, select, [contenteditable]")) return;
      if (!(e.ctrlKey && /^(KeyR|KeyW|KeyT|KeyN|KeyL)$/.test(e.code)) || e.code === "KeyR") e.preventDefault();
      if (!e.repeat) total++;
      const k = keys.get(e.code); if (k) { k.classList.add("down", "done"); tested.add(e.code); } else if (e.code || e.key) { other.add(e.code || e.key); oth.textContent = "Other keys: " + [...other].join(", "); }
      held.add(e.code || e.key); maxHeld = Math.max(maxHeld, held.size);
      $("kb-big").textContent = e.key === " " ? "Space" : e.key.length === 1 ? e.key.toUpperCase() : e.key;
      $("kb-info").replaceChildren(...[["key", JSON.stringify(e.key)], ["code", e.code || "(none)"], ["keyCode", e.keyCode], ["Where", LOC[e.location] || e.location], ["Also held", ["Ctrl", "Shift", "Alt", "Meta"].filter((m) => e.getModifierState?.(m === "Ctrl" ? "Control" : m) && !e.code.startsWith(m === "Ctrl" ? "Control" : m)).join(" + ") || "none"], ["Caps Lock", e.getModifierState?.("CapsLock") ? "on" : "off"]].map(([a, b]) => el("div", {}, el("dt", { textContent: a }), el("dd", { textContent: String(b) }))));
      row(e, "down"); upd();
    };
    const up = (e) => { if (e.target.matches?.("input:not([type=checkbox]), textarea, select, [contenteditable]")) return; e.preventDefault(); const k = keys.get(e.code); if (k) { k.classList.remove("down"); if (e.code === "PrintScreen" && !tested.has(e.code)) { tested.add(e.code); k.classList.add("done"); total++; } } held.delete(e.code || e.key); row(e, "up"); upd(); };
    const blur = () => { held.clear(); keys.forEach((k) => k.classList.remove("down")); upd(); };
    upd();
    const off = [on(window, "keydown", down), on(window, "keyup", up), on(window, "blur", blur), on(window, "resize", fit)];
    return () => off.forEach((f) => f());
  }

  // ---------- Mouse
  const BTN = ["Left", "Middle (wheel)", "Right", "Back (side)", "Forward (side)"];
  function mouse(stage) {
    const counts = [0, 0, 0, 0, 0]; let up = 0, downW = 0, left = 0, right = 0, dbl = 0;
    const pads = BTN.map((n, i) => el("div", { className: "dv-btn", id: "mb-" + i }, el("span", { textContent: n }), el("strong", { textContent: "0" })));
    const area = el("div", { className: "dv-area", tabIndex: 0 }, el("p", { textContent: "Click, right-click, scroll and use the side buttons here" }), el("div", { className: "dv-btns" }, ...pads));
    const stats = el("div", { className: "dv-stats" }, stat("Wheel up", "mw-up"), stat("Wheel down", "mw-down"), stat("Tilt left / right", "mw-lr", "0 / 0"), stat("Double clicks", "mw-dbl"), stat("Pointer", "mw-pos", "–"));
    stage.append(area, stats);
    const setB = (b, isDown) => { const p = pads[b]; if (!p) return; p.classList.toggle("down", isDown); if (isDown) { counts[b]++; p.lastChild.textContent = counts[b]; p.classList.add("done"); } };
    const off = [
      on(area, "mousedown", (e) => { e.preventDefault(); area.focus({ preventScroll: true }); setB(e.button, true); }),
      on(window, "mouseup", (e) => { setB(e.button, false); if (area.contains(e.target) && e.button > 2) e.preventDefault(); }),
      on(area, "auxclick", (e) => e.preventDefault()), on(area, "contextmenu", (e) => e.preventDefault()),
      on(area, "dblclick", () => { dbl++; $("mw-dbl").textContent = dbl; }),
      on(area, "mousemove", (e) => { const r = area.getBoundingClientRect(); $("mw-pos").textContent = `${Math.round(e.clientX - r.left)}, ${Math.round(e.clientY - r.top)}`; }),
      on(area, "wheel", (e) => { e.preventDefault(); if (e.deltaY < 0) up++; else if (e.deltaY > 0) downW++; if (e.deltaX < 0) left++; else if (e.deltaX > 0) right++; $("mw-up").textContent = up; $("mw-down").textContent = downW; $("mw-lr").textContent = `${left} / ${right}`; }, { passive: false }),
    ];
    return () => off.forEach((f) => f());
  }
  function doubleClick(stage) {
    let n = 0, bad = 0, lastDown = 0, lastUp = 0;
    const thr = el("input", { type: "number", min: 20, max: 300, value: 80 });
    const area = el("div", { className: "dv-area dv-tall", tabIndex: 0 }, el("p", { textContent: "Click here slowly, one click at a time" }));
    const log = el("ol", { className: "dv-log", reversed: true });
    stage.append(el("div", { className: "fx-opts" }, el("label", {}, "Flag two clicks closer than (ms)", thr)), area, el("div", { className: "dv-stats" }, stat("Clicks", "dc-n"), stat("Unwanted double clicks", "dc-bad"), stat("Last gap", "dc-gap", "–")), el("div", { className: "fx-actions" }, btn("Reset", () => { n = bad = 0; log.replaceChildren(); area.classList.remove("bad"); $("dc-n").textContent = $("dc-bad").textContent = "0"; $("dc-gap").textContent = "–"; }, true)), el("h3", { className: "dv-h", textContent: "Click gaps" }), log);
    const off = [
      on(area, "mousedown", (e) => { if (e.button) return; e.preventDefault(); const t = performance.now(), gap = lastDown ? t - lastDown : 0, sinceUp = lastUp ? t - lastUp : 0; n++; lastDown = t;
        const isBad = gap && gap < +thr.value; if (isBad) bad++;
        area.classList.toggle("bad", !!isBad); $("dc-n").textContent = n; $("dc-bad").textContent = bad; $("dc-gap").textContent = gap ? fmt(gap) + " ms" : "–";
        if (gap) { log.prepend(el("li", { className: isBad ? "bad" : "", textContent: `${fmt(gap)} ms between clicks (${fmt(sinceUp)} ms after release)${isBad ? "  ← unwanted double click" : ""}` })); while (log.children.length > 20) log.lastChild.remove(); } }),
      on(area, "mouseup", (e) => { if (!e.button) lastUp = performance.now(); }),
    ];
    return () => off.forEach((f) => f());
  }
  function cps(stage) {
    let secs = 5, clicks = 0, t0 = 0, timer = 0, done = false;
    const sel = el("select", {}); [1, 5, 10, 15, 30, 60].forEach((s) => sel.add(new Option(s + (s > 1 ? " seconds" : " second"), s))); sel.value = "5";
    const area = el("button", { type: "button", className: "dv-area dv-tall dv-cps", textContent: "Click here to start" });
    const best = () => store.get("cps") || {};
    stage.append(el("div", { className: "fx-opts" }, el("label", {}, "Test length", sel)), area, el("div", { className: "dv-stats" }, stat("Clicks", "cp-n"), stat("Time left", "cp-t", "–"), stat("Clicks per second", "cp-cps", "–"), stat("Your best", "cp-best", "–")));
    const showBest = () => { const b = best()[secs]; $("cp-best").textContent = b ? fmt(b, 2) + " CPS" : "–"; };
    const reset = () => { clearInterval(timer); clicks = 0; t0 = 0; done = false; area.textContent = "Click here to start"; area.classList.remove("over"); $("cp-n").textContent = "0"; $("cp-t").textContent = secs + " s"; $("cp-cps").textContent = "–"; showBest(); };
    sel.onchange = () => { secs = +sel.value; reset(); };
    const finish = () => { clearInterval(timer); done = true; const r = clicks / secs; $("cp-cps").textContent = fmt(r, 2); $("cp-t").textContent = "0 s"; const b = best(); const rec = !b[secs] || r > b[secs]; if (rec && clicks) { b[secs] = r; store.set("cps", b); } showBest(); area.classList.add("over"); area.textContent = `${fmt(r, 2)} clicks per second.${rec && clicks ? " New best!" : ""} Click to try again.`; setTimeout(() => (done = "ready"), 700); };
    const off = [on(area, "pointerdown", (e) => {
      e.preventDefault(); if (done === true) return; if (done === "ready") { reset(); return; }
      if (!t0) { t0 = performance.now(); timer = setInterval(() => { const left = secs - (performance.now() - t0) / 1000; if (left <= 0) return finish(); $("cp-t").textContent = left.toFixed(1) + " s"; $("cp-cps").textContent = fmt(clicks / Math.max(.1, secs - left), 1); }, 50); }
      clicks++; $("cp-n").textContent = clicks; area.textContent = clicks;
    })];
    reset();
    return () => { clearInterval(timer); off.forEach((f) => f()); };
  }
  function scroll(stage) {
    let n = 0, up = 0, down = 0, jumps = 0, lastDir = 0, lastT = 0, mode = "";
    const bar = el("div", { className: "dv-wheel" }, el("span", { id: "sw-up", textContent: "▲" }), el("span", { id: "sw-down", textContent: "▼" }));
    const area = el("div", { className: "dv-area dv-tall", tabIndex: 0 }, el("p", { textContent: "Roll the mouse wheel here, slowly, one notch at a time" }), bar);
    const log = el("ol", { className: "dv-log", reversed: true });
    stage.append(area, el("div", { className: "dv-stats" }, stat("Scroll events", "sw-n"), stat("Up / down", "sw-ud", "0 / 0"), stat("Wrong-way jumps", "sw-j"), stat("Wheel type", "sw-mode", "–")), el("div", { className: "fx-actions" }, btn("Reset", () => { n = up = down = jumps = 0; log.replaceChildren(); ["sw-n", "sw-j"].forEach((i) => ($(i).textContent = "0")); $("sw-ud").textContent = "0 / 0"; }, true)), el("h3", { className: "dv-h", textContent: "Wheel events" }), log);
    const off = [on(area, "wheel", (e) => {
      e.preventDefault(); const t = performance.now(), dir = Math.sign(e.deltaY); if (!dir) return; n++;
      if (dir < 0) up++; else down++;
      const bad = lastDir && dir !== lastDir && t - lastT < 120; if (bad) jumps++;
      lastDir = dir; lastT = t;
      mode = e.deltaMode === 1 ? "Lines (notched wheel)" : e.deltaMode === 2 ? "Pages" : Math.abs(e.deltaY) % 1 || Math.abs(e.deltaY) < 20 ? "Smooth (touchpad or free-spin)" : "Notched wheel";
      const lit = $(dir < 0 ? "sw-up" : "sw-down"); lit.classList.add("on"); setTimeout(() => lit.classList.remove("on"), 120);
      $("sw-n").textContent = n; $("sw-ud").textContent = `${up} / ${down}`; $("sw-j").textContent = jumps; $("sw-mode").textContent = mode;
      log.prepend(el("li", { className: bad ? "bad" : "", textContent: `${dir < 0 ? "up" : "down"}  deltaY ${fmt(e.deltaY, 1)}${e.deltaX ? `  deltaX ${fmt(e.deltaX, 1)}` : ""}${bad ? "  ← jumped the wrong way" : ""}` })); while (log.children.length > 20) log.lastChild.remove();
    }, { passive: false })];
    return () => off.forEach((f) => f());
  }

  // ---------- Screen
  function fullscreen(colors, opts = {}) {
    const box = el("div", { className: "dv-full", tabIndex: 0 }), tip = el("p", { className: "dv-full-tip", textContent: opts.tip || "Click or press → for the next color. Press Esc to stop." });
    box.append(tip); document.body.append(box); let i = 0;
    const paint = () => { box.style.background = colors[i][0]; tip.style.color = colors[i][1] || "#888"; tip.dataset.c = colors[i][2] || ""; tip.textContent = (colors[i][2] ? colors[i][2] + " · " : "") + (opts.tip || "Click or press → for the next color. Press Esc to stop."); };
    const next = (d) => { i = (i + d + colors.length) % colors.length; paint(); tip.style.opacity = 1; clearTimeout(box.t); box.t = setTimeout(() => (tip.style.opacity = 0), 2200); };
    const close = () => { box.remove(); if (document.fullscreenElement) document.exitFullscreen?.(); off.forEach((f) => f()); };
    const off = [on(box, "click", () => next(1)), on(window, "keydown", (e) => { if (e.key === "Escape") close(); else if (/Arrow(Right|Down)| |Enter/.test(e.key)) { e.preventDefault(); next(1); } else if (/Arrow(Left|Up)/.test(e.key)) { e.preventDefault(); next(-1); } }), on(document, "fullscreenchange", () => { if (!document.fullscreenElement && box.isConnected) close(); })];
    paint(); box.focus(); box.requestFullscreen?.().catch(() => {}); box.t = setTimeout(() => (tip.style.opacity = 0), 2600);
    return close;
  }
  const COLORS = [["#000", "#555", "Black"], ["#fff", "#777", "White"], ["#f00", "#fff", "Red"], ["#0f0", "#000", "Green"], ["#00f", "#fff", "Blue"], ["#0ff", "#000", "Cyan"], ["#f0f", "#000", "Magenta"], ["#ff0", "#000", "Yellow"], ["#808080", "#fff", "Gray"]];
  function deadPixel(stage) {
    stage.append(el("div", { className: "dv-swatches" }, ...COLORS.map(([c, , n]) => el("span", { style: `background:${c}`, title: n }))),
      el("p", { className: "dv-text", textContent: "The test fills your whole screen with one color at a time. Look closely at each color. A dot that stays black on every color is a dead pixel. A dot that stays red, green, blue or white is a stuck pixel, and the stuck pixel fixer may help." }),
      el("div", { className: "fx-actions" }, btn("Start the full-screen test", () => fullscreen(COLORS))));
  }
  function bleed(stage) {
    stage.append(el("p", { className: "dv-text", textContent: "Turn your screen brightness up and the room lights down. The test shows a black screen: light glowing in from the edges or corners is backlight bleed, and cloudy patches are clouding. Some glow is normal on LCD screens, especially IPS glow at an angle." }),
      el("div", { className: "fx-actions" }, btn("Show a black screen", () => fullscreen([["#000", "#333", "Black"], ["#0a0a0a", "#333", "Very dark gray"], ["#1a1a1a", "#444", "Dark gray"]], { tip: "Click for the next shade. Press Esc to stop." }))));
  }
  function fixer(stage) {
    let raf = 0, size = 120, on_ = false;
    const sq = el("div", { className: "dv-fixer" }); const sz = el("input", { type: "range", min: 20, max: 400, value: size });
    const warn = el("p", { className: "note error", textContent: "Warning: this test flashes bright colors quickly. Don't use it if flashing lights could affect you, for example if you have photosensitive epilepsy." });
    const startB = btn("Start flashing", () => { on_ = !on_; startB.textContent = on_ ? "Stop" : "Start flashing"; sq.hidden = !on_; if (on_) loop(); else cancelAnimationFrame(raf); });
    stage.append(warn, el("p", { className: "dv-text", textContent: "Drag the flashing square over a stuck pixel and leave it there for 10 to 20 minutes. Fast color changes sometimes free a stuck pixel. It can't fix a dead (always black) pixel." }), el("div", { className: "fx-opts" }, el("label", {}, "Square size", sz)), el("div", { className: "fx-actions" }, startB));
    sq.hidden = true; sq.style.width = sq.style.height = size + "px"; sq.style.left = "40px"; sq.style.top = "200px"; document.body.append(sq);
    sz.oninput = () => { size = +sz.value; sq.style.width = sq.style.height = size + "px"; };
    let drag = null; sq.addEventListener("pointerdown", (e) => { drag = [e.clientX - sq.offsetLeft, e.clientY - sq.offsetTop]; sq.setPointerCapture(e.pointerId); });
    sq.addEventListener("pointermove", (e) => { if (drag) { sq.style.left = e.clientX - drag[0] + "px"; sq.style.top = e.clientY - drag[1] + "px"; } }); sq.addEventListener("pointerup", () => (drag = null));
    let k = 0; const C = ["#f00", "#0f0", "#00f", "#fff", "#000"]; const loop = () => { k++; sq.style.background = C[k % 5]; raf = requestAnimationFrame(loop); };
    return () => { cancelAnimationFrame(raf); sq.remove(); };
  }
  function screenInfo(stage) {
    const dl = el("dl", { className: "qs-rows dv-info" });
    const mq = (q) => matchMedia(q).matches;
    const draw = () => {
      const s = screen, d = devicePixelRatio || 1;
      const rows = [["Screen size (CSS pixels)", `${s.width} × ${s.height}`], ["Device pixel ratio", fmt(d, 2)], ["Screen size (real pixels)", `${Math.round(s.width * d)} × ${Math.round(s.height * d)}`], ["Browser window (viewport)", `${innerWidth} × ${innerHeight}`], ["Space for apps (minus taskbar)", `${s.availWidth} × ${s.availHeight}`],
        ["Aspect ratio", (() => { const g = (a, b) => (b ? g(b, a % b) : a), w = Math.round(s.width * d), h = Math.round(s.height * d), q = g(w, h); const r = `${w / q}:${h / q}`, near = Math.abs(w / h - 16 / 9) < .01 ? "16:9" : Math.abs(w / h - 16 / 10) < .01 ? "16:10" : Math.abs(w / h - 21 / 9) < .02 ? "21:9" : ""; return near && near !== r ? `${r} (about ${near})` : r; })()],
        ["Color depth", `${s.colorDepth}-bit`], ["Color range", mq("(color-gamut: rec2020)") ? "Rec. 2020 (very wide)" : mq("(color-gamut: p3)") ? "Display P3 (wide)" : "sRGB (standard)"], ["HDR", mq("(dynamic-range: high)") ? "Yes" : "No"],
        ["Orientation", s.orientation?.type?.replace("-primary", "").replace("-secondary", " (upside down)") || (s.width > s.height ? "landscape" : "portrait")], ["Touch points", navigator.maxTouchPoints || "No touch screen"],
        ["Dark mode", mq("(prefers-color-scheme: dark)") ? "On" : "Off"], ["Reduced motion", mq("(prefers-reduced-motion: reduce)") ? "On" : "Off"], ["Refresh rate", "Measuring…"]];
      dl.replaceChildren(...rows.map(([a, b]) => el("div", {}, el("dt", { textContent: a }), el("dd", { textContent: String(b) }))));
    };
    stage.append(dl, el("p", { className: "dv-text", textContent: "Real pixels are what your screen has. CSS pixels are what web pages use, after Windows or macOS scaling." }));
    draw(); let t = [], raf = 0;
    const tick = (now) => { t.push(now); if (t.length < 90) raf = requestAnimationFrame(tick); else { const g = t.slice(1).map((x, i) => x - t[i]).sort((a, b) => a - b), hz = 1000 / g[g.length >> 1]; const last = dl.lastChild?.lastChild; if (last) last.textContent = `about ${Math.round(hz)} Hz`; } };
    raf = requestAnimationFrame(tick);
    const off = [on(window, "resize", () => { draw(); t = []; cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); })];
    return () => { cancelAnimationFrame(raf); off.forEach((f) => f()); };
  }
  function refresh(stage) {
    const big = el("div", { className: "dv-key", textContent: "Measuring…" }), c = el("canvas", { className: "dv-graph", height: 120 }), lane = el("div", { className: "dv-lane" }, el("span"));
    stage.append(el("div", { className: "dv-last" }, big, el("div", { className: "dv-stats" }, stat("Frame time", "rr-ft", "–"), stat("Slow frames", "rr-drop"), stat("Frames", "rr-n"))), c, lane, el("p", { className: "dv-text", textContent: "Your browser draws a new frame each time the screen refreshes. This counts them. Keep this tab in front and the mouse still for the best reading. Laptops on battery and browsers in power-saving mode may run slower than the screen can." }));
    let t = [], raf = 0, drops = 0, n = 0, x = 0;
    const sq = lane.firstChild;
    const loop = (now) => {
      raf = requestAnimationFrame(loop); n++;
      if (t.length) { const d = now - t[t.length - 1]; const med = [...t.slice(1).map((v, i) => v - t[i])].sort((a, b) => a - b)[Math.max(0, t.length - 2) >> 1] || d; if (t.length > 20 && d > med * 1.6) drops++; }
      t.push(now); if (t.length > 120) t.shift();
      if (n % 10 === 0 && t.length > 10) {
        const g = t.slice(1).map((v, i) => v - t[i]), s = [...g].sort((a, b) => a - b), med = s[s.length >> 1], hz = 1000 / med;
        const common = [24, 30, 48, 50, 60, 72, 75, 90, 100, 120, 144, 165, 170, 180, 200, 240, 280, 360, 480, 500].reduce((a, b) => (Math.abs(b - hz) < Math.abs(a - hz) ? b : a));
        big.textContent = `${Math.abs(common - hz) / common < .04 ? common : Math.round(hz)} Hz`; $("rr-ft").textContent = fmt(med, 2) + " ms"; $("rr-drop").textContent = drops; $("rr-n").textContent = n;
        const W = (c.width = c.clientWidth * (devicePixelRatio || 1)), H = c.height, gx = c.getContext("2d"), top = Math.max(40, med * 3);
        gx.clearRect(0, 0, W, H); gx.strokeStyle = "rgba(128,128,128,.4)"; gx.beginPath(); gx.moveTo(0, H - (med / top) * H); gx.lineTo(W, H - (med / top) * H); gx.stroke();
        gx.strokeStyle = "#cb2a35"; gx.lineWidth = 2; gx.beginPath(); g.forEach((v, i) => { const X = (i / (g.length - 1)) * W, Y = H - Math.min(1, v / top) * H; i ? gx.lineTo(X, Y) : gx.moveTo(X, Y); }); gx.stroke();
      }
      x = (x + 6) % Math.max(1, lane.clientWidth - 40); sq.style.transform = `translateX(${x}px)`;
    };
    raf = requestAnimationFrame(loop);
    const off = [on(document, "visibilitychange", () => { t = []; })];
    return () => { cancelAnimationFrame(raf); off.forEach((f) => f()); };
  }
  function touch(stage) {
    let mode = "draw", maxT = 0, cells = null; const live = new Map(), hue = {}; let hueN = 0;
    const c = el("canvas", { className: "dv-touch" }), sel = el("select", {}); [["draw", "Draw with your fingers"], ["grid", "Fill the grid (find dead spots)"]].forEach(([v, t]) => sel.add(new Option(t, v)));
    stage.append(el("div", { className: "fx-opts" }, el("label", {}, "Test", sel)), el("div", { className: "dv-stats" }, stat("Touching now", "tt-now"), stat("Most at once", "tt-max"), stat("Grid filled", "tt-grid", "–")), c,
      el("div", { className: "fx-actions" }, btn("Clear", () => reset(), true), btn("Full screen", () => { c.requestFullscreen?.().then(() => setTimeout(reset, 150)).catch(() => {}); }, true)));
    const g = c.getContext("2d"); const G = 12;
    const reset = () => { const d = devicePixelRatio || 1, r = c.getBoundingClientRect(); c.width = r.width * d; c.height = r.height * d; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, r.width, r.height); cells = mode === "grid" ? new Set() : null; if (mode === "grid") grid(); $("tt-grid").textContent = mode === "grid" ? "0%" : "–"; };
    const grid = () => { const r = c.getBoundingClientRect(), cw = r.width / G, rows = Math.max(4, Math.round(r.height / cw)), ch = r.height / rows; g.strokeStyle = "rgba(128,128,128,.35)"; for (let i = 0; i <= G; i++) { g.beginPath(); g.moveTo(i * cw, 0); g.lineTo(i * cw, r.height); g.stroke(); } for (let j = 0; j <= rows; j++) { g.beginPath(); g.moveTo(0, j * ch); g.lineTo(r.width, j * ch); g.stroke(); } c.dataset.rows = rows; };
    const pt = (e) => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const mark = (e) => {
      const [x, y] = pt(e), id = e.pointerId; if (!(id in hue)) hue[id] = (hueN++ * 67) % 360;
      if (mode === "draw") { const p = live.get(id); g.strokeStyle = `hsl(${hue[id]} 80% 50%)`; g.lineWidth = Math.max(3, (e.width || 8) / 2); g.lineCap = "round"; g.beginPath(); g.moveTo(...(p || [x, y])); g.lineTo(x, y); g.stroke(); }
      else { const r = c.getBoundingClientRect(), rows = +c.dataset.rows, cw = r.width / G, ch = r.height / rows, i = Math.floor(x / cw), j = Math.floor(y / ch); if (i >= 0 && j >= 0 && i < G && j < rows && !cells.has(i + "," + j)) { cells.add(i + "," + j); g.fillStyle = "rgba(203,42,53,.55)"; g.fillRect(i * cw + 1, j * ch + 1, cw - 2, ch - 2); $("tt-grid").textContent = Math.round((cells.size / (G * rows)) * 100) + "%"; } }
      live.set(id, [x, y]);
    };
    const cnt = () => { $("tt-now").textContent = live.size; maxT = Math.max(maxT, live.size); $("tt-max").textContent = maxT; };
    c.addEventListener("pointerdown", (e) => { e.preventDefault(); try { c.setPointerCapture(e.pointerId); } catch (er) {} live.set(e.pointerId, null); mark(e); cnt(); });
    c.addEventListener("pointermove", (e) => { if (live.has(e.pointerId)) { for (const ev of e.getCoalescedEvents?.() || [e]) mark(ev); } });
    const end = (e) => { live.delete(e.pointerId); cnt(); }; c.addEventListener("pointerup", end); c.addEventListener("pointercancel", end);
    sel.onchange = () => { mode = sel.value; reset(); };
    setTimeout(reset, 0);
    const off = [on(window, "resize", () => setTimeout(reset, 100))];
    return () => off.forEach((f) => f());
  }

  // ---------- Sound and controllers
  function speakers(stage) {
    let ac = null, playing = null;
    const vol = el("input", { type: "range", min: 0, max: 100, value: 50 }), now = el("p", { className: "dv-text", textContent: "Turn your volume down a little before you start." });
    const ctx = () => (ac = ac || new AudioContext());
    const stop = () => { try { playing?.forEach((n) => n.stop()); } catch (e) {} playing = null; };
    const notes = (pan, invertRight = false, label) => {
      stop(); const a = ctx(), t = a.currentTime + .05, g = a.createGain(), m = a.createChannelMerger(2), nodes = [];
      g.gain.value = (vol.value / 100) * .5; m.connect(g).connect(a.destination);
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        const o = a.createOscillator(), e = a.createGain(); o.type = "triangle"; o.frequency.value = f;
        e.gain.setValueAtTime(0, t + i * .28); e.gain.linearRampToValueAtTime(.8, t + i * .28 + .02); e.gain.exponentialRampToValueAtTime(.001, t + i * .28 + .26);
        o.connect(e);
        if (pan !== "R") e.connect(m, 0, 0);
        if (pan !== "L") { if (invertRight) { const inv = a.createGain(); inv.gain.value = -1; e.connect(inv).connect(m, 0, 1); } else e.connect(m, 0, 1); }
        o.start(t + i * .28); o.stop(t + i * .28 + .3); nodes.push(o);
      });
      playing = nodes; now.textContent = label;
    };
    const sweep = () => {
      stop(); const a = ctx(), t = a.currentTime + .05, o = a.createOscillator(), g = a.createGain(); o.type = "sine"; o.frequency.setValueAtTime(20, t); o.frequency.exponentialRampToValueAtTime(20000, t + 12);
      g.gain.value = (vol.value / 100) * .25; o.connect(g).connect(a.destination); o.start(t); o.stop(t + 12); playing = [o];
      const t0 = performance.now(); const tick = () => { if (!playing || playing[0] !== o) return; const k = (performance.now() - t0) / 12000; if (k > 1) { now.textContent = "Sweep done. Most adults hear up to 14 to 17 kHz. Small speakers often go quiet below 100 Hz."; return; } now.textContent = `Now playing ${fmt(20 * Math.pow(1000, k))} Hz. Note where the sound fades out.`; requestAnimationFrame(tick); }; tick();
    };
    stage.append(el("div", { className: "fx-opts" }, el("label", {}, "Volume", vol)),
      el("div", { className: "dv-spk" }, btn("Left speaker", () => notes("L", false, "Playing on the LEFT speaker only."), true), btn("Both speakers", () => notes("C", false, "Playing on both speakers. It should sound centered."), true), btn("Right speaker", () => notes("R", false, "Playing on the RIGHT speaker only."), true)),
      el("div", { className: "fx-actions" }, btn("Frequency sweep 20 Hz to 20 kHz", sweep, true), btn("Phase test (wires swapped?)", () => notes("C", true, "Out of phase: this should sound hollow and hard to place. If it sounds more centered than Both speakers, one speaker's + and − wires are swapped."), true), btn("Stop", () => { stop(); now.textContent = "Stopped."; }, true)), now);
    return () => { stop(); ac?.close(); };
  }
  function gamepad(stage) {
    let raf = 0; const box = el("div", { className: "dv-pads" }, el("p", { className: "fx-empty", textContent: "Connect a controller by USB or Bluetooth, then press any button on it. Browsers only show a controller after a button press." }));
    stage.append(box);
    const NAMES = ["A / Cross", "B / Circle", "X / Square", "Y / Triangle", "LB / L1", "RB / R1", "LT / L2", "RT / R2", "Back / Share", "Start / Options", "Left stick press", "Right stick press", "D-pad up", "D-pad down", "D-pad left", "D-pad right", "Home / PS"];
    const built = {};
    const build = (p) => {
      const btns = p.buttons.map((_, i) => el("div", { className: "dv-gbtn" }, el("span", { textContent: p.mapping === "standard" ? NAMES[i] || "Button " + i : "Button " + i }), el("i")));
      const sticks = []; for (let i = 0; i + 1 < p.axes.length; i += 2) sticks.push(el("div", { className: "dv-stick" }, el("b"), el("small")));
      const vib = p.vibrationActuator ? btn("Test vibration", () => p.vibrationActuator.playEffect?.("dual-rumble", { duration: 600, strongMagnitude: 1, weakMagnitude: .6 }).catch(() => {}), true) : el("span");
      const card = el("article", { className: "dv-pad" }, el("h3", { textContent: p.id.replace(/\s*\(.*?Vendor.*?\)/i, "") }), el("p", { className: "dv-text", textContent: `Controller ${p.index + 1} · ${p.buttons.length} buttons · ${p.axes.length} axes · ${p.mapping === "standard" ? "standard layout" : "non-standard layout"}` }), el("div", { className: "dv-sticks" }, ...sticks), el("div", { className: "dv-gbtns" }, ...btns), vib);
      built[p.index] = { card, btns, sticks }; return card;
    };
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const pads = [...(navigator.getGamepads?.() || [])].filter(Boolean);
      if (!pads.length) { if (Object.keys(built).length) { Object.keys(built).forEach((k) => delete built[k]); box.replaceChildren(el("p", { className: "fx-empty", textContent: "The controller was disconnected. Press a button to reconnect it." })); } return; }
      pads.forEach((p) => {
        if (!built[p.index]) { if (!Object.keys(built).length) box.replaceChildren(); box.append(build(p)); }
        const b = built[p.index];
        p.buttons.forEach((x, i) => { const n = b.btns[i]; if (!n) return; n.classList.toggle("down", x.pressed); n.lastChild.style.width = Math.round(x.value * 100) + "%"; if (x.pressed) n.classList.add("done"); });
        b.sticks.forEach((s, k) => { const ax = p.axes[k * 2] || 0, ay = p.axes[k * 2 + 1] || 0; s.firstChild.style.transform = `translate(${ax * 40}px, ${ay * 40}px)`; s.lastChild.textContent = `${ax.toFixed(2)}, ${ay.toFixed(2)}`; s.classList.toggle("drift", Math.hypot(ax, ay) > .08 && Math.hypot(ax, ay) < .3); });
      });
    };
    if (!navigator.getGamepads) box.replaceChildren(el("p", { className: "fx-empty", textContent: "This browser doesn't support game controllers. Try Chrome, Edge or Firefox." })); else raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }
  function vibrate(stage) {
    const ok = "vibrate" in navigator;
    const go = (p) => { if (!navigator.vibrate(p)) $("vb-msg").textContent = "The browser refused. Tap the page first, and check silent mode."; else $("vb-msg").textContent = "Vibrating…"; };
    stage.append(el("p", { className: ok ? "dv-text" : "note error", id: "vb-msg", textContent: ok ? "Tap a pattern. Your phone should buzz. If nothing happens, check that vibration is on in your phone's sound settings." : "This browser can't vibrate the device. Vibration works in Chrome, Edge, Firefox and Samsung Internet on Android phones, not on iPhones or computers." }),
      el("div", { className: "dv-spk" }, btn("Short buzz", () => go(120), true), btn("Long buzz", () => go(1000), true), btn("Heartbeat", () => go([90, 90, 90, 500, 90, 90, 90]), true), btn("SOS", () => go([100, 80, 100, 80, 100, 250, 300, 80, 300, 80, 300, 250, 100, 80, 100, 80, 100]), true), btn("Stop", () => navigator.vibrate?.(0), true)));
    stage.querySelectorAll(".dv-spk button").forEach((b) => (b.disabled = !ok));
    return () => navigator.vibrate?.(0);
  }

  const TESTS = [
 ['Keyboard tester','keyboard-tester','Keyboard','Press every key on your keyboard. Each key lights up when it works, and you see its key and code. It also counts how many keys can be held down at once.',keyboard],
 ['Mouse button tester','mouse-tester','Mouse','Check the left, right, middle and side buttons and the scroll wheel of your mouse.',mouse],
 ['Double click tester','double-click-test','Mouse','A worn mouse switch sends two clicks when you press once. Click slowly here: any click that comes too fast after the last one is flagged.',doubleClick],
 ['Click speed test (CPS)','click-speed-test','Mouse','How many times can you click in 5 seconds? Pick a length and start clicking.',cps],
 ['Scroll wheel test','scroll-wheel-test','Mouse','Roll the wheel and see each step. A wheel that jumps the wrong way while you roll one way is wearing out.',scroll],
 ['Dead pixel test','dead-pixel-test','Screen','Fill your screen with solid colors to find dead and stuck pixels.',deadPixel],
 ['Stuck pixel fixer','stuck-pixel-fixer','Screen','Flash colors quickly over a stuck pixel to try to free it.',fixer],
 ['Backlight bleed test','backlight-bleed-test','Screen','Show a black screen to check for light leaking at the edges.',bleed],
 ['Screen resolution and display info','screen-info','Screen','See your screen resolution, pixel ratio, color range, HDR and refresh rate.',screenInfo],
 ['Refresh rate test (Hz)','refresh-rate-test','Screen','Find out how many times a second your screen refreshes: 60, 120, 144 Hz or more.',refresh],
 ['Touch screen test','touch-screen-test','Screen','Draw with several fingers to test multi-touch, or fill a grid to find spots that don\'t respond.',touch],
 ['Speaker test (left and right)','speaker-test','Sound','Check that your left and right speakers or headphones are the right way round, and hear how low and high they go.',speakers],
 ['Gamepad tester','gamepad-tester','Controllers','Test every button, trigger and stick on an Xbox, PlayStation, Switch or other controller, and spot stick drift.',gamepad],
 ['Vibration test','vibration-test','Controllers','Make your phone buzz to check that the vibration motor works.',vibrate],
  ];

  // ---------- Picking a test
  const list = $("dv-list"), stage = $("dv-stage"); let group = "", stop = null, cur = 0;
  TESTS.forEach(([name, , g], i) => { if (g !== group) { group = g; list.append(el("h3", { textContent: g })); } const b = el("button", { type: "button", className: "fx-chip", textContent: name, onclick: () => pick(i, true) }); b.dataset.i = i; list.append(b); });
  function pick(i, push) {
    try { stop?.(); } catch (e) {} stop = null; cur = i;
    const [name, slug, , desc, fn] = TESTS[i];
    list.querySelectorAll(".fx-chip").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.i === i)));
    $("dv-name").textContent = name; $("dv-desc").textContent = desc; stage.replaceChildren(); stage.dataset.t = slug;
    if (push) history.replaceState(null, "", location.pathname + "?t=" + slug);
    try { stop = fn(stage) || null; } catch (e) { stage.append(el("p", { className: "note error", textContent: "This test couldn't start in your browser: " + e.message })); }
    if (push && innerWidth < 860) $("dv-name").scrollIntoView({ behavior: "smooth", block: "start" });
  }
  const want = TESTS.findIndex((t) => t[1] === new URLSearchParams(location.search).get("t"));
  pick(want >= 0 ? want : 0, false);
})();
