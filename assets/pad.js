/* Wezzet Phone Remote: the phone side. Sends where the phone points (from its motion sensors),
   tilt, swings, shakes and button presses to the computer over a direct WebRTC channel. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var BTN = ["a", "b", "up", "down", "left", "right", "minus", "plus", "home", "one", "two"];
  var q = new URLSearchParams(location.search);
  var room = null, mask = 0, seq = 0, yaw0 = null, pitch0 = 0, last = { yaw: 0, pitch: 0, roll: 0 };
  var acc = [0, 0, 0], rot = [0, 0, 0], grav = null, lastSend = 0, gotMotion = false, wake = null;
  $("code").value = (q.get("c") || q.get("join") || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
  try { $("name").value = localStorage.getItem("wz-pad-name") || ""; } catch (e) {}
  if ($("code").value) $("name").focus();

  function sensors() {
    // iPhone/iPad: motion access needs a tap and a yes.
    var asks = [];
    [window.DeviceOrientationEvent, window.DeviceMotionEvent].forEach(function (E) { if (E && typeof E.requestPermission === "function") asks.push(E.requestPermission().catch(function () { return "denied"; })); });
    return Promise.all(asks).then(function (r) { return r.indexOf("denied") < 0; });
  }
  function keepAwake() {
    try { if (navigator.wakeLock) navigator.wakeLock.request("screen").then(function (w) { wake = w; }, function () {}); } catch (e) {}
  }
  document.addEventListener("visibilitychange", function () { if (!document.hidden && room) keepAwake(); });

  $("f").onsubmit = function (e) {
    e.preventDefault();
    var code = $("code").value.toUpperCase().replace(/[^A-Z0-9]/g, ""), name = $("name").value.trim().slice(0, 16) || "Player";
    if (code.length < 4) { $("err").textContent = "Type the code from the computer screen."; return; }
    try { localStorage.setItem("wz-pad-name", $("name").value.trim()); } catch (e2) {}
    $("go").disabled = true; $("err").textContent = "";
    var okSensors = sensors();
    try { var de = document.documentElement; if (de.requestFullscreen) de.requestFullscreen({ navigationUI: "hide" }).then(function () { if (screen.orientation && screen.orientation.lock) screen.orientation.lock("portrait").catch(function () {}); }, function () {}); } catch (e3) {}
    keepAwake();
    $("go").textContent = "Connecting...";
    Promise.all([okSensors, WezzetMP.join(code, { player: name })]).then(function (r) {
      room = r[1];
      history.replaceState(null, "", "/pad?c=" + code);
      $("join").hidden = true; $("pad").hidden = false;
      status(r[0] ? "Connected" : "Connected. Motion is off: allow Motion & Orientation access to point.");
      room.on("message", onMsg);
      room.on("close", function () { status("Disconnected"); setTimeout(function () { $("pad").hidden = true; $("join").hidden = false; $("go").disabled = false; $("go").textContent = "Connect again"; $("err").textContent = "The game closed or the connection dropped."; }, 900); room = null; });
      send({ hello: { motion: true, ua: /iPhone|iPad/.test(navigator.userAgent) ? "ios" : /Android/.test(navigator.userAgent) ? "android" : "other" } });
      setTimeout(function () { if (!gotMotion) { status("No motion sensor found: buttons only."); send({ hello: { motion: false } }); } }, 2500);
    }, function (err) {
      $("go").disabled = false; $("go").textContent = "Connect";
      $("err").textContent = /not found|no room|ended|closed/i.test(err.message) ? "No game with that code. Check the code on the computer." : err.message;
    });
  };

  function status(t) { $("status").textContent = t; }
  function send(d, fast) { if (room && !room.closed) room.send(d, room.host, fast ? { fast: true } : undefined); }
  function onMsg(d) {
    if (!d) return;
    if (d.you) { $("me").textContent = "P" + d.you.n; $("me").style.background = d.you.color; $("pad").style.borderTop = "4px solid " + d.you.color; status("Player " + d.you.n); }
    if (d.rumble && navigator.vibrate) navigator.vibrate(d.rumble);
    if (d.text) status(String(d.text));
  }

  // ---- buttons ----
  function setBtn(b, on) {
    var bit = 1 << BTN.indexOf(b), was = mask;
    mask = on ? mask | bit : mask & ~bit;
    if (mask !== was) { send({ b: mask }); if (on && navigator.vibrate) navigator.vibrate(8); }
    if (b === "home" && on) recenter();
  }
  var held = {}; // pointerId -> button element
  function press(el, id) { if (held[id] === el) return; release(id); held[id] = el; el.classList.add("on"); setBtn(el.dataset.b, true); }
  function release(id) {
    var el = held[id]; if (!el) return; delete held[id];
    for (var k in held) if (held[k] === el) return; // another finger still holds it
    el.classList.remove("on"); setBtn(el.dataset.b, false);
  }
  var pad = $("pad");
  pad.addEventListener("pointerdown", function (e) { var el = e.target.closest("[data-b]"); if (!el) return; e.preventDefault(); try { pad.setPointerCapture(e.pointerId); } catch (x) {} press(el, e.pointerId); });
  // Slide a finger between d-pad arrows without lifting it.
  pad.addEventListener("pointermove", function (e) { if (!held[e.pointerId]) return; var el = document.elementFromPoint(e.clientX, e.clientY); el = el && el.closest("[data-b]"); if (el && el !== held[e.pointerId] && el.parentNode === held[e.pointerId].parentNode) press(el, e.pointerId); });
  ["pointerup", "pointercancel"].forEach(function (t) { pad.addEventListener(t, function (e) { release(e.pointerId); }); });
  pad.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  $("center").onclick = recenter;
  function recenter() { yaw0 = last.yaw; pitch0 = last.pitch; send({ g: "center" }); pad.classList.remove("flash"); void pad.offsetWidth; pad.classList.add("flash"); $("hint").textContent = "Centered. Tap Recenter or ⌂ any time the pointer drifts."; }

  // ---- motion ----
  var R = Math.PI / 180, wrap = function (a) { return ((a + 540) % 360) - 180; };
  addEventListener("deviceorientation", function (e) {
    if (e.alpha == null && e.beta == null) return;
    gotMotion = true;
    // Direction the top of the phone points, in world space (W3C Z-X'-Y'' angles), so aiming works
    // whether the phone is held flat or upright.
    var a = (e.alpha || 0) * R, b = (e.beta || 0) * R;
    var vx = -Math.sin(a) * Math.cos(b), vy = Math.cos(a) * Math.cos(b), vz = Math.sin(b);
    last.yaw = Math.atan2(-vx, vy) / R; last.pitch = Math.asin(Math.max(-1, Math.min(1, vz))) / R; last.roll = e.gamma || 0;
    if (yaw0 === null) { yaw0 = last.yaw; pitch0 = last.pitch; }
    var now = performance.now();
    if (now - lastSend < 9) return; // at most ~110 a second
    lastSend = now;
    var r2 = function (x) { return Math.round(x * 100) / 100; };
    send({ s: [r2(wrap(yaw0 - last.yaw)), r2(last.pitch - pitch0), r2(last.roll), r2(acc[0]), r2(acc[1]), r2(acc[2]), r2(rot[0]), r2(rot[1]), r2(rot[2]), mask, seq++] }, true);
  });
  var swingAt = 0, peak = 0, flips = [], lastSign = 0;
  addEventListener("devicemotion", function (e) {
    var a = e.acceleration, g = e.accelerationIncludingGravity, r = e.rotationRate;
    if (a && a.x != null) acc = [a.x || 0, a.y || 0, a.z || 0];
    else if (g && g.x != null) { // no gravity-free reading: take gravity out with a low-pass filter
      if (!grav) grav = [g.x, g.y, g.z];
      grav = [grav[0] * 0.9 + g.x * 0.1, grav[1] * 0.9 + g.y * 0.1, grav[2] * 0.9 + g.z * 0.1];
      acc = [g.x - grav[0], g.y - grav[1], g.z - grav[2]];
    }
    if (r) rot = [r.alpha || 0, r.beta || 0, r.gamma || 0];
    var m = Math.sqrt(acc[0] * acc[0] + acc[1] * acc[1] + acc[2] * acc[2]), now = performance.now();
    // Swing: a hard, quick push. Sent the moment it starts so games can react without delay.
    if (m > 13 && now - swingAt > 320) {
      swingAt = now; peak = m;
      var spin = Math.sqrt(rot[0] * rot[0] + rot[1] * rot[1] + rot[2] * rot[2]);
      send({ g: "swing", v: Math.round(Math.min(1, (m - 9) / 30 + spin / 2000) * 100) / 100, d: [acc[0] / m, acc[1] / m, acc[2] / m].map(function (x) { return Math.round(x * 100) / 100; }) });
    }
    // Shake: 4 or more back-and-forth jolts within 0.8 s.
    var s = acc[0] > 8 ? 1 : acc[0] < -8 ? -1 : 0;
    if (s && s !== lastSign) { lastSign = s; flips.push(now); flips = flips.filter(function (t) { return now - t < 800; }); if (flips.length >= 4) { flips = []; send({ g: "shake" }); } }
  });
})();
