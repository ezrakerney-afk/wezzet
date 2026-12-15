/* WzView3D: a small WebGL viewer for Wezzet model scenes (meshes from WzModel.build). Z is up, units are mm.
   Orbit with drag, zoom with the wheel or a pinch, pan with right-drag, shift-drag or two fingers, double-click to reset.
   Live edits: show(model, {added, changed, removed, color, agent}) grows new parts in, pulses changed parts in the
   agent's color, fades removed parts out and pins the agent's name to the part it touched. */
const WzView3D = (() => {
  const VS = `attribute vec3 p;attribute vec3 n;uniform mat4 vp;uniform vec3 c0;uniform float sc;uniform float fl;uniform float gz;
varying vec3 vn;varying vec3 vw;varying float vf;void main(){vec3 q=c0+(p-c0)*sc;if(fl>.5)q.z=gz+.01;vw=q;vn=n;vf=fl;gl_Position=vp*vec4(q,1.);}`;
  const FS = `precision mediump float;varying vec3 vn;varying vec3 vw;uniform vec3 col;uniform vec3 hi;uniform float hia;uniform float al;uniform vec3 eye;uniform float met;uniform float rough;varying float vf;
void main(){if(vf>.5){gl_FragColor=vec4(0.,0.,0.,al);return;}vec3 N=normalize(vn);vec3 V=normalize(eye-vw);if(dot(N,V)<0.)N=-N;
vec3 L1=normalize(vec3(.45,-.6,.75)),L2=normalize(vec3(-.6,.5,.35));float d=max(dot(N,L1),0.)*.75+max(dot(N,L2),0.)*.25;
float hemi=.5+.5*N.z;vec3 H=normalize(L1+V);float sp=pow(max(dot(N,H),0.),mix(80.,8.,rough))*mix(.25,.7,met);
float rim=pow(1.-max(dot(N,V),0.),3.);vec3 base=mix(col,hi,hia);vec3 c=base*(.28+.22*hemi+.62*d)+vec3(sp)+hi*rim*hia*1.4+rim*.06;
gl_FragColor=vec4(c,al);}`;
  const GVS = `attribute vec3 p;attribute float a;uniform mat4 vp;varying float va;void main(){va=a;gl_Position=vp*vec4(p,1.);}`;
  const GFS = `precision mediump float;varying float va;uniform vec3 col;void main(){gl_FragColor=vec4(col,va);}`;
  const hex = (h) => { const n = parseInt(String(h || '#888888').slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
  const ease = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
  function persp(f, a, n, fa) { const t = 1 / Math.tan(f / 2); return [t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (fa + n) / (n - fa), -1, 0, 0, (2 * fa * n) / (n - fa), 0]; }
  function look(e, c, u) {
    const sub = (a, b) => a.map((x, i) => x - b[i]), nrm = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };
    const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const z = nrm(sub(e, c)), x = nrm(cr(u, z)), y = cr(z, x);
    return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dt(x, e), -dt(y, e), -dt(z, e), 1];
  }
  function mul(a, b) { const o = new Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; }
  function niceStep(span) { const raw = span / 10, p = Math.pow(10, Math.floor(Math.log10(raw || 1))); return [1, 2, 5, 10].map((m) => m * p).find((s) => s >= raw) || p * 10; }
  // A part matches an edited node id if any segment of its visible path is that id (groups give paths like "assembly/left").
  const hits = (name, ids) => ids && ids.length && String(name).split('/').some((s) => ids.includes(s));

  function create(canvas, opt = {}) {
    const gl = canvas.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: false });
    if (!gl) return null;
    const prog = (vs, fs) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); gl.attachShader(p, sh); } gl.linkProgram(p); return p; };
    const P = prog(VS, FS), G = prog(GVS, GFS);
    const U = {}; for (const k of ['vp', 'c0', 'sc', 'fl', 'gz', 'col', 'hi', 'hia', 'al', 'eye', 'met', 'rough']) U[k] = gl.getUniformLocation(P, k);
    const GU = { vp: gl.getUniformLocation(G, 'vp'), col: gl.getUniformLocation(G, 'col') };
    const AP = gl.getAttribLocation(P, 'p'), AN = gl.getAttribLocation(P, 'n'), GP = gl.getAttribLocation(G, 'p'), GA = gl.getAttribLocation(G, 'a');
    const overlay = opt.overlay || null, reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let parts = [], ghosts = [], grid = null, box = null, cam = { yaw: -0.65, pitch: 0.55, dist: 100, target: [0, 0, 0] }, home = null;
    let raf = 0, last = 0, idleSince = 0, drag = null, pinch = null, labels = [], dark = false, alive = true;

    function upload(m) {
      const pos = new Float32Array(m.triangles.length * 9), nor = new Float32Array(m.triangles.length * 9);
      let i = 0, mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
      for (const t of m.triangles) for (const v of [t.a, t.b, t.c]) { pos.set(v, i); nor.set(t.n, i); i += 3; for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], v[k]); mx[k] = Math.max(mx[k], v[k]); } }
      const pb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, pb); gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STATIC_DRAW);
      const nb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, nb); gl.bufferData(gl.ARRAY_BUFFER, nor, gl.STATIC_DRAW);
      return { name: m.name, pb, nb, count: i / 3, color: hex(m.color), metallic: m.metallic || 0, roughness: m.roughness ?? 0.65, center: mn.map((x, k) => (x + mx[k]) / 2), key: m.name + '|' + m.color + '|' + m.triangles.length, born: 0, hi: null, hiAt: 0 };
    }
    function free(p) { gl.deleteBuffer(p.pb); gl.deleteBuffer(p.nb); }
    function buildGrid(rep) {
      const span = Math.max(rep.size[0], rep.size[1], 10) * 2.2, step = niceStep(span), half = Math.ceil(span / 2 / step) * step, z = rep.min[2];
      const cx = Math.round(rep.center[0] / step) * step, cy = Math.round(rep.center[1] / step) * step, v = [];
      for (let s = -half; s <= half + 1e-9; s += step) {
        const major = Math.abs(Math.round(s / step)) % 5 === 0 ? 0.45 : 0.2;
        v.push(cx + s, cy - half, z, 0, cx + s, cy, z, major, cx + s, cy, z, major, cx + s, cy + half, z, 0);
        v.push(cx - half, cy + s, z, 0, cx, cy + s, z, major, cx, cy + s, z, major, cx + half, cy + s, z, 0);
      }
      if (grid) gl.deleteBuffer(grid.b);
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
      grid = { b, n: v.length / 4, step };
    }
    // New model: keep GPU buffers of unchanged parts, animate the rest.
    function show(model, change = {}) {
      const now = performance.now(), rep = model.report, old = new Map(parts.map((p) => [p.key, p])), oldByName = new Map(parts.map((p) => [p.name, p]));
      const hiCol = hex(change.color || '#f65e68'), next = [];
      for (const m of model.meshes) {
        const k = m.name + '|' + m.color + '|' + m.triangles.length;
        let p = old.get(k);
        if (p && !hits(m.name, change.changed) && !hits(m.name, change.added)) { old.delete(k); next.push(p); continue; }
        p = upload(m); next.push(p);
        if (!parts.length) continue; // first load: no animation
        const isNew = !oldByName.has(m.name) || hits(m.name, change.added);
        if (isNew) p.born = now;
        if (isNew || hits(m.name, change.changed) || !(change.changed || change.added)) { p.hi = hiCol; p.hiAt = now; }
      }
      // Parts that went away fade out where they were.
      for (const p of old.values()) { if (parts.length && !next.some((q) => q.name === p.name)) { p.gone = now; ghosts.push(p); } else free(p); }
      const first = !parts.length;
      parts = next; box = rep;
      buildGrid(rep);
      const d = Math.max(Math.hypot(...rep.size), 1) * 1.6;
      home = { yaw: -0.65, pitch: 0.55, dist: d, target: rep.center.slice() };
      if (first || opt.refit) cam = { ...home, target: home.target.slice() };
      else { cam.target = cam.target.map((x, i) => x + (rep.center[i] - x) * 0.6); cam.dist = Math.max(cam.dist, d * 0.95); }
      if (change.agent && parts.length && !first) {
        const touched = parts.filter((p) => p.hiAt === now);
        const at = touched.length ? touched[0].center : rep.center;
        labels.push({ text: change.agent + (change.what ? ' · ' + change.what : ''), color: change.color || '#f65e68', at, t: now });
        if (labels.length > 4) labels.shift();
      }
      kick();
    }
    function clear() { parts.forEach(free); ghosts.forEach(free); parts = []; ghosts = []; labels = []; box = null; kick(); }
    function matrices() {
      const w = canvas.clientWidth || 300, h = canvas.clientHeight || 300, dpr = Math.min(devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
      const cp = Math.cos(cam.pitch), eye = [cam.target[0] + cam.dist * cp * Math.sin(cam.yaw), cam.target[1] - cam.dist * cp * Math.cos(cam.yaw), cam.target[2] + cam.dist * Math.sin(cam.pitch)];
      const pr = persp(0.75, w / h, cam.dist / 200, cam.dist * 20), vp = mul(pr, look(eye, cam.target, [0, 0, 1]));
      return { vp, eye, w, h };
    }
    function project(vp, p, w, h) { const x = vp[0] * p[0] + vp[4] * p[1] + vp[8] * p[2] + vp[12], y = vp[1] * p[0] + vp[5] * p[1] + vp[9] * p[2] + vp[13], ww = vp[3] * p[0] + vp[7] * p[1] + vp[11] * p[2] + vp[15]; return ww <= 0 ? null : [(x / ww * 0.5 + 0.5) * w, (0.5 - y / ww * 0.5) * h]; }
    function draw(t) {
      raf = 0; if (!alive) return;
      if (!canvas.clientWidth) { last = 0; return; } // hidden tab: stop until shown again
      const dt = Math.min(64, t - (last || t)); last = t;
      if (!drag && !pinch && !reduced && opt.spin !== false && t - idleSince > 4000 && parts.length) cam.yaw += dt * 0.00012;
      const { vp, eye, w, h } = matrices();
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      let busy = false;
      if (grid && box) {
        gl.useProgram(G); gl.uniformMatrix4fv(GU.vp, false, vp); gl.uniform3fv(GU.col, dark ? [0.75, 0.77, 0.8] : [0.2, 0.22, 0.25]);
        gl.bindBuffer(gl.ARRAY_BUFFER, grid.b); gl.enableVertexAttribArray(GP); gl.vertexAttribPointer(GP, 3, gl.FLOAT, false, 16, 0); gl.enableVertexAttribArray(GA); gl.vertexAttribPointer(GA, 1, gl.FLOAT, false, 16, 12);
        gl.depthMask(false); gl.drawArrays(gl.LINES, 0, grid.n); gl.depthMask(true); gl.disableVertexAttribArray(GA);
      }
      gl.useProgram(P); gl.uniformMatrix4fv(U.vp, false, vp); gl.uniform3fv(U.eye, eye); gl.uniform1f(U.gz, box ? box.min[2] : 0);
      gl.enableVertexAttribArray(AP); gl.enableVertexAttribArray(AN);
      const bind = (p) => { gl.bindBuffer(gl.ARRAY_BUFFER, p.pb); gl.vertexAttribPointer(AP, 3, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, p.nb); gl.vertexAttribPointer(AN, 3, gl.FLOAT, false, 0, 0); };
      const scaleOf = (p) => p.born ? 0.02 + 0.98 * ease((t - p.born) / 750) : 1;
      // Soft shadow: every part flattened onto the ground.
      gl.depthMask(false); gl.uniform1f(U.fl, 1); gl.uniform1f(U.al, dark ? 0.22 : 0.1);
      for (const p of parts) { bind(p); gl.uniform3fv(U.c0, p.center); gl.uniform1f(U.sc, scaleOf(p)); gl.drawArrays(gl.TRIANGLES, 0, p.count); }
      gl.depthMask(true); gl.uniform1f(U.fl, 0);
      for (const p of parts) {
        const s = scaleOf(p); if (s < 1) busy = true;
        const age = p.hi ? (t - p.hiAt) / 2600 : 1, amt = age < 1 ? (0.55 + 0.25 * Math.sin((t - p.hiAt) / 110)) * (1 - ease(age)) : 0;
        if (age < 1) busy = true;
        bind(p); gl.uniform3fv(U.c0, p.center); gl.uniform1f(U.sc, s); gl.uniform3fv(U.col, p.color); gl.uniform3fv(U.hi, p.hi || [1, 1, 1]); gl.uniform1f(U.hia, amt);
        gl.uniform1f(U.al, 1); gl.uniform1f(U.met, p.metallic); gl.uniform1f(U.rough, p.roughness); gl.drawArrays(gl.TRIANGLES, 0, p.count);
      }
      ghosts = ghosts.filter((p) => { const a = 1 - (t - p.gone) / 900; if (a <= 0) { free(p); return false; } return true; });
      if (ghosts.length) {
        busy = true; gl.depthMask(false);
        for (const p of ghosts) { const a = 1 - (t - p.gone) / 900; bind(p); gl.uniform3fv(U.c0, p.center); gl.uniform1f(U.sc, 1 + (1 - a) * 0.15); gl.uniform3fv(U.col, p.color); gl.uniform3fv(U.hi, [0.96, 0.37, 0.41]); gl.uniform1f(U.hia, 0.7); gl.uniform1f(U.al, a * 0.6); gl.drawArrays(gl.TRIANGLES, 0, p.count); }
        gl.depthMask(true);
      }
      // Name tags pinned to the part an agent just changed.
      if (overlay) {
        labels = labels.filter((l) => t - l.t < 4500);
        overlay.replaceChildren(...labels.map((l) => {
          const xy = project(vp, l.at, w, h), d = document.createElement('span'); d.className = 'v3-tag'; d.textContent = l.text; d.style.setProperty('--c', l.color);
          if (xy) { d.style.left = xy[0] + 'px'; d.style.top = xy[1] + 'px'; } else d.hidden = true;
          d.style.opacity = String(Math.min(1, (4500 - (t - l.t)) / 600)); return d;
        }));
        if (labels.length) busy = true;
      }
      if (busy || drag || pinch || (!reduced && opt.spin !== false && parts.length) || opt.always) kick();
    }
    function kick() { if (!raf && alive && !document.hidden) raf = requestAnimationFrame(draw); }
    // Controls.
    const pts = new Map();
    canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); idleSince = performance.now(); if (pts.size === 1) drag = { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.shiftKey }; else { drag = null; pinch = null; } kick(); });
    canvas.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return;
      const prev = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); idleSince = performance.now();
      if (pts.size === 2) {
        const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        if (pinch) { cam.dist = Math.max(1, Math.min(1e5, cam.dist * pinch.d / (d || 1))); panBy(mid[0] - pinch.m[0], mid[1] - pinch.m[1]); }
        pinch = { d, m: mid }; kick(); return;
      }
      if (!drag) return;
      const dx = e.clientX - prev[0], dy = e.clientY - prev[1];
      if (drag.pan) panBy(dx, dy); else { cam.yaw -= dx * 0.008; cam.pitch = Math.max(-1.45, Math.min(1.45, cam.pitch + dy * 0.008)); }
      kick();
    });
    const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (!pts.size) drag = null; idleSince = performance.now(); };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); cam.dist = Math.max(1, Math.min(1e5, cam.dist * Math.exp(e.deltaY * 0.0012))); idleSince = performance.now(); kick(); }, { passive: false });
    canvas.addEventListener('dblclick', () => { if (home) cam = { ...home, target: home.target.slice() }; kick(); });
    function panBy(dx, dy) {
      const h = canvas.clientHeight || 300, k = cam.dist * 2 * Math.tan(0.375) / h;
      const right = [Math.cos(cam.yaw), Math.sin(cam.yaw), 0], upv = [-Math.sin(cam.pitch) * Math.sin(cam.yaw), Math.sin(cam.pitch) * Math.cos(cam.yaw), Math.cos(cam.pitch)];
      cam.target = cam.target.map((x, i) => x - right[i] * dx * k + upv[i] * dy * k);
    }
    document.addEventListener('visibilitychange', kick);
    return {
      show, clear, kick,
      setDark(v) { dark = !!v; kick(); },
      reset() { if (home) cam = { ...home, target: home.target.slice() }; kick(); },
      destroy() { alive = false; clear(); },
    };
  }
  return { create, hits };
})();
