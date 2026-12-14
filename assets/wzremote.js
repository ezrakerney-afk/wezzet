/* Wezzet Phone Remote: use phones like motion controllers for a game on a nearby computer.
   Guide: https://wezzet.com/phone-remote
   <script src="https://wezzet.com/host/remote.js"></script>
   var remote = WezzetRemote.start({ max: 4 });
   remote.on("press", function (p, button) { ... });   p.x / p.y = where that phone points (0..1)
   Players scan the QR code (or open wezzet.com/pad and type the code). Phones connect peer to peer
   (WebRTC, through Wezzet Multiplayer), so motion data never goes through a server. A phone that sleeps
   or drops comes back as the same player by itself. */
(function () {
  "use strict";
  if (window.WezzetRemote) return;
  var ORIGIN = "https://wezzet.com";
  try { var cs = document.currentScript; if (cs && cs.src) ORIGIN = new URL(cs.src).origin; } catch (e) {}
  var BTN = ["a", "b", "up", "down", "left", "right", "minus", "plus", "home", "one", "two"];
  var COLORS = ["#e5484d", "#3e8ef7", "#30a46c", "#f5a524", "#a879f0", "#12a5b0", "#e8618c", "#8d6e3f"];
  var GRACE = 300000; // a disconnected phone keeps its player slot for 5 minutes
  var STALE = 2500;   // no data this long = phone asleep or out of range

  function load(src, test) {
    return new Promise(function (res, rej) {
      if (test()) return res();
      var s = document.createElement("script"); s.src = src; s.async = true;
      s.onload = function () { test() ? res() : rej(new Error("Couldn't load " + src)); };
      s.onerror = function () { rej(new Error("Couldn't load " + src)); };
      document.head.appendChild(s);
    });
  }
  // One Euro filter: steady when the phone is still, no lag when it moves fast.
  function Euro(minCut, beta) { this.min = minCut; this.beta = beta; this.x = null; this.dx = 0; this.t = 0; }
  Euro.prototype.f = function (x, t) {
    if (this.x === null) { this.x = x; this.t = t; return x; }
    var dt = Math.max(0.002, (t - this.t) / 1000); this.t = t;
    var a = function (cut) { var r = 2 * Math.PI * cut * dt; return r / (r + 1); };
    var dx = (x - this.x) / dt; this.dx += a(1.5) * (dx - this.dx);
    this.x += a(this.min + this.beta * Math.abs(this.dx)) * (x - this.x);
    return this.x;
  };

  function Remote(opt) {
    this.opt = opt; this.max = Math.max(1, Math.min(8, opt.max || 4));
    this.range = opt.range || 22; // degrees of turn from the middle of the screen to its left/right edge
    this.players = []; this.code = ""; this.link = ""; this.ready = false;
    this._h = {}; this._peer = {}; this._wait = {};
    this.camera = new CamFusion(this);
  }
  Remote.prototype.on = function (ev, fn) { (this._h[ev] = this._h[ev] || []).push(fn); return this; };
  Remote.prototype.off = function (ev, fn) { this._h[ev] = (this._h[ev] || []).filter(function (f) { return f !== fn; }); return this; };
  Remote.prototype._emit = function (ev) { var a = [].slice.call(arguments, 1); (this._h[ev] || []).slice().forEach(function (f) { try { f.apply(null, a); } catch (e) { setTimeout(function () { throw e; }); } }); };
  Remote.prototype.player = function (n) { return this.players.filter(function (p) { return p.n === n; })[0] || null; };
  Remote.prototype.connected = function () { return this.players.filter(function (p) { return p.connected; }); };

  Remote.prototype._begin = function () {
    var self = this;
    var mp = load(ORIGIN + "/host/mp.js", function () { return !!window.WezzetMP; });
    var qr = load(ORIGIN + "/vendor/qrcode-generator-2.0.4.js", function () { return !!window.qrcode; }).catch(function () {});
    return Promise.all([mp, qr]).then(function () {
      // Room for every phone, plus spare places for phones coming back while their old link closes.
      return WezzetMP.create({ max: Math.min(16, self.max * 2 + 1), public: false, name: self.opt.name || "Phone remote", player: "Screen" });
    }).then(function (room) {
      self.room = room; self.code = room.code; self.link = ORIGIN + "/pad?c=" + room.code; self.ready = true;
      room.on("join", function (m) { self._wait[m.id] = setTimeout(function () { self._attach(m.id, m.id, m.name); }, 2500); });
      room.on("leave", function (m) { self._lost(m.id); });
      room.on("message", function (d, from) { self._msg(d, from); });
      room.on("close", function (why) { self.ready = false; self.players.forEach(function (p) { p.connected = false; }); self._emit("close", why); self._draw(); });
      if (self.opt.overlay !== false) self._ui();
      if (self.opt.camera) self.camera.offer(typeof self.opt.camera === "object" ? self.opt.camera : {});
      self._tick();
      self._emit("ready", self);
      return self;
    }, function (e) { self._emit("error", e); throw e; });
  };
  // A phone said hello (or never did): give it its old slot back, or a new one.
  Remote.prototype._attach = function (peer, cid, name, motion) {
    clearTimeout(this._wait[peer]); delete this._wait[peer];
    var p = this.players.filter(function (x) { return x.cid === cid; })[0], back = !!p;
    if (!p && this.players.length >= this.max) {
      // Full: reuse the slot of the phone that has been gone longest, if any.
      var gone = this.players.filter(function (x) { return !x.connected; }).sort(function (a, b) { return a.lostAt - b.lostAt; })[0];
      if (!gone) { this.room.send({ text: "This game is full (" + this.max + " phones).", you: { n: 0, color: "#3a3a40", full: true } }, peer); return; }
      this._remove(gone);
    }
    if (p) { if (p.peer && p.peer !== peer) delete this._peer[p.peer]; }
    else {
      var used = this.players.map(function (x) { return x.n; }), n = 1;
      while (used.indexOf(n) >= 0) n++;
      p = { cid: cid, n: n, name: "", color: COLORS[(n - 1) % COLORS.length], x: 0.5, y: 0.5, inside: true, yaw: 0, pitch: 0, roll: 0,
        accel: { x: 0, y: 0, z: 0 }, gyro: { alpha: 0, beta: 0, gamma: 0 }, buttons: {}, motion: false, connected: false, at: 0 };
      BTN.forEach(function (b) { p.buttons[b] = false; });
      this.players.push(p); this.players.sort(function (a, b) { return a.n - b.n; });
    }
    p.peer = peer; p.id = peer; this._peer[peer] = p;
    p.name = String(name && name !== "Player" ? name : p.name || "Player " + p.n).slice(0, 16);
    if (motion != null) p.motion = !!motion;
    p._seq = -1; p.at = performance.now(); p._ex = new Euro(1.4, 0.035); p._ey = new Euro(1.4, 0.035);
    var was = p.connected; p.connected = true;
    this.room.send({ you: { n: p.n, color: p.color, max: this.max }, layout: p._layout || "remote", lopt: p._lopt || null, ammo: p._ammo || null }, peer);
    if (!back) this._emit("connect", p); else if (!was) this._emit("reconnect", p);
    this._draw();
  };
  Remote.prototype._lost = function (peer) {
    clearTimeout(this._wait[peer]); delete this._wait[peer];
    var p = this._peer[peer]; if (!p) return;
    delete this._peer[peer];
    if (p.peer !== peer) return;
    p.peer = null; this._down(p);
  };
  Remote.prototype._down = function (p) {
    if (!p.connected) return;
    p.connected = false; p.lostAt = Date.now();
    var self = this; BTN.forEach(function (b) { if (p.buttons[b]) { p.buttons[b] = false; self._emit("button", p, b, false); self._emit("release", p, b); } });
    this._emit("disconnect", p); this._draw();
  };
  Remote.prototype._remove = function (p) {
    this.players = this.players.filter(function (x) { return x !== p; });
    if (p.peer) delete this._peer[p.peer];
    if (p._cur) p._cur.remove();
    this._emit("leave", p); this._draw();
  };
  Remote.prototype._tick = function () {
    var self = this;
    setInterval(function () {
      var now = performance.now(), wall = Date.now();
      self.players.slice().forEach(function (p) {
        if (p.connected && now - p.at > STALE) self._down(p);
        if (!p.connected && wall - p.lostAt > GRACE) self._remove(p);
      });
    }, 500);
    if (this.opt.cursors === false) return;
    (function frame() { self.players.forEach(function (p) { self._cursor(p); }); requestAnimationFrame(frame); })();
  };
  Remote.prototype._buttons = function (p, mask) {
    for (var i = 0; i < BTN.length; i++) {
      var d = !!(mask & (1 << i));
      if (d !== p.buttons[BTN[i]]) { p.buttons[BTN[i]] = d; this._emit("button", p, BTN[i], d); this._emit(d ? "press" : "release", p, BTN[i]); }
    }
  };
  Remote.prototype._msg = function (d, from) {
    if (!d) return;
    if (d.hello) {
      var known = this._peer[from.id];
      if (known && known.cid === d.hello.cid) { if (d.hello.motion != null) known.motion = !!d.hello.motion; if (d.hello.name) known.name = String(d.hello.name).slice(0, 16); this._draw(); return; }
      return this._attach(from.id, String(d.hello.cid || from.id).slice(0, 40), d.hello.name || from.name, d.hello.motion);
    }
    var p = this._peer[from.id]; if (!p) return;
    p.at = performance.now();
    if (!p.connected) { p.connected = true; this._emit("reconnect", p); this._draw(); }
    if (d.s) {
      var s = d.s; if (s[10] <= p._seq && p._seq - s[10] < 1000) return; // older packet arriving late: skip
      p._seq = s[10]; p.motion = true;
      var t = p.at, w = this.opt.width || innerWidth, h = this.opt.height || innerHeight, D = Math.PI / 180;
      p.yaw = s[0]; p.pitch = s[1]; p.roll = s[2];
      p.accel = { x: s[3], y: s[4], z: s[5] }; p.gyro = { alpha: s[6], beta: s[7], gamma: s[8] };
      if (s.length >= 21) { // full 3D rotation (room axes: x right, y toward the screen, z up) + motion in room axes
        p.quat = { x: s[11], y: s[12], z: s[13], w: s[14] }; p.qt = performance.now(); p.move = { x: s[15], y: s[16], z: s[17] }; p.turn = { x: s[18], y: s[19], z: s[20] };
        this.camera.imu(p);
      }
      // Pointer = where the phone's direction meets the screen (like a laser pointer), lightly smoothed.
      var th = Math.tan(this.range * D), tv = th * h / w;
      var rx = 0.5 + Math.tan(Math.max(-80, Math.min(80, p.yaw)) * D) / (2 * th);
      var ry = 0.5 - Math.tan(Math.max(-80, Math.min(80, p.pitch)) * D) / (2 * tv);
      p.x = p._ex.f(rx, t); p.y = p._ey.f(ry, t);
      p.inside = p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1;
      this._buttons(p, s[9]);
      this._emit("move", p);
    } else if (typeof d.b === "number") this._buttons(p, d.b);
    else if (typeof d.k === "number") this._buttons(p, d.k);
    else if (d.g === "swing") this._emit("swing", p, { strength: +d.v || 0, x: d.d && d.d[0] || 0, y: d.d && d.d[1] || 0, z: d.d && d.d[2] || 0, up: +d.up || 0, side: +d.side || 0, forward: +d.fwd || 0, twist: +d.twist || 0 });
    else if (d.g === "shake") this._emit("shake", p);
    else if (d.ping != null) { this.room.send({ pong: d.ping }, p.peer); if (d.rtt) p.latency = Math.round(d.rtt / 2); }
    else if (d.g === "center") { p._ex.x = null; p._ey.x = null; p._wn = null; this._emit("recenter", p); }
  };
  // Vibrate a phone (Android; iPhones ignore it). ms can be a pattern array.
  Remote.prototype.rumble = function (p, ms) { if (p && p.peer && this.room) this.room.send({ rumble: ms || 60 }, p.peer); };
  // Show a short line of text on a phone, e.g. its score.
  // Play a sound on the phone itself: "hit" (paddle on ball), "shot", "empty", "reload", "ding", "click". vol 0..1.
  Remote.prototype.sound = function (p, name, vol) { if (p && p.peer && this.room) this.room.send({ snd: String(name), v: vol == null ? 1 : +vol }, p.peer, { fast: true }); };
  // Switch the phone's screen: "remote" (buttons) or "trigger" (the whole screen is the B trigger, for shooting games).
  Remote.prototype.layout = function (p, name, opt) { if (!p) return; p._layout = name; p._lopt = opt || null; if (p.peer && this.room) this.room.send({ layout: name, lopt: p._lopt }, p.peer); };
  // Show ammo on the phone (trigger layout). The phone plays "shot" or "empty" itself the instant the trigger is pulled.
  Remote.prototype.ammo = function (p, n, max) { if (!p) return; p._ammo = [n, max]; if (p.peer && this.room) this.room.send({ ammo: p._ammo }, p.peer); };
  Remote.prototype.say = function (p, text) { if (p && p.peer && this.room) this.room.send({ text: String(text).slice(0, 80) }, p.peer); };
  // The phone's rotation as a three.js quaternion [x, y, z, w] (x right, y up, z toward the viewer), for a
  // player facing the screen. Apply it to a model whose local axes match the phone: x = right edge,
  // y = top of the phone, z = out of the screen.
  Remote.prototype.quat3 = function (p) {
    var q = p && p.quat; if (!q) return [0, 0, 0, 1];
    var c = Math.SQRT1_2, a = [-c, 0, 0, c]; // room axes -> three.js axes
    function m(u, v) { return [u[3] * v[0] + u[0] * v[3] + u[1] * v[2] - u[2] * v[1], u[3] * v[1] - u[0] * v[2] + u[1] * v[3] + u[2] * v[0], u[3] * v[2] + u[0] * v[1] - u[1] * v[0] + u[2] * v[3], u[3] * v[3] - u[0] * v[0] - u[1] * v[1] - u[2] * v[2]]; }
    return m(a, [q.x, q.y, q.z, q.w]);
  };
  // Steering wheel: the phone held like a wheel (usually sideways) and tilted left/right, like layout(p, "wheel").
  // Returns { steer: -1..1 (right = +), angle: degrees from level, ok }. "Level" snaps to the nearest quarter
  // turn (upright, or sideways either way) and follows a new grip after 0.6 s; Center on the phone re-levels.
  Remote.prototype.wheel = function (p, range) {
    var q = p && p.quat, out = { steer: 0, angle: 0, ok: false };
    if (!q) return out;
    var x = -q.x, y = -q.y, z = -q.z, w = q.w; // inverse rotation applied to "down" (0,0,-1)
    var tx = -2 * y, ty = 2 * x; // t = 2 * cross(qv, v) with v = (0,0,-1); rotated v = v + w*t + cross(qv, t)
    var dx = w * tx - z * ty, dy = w * ty + z * tx;
    if (Math.hypot(dx, dy) < 0.35) { out.angle = p._wa || 0; out.steer = p._ws || 0; return out; }
    var a = Math.atan2(dx, -dy) * 180 / Math.PI, snap = Math.round(a / 90) * 90, now = performance.now();
    var wr = function (v) { return ((v + 540) % 360) - 180; };
    if (p._wn == null) p._wn = snap;
    else if (Math.abs(wr(a - p._wn)) > 80) { if (!p._wo) p._wo = now; else if (now - p._wo > 600) { p._wn = snap; p._wo = 0; } } else p._wo = 0;
    out.angle = p._wa = wr(a - p._wn); out.steer = p._ws = Math.max(-1, Math.min(1, out.angle / (range || 40))); out.ok = true;
    return out;
  };
  Remote.prototype.setRange = function (deg) { this.range = Math.max(5, Math.min(60, +deg || 22)); };
  Remote.prototype.qr = function (px) {
    if (!window.qrcode || !this.link) return null;
    var q = qrcode(0, "M"); q.addData(this.link); q.make();
    var n = q.getModuleCount(), c = document.createElement("canvas"), s = Math.max(2, Math.floor((px || 200) / (n + 4)));
    c.width = c.height = (n + 4) * s; var g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.fillStyle = "#000";
    for (var r = 0; r < n; r++) for (var k = 0; k < n; k++) if (q.isDark(r, k)) g.fillRect((k + 2) * s, (r + 2) * s, s, s);
    return c;
  };
  Remote.prototype.showPairing = function (on) { this._open = on !== false; this._draw(); };
  Remote.prototype.stop = function () { if (this.room) this.room.leave(); if (this._box) this._box.remove(); this.players.forEach(function (p) { if (p._cur) p._cur.remove(); }); };

  // ---- built-in pairing box + cursors ----
  var CSS = ".wzr{position:fixed;z-index:2147483000;right:14px;top:14px;font:14px/1.4 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#111;background:#fff;border-radius:16px;box-shadow:0 10px 34px rgba(0,0,0,.38);padding:16px 18px;width:252px}" +
    ".wzr h3{margin:0 0 2px;font-size:16px}.wzr p{margin:4px 0}.wzr canvas{display:block;width:200px;height:200px;margin:8px auto 4px;image-rendering:pixelated}" +
    ".wzr .wzr-code{font:800 26px/1 ui-monospace,Menlo,Consolas,monospace;letter-spacing:.14em;text-align:center;margin:4px 0 2px}.wzr .wzr-sub{text-align:center;color:#555;font-size:12px}" +
    ".wzr ul{list-style:none;margin:10px 0 0;padding:0;display:flex;flex-wrap:wrap;gap:6px}.wzr li{padding:3px 10px;border-radius:99px;color:#fff;font-size:12px;font-weight:700}.wzr li.off{opacity:.45}" +
    ".wzr button{font:inherit;border:0;border-radius:8px;padding:6px 12px;background:#bd1f29;color:#fff;cursor:pointer}" +
    ".wzr.mini{width:auto;padding:8px 14px;cursor:pointer;font-weight:600}.wzr.mini .wzr-full{display:none}.wzr:not(.mini) .wzr-chip{display:none}" +
    ".wzr-cur{position:fixed;z-index:2147482999;left:0;top:0;width:30px;height:30px;margin:-15px 0 0 -15px;border:4px solid;border-radius:50%;pointer-events:none;box-shadow:0 0 0 2px rgba(255,255,255,.85),0 2px 8px rgba(0,0,0,.4);will-change:transform}" +
    ".wzr-cur:after{content:'';position:absolute;left:50%;top:50%;width:4px;height:4px;margin:-2px;border-radius:50%;background:currentColor}" +
    ".wzr-cur b{position:absolute;left:100%;top:100%;font:700 12px system-ui,sans-serif;color:#fff;text-shadow:0 1px 2px #000}";
  Remote.prototype._ui = function () {
    var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
    var b = this._box = document.createElement("div"), self = this;
    b.className = "wzr"; b.setAttribute("role", "dialog"); b.setAttribute("aria-label", "Connect phones");
    var pos = String(this.opt.position || "top-right");
    if (/bottom/.test(pos)) { b.style.top = "auto"; b.style.bottom = "14px"; }
    if (/left/.test(pos)) { b.style.right = "auto"; b.style.left = "14px"; }
    b.innerHTML = '<div class="wzr-chip"></div><div class="wzr-full"><h3>Play with your phone</h3><p>Point your phone camera at this code:</p><div class="wzr-qr"></div>' +
      '<div class="wzr-sub">or open <b>' + ORIGIN.replace(/^https?:\/\/(www\.)?/, "") + '/pad</b> and type</div><div class="wzr-code"></div><ul></ul><p style="text-align:right;margin-top:8px"><button type="button">Hide</button></p></div>';
    var cv = this.qr(200); if (cv) b.querySelector(".wzr-qr").appendChild(cv);
    b.querySelector("button").onclick = function (e) { e.stopPropagation(); self.showPairing(false); };
    b.onclick = function () { if (b.classList.contains("mini")) self.showPairing(true); };
    document.body.appendChild(b);
    this._open = true; this._draw();
  };
  Remote.prototype._draw = function () {
    var b = this._box; if (!b) return;
    var on = this.connected().length;
    if (on && this.opt.autoHide !== false && !this._seen) { this._seen = true; this._open = false; }
    b.classList.toggle("mini", !this._open);
    b.querySelector(".wzr-code").textContent = this.ready ? this.code : "...";
    var waiting = this.players.length - on;
    b.querySelector(".wzr-chip").textContent = !this.ready ? "Phone remote closed" : (on ? on + " phone" + (on > 1 ? "s" : "") + (waiting ? " · " + waiting + " reconnecting" : "") + " · add one: " + this.code : "Play with your phone: " + this.code);
    var ul = b.querySelector("ul"); ul.textContent = "";
    this.players.forEach(function (p) { var li = document.createElement("li"); li.style.background = p.color; li.className = p.connected ? "" : "off"; li.textContent = "P" + p.n + " " + p.name + (p.connected ? "" : " (away)"); ul.appendChild(li); });
  };
  Remote.prototype._cursor = function (p) {
    var show = p.connected && p.motion;
    if (!p._cur) { if (!show) return; p._cur = document.createElement("div"); p._cur.className = "wzr-cur"; p._cur.style.borderColor = p._cur.style.color = p.color; p._cur.innerHTML = "<b>P" + p.n + "</b>"; document.body.appendChild(p._cur); }
    p._cur.style.display = show ? "" : "none";
    if (!show) return;
    var w = this.opt.width || innerWidth, h = this.opt.height || innerHeight;
    var x = Math.max(0, Math.min(1, p.x)) * w, y = Math.max(0, Math.min(1, p.y)) * h;
    p._cur.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) rotate(" + (-p.roll).toFixed(0) + "deg)";
    p._cur.style.opacity = p.inside ? "1" : ".35";
  };


  // ================= webcam body tracking, fused with the phone's motion sensors =================
  // remote.camera.offer() shows a "Webcam tracking" switch; once on, a webcam on this computer watches
  // the players (MediaPipe Pose, 33 body points each, run locally; no video reaches the game). Each phone
  // is matched to the hand that moves the way it does, then a Kalman filter per axis combines the phone's
  // accelerometer (fast, ~100 updates/s, but drifts) with the camera's hand position (steady, but ~30/s and
  // a little late). Result: p.hand, the hand's position in metres. If the player leaves the picture or the
  // detector glitches, bad points are rejected and the phone alone carries on (p.camOk = false).
  var F_LEN = 0.83; // webcam focal length in image widths (about a 62 degree field of view)
  function CamFusion(r) {
    this.r = r; this.on = false; this.busy = false; this.err = null; this.fps = 0; this.tracks = []; this.nextId = 1;
    this.framed = window.parent !== window; this._local = null; this._ui = null; this._acked = false;
    var self = this;
    addEventListener("message", function (e) {
      if (e.source !== window.parent || e.source === window) return;
      var d = e.data; if (!d || typeof d.wzcam !== "string") return;
      self._acked = true;
      if (d.wzcam === "poses") self._poses(d);
      else if (d.wzcam === "state") { self.on = !!d.on; self.busy = !!d.busy; self.err = d.err || null; r._emit("camera", self.state()); }
    });
  }
  CamFusion.prototype.state = function () { return { on: this.on, busy: this.busy, error: this.err, fps: this.fps, people: this.tracks.filter(function (t) { return t.seen; }).length }; };
  // Show the on/off switch (button: false = you draw your own and call start/stop).
  CamFusion.prototype.offer = function (o) {
    o = o || {}; var self = this;
    if (this.framed) { window.parent.postMessage({ wzcam: "offer", button: o.button !== false }, "*"); setTimeout(function () { if (!self._acked) { self.framed = false; if (o.button !== false) self._button(); } }, 1500); }
    else if (o.button !== false) this._button();
  };
  CamFusion.prototype.start = function () {
    var self = this;
    if (this.framed) { window.parent.postMessage({ wzcam: "start" }, "*"); return; }
    if (this._local || this.busy) return;
    this.busy = true; this.err = null; this._sync();
    import(ORIGIN + "/host/cam.js").then(function (m) { return m.start({ preview: self._ui && self._ui.p, onPoses: function (d) { self._poses(d); } }); })
      .then(function (c) { self._local = c; self.on = true; self.busy = false; self._sync(); }, function (e) { self.busy = false; self.err = (e && e.message) || "Webcam not available"; self._sync(); });
  };
  CamFusion.prototype.stop = function () {
    if (this.framed) { window.parent.postMessage({ wzcam: "stop" }, "*"); return; }
    if (this._local) { this._local.stop(); this._local = null; } this.on = false; this._sync();
  };
  CamFusion.prototype.toggle = function () { if (this.on || this.busy) this.stop(); else this.start(); };
  CamFusion.prototype.showButton = function (show) { if (this.framed) window.parent.postMessage({ wzcam: "ui", show: !!show }, "*"); else if (this._ui) this._ui.box.hidden = !show; };
  CamFusion.prototype._sync = function () { if (this._ui) { this._ui.b.textContent = this.on ? "Webcam tracking: on" : this.busy ? "Starting webcam..." : "Webcam tracking: off"; this._ui.b.style.background = this.on ? "#bd1f29" : "rgba(20,20,24,.85)"; } this.r._emit("camera", this.state()); };
  CamFusion.prototype._button = function () {
    if (this._ui) return; var self = this, box = document.createElement("div"), b = document.createElement("button"), p = document.createElement("div");
    box.style.cssText = "position:fixed;left:12px;bottom:12px;z-index:2147483000;display:flex;flex-direction:column-reverse;gap:6px;align-items:flex-start";
    b.type = "button"; b.style.cssText = "font:600 13px system-ui,sans-serif;padding:8px 13px;border-radius:99px;border:0;color:#fff;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.3)";
    b.onclick = function () { self.toggle(); }; box.append(b, p); document.body.appendChild(box); this._ui = { box: box, b: b, p: p }; this._sync();
  };

  // ---- poses from the tracker -> per-person tracks with body and hand positions (metres, room axes) ----
  CamFusion.prototype._poses = function (d) {
    var self = this, tl = d.t - performance.timeOrigin, ar = d.ar || 4 / 3; this.fps = d.fps || this.fps;
    var seen = (d.poses || []).map(function (P) {
      var lm = P.lm, wl = P.wl;
      var X = function (k) { return lm[k * 4]; }, Y = function (k) { return lm[k * 4 + 1] / ar; }, vis = function (k) { return lm[k * 4 + 3]; };
      var Wp = function (k) { return [-wl[k * 3], -wl[k * 3 + 2], -wl[k * 3 + 1]]; }; // camera space -> room: x right, y toward screen, z up
      if (Math.min(vis(11), vis(12), vis(23), vis(24)) < 0.5) return null;
      var sImg = Math.hypot(X(11) - X(12), Y(11) - Y(12)), a = Wp(11), b = Wp(12), sW = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      if (!(sImg > 0.01)) return null; sW = Math.max(0.25, Math.min(0.55, sW || 0.36));
      var D = Math.max(0.4, Math.min(8, F_LEN * sW / sImg)), hx = (X(23) + X(24)) / 2, hy = (Y(23) + Y(24)) / 2;
      var body = [-(hx - 0.5) * D / F_LEN, -D, -(hy - 0.5 / ar) * D / F_LEN];
      var hands = [[15, 19, 17], [16, 20, 18]].map(function (k) { // wrist, index, pinky: the middle of the hand holds the phone
        var v = Math.min(vis(k[0]), vis(k[1])), w0 = Wp(k[0]), w1 = Wp(k[1]), w2 = Wp(k[2]);
        var inside = X(k[0]) > 0.01 && X(k[0]) < 0.99 && lm[k[0] * 4 + 1] > 0.01 && lm[k[0] * 4 + 1] < 0.99;
        return { ok: v > 0.45 && inside, pos: [0, 1, 2].map(function (i) { return body[i] + (w0[i] + w1[i] + w2[i]) / 3; }) };
      });
      return { hipX: hx, body: body, hands: hands, lean: Math.atan2(Y(11) - Y(12), X(11) - X(12)), D: D };
    }).filter(Boolean);
    // keep each person's identity from frame to frame (nearest hips)
    this.tracks.forEach(function (t) { t.seen = false; });
    seen.forEach(function (s) {
      var best = null, bd = 0.18; self.tracks.forEach(function (t) { if (t.seen) return; var dd = Math.abs(t.hipX - s.hipX); if (dd < bd) { bd = dd; best = t; } });
      if (!best) { best = { id: self.nextId++, hist: [[], []], body: s.body.slice() }; self.tracks.push(best); }
      best.seen = true; best.at = tl; best.hipX = s.hipX; best.lean = s.lean; best.D = s.D;
      for (var i = 0; i < 3; i++) best.body[i] += (s.body[i] - best.body[i]) * (i === 1 ? 0.25 : 0.6);
      s.hands.forEach(function (h, side) {
        var H = best.hist[side]; if (!h.ok) { H.length = 0; return; }
        var last = H[H.length - 1], sm = last ? [0, 1, 2].map(function (i) { return last.p[i] + (h.pos[i] - last.p[i]) * 0.6; }) : h.pos.slice();
        H.push({ t: tl, p: sm, raw: h.pos }); while (H.length > 4) H.shift();
      });
    });
    this.tracks = this.tracks.filter(function (t) { return t.seen || tl - t.at < 1000; });
    this._assign(tl);
    this.r.players.forEach(function (p) { if (p._kf) self._measure(p, tl); });
  };
  // Camera acceleration of one hand (from its last three smoothed points).
  function camAcc(H) {
    if (H.length < 3) return null; var a = H[H.length - 3], b = H[H.length - 2], c = H[H.length - 1], d1 = (b.t - a.t) / 1000, d2 = (c.t - b.t) / 1000;
    if (d1 <= 0 || d2 <= 0 || d1 > 0.12 || d2 > 0.12) return null;
    return [0, 1, 2].map(function (i) { return ((c.p[i] - b.p[i]) / d2 - (b.p[i] - a.p[i]) / d1) / ((d1 + d2) / 2); });
  }
  // Which hand holds which phone: the hand whose movement matches the phone's accelerometer.
  CamFusion.prototype._assign = function (tl) {
    var self = this, phones = this.r.players.filter(function (p) { return p.connected && p.move; });
    phones.forEach(function (p) {
      var ap = p._camAcc; p._camAcc = null; if (!ap || !ap.n) return;
      var m = [ap.s[0] / ap.n, ap.s[1] / ap.n, ap.s[2] / ap.n];
      var st = p._camStats = p._camStats || {};
      self.tracks.forEach(function (t) {
        if (!t.seen) return;
        t.hist.forEach(function (H, side) {
          var ac = camAcc(H); if (!ac) return; var k = t.id + ":" + side, s = st[k] = st[k] || { zz: 0, pp: 1e-3, cc: 1e-3, hh: 0, hp: 1e-3, hc: 1e-3, n: 0 }, e = 0.08;
          var hp = Math.hypot(m[0], m[1]), hc = Math.hypot(ac[0], ac[1]);
          s.zz += (m[2] * ac[2] - s.zz) * e; s.pp += (m[2] * m[2] - s.pp) * e; s.cc += (ac[2] * ac[2] - s.cc) * e;
          s.hh += (hp * hc - s.hh) * e; s.hp += (hp * hp - s.hp) * e; s.hc += (hc * hc - s.hc) * e; s.n++;
          s.score = 0.6 * s.zz / Math.sqrt(s.pp * s.cc) + 0.4 * (s.hh / Math.sqrt(s.hp * s.hc) - 0.5) * 2; s.at = tl;
          // which way is "toward the screen" for this phone vs the camera (the phone's Center may differ)
          if (p._kf && p._kf.key === k && hp > 1 && hc > 1) { var kf = p._kf; kf.sd += ((m[0] * ac[0] + m[1] * ac[1]) - kf.sd) * 0.05; kf.sx += ((m[0] * ac[1] - m[1] * ac[0]) - kf.sx) * 0.05; if (Math.hypot(kf.sd, kf.sx) > 0.5) kf.th = Math.atan2(kf.sx, kf.sd); }
        });
      });
    });
    // greedy: best phone-hand pairs first; one person per phone; switching needs a clearly better match
    var pairs = [];
    phones.forEach(function (p) { var st = p._camStats || {}; Object.keys(st).forEach(function (k) { if (tl - st[k].at < 1500 && st[k].n > 8) pairs.push({ p: p, k: k, s: st[k].score }); }); });
    pairs.sort(function (a, b) { return b.s - a.s; });
    var usedT = {}, done = {};
    phones.forEach(function (p) { if (p._kf && p._kf.key) { var cur = (p._camStats || {})[p._kf.key]; if (cur && tl - cur.at < 1500) { var best = pairs.filter(function (x) { return x.p === p; })[0]; if (!best || best.k === p._kf.key || best.s < cur.score + 0.25) { done[p.id] = 1; usedT[p._kf.key.split(":")[0]] = 1; } } } });
    pairs.forEach(function (x) { if (done[x.p.id] || usedT[x.k.split(":")[0]] || x.s < 0.25) return; done[x.p.id] = 1; usedT[x.k.split(":")[0]] = 1; self._lock(x.p, x.k); });
    // one phone, one person, no clear match yet: take that person's busier hand
    var live = this.tracks.filter(function (t) { return t.seen; });
    if (phones.length === 1 && live.length === 1 && !done[phones[0].id] && !phones[0]._kf) {
      var t = live[0], side = t.hist[1].length >= t.hist[0].length ? 1 : 0; this._lock(phones[0], t.id + ":" + side);
    }
  };
  CamFusion.prototype._lock = function (p, key) {
    if (p._kf && p._kf.key === key) return;
    var th = p._kf ? p._kf.th : 0;
    p._kf = { key: key, th: th, sd: 0, sx: 0, x: null, P: null, t: 0, hist: [], good: -1e9, rej: [], started: false };
    this.r._emit("track", p, key);
  };
  // Phone accelerometer step (called for every motion packet, ~100 a second).
  CamFusion.prototype.imu = function (p) {
    var now = performance.now(), m = p.move; if (!m) return;
    var acc = p._camAcc = p._camAcc || { s: [0, 0, 0], n: 0 }; acc.s[0] += m.x; acc.s[1] += m.y; acc.s[2] += m.z; acc.n++;
    var kf = p._kf; if (!kf || !kf.x) return;
    var dt = Math.min(0.05, Math.max(0.001, (now - kf.t) / 1000)); kf.t = now;
    var c = Math.cos(kf.th), s = Math.sin(kf.th), a = [m.x * c - m.y * s, m.x * s + m.y * c, m.z];
    var lost = now - kf.good > 500, qa = 2.0 * 2.0, qb = 0.05 * 0.05;
    for (var i = 0; i < 3; i++) {
      var X = kf.x[i], P = kf.P[i], ai = a[i] - X[2];
      X[0] += X[1] * dt + 0.5 * ai * dt * dt; X[1] += ai * dt;
      if (lost) { X[1] *= Math.exp(-4 * dt); } // camera gone: don't let the accelerometer drift the hand away
      // P = F P F' + Q, F = [[1,dt,-dt^2/2],[0,1,-dt],[0,0,1]]
      var h2 = dt * dt / 2, F = [[1, dt, -h2], [0, 1, -dt], [0, 0, 1]], FP = mm(F, P), Pn = mm(FP, tr(F));
      Pn[0][0] += qa * dt * dt * dt * dt / 4; Pn[0][1] += qa * dt * dt * dt / 2; Pn[1][0] += qa * dt * dt * dt / 2; Pn[1][1] += qa * dt * dt; Pn[2][2] += qb * dt;
      kf.P[i] = Pn;
    }
    kf.hist.push({ t: now, p: [kf.x[0][0], kf.x[1][0], kf.x[2][0]] }); while (kf.hist.length && now - kf.hist[0].t > 600) kf.hist.shift();
    this._out(p, lost);
  };
  function mm(A, B) { var R = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++) R[i][j] = A[i][0] * B[0][j] + A[i][1] * B[1][j] + A[i][2] * B[2][j]; return R; }
  function tr(A) { return [[A[0][0], A[1][0], A[2][0]], [A[0][1], A[1][1], A[2][1]], [A[0][2], A[1][2], A[2][2]]]; }
  // Camera step: correct the filter with where the camera saw the hand (allowing for the camera's delay).
  CamFusion.prototype._measure = function (p, tl) {
    var kf = p._kf, parts = kf.key.split(":"), t = this.tracks.filter(function (x) { return String(x.id) === parts[0]; })[0];
    var H = t && t.seen ? t.hist[+parts[1]] : null, z = H && H.length && H[H.length - 1].t === tl ? H[H.length - 1].raw : null;
    if (t) p.body = { x: t.body[0], y: t.body[1], z: t.body[2], lean: t.lean, distance: t.D };
    if (!z) return;
    var now = performance.now(), D = t.D || 2;
    if (!kf.x) { kf.x = [0, 1, 2].map(function (i) { return [z[i], 0, 0]; }); kf.P = [0, 1, 2].map(function () { return [[0.05, 0, 0], [0, 1, 0], [0, 0, 0.5]]; }); kf.t = now; kf.good = now; return; }
    // the filter's own estimate at the moment the camera frame was taken
    var past = null; for (var j = kf.hist.length - 1; j >= 0; j--) if (kf.hist[j].t <= tl) { past = kf.hist[j].p; break; }
    if (!past) past = [kf.x[0][0], kf.x[1][0], kf.x[2][0]];
    var Rn = [Math.pow(0.025 + 0.012 * D, 2), Math.pow(0.07 + 0.05 * D, 2), Math.pow(0.025 + 0.012 * D, 2)];
    var y = [0, 1, 2].map(function (i) { return z[i] - past[i]; }), bad = false;
    for (var i = 0; i < 3; i++) { var S = kf.P[i][0][0] + Rn[i]; if (Math.abs(y[i]) > Math.max(i === 1 ? 0.45 : 0.25, 5 * Math.sqrt(S))) bad = true; }
    if (bad) { // a glitch, or the hand really jumped: only believe it if it holds for a few frames
      kf.rej.push(z); if (kf.rej.length > 4) kf.rej.shift();
      var r0 = kf.rej[0], steady = kf.rej.length >= 4 && kf.rej.every(function (q) { return Math.hypot(q[0] - r0[0], q[1] - r0[1], q[2] - r0[2]) < 0.15; });
      if (steady) { kf.x = [0, 1, 2].map(function (i2) { return [z[i2], 0, kf.x[i2][2]]; }); kf.rej = []; kf.good = now; }
      return;
    }
    kf.rej = [];
    for (var k = 0; k < 3; k++) {
      var P = kf.P[k], S2 = P[0][0] + Rn[k], K = [P[0][0] / S2, P[1][0] / S2, P[2][0] / S2];
      kf.x[k][0] += K[0] * y[k]; kf.x[k][1] += K[1] * y[k]; kf.x[k][2] += K[2] * y[k];
      kf.x[k][2] = Math.max(-1.5, Math.min(1.5, kf.x[k][2]));
      var row = P[0].slice(); for (var a = 0; a < 3; a++) for (var b = 0; b < 3; b++) P[a][b] -= K[a] * row[b];
    }
    kf.good = now; this._out(p, false);
  };
  CamFusion.prototype._out = function (p, lost) {
    var kf = p._kf, X = kf.x; if (!X) return;
    p.hand = { x: X[0][0], y: X[1][0], z: X[2][0] }; p.handVel = { x: X[0][1], y: X[1][1], z: X[2][1] };
    var ok = !lost && this.on !== false; if (ok !== p.camOk) { p.camOk = ok; this.r._emit("tracking", p, ok); }
    p.tracking = ok ? "camera" : "sensors";
  };

  window.WezzetRemote = {
    buttons: BTN.slice(),
    // start({ max: 4, range: 22, overlay: true, position: "top-right", cursors: true, autoHide: true }) -> Remote
    start: function (opt) { var r = new Remote(opt || {}); r.started = r._begin(); r.started.catch(function () {}); return r; }
  };
})();
