/* Wezzet Phone Remote: the phone side. Scanning the game's QR code opens /pad?c=CODE and connects
   straight away. Sends where the phone points (gyro + orientation fusion), tilt, swings, shakes and
   buttons to the computer over a direct WebRTC channel, keeps the screen on, and reconnects to the
   same player slot by itself after the phone sleeps or the network drops. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var BTN = ["a", "b", "up", "down", "left", "right", "minus", "plus", "home", "one", "two"];
  var store = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  var cid = store.get("wz-pad-cid");
  if (!cid) { cid = Math.random().toString(36).slice(2, 12) + Date.now().toString(36).slice(-4); store.set("wz-pad-cid", cid); }
  var q = new URLSearchParams(location.search);
  var code = (q.get("c") || q.get("join") || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
  var room = null, joining = false, wantOn = false, tries = 0, retryT = 0, mask = 0, seq = 0, lastSend = 0, wake = null;
  var me = { n: 0, color: "" };

  // ---------- screens ----------
  function show(id) { ["join", "pad"].forEach(function (s) { $(s).hidden = s !== id; }); }
  function status(t) { $("status").textContent = t; }
  function veil(t, btn) { $("veil").hidden = !t; $("veil-t").textContent = t || ""; $("veil-b").hidden = !btn; if (btn) $("veil-b").textContent = btn; }
  $("code").value = code;
  $("name").value = store.get("wz-pad-name") || "";
  var needsTap = [window.DeviceOrientationEvent, window.DeviceMotionEvent].some(function (E) { return E && typeof E.requestPermission === "function"; });

  // One tap does everything a browser only allows after a tap: motion access (iPhone), full screen, screen lock.
  var unlocked = false;
  function unlock() {
    if (unlocked) return Promise.resolve(true); unlocked = true;
    var asks = [];
    [window.DeviceOrientationEvent, window.DeviceMotionEvent].forEach(function (E) { if (E && typeof E.requestPermission === "function") asks.push(E.requestPermission().catch(function () { return "denied"; })); });
    try { var de = document.documentElement; if (de.requestFullscreen && matchMedia("(pointer:coarse)").matches) de.requestFullscreen({ navigationUI: "hide" }).then(function () { if (screen.orientation && screen.orientation.lock) screen.orientation.lock("portrait").catch(function () {}); }, function () {}); } catch (e) {}
    keepAwake();
    return Promise.all(asks).then(function (r) { if (r.indexOf("denied") >= 0) { status("Motion access is off. Buttons still work."); } return true; });
  }
  $("veil-b").onclick = function () { unlock(); veil(""); };
  document.addEventListener("pointerdown", function () { if (!unlocked && !needsTap) unlock(); }, { capture: true, passive: true });

  // ---------- keep the screen on ----------
  function keepAwake() {
    try { if (navigator.wakeLock && !wake) navigator.wakeLock.request("screen").then(function (w) { wake = w; w.addEventListener("release", function () { wake = null; }); }, function () {}); } catch (e) {}
  }
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) return;
    keepAwake();
    if (wantOn && !room && !joining) connect(true); // phone woke up: straight back in
  });
  addEventListener("pageshow", function () { if (wantOn && !room && !joining) connect(true); });
  addEventListener("online", function () { if (wantOn && !room && !joining) connect(true); });

  // ---------- connecting ----------
  $("f").onsubmit = function (e) {
    e.preventDefault();
    code = $("code").value.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (code.length < 4) { $("err").textContent = "Type the code from the computer screen."; return; }
    store.set("wz-pad-name", $("name").value.trim());
    unlock(); connect(false);
  };
  function connect(again) {
    if (joining) return;
    joining = true; wantOn = true; clearTimeout(retryT);
    show("pad"); $("pad").classList.add("off");
    status(again ? "Reconnecting..." : "Connecting...");
    if (!again && !unlocked && needsTap) veil("Tap to start", "Start");
    history.replaceState(null, "", "/pad?c=" + code);
    WezzetMP.join(code, { player: (store.get("wz-pad-name") || "").slice(0, 16) || "Player" }).then(function (r) {
      joining = false; tries = 0; room = r;
      $("pad").classList.remove("off");
      room.on("message", onMsg);
      room.on("close", function (why) {
        room = null; $("pad").classList.add("off");
        if (why === "left") return;
        status("Connection lost. Reconnecting..."); retry();
      });
      send({ hello: { cid: cid, name: store.get("wz-pad-name") || "", motion: gotMotion, os: /iPhone|iPad|Macintosh/.test(navigator.userAgent) && "ontouchend" in document ? "ios" : /Android/.test(navigator.userAgent) ? "android" : "other" } });
      status(me.n ? "Player " + me.n : "Connected");
    }, function (err) {
      joining = false;
      if (/not found|no room|ended|closed|already started|full/i.test(err.message)) {
        wantOn = false; veil(""); show("join");
        $("err").textContent = /full/i.test(err.message) ? "That game is full." : again ? "The game on the computer was closed. Scan the new code on its screen." : "No game with that code. Check the code on the computer.";
        return;
      }
      status("Can't reach the game. Trying again..."); retry();
    });
  }
  function retry() {
    if (!wantOn) return;
    tries++;
    if (tries > 40) { wantOn = false; show("join"); $("err").textContent = "Couldn't reconnect. Scan the code on the computer again."; return; }
    retryT = setTimeout(function () { if (!document.hidden && !room) connect(true); }, Math.min(5000, 400 * tries));
  }
  function send(d, fast) { if (room && !room.closed) room.send(d, room.host, fast ? { fast: true } : undefined); }
  function onMsg(d) {
    if (!d) return;
    if (d.you) { me = d.you; $("me").textContent = "P" + d.you.n; $("me").style.background = d.you.color; document.body.style.setProperty("--me", d.you.color); status("Player " + d.you.n); if (d.you.full) { status("Game is full"); } }
    if (d.rumble && navigator.vibrate) navigator.vibrate(d.rumble);
    if (d.text) status(String(d.text));
  }
  // Heartbeat so the computer can tell a sleeping phone from a still one.
  setInterval(function () { if (room && performance.now() - lastSend > 900) { lastSend = performance.now(); send({ k: mask }, true); } }, 500);

  // ---------- buttons ----------
  function setBtn(b, on) {
    var bit = 1 << BTN.indexOf(b), was = mask;
    mask = on ? mask | bit : mask & ~bit;
    if (mask !== was) { send({ b: mask }); if (on && navigator.vibrate) navigator.vibrate(6); }
    if (b === "home" && on) recenter();
  }
  var held = {};
  function press(el, id) { if (held[id] === el) return; release(id); held[id] = el; el.classList.add("on"); setBtn(el.dataset.b, true); }
  function release(id) {
    var el = held[id]; if (!el) return; delete held[id];
    for (var k in held) if (held[k] === el) return;
    el.classList.remove("on"); setBtn(el.dataset.b, false);
  }
  var pad = $("pad");
  pad.addEventListener("pointerdown", function (e) { var el = e.target.closest("[data-b]"); if (!el) return; e.preventDefault(); try { pad.setPointerCapture(e.pointerId); } catch (x) {} press(el, e.pointerId); });
  pad.addEventListener("pointermove", function (e) { if (!held[e.pointerId]) return; var el = document.elementFromPoint(e.clientX, e.clientY); el = el && el.closest("[data-b]"); if (el && el !== held[e.pointerId] && el.parentNode === held[e.pointerId].parentNode) press(el, e.pointerId); });
  ["pointerup", "pointercancel"].forEach(function (t) { pad.addEventListener(t, function (e) { release(e.pointerId); }); });
  pad.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  document.addEventListener("touchmove", function (e) { e.preventDefault(); }, { passive: false }); // no pull-to-refresh or scrolling mid-game
  $("center").onclick = recenter;

  // ---------- motion: gyro + orientation fusion ----------
  // R = the phone's rotation (W3C Z-X'-Y'' Euler angles). v = the direction the top of the phone points, in
  // world space. Between orientation readings, v is moved by the gyroscope (fast and smooth); every
  // orientation reading then pulls it gently back, so it never drifts.
  var D = Math.PI / 180, R = null, v = null, ref = null, gotMotion = false, gyroAt = 0, rot = [0, 0, 0], acc = [0, 0, 0], grav = null, roll = 0;
  function mat(a, b, g) {
    a *= D; b *= D; g *= D;
    var ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cg = Math.cos(g), sg = Math.sin(g);
    return [ca * cg - sa * sb * sg, -sa * cb, ca * sg + sa * sb * cg, sa * cg + ca * sb * sg, ca * cb, sa * sg - ca * sb * cg, -cb * sg, sb, cb * cg];
  }
  function mul(M, x) { return [M[0] * x[0] + M[1] * x[1] + M[2] * x[2], M[3] * x[0] + M[4] * x[1] + M[5] * x[2], M[6] * x[0] + M[7] * x[1] + M[8] * x[2]]; }
  function norm(x) { var l = Math.hypot(x[0], x[1], x[2]) || 1; return [x[0] / l, x[1] / l, x[2] / l]; }
  function angles(x) { return { yaw: Math.atan2(-x[0], x[1]) / D, pitch: Math.asin(Math.max(-1, Math.min(1, x[2]))) / D }; }
  var wrap = function (a) { return ((a + 540) % 360) - 180; };
  addEventListener("deviceorientation", function (e) {
    if (e.alpha == null && e.beta == null) return;
    if (!gotMotion) { gotMotion = true; send({ hello: { cid: cid, motion: true } }); }
    R = mat(e.alpha || 0, e.beta || 0, e.gamma || 0); roll = e.gamma || 0;
    var vo = [R[1], R[4], R[7]];
    // Fresh gyro data: trust it for quick moves and only correct slowly. No gyro: use the reading as is.
    v = !v || performance.now() - gyroAt > 100 ? vo : norm([v[0] + (vo[0] - v[0]) * 0.12, v[1] + (vo[1] - v[1]) * 0.12, v[2] + (vo[2] - v[2]) * 0.12]);
    if (!ref) recenter(true);
    emit();
  });
  var swingAt = 0, flips = [], lastSign = 0;
  addEventListener("devicemotion", function (e) {
    var a = e.acceleration, g = e.accelerationIncludingGravity, r = e.rotationRate, now = performance.now();
    if (a && a.x != null) acc = [a.x || 0, a.y || 0, a.z || 0];
    else if (g && g.x != null) {
      if (!grav) grav = [g.x, g.y, g.z];
      grav = [grav[0] * 0.9 + g.x * 0.1, grav[1] * 0.9 + g.y * 0.1, grav[2] * 0.9 + g.z * 0.1];
      acc = [g.x - grav[0], g.y - grav[1], g.z - grav[2]];
    }
    if (r && r.alpha != null) {
      rot = [r.alpha || 0, r.beta || 0, r.gamma || 0];
      var dt = Math.min(0.05, (e.interval > 1 ? e.interval / 1000 : e.interval) || 0.016);
      if (R && v) {
        // Body rates (deg/s): alpha about z, beta about x, gamma about y. Into world space, then rotate v.
        var w = mul(R, [rot[1] * D, rot[2] * D, rot[0] * D]);
        v = norm([v[0] + (w[1] * v[2] - w[2] * v[1]) * dt, v[1] + (w[2] * v[0] - w[0] * v[2]) * dt, v[2] + (w[0] * v[1] - w[1] * v[0]) * dt]);
        gyroAt = now;
        emit();
      }
    }
    var m = Math.hypot(acc[0], acc[1], acc[2]);
    // Swing: a hard, quick move. Sent the moment it starts so games can react with no delay.
    if (m > 12 && now - swingAt > 300) {
      swingAt = now;
      var spin = Math.hypot(rot[0], rot[1], rot[2]), d = [acc[0] / m, acc[1] / m, acc[2] / m];
      var out = { g: "swing", v: Math.round(Math.min(1, (m - 8) / 28 + spin / 2500) * 100) / 100, d: d.map(r2) };
      if (R && v) { // also in screen terms: up/down, left/right, toward the screen, and twist
        var aw = norm(mul(R, d)), h = norm([v[0], v[1], 0]), right = [h[1], -h[0], 0], ww = mul(R, [rot[1], rot[2], rot[0]]);
        out.up = r2(aw[2]); out.side = r2(aw[0] * right[0] + aw[1] * right[1]); out.fwd = r2(aw[0] * h[0] + aw[1] * h[1]);
        out.twist = Math.round(ww[0] * v[0] + ww[1] * v[1] + ww[2] * v[2]);
      }
      send(out);
    }
    var s = acc[0] > 8 ? 1 : acc[0] < -8 ? -1 : 0;
    if (s && s !== lastSign) { lastSign = s; flips.push(now); flips = flips.filter(function (t) { return now - t < 800; }); if (flips.length >= 4) { flips = []; send({ g: "shake" }); } }
  });
  function r2(x) { return Math.round(x * 100) / 100; }
  function emit() {
    var now = performance.now();
    if (!room || !v || now - lastSend < 10) return; // ~100 updates a second
    lastSend = now;
    var p = angles(v);
    send({ s: [Math.round(wrap(ref.yaw - p.yaw) * 1000) / 1000, Math.round((p.pitch - ref.pitch) * 1000) / 1000, Math.round(roll * 10) / 10, r2(acc[0]), r2(acc[1]), r2(acc[2]), Math.round(rot[0]), Math.round(rot[1]), Math.round(rot[2]), mask, seq++] }, true);
  }
  function recenter(quiet) {
    if (!v) return;
    ref = angles(v);
    if (quiet === true) return;
    send({ g: "center" });
    pad.classList.remove("flash"); void pad.offsetWidth; pad.classList.add("flash");
    if (navigator.vibrate) navigator.vibrate(20);
    $("hint").textContent = "Centered. Tap ⌂ any time the pointer drifts.";
  }

  // ---------- start ----------
  if (code) connect(false); else show("join");
})();
