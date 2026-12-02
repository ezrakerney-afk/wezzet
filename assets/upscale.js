import { wzUse } from "./limits.js?v=2";
import { $, pickFiles, statusBar, mb, showError, hasWebGPU } from "./ai-common.js?v=1";
/* Wezzet image upscaler: Real-ESRGAN (BSD 3-Clause) in the browser, tile by tile. Photos never leave the device. */
const TILE = 128, PAD = 16, STEP = TILE - 2 * PAD, OUT = TILE * 4;
const LIMIT = { 2: 4.2e6, 4: 2.3e6 }; // input pixels, so the result stays under ~36 megapixels
const st = statusBar($("status"));
const msg = $("msg"), result = $("result"), after = $("after"), before = $("before"), cmp = $("compare");
let ready = null, useGpu = null, busy = false, cancelled = false, lastFile = null, outURL = null, inURL = null;

let model = null;
async function getModel() {
  if (model) return model;
  const res = await fetch("/models/realesrgan-x4v3.onnx");
  if (!res.ok) throw new Error("The upscaling model couldn't download. Check your connection.");
  const total = +res.headers.get("content-length") || 4876654, reader = res.body.getReader(), parts = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); got += value.length;
    st.set("Downloading the upscaling model (5 MB, only the first time)", (got / total) * 100, mb(got));
  }
  const m = new Uint8Array(got); let o = 0;
  for (const p of parts) { m.set(p, o); o += p.length; }
  return (model = m.buffer);
}

// A pool of workers: one on the GPU, or several single-threaded CPU workers in parallel.
let pool = [];
function stopPool() { pool.forEach((w) => w.terminate()); pool = []; ready = null; }
function startPool(gpu) {
  stopPool();
  const n = gpu ? 1 : Math.max(1, Math.min(4, Math.floor((navigator.hardwareConcurrency || 4) / 2)));
  ready = getModel().then((m) => Promise.all(Array.from({ length: n }, () => new Promise((res, rej) => {
    const w = new Worker("/assets/upscale-worker.js?v=2", { type: "module" });
    pool.push(w);
    w.onmessage = ({ data }) => { if (data.type === "ready") res(data.ep); else if (data.type === "error") rej(new Error(data.message)); };
    w.onerror = () => rej(new Error("The upscaler couldn't start in this browser. Try Chrome, Edge or Firefox."));
    w.postMessage({ type: "init", gpu, model: m.slice(0) });
  }))).then((eps) => (eps.includes("webgpu") ? "webgpu" : "wasm")));
  ready.catch(() => stopPool());
  return ready;
}
function runTile(w, pixels, id) {
  return new Promise((res, rej) => {
    w.onmessage = ({ data }) => { if (data.type === "tile") res(data.pixels); else if (data.type === "error") rej(new Error(data.message)); };
    w.postMessage({ type: "tile", id, pixels }, [pixels.buffer]);
  });
}

async function load(file) {
  const extra = window.wzDecodeExtra && await wzDecodeExtra(file).catch(() => null);
  return createImageBitmap(extra || file);
}

