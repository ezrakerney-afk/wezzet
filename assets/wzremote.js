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
    else if (d.g === "center") { p._ex.x = null; p._ey.x = null; this._emit("recenter", p); }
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

  window.WezzetRemote = {
    buttons: BTN.slice(),
    // start({ max: 4, range: 22, overlay: true, position: "top-right", cursors: true, autoHide: true }) -> Remote
    start: function (opt) { var r = new Remote(opt || {}); r.started = r._begin(); r.started.catch(function () {}); return r; }
  };
})();
