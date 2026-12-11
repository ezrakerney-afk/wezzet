/* WezzetCam: optional webcam body tracking for Wezzet phone remote games.
   Runs Google's MediaPipe Pose Landmarker (Apache-2.0, vendored in /assets/vision/) right here in the
   browser. The video never leaves this computer and is never given to the game: only body points
   (33 per person, up to 4 people) are passed on, about 30 times a second.
   On a Wezzet Host page this runs in the outer wezzet.com page, which owns the camera, and the game in
   the sandboxed frame gets the points by postMessage. Elsewhere, /host/remote.js loads it directly. */
const BASE = new URL("/host/vision/", import.meta.url).href;

export async function start(opt = {}) {
  const base = opt.base || BASE;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error("This browser can't use a webcam here.");
  const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30, max: 60 }, facingMode: "user" }, audio: false });
  const video = document.createElement("video");
  video.muted = true; video.playsInline = true; video.srcObject = stream;
  await video.play();
  const vision = await import(base + "vision_bundle.mjs");
  const files = await vision.FilesetResolver.forVisionTasks(base.replace(/\/$/, ""));
  let lm = null;
  for (const delegate of ["GPU", "CPU"]) {
    try {
      lm = await vision.PoseLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: base + "pose_landmarker_lite.task", delegate },
        runningMode: "VIDEO", numPoses: opt.people || 4,
        minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5
      });
      break;
    } catch (e) { if (delegate === "CPU") throw e; }
  }
  let stopped = false, lastTs = -1, frames = 0, fpsAt = performance.now(), fps = 0;
  const prev = opt.preview || null, pc = prev ? document.createElement("canvas") : null, pg = pc ? pc.getContext("2d") : null;
  if (pc) { pc.width = 160; pc.height = 120; pc.style.cssText = "display:block;width:160px;height:120px;border-radius:10px;background:#111"; prev.replaceChildren(pc); }
  const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28], [15, 19], [16, 20]];
  const COLS = ["#ff5964", "#3e8ef7", "#3ccf7a", "#ffb02e"];
  function draw(res) {
    if (!pg) return;
    pg.save(); pg.translate(160, 0); pg.scale(-1, 1); pg.drawImage(video, 0, 0, 160, 120); pg.restore();
    (res.landmarks || []).forEach((L, i) => {
      pg.strokeStyle = COLS[i % 4]; pg.lineWidth = 2; pg.beginPath();
      BONES.forEach(([a, b]) => { pg.moveTo((1 - L[a].x) * 160, L[a].y * 120); pg.lineTo((1 - L[b].x) * 160, L[b].y * 120); });
      pg.stroke();
    });
  }
  function frame(now, meta) {
    if (stopped) return;
    const t = meta && meta.captureTime ? meta.captureTime : meta && meta.expectedDisplayTime ? meta.expectedDisplayTime - 16 : performance.now();
    let ts = Math.round(performance.now()); if (ts <= lastTs) ts = lastTs + 1; lastTs = ts;
    let res = null;
    try { res = lm.detectForVideo(video, ts); } catch (e) { res = null; }
    if (res) {
      draw(res);
      const r = (v) => Math.round(v * 10000) / 10000;
      const poses = (res.landmarks || []).map((L, i) => {
        const Wl = (res.worldLandmarks || [])[i] || [];
        const lmFlat = [], wlFlat = [];
        for (let k = 0; k < 33; k++) { const a = L[k] || { x: 0, y: 0, z: 0, visibility: 0 }; lmFlat.push(r(a.x), r(a.y), r(a.z), r(a.visibility == null ? 1 : a.visibility)); const w = Wl[k] || { x: 0, y: 0, z: 0 }; wlFlat.push(r(w.x), r(w.y), r(w.z)); }
        return { lm: lmFlat, wl: wlFlat };
      });
      frames++; if (now - fpsAt > 1000) { fps = Math.round(frames * 1000 / (now - fpsAt)); frames = 0; fpsAt = now; }
      if (opt.onPoses) opt.onPoses({ t: performance.timeOrigin + t, ar: (video.videoWidth || 640) / (video.videoHeight || 480), poses, fps });
    }
    next();
  }
  function next() { if (stopped) return; if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(frame); else requestAnimationFrame((n) => frame(n, null)); }
  next();
  return {
    stop() { stopped = true; try { stream.getTracks().forEach((tr) => tr.stop()); } catch (e) {} try { lm.close(); } catch (e) {} if (prev) prev.replaceChildren(); },
    get fps() { return fps; }
  };
}
