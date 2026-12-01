import { wzUse } from "./limits.js?v=2";
import { $, pickFiles, statusBar, mb, saveBlob, copyText, showError, hasWebGPU, fmtTime } from "./ai-common.js?v=1";
/* Wezzet transcribe: OpenAI Whisper (MIT) running in the browser with Transformers.js.
   Audio is decoded on the device and never uploaded. */
const MODELS = {
  fast: { id: "onnx-community/whisper-tiny", mb: 40 },
  good: { id: "onnx-community/whisper-base", mb: 80 },
  best: { id: "onnx-community/whisper-small", mb: 250 },
};
const SR = 16000, MAX_SECONDS = 7200, MAX_BYTES = 500 * 1048576;
const FFMPEG_CORE = "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/esm";

const st = statusBar($("status"));
const msg = $("msg"), out = $("out"), text = $("text"), segsEl = $("segs");
let media = $("media-v");
let worker = null, workerKey = "", busy = false, cancelled = false, segs = [], baseName = "transcript", mediaURL = null, lastAudio = null;
let rec = null, recChunks = [], recTimer = 0;

const val = (name) => document.querySelector(`[name="${name}"]:checked`)?.value || $(name)?.value;

function newWorker() {
  if (worker) worker.terminate();
  worker = new Worker("/assets/whisper-worker.js?v=1", { type: "module" });
  workerKey = "";
}
function call(msgOut, onDownload) {
  return new Promise((resolve, reject) => {
    worker.onmessage = ({ data }) => {
      if (data.type === "download") onDownload?.(data);
      else if (data.type === "error") reject(new Error(data.message));
      else if (data.type === "fallback") {}
      else resolve(data);
    };
    worker.onerror = (e) => reject(new Error("The speech model could not start. Try a desktop browser such as Chrome or Edge."));
    worker.postMessage(msgOut, msgOut.audio ? [msgOut.audio.buffer] : []);
  });
}

async function ensureModel(q) {
  const m = MODELS[q], gpu = await hasWebGPU();
  const k = m.id + gpu;
  if (!worker) newWorker();
  if (workerKey === k) return;
  st.set(`Loading the ${q === "fast" ? "fast" : q === "good" ? "balanced" : "most accurate"} model (about ${m.mb} MB, only the first time)`, null);
  await call({ type: "load", model: m.id, gpu }, (d) => st.set("Downloading the speech model", (d.loaded / d.total) * 100, `${mb(d.loaded)} of ${mb(d.total)}`));
  workerKey = k;
}

// Decode any audio/video to 16 kHz mono. Browser decoder first, ffmpeg.wasm for formats it can't read.
async function decode(file) {
  const buf = await file.arrayBuffer();
  try {
    const ctx = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, SR);
    const ab = await ctx.decodeAudioData(buf.slice(0));
    return mixdown(ab);
  } catch {
    return decodeFFmpeg(buf);
  }
}
function mixdown(ab) {
  const n = ab.length, out = new Float32Array(n);
  for (let c = 0; c < ab.numberOfChannels; c++) { const d = ab.getChannelData(c); for (let i = 0; i < n; i++) out[i] += d[i] / ab.numberOfChannels; }
  return out;
}
async function decodeFFmpeg(buf) {
  st.set("This format needs the media engine (32 MB, only the first time)", null);
  const { FFmpeg } = await import("/vendor/ffmpeg-0.12.15/index.js");
  const { toBlobURL } = await import("/vendor/ffmpeg-util-0.12.2/index.js");
  const f = new FFmpeg();
  const core = await toBlobURL(`${FFMPEG_CORE}/ffmpeg-core.js`, "text/javascript");
  const wasm = await toBlobURL(`${FFMPEG_CORE}/ffmpeg-core.wasm`, "application/wasm");
  try {
    await f.load({ coreURL: core, wasmURL: wasm });
    await f.writeFile("in", new Uint8Array(buf));
    st.set("Reading the audio", null);
    const code = await f.exec(["-i", "in", "-vn", "-ac", "1", "-ar", String(SR), "-t", String(MAX_SECONDS + 1), "-f", "f32le", "a.pcm"]);
    if (code !== 0) throw new Error("Couldn't read any audio in this file. Try MP3, WAV, M4A or MP4.");
    const raw = await f.readFile("a.pcm");
    return new Float32Array(raw.buffer, raw.byteOffset, Math.floor(raw.byteLength / 4)).slice();
  } finally { f.terminate(); URL.revokeObjectURL(core); URL.revokeObjectURL(wasm); }
}

