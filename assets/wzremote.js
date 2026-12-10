/* Wezzet Phone Remote: use phones like motion controllers for a game on a nearby computer.
   Docs: https://wezzet.com/host#remote
   <script src="https://wezzet.com/host/remote.js"></script>
   var remote = WezzetRemote.start({ max: 4 });
   remote.on("button", function (p, name, down) { ... });  p.x / p.y = where that phone points (0..1)
   Phones open wezzet.com/pad and type the code (or scan the QR code). They connect peer to peer
   (WebRTC, through Wezzet Multiplayer), so motion data never goes through a server. */
(function () {
  "use strict";
  if (window.WezzetRemote) return;
  var ORIGIN = "https://wezzet.com";
  try { var cs = document.currentScript; if (cs && cs.src) ORIGIN = new URL(cs.src).origin; } catch (e) {}
  var BTN = ["a", "b", "up", "down", "left", "right", "minus", "plus", "home", "one", "two"];
  var COLORS = ["#e5484d", "#3e8ef7", "#30a46c", "#f5a524", "#a1a1aa", "#12a5b0", "#e8618c", "#8d6e3f"];

  function load(src, test) {
    return new Promise(function (res, rej) {
      if (test()) return res();
      var s = document.createElement("script"); s.src = src; s.async = true;
      s.onload = function () { test() ? res() : rej(new Error("Couldn't load " + src)); };
      s.onerror = function () { rej(new Error("Couldn't load " + src)); };
      document.head.appendChild(s);
    });
  }
  // One Euro filter: smooth when still, quick when moving (keeps the pointer steady without lag).
  function Euro(minCut, beta) { this.min = minCut; this.beta = beta; this.x = null; this.dx = 0; this.t = 0; }
  Euro.prototype.f = function (x, t) {
    if (this.x === null) { this.x = x; this.t = t; return x; }
    var dt = Math.max(0.001, (t - this.t) / 1000); this.t = t;
    var a = function (cut) { var r = 2 * Math.PI * cut * dt; return r / (r + 1); };
    var dx = (x - this.x) / dt; this.dx += a(1) * (dx - this.dx);
    this.x += a(this.min + this.beta * Math.abs(this.dx)) * (x - this.x);
    return this.x;
  };

  function Remote(opt) {
    this.opt = opt; this.max = Math.max(1, Math.min(8, opt.max || 4));
    this.range = opt.range || 22; // degrees from the middle of the screen to its left/right edge
    this.players = []; this.code = ""; this.link = ""; this.ready = false;
    this._h = {}; this._byId = {};
  }
  Remote.prototype.on = function (ev, fn) { (this._h[ev] = this._h[ev] || []).push(fn); return this; };
  Remote.prototype.off = function (ev, fn) { this._h[ev] = (this._h[ev] || []).filter(function (f) { return f !== fn; }); return this; };
  Remote.prototype._emit = function (ev) { var a = [].slice.call(arguments, 1); (this._h[ev] || []).slice().forEach(function (f) { try { f.apply(null, a); } catch (e) { setTimeout(function () { throw e; }); } }); };
  Remote.prototype.player = function (n) { return this.players.filter(function (p) { return p.n === n; })[0] || null; };

  Remote.prototype._begin = function () {
    var self = this;
    var mp = load(ORIGIN + "/host/mp.js", function () { return !!window.WezzetMP; });
    var qr = load(ORIGIN + "/vendor/qrcode-generator-2.0.4.js", function () { return !!window.qrcode; }).catch(function () {});
    return Promise.all([mp, qr]).then(function () {
      return WezzetMP.create({ max: self.max + 1, public: false, name: self.opt.name || "Phone remote", player: "Screen" });
    }).then(function (room) {
      self.room = room; self.code = room.code; self.link = ORIGIN + "/pad?c=" + room.code; self.ready = true;
      room.on("join", function (m) { self._join(m); });
      room.on("leave", function (m) { self._leave(m.id); });
      room.on("message", function (d, from) { self._msg(d, from); });
      room.on("close", function (why) { self.ready = false; self._emit("close", why); self._draw(); });
      if (self.opt.overlay !== false) self._ui();
      self._emit("ready", self);
      return self;
    }, function (e) { self._emit("error", e); if (self._box) self._box.querySelector(".wzr-err").textContent = e.message; throw e; });
  };
  Remote.prototype._join = function (m) {
    var used = this.players.map(function (p) { return p.n; }), n = 1;
    while (used.indexOf(n) >= 0) n++;
    var p = { id: m.id, n: n, name: m.name || "Player " + n, color: COLORS[(n - 1) % COLORS.length], x: 0.5, y: 0.5, inside: true,
      yaw: 0, pitch: 0, roll: 0, accel: { x: 0, y: 0, z: 0 }, gyro: { alpha: 0, beta: 0, gamma: 0 }, buttons: {}, motion: false, at: 0,
      _seq: -1, _ey: new Euro(1.2, 0.04), _ep: new Euro(1.2, 0.04) };
    BTN.forEach(function (b) { p.buttons[b] = false; });
    this.players.push(p); this.players.sort(function (a, b) { return a.n - b.n; });
    this._byId[m.id] = p;
    this.room.send({ you: { n: n, color: p.color, max: this.max } }, m.id);
    this._emit("connect", p); this._draw();
  };
  Remote.prototype._leave = function (id) {
    var p = this._byId[id]; if (!p) return;
    delete this._byId[id]; this.players = this.players.filter(function (x) { return x !== p; });
    if (p._cur) p._cur.remove();
    this._emit("disconnect", p); this._draw();
  };
  Remote.prototype._buttons = function (p, mask) {
    for (var i = 0; i < BTN.length; i++) {
      var d = !!(mask & (1 << i));
      if (d !== p.buttons[BTN[i]]) { p.buttons[BTN[i]] = d; this._emit("button", p, BTN[i], d); this._emit(d ? "press" : "release", p, BTN[i]); }
    }
  };
  Remote.prototype._msg = function (d, from) {
    var p = this._byId[from.id]; if (!p || !d) return;
    if (d.s) {
      var s = d.s; if (s[10] <= p._seq && p._seq - s[10] < 1000) return; // late packet on the fast channel
      p._seq = s[10]; p.at = performance.now(); p.motion = true;
      var t = p.at, w = this.opt.width || innerWidth, h = this.opt.height || innerHeight;
      p.yaw = p._ey.f(s[0], t); p.pitch = p._ep.f(s[1], t); p.roll = s[2];
      p.accel = { x: s[3], y: s[4], z: s[5] }; p.gyro = { alpha: s[6], beta: s[7], gamma: s[8] };
      var vr = this.range * h / w;
      p.x = 0.5 + p.yaw / (2 * this.range); p.y = 0.5 - p.pitch / (2 * vr);
      p.inside = p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1;
      this._buttons(p, s[9]);
      this._emit("move", p);
      if (this.opt.cursors !== false) this._cursor(p);
    } else if (typeof d.b === "number") this._buttons(p, d.b);
    else if (d.g === "swing") this._emit("swing", p, { strength: +d.v || 0, x: d.d && d.d[0] || 0, y: d.d && d.d[1] || 0, z: d.d && d.d[2] || 0 });
    else if (d.g === "shake") this._emit("shake", p);
    else if (d.g === "center") { p._ey.x = null; p._ep.x = null; this._emit("recenter", p); }
    else if (d.hello) { p.motion = !!d.hello.motion; this._emit("hello", p, d.hello); }
  };
  // Vibrate a phone (Android; iPhones ignore it). ms can be a pattern array.
  Remote.prototype.rumble = function (p, ms) { if (p && this.room) this.room.send({ rumble: ms || 60 }, p.id || p); };
  // Show a short line of text on a phone, e.g. its score.
  Remote.prototype.say = function (p, text) { if (p && this.room) this.room.send({ text: String(text).slice(0, 80) }, p.id || p); };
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
  var CSS = ".wzr{position:fixed;z-index:2147483000;right:14px;top:14px;font:14px/1.4 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#111;background:#fff;border-radius:14px;box-shadow:0 8px 30px rgba(0,0,0,.35);padding:16px;max-width:300px}" +
    ".wzr h3{margin:0 0 6px;font-size:16px}.wzr p{margin:6px 0}.wzr canvas{display:block;width:180px;height:180px;margin:8px auto;image-rendering:pixelated}" +
    ".wzr .wzr-code{font:700 30px/1 ui-monospace,Menlo,Consolas,monospace;letter-spacing:.12em;text-align:center;margin:6px 0}" +
    ".wzr ul{list-style:none;margin:8px 0 0;padding:0;display:flex;flex-wrap:wrap;gap:6px}.wzr li{padding:3px 9px;border-radius:99px;color:#fff;font-size:12px;font-weight:600}" +
    ".wzr button{font:inherit;border:0;border-radius:8px;padding:6px 12px;background:#bd1f29;color:#fff;cursor:pointer}.wzr .wzr-err{color:#bd1f29}" +
    ".wzr.mini{padding:8px 12px;cursor:pointer}.wzr.mini canvas,.wzr.mini .wzr-full{display:none}.wzr:not(.mini) .wzr-chip{display:none}" +
    ".wzr-cur{position:fixed;z-index:2147482999;left:0;top:0;width:34px;height:34px;margin:-17px 0 0 -17px;border:4px solid;border-radius:50%;pointer-events:none;box-shadow:0 0 0 2px rgba(255,255,255,.8),0 2px 8px rgba(0,0,0,.4);will-change:transform}" +
    ".wzr-cur b{position:absolute;left:100%;top:100%;font:700 12px system-ui,sans-serif;color:#fff;text-shadow:0 1px 2px #000}";
  Remote.prototype._ui = function () {
    var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
    var b = this._box = document.createElement("div"), self = this;
    b.className = "wzr"; b.setAttribute("role", "dialog");
    var pos = String(this.opt.position || "top-right"); // top-left, top-right, bottom-left, bottom-right
    if (/bottom/.test(pos)) { b.style.top = "auto"; b.style.bottom = "14px"; }
    if (/left/.test(pos)) { b.style.right = "auto"; b.style.left = "14px"; } b.setAttribute("aria-label", "Connect phones");
    b.innerHTML = '<div class="wzr-chip"></div><div class="wzr-full"><h3>Use your phone as a remote</h3><p>Scan the code with your phone camera, or open <b>' + ORIGIN.replace(/^https?:\/\//, "") + '/pad</b> and type:</p>' +
      '<div class="wzr-code"></div><p class="wzr-err"></p><ul></ul><p style="text-align:right;margin-top:10px"><button type="button">Hide</button></p></div>';
    var cv = this.qr(180); if (cv) b.querySelector(".wzr-full").insertBefore(cv, b.querySelector(".wzr-code"));
    b.querySelector("button").onclick = function (e) { e.stopPropagation(); self.showPairing(false); };
    b.onclick = function () { if (b.classList.contains("mini")) self.showPairing(true); };
    document.body.appendChild(b);
    this._open = true; this._draw();
  };
  Remote.prototype._draw = function () {
    var b = this._box; if (!b) return;
    if (this.players.length && this._open === true && this._auto !== false && !this._seen) { this._seen = true; this._open = false; }
    b.classList.toggle("mini", !this._open);
    b.querySelector(".wzr-code").textContent = this.ready ? this.code : "...";
    var n = this.players.length;
    b.querySelector(".wzr-chip").textContent = this.ready ? (n ? n + " phone" + (n > 1 ? "s" : "") + " · add: " + this.code : "Connect a phone: " + this.code) : "Phone remote closed";
    var ul = b.querySelector("ul"); ul.textContent = "";
    this.players.forEach(function (p) { var li = document.createElement("li"); li.style.background = p.color; li.textContent = "P" + p.n + " " + p.name; ul.appendChild(li); });
  };
  Remote.prototype._cursor = function (p) {
    if (!p._cur) { p._cur = document.createElement("div"); p._cur.className = "wzr-cur"; p._cur.style.borderColor = p.color; p._cur.innerHTML = "<b>P" + p.n + "</b>"; document.body.appendChild(p._cur); }
    var w = this.opt.width || innerWidth, h = this.opt.height || innerHeight;
    var x = Math.max(0, Math.min(1, p.x)) * w, y = Math.max(0, Math.min(1, p.y)) * h;
    p._cur.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) rotate(" + (-p.roll).toFixed(0) + "deg)";
    p._cur.style.opacity = p.inside ? "1" : ".35";
  };

  window.WezzetRemote = {
    buttons: BTN.slice(),
    // start({ max: 4, range: 22, overlay: true, cursors: true }) -> Remote (also fires "ready"; .started is a promise)
    start: function (opt) { var r = new Remote(opt || {}); r.started = r._begin(); r.started.catch(function () {}); return r; }
  };
})();