async function upscale(file) {
  if (busy) return;
  msg.hidden = true;
  if (!/^image\//.test(file.type) && !/\.(heic|heif|avif|tiff?)$/i.test(file.name)) return showError(msg, new Error(`${file.name} isn't an image.`));
  busy = true; cancelled = false; lastFile = file; setBusy(true);
  const scale = +document.querySelector('input[name="scale"]:checked').value;
  try {
    await wzUse("upscale");
    st.set("Opening the image", null);
    let bmp = await load(file);
    let W = bmp.width, H = bmp.height, note = "";
    if (W * H > LIMIT[scale]) {
      const k = Math.sqrt(LIMIT[scale] / (W * H));
      W = Math.max(1, Math.round(W * k)); H = Math.max(1, Math.round(H * k));
      note = ` Your image was first shrunk to ${W} × ${H} so the result fits in memory.`;
    }
    const src = document.createElement("canvas"); src.width = W; src.height = H;
    const sctx = src.getContext("2d", { willReadFrequently: true });
    sctx.imageSmoothingQuality = "high";
    sctx.drawImage(bmp, 0, 0, W, H); bmp.close();
    const sd = sctx.getImageData(0, 0, W, H).data;
    let alpha = false; for (let i = 3; i < sd.length; i += 4) if (sd[i] < 255) { alpha = true; break; }

    if (inURL) URL.revokeObjectURL(inURL);
    inURL = URL.createObjectURL(await new Promise((r) => src.toBlob(r, "image/png")));

    if (useGpu === null) useGpu = await hasWebGPU();
    if (!ready) startPool(useGpu);
    st.set("Loading the upscaling model", null);
    let ep = await ready;

    const dst = document.createElement("canvas"); dst.width = W * scale; dst.height = H * scale;
    const dctx = dst.getContext("2d");
    dctx.imageSmoothingEnabled = true; dctx.imageSmoothingQuality = "high";
    const tc = document.createElement("canvas"); tc.width = tc.height = OUT;
    const tctx = tc.getContext("2d");
    const tiles = [];
    for (let y = 0; y < H; y += STEP) for (let x = 0; x < W; x += STEP) tiles.push([x, y]);
    const t0 = performance.now(), plane = TILE * TILE;
    const prep = (n) => {
      const [x0, y0] = tiles[n], ox = x0 - PAD, oy = y0 - PAD;
      const px = new Float32Array(3 * plane);
      for (let j = 0; j < TILE; j++) {
        const yy = Math.min(H - 1, Math.max(0, oy + j));
        for (let i = 0; i < TILE; i++) {
          const xx = Math.min(W - 1, Math.max(0, ox + i)), s = (yy * W + xx) * 4, d = j * TILE + i;
          px[d] = sd[s] / 255; px[plane + d] = sd[s + 1] / 255; px[2 * plane + d] = sd[s + 2] / 255;
        }
      }
      return px;
    };
    const paint = (n, o) => {
      const [x0, y0] = tiles[n];
      const img = tctx.createImageData(OUT, OUT), od = img.data, op = OUT * OUT;
      for (let k = 0; k < op; k++) {
        od[4 * k] = o[k] * 255; od[4 * k + 1] = o[op + k] * 255; od[4 * k + 2] = o[2 * op + k] * 255; od[4 * k + 3] = 255;
      }
      tctx.putImageData(img, 0, 0);
      const cw = Math.min(STEP, W - x0), ch = Math.min(STEP, H - y0);
      dctx.drawImage(tc, PAD * 4, PAD * 4, cw * 4, ch * 4, x0 * scale, y0 * scale, cw * scale, ch * scale);
    };
    let next = 0, done = 0;
    const lane = async (w) => {
      while (next < tiles.length && !cancelled) {
        const n = next++;
        const o = await runTile(w, prep(n), n);
        if (cancelled) return;
        paint(n, o); done++;
        const el = (performance.now() - t0) / 1000, left = Math.round((el / done) * (tiles.length - done));
        st.set(`Upscaling, part ${done} of ${tiles.length}`, (done / tiles.length) * 100, done > 2 ? (left < 90 ? `about ${left} s left` : `about ${Math.round(left / 60)} min left`) : "");
      }
    };
    try { await Promise.all(pool.map(lane)); }
    catch (e) {
      if (ep !== "webgpu" || cancelled) throw e;
      useGpu = false; startPool(false); ep = await ready; next = 0; done = 0; // GPU failed: redo on the CPU
      await Promise.all(pool.map(lane));
    }
    if (cancelled) return;
    if (alpha) { // keep transparency: enlarge the original alpha smoothly
      dctx.globalCompositeOperation = "destination-in";
      dctx.drawImage(src, 0, 0, W * scale, H * scale);
      dctx.globalCompositeOperation = "source-over";
    }
    const type = !alpha && $("fmt").value === "jpg" ? "image/jpeg" : "image/png";
    const blob = await new Promise((r) => dst.toBlob(r, type, 0.92));
    if (!blob) throw new Error("Saving failed. Your browser may be low on memory; try 2× or a smaller image.");
    if (outURL) URL.revokeObjectURL(outURL);
    outURL = URL.createObjectURL(blob);
    after.src = outURL; before.src = inURL;
    const name = file.name.replace(/\.[^.]+$/, "") + `-${scale}x.` + (type === "image/png" ? "png" : "jpg");
    $("dl").href = outURL; $("dl").download = name; $("open").href = outURL;
    $("dims").textContent = `${W} × ${H} → ${W * scale} × ${H * scale} pixels, ${mb(blob.size)}`;
    result.hidden = false;
    const secs = Math.round((performance.now() - t0) / 1000);
    st.set(`Done in ${secs} s.${note}`, 100);
    result.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (e) {
    st.hide(); showError(msg, e);
  } finally { busy = false; setBusy(false); }
}

function setBusy(on) {
  $("choose").disabled = on; $("cancel").hidden = !on;
  document.querySelectorAll('input[name="scale"], #fmt').forEach((el) => { el.disabled = on; });
}
$("cancel").addEventListener("click", () => { cancelled = true; stopPool(); st.set("Stopped.", 0); busy = false; setBusy(false); });
$("again").addEventListener("click", () => lastFile && upscale(lastFile));
pickFiles({ drop: $("drop"), button: $("choose"), input: $("files"), onFiles: (f) => upscale(f[0]), paste: true });

// Before/after slider
const setPos = (e) => {
  const r = cmp.getBoundingClientRect();
  cmp.style.setProperty("--pos", Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100)) + "%");
};
cmp.addEventListener("pointerdown", (e) => { cmp.setPointerCapture(e.pointerId); setPos(e); });
cmp.addEventListener("pointermove", (e) => { if (e.buttons) setPos(e); });
cmp.addEventListener("keydown", (e) => {
  const cur = parseFloat(getComputedStyle(cmp).getPropertyValue("--pos")) || 50;
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); cmp.style.setProperty("--pos", Math.max(0, Math.min(100, cur + (e.key === "ArrowLeft" ? -5 : 5))) + "%"); }
});
