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
  function status(t) { $("status").textContent = t; var w = $("whl-st"); if (w) { var i = document.createElement("i"); i.textContent = "P" + (me.n || "?"); w.replaceChildren(i, document.createTextNode(t)); } }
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
    keepAwake(); audio();
    return Promise.all(asks).then(function (r) { if (r.indexOf("denied") >= 0) { status("Motion access is off. Buttons still work."); } return true; });
  }
  $("veil-b").onclick = function () { unlock(); veil(""); };
  // iPhone only shows the motion prompt from a real click, so there the "Tap to start" button does the unlocking;
  // a pointerdown elsewhere must not use it up first.
  document.addEventListener("pointerdown", function () { if (!unlocked && !needsTap) unlock(); else if (unlocked) audio(); }, { capture: true, passive: true });
  document.addEventListener("click", function () { if (unlocked) audio(); }, { capture: true, passive: true });

  // ---------- sounds played on the phone itself (paddle hits, shots), made on the fly with Web Audio ----------
  var AC = null, master = null, noiseBuf = null;
  function audio() {
    if (!AC) {
      var C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
      AC = new C({ latencyHint: "interactive" });
      var comp = AC.createDynamicsCompressor(); comp.threshold.value = -10; comp.knee.value = 6; comp.ratio.value = 4; comp.attack.value = 0.001; comp.release.value = 0.12;
      master = AC.createGain(); master.gain.value = 0.9; master.connect(comp); comp.connect(AC.destination);
      noiseBuf = AC.createBuffer(1, AC.sampleRate * 1.2, AC.sampleRate); var d = noiseBuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (AC.state === "suspended") AC.resume();
    return AC;
  }
  function env(g, t, a, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); }
  function noise(t, dur, type, f, qv, peak, dec, f2, dest) {
    var s = AC.createBufferSource(); s.buffer = noiseBuf; var fl = AC.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dec); fl.Q.value = qv;
    var g = AC.createGain(); env(g, t, 0.001, peak, dec); s.connect(fl); fl.connect(g); g.connect(dest || master); s.start(t, Math.random() * 0.5); s.stop(t + dur);
  }
  function tone(t, type, f, f2, peak, dec, a, dest) {
    var o = AC.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dec);
    var g = AC.createGain(); env(g, t, a || 0.001, peak, dec); o.connect(g); g.connect(dest || master); o.start(t); o.stop(t + (a || 0) + dec + 0.05);
  }
  var SOUNDS = {
    // Ping pong ball on a wooden paddle: a bright "pock" with a short woody body. v = how hard.
    hit: function (t, v) {
      v = Math.max(0.25, Math.min(1, v));
      tone(t, "sine", 1650 + v * 500, 1250, 0.55 * v + 0.25, 0.045);
      tone(t, "triangle", 820 + v * 160, 610, 0.35 * v + 0.15, 0.06);
      noise(t, 0.03, "bandpass", 3600, 1.4, 0.7 * v + 0.2, 0.012);
      noise(t, 0.08, "bandpass", 1100, 3, 0.25 * v, 0.05);
      if (v > 0.8) { tone(t, "sine", 240, 90, 0.5 * v, 0.09); noise(t + 0.004, 0.2, "lowpass", 5000, 0.7, 0.25, 0.14, 700); }
    },
    // A punchy shot: sharp crack, body that darkens, low thump, room tail, then the action clicking back.
    shot: function (t, v) {
      v = v == null ? 1 : v;
      noise(t, 0.02, "highpass", 2500, 0.7, 1.0 * v, 0.006);
      noise(t, 0.35, "lowpass", 7000, 0.9, 0.9 * v, 0.2, 380);
      tone(t, "sine", 165, 42, 1.0 * v, 0.16);
      tone(t, "square", 95, 40, 0.18 * v, 0.06);
      noise(t + 0.02, 0.6, "bandpass", 850, 0.8, 0.16 * v, 0.42, 300);
      noise(t + 0.085, 0.04, "bandpass", 4200, 6, 0.22 * v, 0.014);
      noise(t + 0.115, 0.04, "bandpass", 3000, 6, 0.18 * v, 0.016);
    },
    empty: function (t) { noise(t, 0.03, "bandpass", 3800, 8, 0.5, 0.012); tone(t, "square", 1900, 1500, 0.05, 0.02); },
    reload: function (t) {
      noise(t, 0.05, "bandpass", 2200, 5, 0.45, 0.02); noise(t + 0.03, 0.18, "bandpass", 1500, 1.2, 0.2, 0.12, 2800);
      noise(t + 0.2, 0.05, "bandpass", 3200, 7, 0.55, 0.018); tone(t + 0.2, "square", 2400, 1800, 0.05, 0.02);
    },
    // Target hit confirmation: a clean two-tone ding.
    ding: function (t, v) { v = v == null ? 1 : v; tone(t, "sine", 1318, 0, 0.35 * v, 0.32); tone(t, "sine", 1976, 0, 0.22 * v, 0.22); tone(t + 0.06, "sine", 2637, 0, 0.12 * v, 0.2); },
    click: function (t) { noise(t, 0.02, "bandpass", 3000, 4, 0.3, 0.01); }
  };
  function play(name, v) { if (!SOUNDS[name] || !audio()) return; try { SOUNDS[name](AC.currentTime + 0.003, v); } catch (e) {} }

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
    if (!again && !unlocked) veil("Tap to start", "Start");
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
    if (d.snd) play(d.snd, d.v);
    if (d.layout) setLayout(d.layout, d.lopt);
    if (d.ammo) { ammo = d.ammo; drawAmmo(); }
    if (d.pong != null) { lastRtt = Math.max(0, Math.round(performance.now() - d.pong)); $("lat").textContent = Math.max(1, Math.round(lastRtt / 2)) + " ms"; $("lat").className = "pad-lat " + (lastRtt < 60 ? "good" : lastRtt < 150 ? "ok" : "bad"); }
  }
  // Heartbeat so the computer can tell a sleeping phone from a still one.
  setInterval(function () { if (room && performance.now() - lastSend > 900) { lastSend = performance.now(); send({ k: mask }, true); } }, 500);

  // ---------- buttons ----------
  function setBtn(b, on) {
    var bit = 1 << BTN.indexOf(b), was = mask;
    mask = on ? mask | bit : mask & ~bit;
    if (mask !== was) {
      send({ b: mask });
      if (on && b === "b" && layout === "trigger") { // shot sound right here, no waiting for the computer
        if (!ammo || ammo[0] > 0) { play("shot"); if (navigator.vibrate) navigator.vibrate(28); if (ammo) { ammo[0]--; drawAmmo(); } } else { play("empty"); if (navigator.vibrate) navigator.vibrate(8); }
      } else if (on && navigator.vibrate) navigator.vibrate(6);
    }
    if (b === "home" && on) { recenter(); wn = null; }
  }
  // ---------- screens: "remote" buttons, or "trigger" (whole screen fires) for shooting games ----------
  var layout = "remote", ammo = null;
  function setLayout(name) {
    var was = layout; layout = name === "trigger" || name === "wheel" ? name : "remote";
    pad.classList.toggle("trig", layout === "trigger"); $("trig").hidden = layout !== "trigger";
    pad.classList.toggle("whl", layout === "wheel"); $("whl").hidden = layout !== "wheel";
    if (layout === "wheel" && was !== "wheel") { wn = null; wheelUI(); clearTimeout(setLayout.h); $("whl-h").classList.remove("gone"); setLayout.h = setTimeout(function () { $("whl-h").classList.add("gone"); }, 7000); }
    drawAmmo();
  }
  // ---------- "wheel": racing games. The phone is held sideways like a steering wheel; GAS and BRAKE stay
  // on the right and left whichever way it is turned (the screen is rotated to match, even with rotation lock).
  var wn = null, wOff = 0, wLast = "";
  // The browser turned the page (rotation lock is off): the screen is redrawn upright again at once, and the
  // player gets a hint to turn rotation lock on, since a turning page drops fingers that are holding a pedal.
  function flipWarn() { var h = $("whl-h"); h.textContent = "The screen turned: turn on your phone's rotation lock so it stays put while you steer."; h.classList.remove("gone"); clearTimeout(flipWarn.t); flipWarn.t = setTimeout(function () { h.classList.add("gone"); }, 6000); if (navigator.vibrate) navigator.vibrate(30); }
  function wheelUI() {
    if (layout !== "wheel") return; requestAnimationFrame(wheelUI);
    if (!q) return;
    var d = qrot([-q[0], -q[1], -q[2], q[3]], [0, 0, -1]); // down, in the phone's own axes
    if (Math.hypot(d[0], d[1]) < 0.35) return; // lying flat: keep the last layout
    var a = Math.atan2(d[0], -d[1]) / D, snap = Math.round(a / 90) * 90, now = performance.now();
    if (wn === null) wn = snap;
    else if (Math.abs(wrap(a - wn)) > 80) { if (!wOff) wOff = now; else if (now - wOff > 600) { wn = snap; wOff = 0; } } else wOff = 0;
    var st = wrap(a - wn), sa = screen.orientation && screen.orientation.angle != null ? screen.orientation.angle : +window.orientation || 0;
    var rot = wrap(-wn - sa), side = Math.abs(rot) === 90, key = rot + "|" + innerWidth + "x" + innerHeight, w = $("whl");
    if (key !== wLast) { if (wLast && wLast.split("|")[0] !== String(rot) && wLast.split("|")[1] !== key.split("|")[1]) flipWarn(); wLast = key; w.style.width = (side ? innerHeight : innerWidth) + "px"; w.style.height = (side ? innerWidth : innerHeight) + "px"; w.style.transform = "translate(-50%,-50%) rotate(" + rot + "deg)"; }
    $("whl-w").style.transform = "rotate(" + Math.max(-120, Math.min(120, st)).toFixed(1) + "deg)";
  }
  function drawAmmo() { var a = $("ammo"); if (!a) return; if (!ammo || layout !== "trigger") { a.textContent = ""; return; } var t = ""; for (var i = 0; i < ammo[1]; i++) t += i < ammo[0] ? "▮" : "▯"; a.textContent = t; a.className = "pad-ammo" + (ammo[0] ? "" : " out"); }
  // Volume buttons: phone browsers don't pass them to web pages, but if one ever does, they fire too.
  addEventListener("keydown", function (e) { if (layout === "trigger" && /^(AudioVolume(Up|Down)|VolumeUp|VolumeDown)$/.test(e.key)) { e.preventDefault(); if (!e.repeat) { setBtn("b", true); setTimeout(function () { setBtn("b", false); }, 60); } } });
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

  // ---------- motion: gyro + orientation fusion ----------
  // q = the phone's rotation as a quaternion (world <- phone; world X east, Y north, Z up; W3C Z-X'-Y''
  // angles). The gyroscope turns q between orientation readings (fast, smooth); each orientation reading
  // pulls it gently back so it never drifts. Everything is sent relative to "center" (the direction the
  // phone pointed when centered), so world Y = toward the screen, X = right, Z = up.
  var D = Math.PI / 180, q = null, ref = null, refQ = [0, 0, 0, 1], gotMotion = false, gyroAt = 0, rot = [0, 0, 0], acc = [0, 0, 0], grav = null, roll = 0;
  function qmul(a, b) { return [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]]; }
  function qnorm(a) { var l = Math.hypot(a[0], a[1], a[2], a[3]) || 1; return [a[0] / l, a[1] / l, a[2] / l, a[3] / l]; }
  function qaxis(x, y, z, ang) { var s2 = Math.sin(ang / 2); return [x * s2, y * s2, z * s2, Math.cos(ang / 2)]; }
  function qrot(a, v) { var t = qmul(qmul(a, [v[0], v[1], v[2], 0]), [-a[0], -a[1], -a[2], a[3]]); return [t[0], t[1], t[2]]; }
  function qeuler(al, be, ga) { return qmul(qmul(qaxis(0, 0, 1, al * D), qaxis(1, 0, 0, be * D)), qaxis(0, 1, 0, ga * D)); }
  function angles(v) { return { yaw: Math.atan2(-v[0], v[1]) / D, pitch: Math.asin(Math.max(-1, Math.min(1, v[2]))) / D }; }
  var wrap = function (a) { return ((a + 540) % 360) - 180; };
  addEventListener("deviceorientation", function (e) {
    if (e.alpha == null && e.beta == null) return;
    if (!gotMotion) { gotMotion = true; send({ hello: { cid: cid, motion: true } }); }
    var m = qeuler(e.alpha || 0, e.beta || 0, e.gamma || 0); roll = e.gamma || 0;
    if (!q || performance.now() - gyroAt > 100) q = m;
    else {
      // Trust the gyro during fast moves (smooth, no lag) and the orientation sensor when slow or still (no drift).
      var sp = Math.hypot(rot[0] - bias[0], rot[1] - bias[1], rot[2] - bias[2]), kk = sp > 250 ? 0.015 : sp > 80 ? 0.05 : 0.14;
      if (q[0] * m[0] + q[1] * m[1] + q[2] * m[2] + q[3] * m[3] < 0) m = [-m[0], -m[1], -m[2], -m[3]];
      q = qnorm([q[0] + (m[0] - q[0]) * kk, q[1] + (m[1] - q[1]) * kk, q[2] + (m[2] - q[2]) * kk, q[3] + (m[3] - q[3]) * kk]);
    }
    if (!ref) recenter(true);
    if (performance.now() - gyroAt > 100) emit(); // with a gyro, updates go out from the faster motion events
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
      calibrate(now);
      var dt = Math.min(0.05, (e.interval > 1 ? e.interval / 1000 : e.interval) || 0.016);
      if (q) {
        // Body rates (deg/s): beta about x, gamma about y, alpha about z.
        var w = [(rot[1] - bias[1]) * D, (rot[2] - bias[2]) * D, (rot[0] - bias[0]) * D], ang = Math.hypot(w[0], w[1], w[2]) * dt;
        if (ang > 1e-6) q = qnorm(qmul(q, qaxis(w[0] / (ang / dt), w[1] / (ang / dt), w[2] / (ang / dt), ang)));
        gyroAt = now;
        emit();
      }
    }
    var m = Math.hypot(acc[0], acc[1], acc[2]), spin = Math.hypot(rot[0] - bias[0], rot[1] - bias[1], rot[2] - bias[2]);
    hist.push([now, m, spin]); while (hist.length && now - hist[0][0] > 90) hist.shift();
    // Swing: a hard, quick move or a fast turn of the wrist. Sent the moment it starts so games react at once.
    if ((m > 11 || spin > 520) && now - swingAt > 300) {
      swingAt = now;
      var d = m > 0.5 ? [acc[0] / m, acc[1] / m, acc[2] / m] : [0, 0, 0];
      // Strength from the strongest moment in the last ~90 ms, so a swing's speed is read the same however it starts.
      var pm = m, ps = spin; hist.forEach(function (x) { pm = Math.max(pm, x[1]); ps = Math.max(ps, x[2]); });
      var out = { g: "swing", v: Math.round(Math.min(1, Math.max((pm - 8) / 24, 0) * 0.55 + Math.min(1, ps / 1100) * 0.6) * 100) / 100, d: d.map(r2) };
      if (q) { // in room terms: up/down, left/right, toward the screen, and twist
        var qr = qmul(refQ, q), aw = qrot(qr, d), v = qrot(qr, [0, 1, 0]), ww = qrot(qr, [rot[1], rot[2], rot[0]]);
        var h = Math.hypot(v[0], v[1]) > 0.2 ? [v[0], v[1]] : [0, 1], hl = Math.hypot(h[0], h[1]); h = [h[0] / hl, h[1] / hl];
        out.up = r2(aw[2]); out.side = r2(aw[0] * h[1] - aw[1] * h[0]); out.fwd = r2(aw[0] * h[0] + aw[1] * h[1]);
        out.twist = Math.round(ww[0] * v[0] + ww[1] * v[1] + ww[2] * v[2]);
      }
      send(out);
    }
    var sg = acc[0] > 8 ? 1 : acc[0] < -8 ? -1 : 0;
    if (sg && sg !== lastSign) { lastSign = sg; flips.push(now); flips = flips.filter(function (t) { return now - t < 800; }); if (flips.length >= 4) { flips = []; send({ g: "shake" }); } }
  });
  function r2(x) { return Math.round(x * 100) / 100; }
  // Gyro calibration: every time the phone rests still for a moment, measure the gyro's tiny constant
  // error (bias) and take it out, so the pointer and paddle don't creep.
  var bias = [0, 0, 0], hist = [], still = null, calibrated = false;
  function calibrate(now) {
    var a = Math.hypot(acc[0], acc[1], acc[2]), r = Math.hypot(rot[0], rot[1], rot[2]);
    if (a < 0.35 && r < 4) {
      if (!still) still = { t: now, n: 0, s: [0, 0, 0] };
      still.n++; still.s[0] += rot[0]; still.s[1] += rot[1]; still.s[2] += rot[2];
      if (now - still.t > 700 && still.n > 20) {
        var k = calibrated ? 0.3 : 1;
        for (var i = 0; i < 3; i++) bias[i] += (still.s[i] / still.n - bias[i]) * k;
        still = null;
        if (!calibrated) { calibrated = true; $("cal").textContent = "Sensors ready"; $("cal").className = "pad-cal ok"; setTimeout(function () { $("cal").classList.add("gone"); }, 1800); }
      }
    } else still = null;
  }
  // Round-trip time to the game, shown on the pad.
  setInterval(function () { if (room) send({ ping: Math.round(performance.now()), rtt: lastRtt }); }, 2000);
  var lastRtt = 0;
  function r4(x) { return Math.round(x * 10000) / 10000; }
  function emit() {
    var now = performance.now();
    if (!room || !q || now - lastSend < 10) return; // ~100 updates a second
    lastSend = now;
    var qr = qmul(refQ, q), p = angles(qrot(q, [0, 1, 0])), aw = qrot(qr, acc), ww = qrot(qr, [rot[1], rot[2], rot[0]]);
    send({ s: [Math.round(wrap(ref.yaw - p.yaw) * 1000) / 1000, Math.round((p.pitch - ref.pitch) * 1000) / 1000, Math.round(roll * 10) / 10, r2(acc[0]), r2(acc[1]), r2(acc[2]), Math.round(rot[0]), Math.round(rot[1]), Math.round(rot[2]), mask, seq++,
      r4(qr[0]), r4(qr[1]), r4(qr[2]), r4(qr[3]), r2(aw[0]), r2(aw[1]), r2(aw[2]), Math.round(ww[0]), Math.round(ww[1]), Math.round(ww[2])] }, true);
  }
  function recenter(quiet) {
    if (!q) return;
    var v = qrot(q, [0, 1, 0]);
    // Use where the top of the phone points; if it points straight up or down, use the back of the phone.
    if (Math.abs(v[2]) > 0.85) { var b = qrot(q, [0, 0, -1]); v = [b[0], b[1], 0]; }
    ref = angles(v);
    refQ = qaxis(0, 0, 1, -ref.yaw * D);
    if (quiet === true) return;
    send({ g: "center" });
    pad.classList.remove("flash"); void pad.offsetWidth; pad.classList.add("flash");
    if (navigator.vibrate) navigator.vibrate(20);
    $("hint").textContent = "Centered. Tap Center again if it drifts."; clearTimeout(recenter.h); recenter.h = setTimeout(function () { $("hint").classList.add("gone"); }, 2500);
  }

  // ---------- start ----------
  if (code) connect(false); else show("join");
})();
