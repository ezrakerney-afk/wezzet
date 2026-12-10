/* Wezzet Multiplayer client. Docs: https://wezzet.com/multiplayer
   Load it in a hosted game: <script src="https://wezzet.com/host/mp.js"></script>
   Players connect peer to peer (WebRTC data channels). The player who makes the room is the hub:
   everyone else connects to them, and their browser passes messages on. The server only matches players. */
(function () {
  "use strict";
  if (window.WezzetMP) return;
  var ORIGIN = "https://wezzet.com";
  try { var cs = document.currentScript; if (cs && cs.src) ORIGIN = new URL(cs.src).origin; } catch (e) {}
  var API = ORIGIN + "/api/mp/";
  var MAX_MSG = 16000; // characters per message after JSON
  var hostMatch = location.pathname.match(/^\/host\/([a-z0-9-]{3,32})\//);
  var GAME = hostMatch ? hostMatch[1] : (location.host + location.pathname).toLowerCase().replace(/[^a-z0-9.\/-]/g, "").slice(0, 64) || "game";

  function post(path, body) {
    return fetch(API + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok && !j.closed) throw new Error(j.error || "Network error"); return j; }); });
  }
  function get(path) {
    return fetch(API + path).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || "Network error"); return j; }); });
  }
  // Wait for network addresses, but not for the slowest ones: once a relay (or, after a moment, a public)
  // address is in, that is enough to connect. Cuts joining from ~4 s to well under 1 s on most networks.
  function gathered(pc) {
    return new Promise(function (res) {
      if (pc.iceGatheringState === "complete") return res();
      var done = false, t = setTimeout(fin, 2000), soon = 0;
      function fin() { if (done) return; done = true; clearTimeout(t); clearTimeout(soon); res(); }
      pc.addEventListener("icegatheringstatechange", function () { if (pc.iceGatheringState === "complete") fin(); });
      pc.addEventListener("icecandidate", function (e) {
        var c = e.candidate; if (!c) return fin();
        if (/ typ relay/.test(c.candidate)) { clearTimeout(soon); soon = setTimeout(fin, 150); }
        else if (/ typ srflx/.test(c.candidate) && !soon) soon = setTimeout(fin, 700);
      });
    });
  }
  function linkFor(code) {
    if (hostMatch) return ORIGIN + "/host/" + hostMatch[1] + "?join=" + code;
    try { var u = new URL(location.href); u.hash = ""; u.searchParams.set("join", code); return u.toString(); } catch (e) { return ""; }
  }

  function Room(info, isHost, myName) {
    this.code = info.code; this.name = info.name; this.max = info.max;
    this.me = info.peer; this.host = isHost ? info.peer : info.host; this.isHost = isHost;
    this.link = linkFor(info.code);
    this.players = [{ id: this.me, name: myName || (isHost ? "Host" : "Player") }];
    this.open = true; this.closed = false; this.started = false;
    this._key = info.key; this._ice = info.ice || [{ urls: "stun:stun.cloudflare.com:3478" }];
    this._h = {}; this._peers = {}; // host: id -> {pc, ch, fast, name, bucket, at}
  }
  Room.prototype.on = function (ev, fn) { (this._h[ev] = this._h[ev] || []).push(fn); return this; };
  Room.prototype.off = function (ev, fn) { this._h[ev] = (this._h[ev] || []).filter(function (f) { return f !== fn; }); return this; };
  Room.prototype._emit = function (ev) { var a = [].slice.call(arguments, 1); (this._h[ev] || []).slice().forEach(function (f) { try { f.apply(null, a); } catch (e) { setTimeout(function () { throw e; }); } }); };
  Room.prototype.player = function (id) { return this.players.filter(function (p) { return p.id === id; })[0] || null; };

  // send(data) goes to everyone else; send(data, id) to one player. { fast: true } uses the unordered, no-retry channel (good for positions).
  Room.prototype.send = function (data, to, opt) {
    if (to && typeof to === "object") { opt = to; to = null; }
    var fast = !!(opt && opt.fast), s = JSON.stringify({ t: "m", f: this.me, to: to || null, d: data });
    if (s.length > MAX_MSG) throw new Error("Message too big (max " + MAX_MSG + " characters).");
    if (this.closed) return false;
    if (!this.isHost) return this._raw(this._hub, s, fast);
    if (to) return this._raw(this._peers[to], s, fast);
    for (var id in this._peers) this._raw(this._peers[id], s, fast);
    return true;
  };
  Room.prototype.broadcast = function (data, opt) { return this.send(data, null, opt); };
  Room.prototype._raw = function (p, s, fast) {
    if (!p) return false;
    var ch = fast && p.fast && p.fast.readyState === "open" ? p.fast : p.ch;
    if (!ch || ch.readyState !== "open") return false;
    if (fast && ch.bufferedAmount > 65536) return false; // drop fast messages instead of piling up
    try { ch.send(s); return true; } catch (e) { return false; }
  };

  // Host: stop new players joining (keeps the game going), or open it again.
  Room.prototype.lock = function () { this.open = false; this._report(); };
  Room.prototype.unlock = function () { this.open = true; this._report(); this._poll(); };
  // Host: tell everyone the game is starting (lobby() resolves for every player).
  Room.prototype.start = function (data) {
    if (!this.isHost || this.started) return;
    this.started = true;
    var s = JSON.stringify({ t: "start", d: data === undefined ? null : data });
    for (var id in this._peers) this._raw(this._peers[id], s);
    this._emit("start", data === undefined ? null : data);
  };
  Room.prototype.leave = function () {
    if (this.closed) return;
    if (this.isHost) {
      for (var id in this._peers) { this._raw(this._peers[id], JSON.stringify({ t: "x" })); }
      post("update", { code: this.code, peer: this.me, key: this._key, close: true }).catch(function () {});
    }
    this._close("left");
  };
  Room.prototype._close = function (why) {
    if (this.closed) return;
    this.closed = true;
    var all = this.isHost ? this._peers : { hub: this._hub };
    for (var id in all) { try { all[id] && all[id].pc.close(); } catch (e) {} }
    this._peers = {};
    this._emit("close", why);
  };
  Room.prototype._setPlayers = function (list) {
    var before = {}, self = this;
    this.players.forEach(function (p) { before[p.id] = p; });
    this.players = list;
    list.forEach(function (p) { if (!before[p.id] && p.id !== self.me) self._emit("join", p); delete before[p.id]; });
    for (var id in before) if (id !== this.me) this._emit("leave", before[id]);
    this._emit("players", this.players);
  };

  // ---- Host side ----
  Room.prototype._hostStart = function () { this._poll(); var self = this; this._beat = setInterval(function () { if (self.closed) return clearInterval(self._beat); if (!self._polling) self._report(); }, 25000); };
  Room.prototype._report = function () {
    if (this.closed) return;
    post("update", { code: this.code, peer: this.me, key: this._key, players: this.players.length, open: this.open && this.players.length < this.max }).catch(function () {});
  };
  Room.prototype._poll = function () {
    var self = this;
    if (this._polling || this.closed || !this.open) return;
    this._polling = true;
    post("poll", { code: this.code, peer: this.me, key: this._key, wait: 20000, players: this.players.length, open: this.players.length < this.max })
      .then(function (j) {
        self._polling = false;
        if (j.closed) return self._close("expired");
        (j.msgs || []).forEach(function (m) { self._offer(m.from, m.data); });
        setTimeout(function () { self._poll(); }, 300);
      }, function () { self._polling = false; setTimeout(function () { self._poll(); }, 4000); });
  };
  Room.prototype._offer = function (from, data) {
    var self = this;
    if (!data || data.type !== "offer" || this._peers[from] || this.players.length >= this.max) return;
    var pc = new RTCPeerConnection({ iceServers: this._ice });
    var p = { pc: pc, ch: null, fast: null, name: String(data.name || "Player").slice(0, 24), bucket: 200, at: Date.now() };
    this._peers[from] = p;
    pc.ondatachannel = function (e) {
      if (e.channel.label === "wzf") { p.fast = e.channel; e.channel.onmessage = function (ev) { self._fromPeer(from, ev.data, true); }; return; }
      p.ch = e.channel;
      e.channel.onopen = function () {
        self.players.push({ id: from, name: p.name });
        self._raw(p, JSON.stringify({ t: "hi", you: from, host: self.me, code: self.code, name: self.name, started: self.started }));
        self._sendPlayers();
        self._emit("join", self.player(from));
        self._emit("players", self.players);
        self._report();
      };
      e.channel.onmessage = function (ev) { self._fromPeer(from, ev.data, false); };
      e.channel.onclose = function () { self._drop(from); };
    };
    pc.onconnectionstatechange = function () { if (pc.connectionState === "failed" || pc.connectionState === "closed") self._drop(from); };
    setTimeout(function () { if (self._peers[from] === p && (!p.ch || p.ch.readyState !== "open")) self._drop(from); }, 20000);
    pc.setRemoteDescription({ type: "offer", sdp: data.sdp })
      .then(function () { return pc.createAnswer(); })
      .then(function (a) { return pc.setLocalDescription(a); })
      .then(function () { return gathered(pc); })
      .then(function () { return post("send", { code: self.code, peer: self.me, key: self._key, to: from, data: { type: "answer", sdp: pc.localDescription.sdp } }); })
      .catch(function () { self._drop(from); });
  };
  Room.prototype._drop = function (id) {
    var p = this._peers[id];
    if (!p) return;
    delete this._peers[id];
    try { p.pc.close(); } catch (e) {}
    var was = this.player(id);
    this.players = this.players.filter(function (x) { return x.id !== id; });
    if (was && !this.closed) { this._sendPlayers(); this._emit("leave", was); this._emit("players", this.players); this._report(); if (this.open) this._poll(); }
  };
  Room.prototype._sendPlayers = function () {
    var s = JSON.stringify({ t: "p", players: this.players });
    for (var id in this._peers) this._raw(this._peers[id], s);
  };
  Room.prototype._fromPeer = function (from, raw, fast) {
    var p = this._peers[from];
    if (!p || typeof raw !== "string" || raw.length > MAX_MSG + 200) return;
    // Rate cap: about 120 messages a second per player, bursts up to 200.
    var now = Date.now(); p.bucket = Math.min(200, p.bucket + (now - p.at) * 0.12); p.at = now;
    if (p.bucket < 1) return; p.bucket--;
    var m; try { m = JSON.parse(raw); } catch (e) { return; }
    if (!m || m.t !== "m") return;
    var out = JSON.stringify({ t: "m", f: from, to: m.to || null, d: m.d });
    if (m.to && m.to !== this.me) return void this._raw(this._peers[m.to], out, fast);
    if (!m.to) for (var id in this._peers) if (id !== from) this._raw(this._peers[id], out, fast);
    this._emit("message", m.d, this.player(from) || { id: from, name: "Player" });
  };

  // ---- Joining side ----
  Room.prototype._connect = function (myName) {
    var self = this;
    return new Promise(function (resolve, reject) {
      var pc = new RTCPeerConnection({ iceServers: self._ice });
      var hub = self._hub = { pc: pc, ch: pc.createDataChannel("wz"), fast: pc.createDataChannel("wzf", { ordered: false, maxRetransmits: 0 }) };
      var done = false, timer = setTimeout(function () { fail("Couldn't connect to the host. Their network may block direct connections."); }, 25000);
      function fail(msg) { if (done) return; done = true; clearTimeout(timer); try { pc.close(); } catch (e) {} self.closed = true; reject(new Error(msg)); }
      function onMsg(ev) {
        var m; try { m = JSON.parse(ev.data); } catch (e) { return; }
        if (m.t === "hi") { done = true; clearTimeout(timer); self.started = !!m.started; resolve(self); }
        else if (m.t === "p") self._setPlayers(m.players || []);
        else if (m.t === "m") self._emit("message", m.d, self.player(m.f) || { id: m.f, name: "Player" });
        else if (m.t === "start") { self.started = true; self._emit("start", m.d); }
        else if (m.t === "x") self._close("host-left");
      }
      hub.ch.onmessage = onMsg; hub.fast.onmessage = onMsg;
      hub.ch.onclose = function () { if (!done) fail("Lost the connection."); else self._close("host-left"); };
      pc.onconnectionstatechange = function () { if (pc.connectionState === "failed") { if (!done) fail("Couldn't connect to the host."); else self._close("disconnected"); } };
      pc.createOffer().then(function (o) { return pc.setLocalDescription(o); })
        .then(function () { return gathered(pc); })
        .then(function () { return post("send", { code: self.code, peer: self.me, key: self._key, to: self.host, data: { type: "offer", sdp: pc.localDescription.sdp, name: myName || "Player" } }); })
        .then(function wait() {
          if (done) return;
          return post("poll", { code: self.code, peer: self.me, key: self._key, wait: 15000 }).then(function (j) {
            if (j.closed) return fail("The room ended.");
            var a = (j.msgs || []).filter(function (m) { return m.data && m.data.type === "answer"; })[0];
            if (a) return pc.setRemoteDescription({ type: "answer", sdp: a.data.sdp });
            return wait();
          });
        })
        .catch(function (e) { fail(e.message || "Couldn't join."); });
    });
  };

  var MP = {
    game: GAME,
    // Code from a join link (?join=CODE), or "".
    joinCode: function () { try { return (new URLSearchParams(location.search).get("join") || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8); } catch (e) { return ""; } },
    create: function (opt) {
      opt = opt || {};
      return post("create", { game: GAME, name: opt.name || "", max: opt.max || 8, public: !!opt.public }).then(function (j) {
        var r = new Room(j, true, opt.player);
        r._hostStart();
        return r;
      });
    },
    join: function (code, opt) {
      opt = opt || {};
      return post("join", { code: String(code || "").toUpperCase() }).then(function (j) {
        var r = new Room(j, false, opt.player);
        r.players = [];
        return r._connect(opt.player);
      });
    },
    list: function () { return get("list?game=" + encodeURIComponent(GAME)).then(function (j) { return j.rooms || []; }); },
    lobby: function (opt) { return lobby(opt || {}); }
  };

  // ---- Built-in lobby screen ----
  var CSS = ".wzmp{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;background:rgba(10,10,12,.72);font:15px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#16161a}" +
    ".wzmp *{box-sizing:border-box}.wzmp-box{width:min(440px,94vw);max-height:94vh;overflow:auto;background:#fff;border-radius:14px;padding:22px}" +
    ".wzmp h2{margin:0 0 4px;font-size:20px}.wzmp p{margin:0 0 14px;color:#55555c}.wzmp label{display:block;font-weight:600;margin:12px 0 6px}" +
    ".wzmp input{width:100%;font:inherit;padding:10px 12px;border:1px solid #d4d4d8;border-radius:10px;background:#fff;color:inherit}" +
    ".wzmp button{font:inherit;font-weight:600;padding:10px 16px;border-radius:10px;border:1px solid #d4d4d8;background:#fff;color:inherit;cursor:pointer}" +
    ".wzmp button.p{background:#bd1f29;border-color:#bd1f29;color:#fff}.wzmp button.p:hover{background:#9a262d}.wzmp button:disabled{opacity:.5;cursor:default}" +
    ".wzmp .row{display:flex;gap:8px;align-items:center}.wzmp .row input{flex:1}.wzmp .big{font-size:34px;font-weight:800;letter-spacing:.12em;text-align:center;margin:6px 0}" +
    ".wzmp ul{list-style:none;margin:6px 0 0;padding:0}.wzmp li{display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-top:1px solid #ececef}" +
    ".wzmp .err{color:#bd1f29;min-height:1.4em;margin-top:10px}.wzmp .mut{color:#77777f;font-size:13px}.wzmp .sep{margin:16px 0 0;border-top:1px solid #ececef}" +
    ".wzmp .tog{display:flex;gap:8px;align-items:center;font-weight:400;margin-top:10px}.wzmp .tog input{width:auto}" +
    "@media (prefers-color-scheme:dark){.wzmp{color:#ececef}.wzmp-box{background:#17171b}.wzmp p,.wzmp .mut{color:#a1a1aa}.wzmp input,.wzmp button{background:#1f1f24;border-color:#3f3f46}" +
    ".wzmp button.p{background:#f65e68;border-color:#f65e68;color:#111}.wzmp button.p:hover{background:#f9878f}.wzmp li,.wzmp .sep{border-color:#2c2c33}.wzmp .err{color:#f65e68}}";
  function h(tag, attrs, kids) {
    var e = document.createElement(tag);
    for (var k in attrs || {}) { if (k === "text") e.textContent = attrs[k]; else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), attrs[k]); else e.setAttribute(k, attrs[k]); }
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return e;
  }
  function lobby(opt) {
    var title = opt.title || document.title || "Multiplayer", min = Math.max(1, opt.min || 2), max = Math.max(2, Math.min(16, opt.max || 8));
    if (!document.getElementById("wzmp-css")) document.head.appendChild(h("style", { id: "wzmp-css", text: CSS }));
    var wrap = h("div", { "class": "wzmp" }), box = h("div", { "class": "wzmp-box", role: "dialog", "aria-label": title });
    wrap.appendChild(box); document.body.appendChild(wrap);
    var myName = opt.player || "", listTimer = 0;
    return new Promise(function (resolve, reject) {
      function clear() { clearInterval(listTimer); box.textContent = ""; }
      function finish(room) { clear(); wrap.remove(); resolve(room); }
      function nameInput() { var i = h("input", { type: "text", maxlength: "24", placeholder: "Your name", value: myName }); i.addEventListener("input", function () { myName = i.value.trim(); }); return i; }
      function home(errText) {
        clear();
        var err = h("div", { "class": "err", text: errText || "" });
        var pub = h("input", { type: "checkbox" }); if (opt.public !== false) pub.checked = true;
        var code = h("input", { type: "text", maxlength: "8", placeholder: "Code", autocapitalize: "characters", style: "text-transform:uppercase" });
        var list = h("ul"), listNote = h("div", { "class": "mut", text: "Looking for open rooms..." });
        var make = h("button", { "class": "p", text: "Create room", onclick: function () {
          make.disabled = true; err.textContent = "";
          MP.create({ max: max, public: pub.checked, name: (myName ? myName + "'s room" : ""), player: myName || "Host" }).then(inRoom, function (e) { make.disabled = false; err.textContent = e.message; });
        } });
        function doJoin(c) { err.textContent = "Connecting..."; joinBtn.disabled = true; MP.join(c, { player: myName || "Player" }).then(inRoom, function (e) { joinBtn.disabled = false; err.textContent = e.message; }); }
        var joinBtn = h("button", { text: "Join", onclick: function () { if (code.value.trim()) doJoin(code.value.trim()); } });
        code.addEventListener("keydown", function (e) { if (e.key === "Enter") joinBtn.click(); });
        box.append(h("h2", { text: title }), h("p", { text: "Play with friends. Make a room and share the link, or join one." }),
          h("label", { text: "Name" }), nameInput(),
          h("div", { "class": "row", style: "margin-top:14px" }, [make]), h("label", { "class": "tog" }, [pub, "List my room so anyone can join"]),
          h("label", { text: "Join with a code" }), h("div", { "class": "row" }, [code, joinBtn]),
          h("div", { "class": "sep" }), h("label", { text: "Open rooms" }), listNote, list, err,
          opt.solo === false ? null : h("div", { style: "margin-top:12px" }, [h("button", { text: "Play alone", onclick: function () { clear(); wrap.remove(); resolve(null); } })]));
        function refresh() {
          MP.list().then(function (rooms) {
            list.textContent = ""; listNote.textContent = rooms.length ? "" : "No open rooms right now.";
            rooms.forEach(function (r) { list.append(h("li", {}, [h("span", { text: r.name + "  (" + r.players + "/" + r.max + ")" }), h("button", { text: "Join", onclick: function () { doJoin(r.code); } })])); });
          }, function () { listNote.textContent = "Couldn't load rooms."; });
        }
        refresh(); listTimer = setInterval(refresh, 8000);
      }
      function inRoom(room) {
        clear();
        if (room.started) return finish(room);
        var err = h("div", { "class": "err" }), list = h("ul"), copy = h("button", { text: "Copy link" });
        copy.onclick = function () {
          var done = function () { copy.textContent = "Copied"; setTimeout(function () { copy.textContent = "Copy link"; }, 1500); };
          if (navigator.clipboard) navigator.clipboard.writeText(room.link).then(done, function () { linkBox.select(); });
          else linkBox.select();
        };
        var linkBox = h("input", { type: "text", readonly: "", value: room.link });
        linkBox.addEventListener("focus", function () { linkBox.select(); });
        var start = room.isHost ? h("button", { "class": "p", text: "Start game", onclick: function () { if (opt.lockOnStart !== false) room.lock(); room.start(); } }) : null;
        var leave = h("button", { text: "Leave", onclick: function () { room.leave(); home(); } });
        function draw() {
          list.textContent = "";
          room.players.forEach(function (p) { list.append(h("li", {}, [h("span", { text: p.name + (p.id === room.me ? " (you)" : "") }), h("span", { "class": "mut", text: p.id === room.host ? "host" : "" })])); });
          if (start) { start.disabled = room.players.length < min; start.textContent = room.players.length < min ? "Waiting for players..." : "Start game"; }
        }
        room.on("players", draw);
        room.on("start", function () { finish(room); });
        room.on("close", function (why) { if (wrap.isConnected && why !== "left") home(why === "host-left" ? "The host left." : "The room closed."); });
        box.append(h("h2", { text: title }), h("p", { text: room.isHost ? "Share this code or link. Start when everyone is in." : "You're in. Waiting for the host to start." }),
          h("div", { "class": "big", text: room.code }), h("div", { "class": "row" }, [linkBox, copy]),
          h("label", { text: "Players (" + room.max + " max)" }), list, err,
          h("div", { "class": "row", style: "margin-top:14px;justify-content:flex-end" }, [leave, start]));
        draw();
      }
      var auto = MP.joinCode();
      if (auto) {
        box.append(h("h2", { text: title }), h("p", { text: "Joining room " + auto + "..." }));
        MP.join(auto, { player: myName || "Player" }).then(inRoom, function (e) { home(e.message); });
      } else home();
    });
  }

  window.WezzetMP = MP;
})();