// Split into windows of up to 28 s, cutting at the quietest point between 20 and 28 s.
function windows(a) {
  const res = [], hop = SR / 10;
  let start = 0;
  while (start < a.length) {
    let end = Math.min(a.length, start + 28 * SR);
    if (end < a.length) {
      let best = end, bestE = Infinity;
      for (let p = start + 20 * SR; p + hop <= end; p += hop) {
        let e = 0; for (let i = p; i < p + hop; i++) e += a[i] * a[i];
        if (e < bestE) { bestE = e; best = p + hop / 2; }
      }
      end = Math.floor(best);
    }
    res.push([start, end]); start = end;
  }
  return res;
}

function addSeg(s) {
  segs.push(s);
  const li = document.createElement("li");
  const b = document.createElement("button"); b.type = "button"; b.textContent = fmtTime(s.start, "", false); b.title = "Play from here";
  b.addEventListener("click", () => { if (!media.hidden) { media.currentTime = s.start; media.play().catch(() => {}); } });
  const p = document.createElement("span"); p.textContent = s.text;
  li.append(b, p); segsEl.append(li);
  li.scrollIntoView({ block: "nearest" });
}

async function run(file, label) {
  if (busy) return;
  msg.hidden = true;
  if (file.size > MAX_BYTES) return showError(msg, new Error("Choose a file up to 500 MB."));
  busy = true; cancelled = false; setBusy(true);
  baseName = (label || file.name || "recording").replace(/\.[^.]+$/, "") || "transcript";
  segs = []; segsEl.replaceChildren(); text.value = ""; out.hidden = false; $("dl").hidden = true;
  if (mediaURL) URL.revokeObjectURL(mediaURL);
  mediaURL = URL.createObjectURL(file);
  $("media-v").hidden = $("media-a").hidden = true; $("media-v").removeAttribute("src"); $("media-a").removeAttribute("src");
  media = $(/^video\//.test(file.type) || /\.(mp4|m4v|mov|mkv|avi|3gp)$/i.test(file.name) ? "media-v" : "media-a");
  media.src = mediaURL; media.hidden = false;
  try {
    await wzUse("transcribe");
    st.set("Reading the audio", null);
    const audio = await decode(file);
    if (!audio.length) throw new Error("This file has no audio we can read.");
    if (audio.length / SR > MAX_SECONDS) throw new Error("Recordings up to 2 hours work here. Cut the file into parts first with the video clipper.");
    lastAudio = file;
    const q = val("quality");
    await ensureModel(q);
    if (cancelled) return;
    const wins = windows(audio), total = audio.length / SR, t0 = performance.now();
    let language = $("language").value || null; const task = val("task");
    if (!language) { // detect once, from the loudest of the first few windows
      let pick = wins[0], e0 = -1;
      for (const [a, b] of wins.slice(0, 6)) { let e = 0; for (let i = a; i < b; i += 16) e += audio[i] * audio[i]; e /= (b - a); if (e > e0) { e0 = e; pick = [a, b]; } }
      st.set("Detecting the language", null);
      language = (await call({ type: "detect", audio: audio.slice(pick[0], pick[1]) })).language;
      const name = [...$("language").options].find((o) => o.value === language)?.text || language;
      $("detected").textContent = `Detected language: ${name}. If that's wrong, pick it above and press Run again.`;
    } else $("detected").textContent = "";
    for (let w = 0; w < wins.length; w++) {
      if (cancelled) return;
      const [a, b] = wins[w], off = a / SR, len = (b - a) / SR;
      const done = a / SR, el = (performance.now() - t0) / 1000;
      const eta = w > 0 ? Math.max(1, Math.round((el / done) * (total - done))) : null;
      st.set(`Transcribing ${fmtTime(done, "", false)} of ${fmtTime(total, "", false)}`, (done / total) * 100, eta ? `about ${eta < 90 ? eta + " s" : Math.round(eta / 60) + " min"} left` : "");
      const r = await call({ type: "run", id: w, audio: audio.slice(a, b), language, task });
      let last = segs.length ? segs[segs.length - 1].end : 0;
      for (const c of r.chunks) {
        const t = (c.text || "").trim(); if (!t) continue;
        const s = Math.max(last, off + (c.timestamp?.[0] ?? 0)), e = Math.min(off + len, off + (c.timestamp?.[1] ?? len));
        addSeg({ start: s, end: Math.max(e, s + 0.3), text: t }); last = Math.max(e, s);
      }
      if (!r.chunks.length && r.text.trim()) addSeg({ start: off, end: off + len, text: r.text.trim() });
      text.value = segs.map((s) => s.text).join(" ");
    }
    const secs = Math.round((performance.now() - t0) / 1000);
    st.set(segs.length ? `Done in ${secs < 90 ? secs + " s" : Math.round(secs / 60) + " min"}. Check names and numbers before you share it.` : "Done, but no speech was found.", 100);
    $("dl").hidden = !segs.length;
  } catch (e) {
    if (!cancelled) { st.hide(); showError(msg, e.message && /fetch|network|Failed to load/i.test(e.message) ? new Error("The model couldn't download. Check your connection and try again.") : e); }
  } finally { busy = false; setBusy(false); }
}

function setBusy(on) {
  $("choose").disabled = on; $("record").disabled = on; $("cancel").hidden = !on;
  document.querySelectorAll(".ai-card input, .ai-card select").forEach((el) => { el.disabled = on; });
}

$("cancel").addEventListener("click", () => {
  cancelled = true; newWorker(); busy = false; setBusy(false);
  st.set("Stopped. The text so far is below.", 0);
  $("dl").hidden = !segs.length;
});

// Recording from the microphone.
$("record").addEventListener("click", async () => {
  if (rec && rec.state === "recording") { rec.stop(); return; }
  msg.hidden = true;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    recChunks = [];
    rec = new MediaRecorder(stream);
    rec.ondataavailable = (e) => e.data.size && recChunks.push(e.data);
    rec.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      clearInterval(recTimer);
      $("record").innerHTML = "Record from microphone";
      const blob = new Blob(recChunks, { type: rec.mimeType || "audio/webm" });
      if (blob.size) run(new File([blob], "recording.webm", { type: blob.type }), "recording");
    };
    rec.start(1000);
    const t = Date.now();
    const tick = () => { $("record").innerHTML = `<span class="ai-rec"><span class="dot"></span>Stop recording ${fmtTime((Date.now() - t) / 1000, "", false)}</span>`; };
    tick(); recTimer = setInterval(tick, 500);
  } catch (e) {
    showError(msg, new Error("Microphone access was blocked. Allow it in your browser's address bar and try again."));
  }
});

pickFiles({ drop: $("drop"), button: $("choose"), input: $("files"), onFiles: (f) => {
  const file = f[0];
  if (!/^(audio|video)\//.test(file.type) && !/\.(mp3|wav|m4a|aac|ogg|oga|opus|flac|wma|webm|mp4|m4v|mov|mkv|avi|3gp|amr|aiff?)$/i.test(file.name)) return showError(msg, new Error(`${file.name} isn't an audio or video file.`));
  run(file);
} });
$("again").addEventListener("click", () => { if (lastAudio) run(lastAudio, baseName); });

// Exports
const srtTime = (s) => fmtTime(s, ",");
function build(kind) {
  if (kind === "txt") return $("stamps").checked ? segs.map((s) => `[${fmtTime(s.start, "", false)}] ${s.text}`).join("\n") : text.value;
  if (kind === "srt") return segs.map((s, i) => `${i + 1}\n${srtTime(s.start)} --> ${srtTime(s.end)}\n${s.text}\n`).join("\n");
  return "WEBVTT\n\n" + segs.map((s) => `${fmtTime(s.start)} --> ${fmtTime(s.end)}\n${s.text}\n`).join("\n");
}
document.querySelectorAll("[data-export]").forEach((b) => b.addEventListener("click", () => {
  const k = b.dataset.export;
  saveBlob(new Blob([build(k)], { type: k === "vtt" ? "text/vtt" : "text/plain" }), `${baseName}.${k}`);
}));
$("copy").addEventListener("click", (e) => copyText(text.value, e.currentTarget));
