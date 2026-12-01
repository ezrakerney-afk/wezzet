import { $, statusBar, mb, saveBlob, showError } from "./ai-common.js?v=1";
/* Wezzet text to speech: Kokoro-82M (Apache 2.0) via kokoro-js, fully in the browser. */
const MAX = 5000;
const st = statusBar($("status"));
const msg = $("msg"), input = $("input"), player = $("player"), out = $("out");
let worker = null, job = 0, ctx = null, playAt = 0, chunks = [], rate = 24000, wavURL = null, sources = [];

function startWorker() {
  worker?.terminate();
  worker = new Worker("/assets/tts-worker.js?v=1", { type: "module" });
  worker.onerror = () => fail(new Error("The voice model couldn't start in this browser. Try Chrome, Edge or Firefox on a computer."));
}

// Split into sentence groups of up to ~240 characters so playback can start quickly.
function split(text) {
  const sentences = text.replace(/\s+/g, " ").trim().match(/[^.!?…;:\n]+[.!?…;:]*["')\]]*\s*/g) || [];
  const parts = []; let cur = "";
  const push = (s) => { s = s.trim(); if (s) parts.push(s); };
  for (let s of sentences) {
    while (s.length > 240) { // very long sentence: break at a comma or space
      let cut = s.lastIndexOf(", ", 240); if (cut < 80) cut = s.lastIndexOf(" ", 240); if (cut < 40) cut = 240;
      push(cur); cur = ""; push(s.slice(0, cut + 1)); s = s.slice(cut + 1);
    }
    if ((cur + s).length > 240) { push(cur); cur = s; } else cur += s;
  }
  push(cur);
  return parts;
}

function wav(pcmParts, sr) {
  const n = pcmParts.reduce((a, p) => a + p.length, 0), buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
  const w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); w(8, "WAVE"); w(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, n * 2, true);
  let o = 44; for (const p of pcmParts) for (let i = 0; i < p.length; i++, o += 2) v.setInt16(o, Math.max(-1, Math.min(1, p[i])) * 0x7fff, true);
  return new Blob([buf], { type: "audio/wav" });
}

function schedule(pcm, sr) {
  if (!ctx) return;
  const b = ctx.createBuffer(1, pcm.length, sr); b.copyToChannel(pcm, 0);
  const s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination);
  playAt = Math.max(playAt, ctx.currentTime + 0.05); s.start(playAt); playAt += b.duration;
  sources.push(s);
}
function stopPlayback() { sources.forEach((s) => { try { s.stop(); } catch {} }); sources = []; playAt = 0; }

function fail(e) { st.hide(); showError(msg, e); setBusy(false); }
function setBusy(on) { $("speak").disabled = on; $("stop").hidden = !on; }

$("speak").addEventListener("click", async () => {
  msg.hidden = true;
  const text = input.value.trim();
  if (!text) { input.focus(); return showError(msg, new Error("Type or paste some text first.")); }
  if (text.length > MAX) return showError(msg, new Error(`Keep it under ${MAX.toLocaleString()} characters. Split longer text into parts.`));
  const parts = split(text);
  const voice = document.querySelector('input[name="voice"]:checked').value, speed = +$("speed").value;
  try { localStorage.setItem("wz-tts-voice", voice); } catch {}
  stopPlayback(); player.pause(); out.hidden = true;
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === "suspended") ctx.resume();
  if (!worker) startWorker();
  const me = ++job, t0 = performance.now(); chunks = [];
  setBusy(true);
  st.set("Loading the voice model (about 90 MB, only the first time)", null);
  worker.onmessage = ({ data }) => {
    if (data.job !== undefined && data.job !== me) return;
    if (data.type === "download") st.set("Downloading the voice model", (data.loaded / data.total) * 100, `${mb(data.loaded)} of ${mb(data.total)}`);
    else if (data.type === "chunk") {
      chunks[data.index] = data.pcm; rate = data.rate;
      if ($("live").checked) schedule(data.pcm, data.rate);
      st.set(`Speaking, part ${data.index + 1} of ${parts.length}`, ((data.index + 1) / parts.length) * 100, "");
    } else if (data.type === "end") {
      const blob = wav(chunks, rate);
      if (wavURL) URL.revokeObjectURL(wavURL);
      wavURL = URL.createObjectURL(blob);
      player.src = wavURL; out.hidden = false;
      const secs = chunks.reduce((a, p) => a + p.length, 0) / rate;
      $("info").textContent = `${Math.round(secs)} seconds of audio, made in ${Math.round((performance.now() - t0) / 1000)} s`;
      if (!$("live").checked) player.play().catch(() => {});
      st.set("Done.", 100); setBusy(false);
    } else if (data.type === "error") fail(new Error(/fetch|network/i.test(data.message) ? "The voice model couldn't download. Check your connection and try again." : data.message));
  };
  worker.postMessage({ type: "speak", job: me, parts, voice, speed });
});

$("stop").addEventListener("click", () => { job++; stopPlayback(); startWorker(); st.set("Stopped.", 0); setBusy(false); });
$("dl-wav").addEventListener("click", () => saveBlob(wav(chunks, rate), "speech.wav"));
$("dl-mp3").addEventListener("click", async (e) => {
  const b = e.currentTarget; b.disabled = true;
  try {
    if (!window.lamejs) await new Promise((res, rej) => { const s = document.createElement("script"); s.src = "/vendor/lamejs-1.2.7.min.js"; s.onload = res; s.onerror = rej; document.head.append(s); });
    const enc = new lamejs.Mp3Encoder(1, rate, 128), data = [];
    for (const p of chunks) {
      const i16 = new Int16Array(p.length);
      for (let i = 0; i < p.length; i++) i16[i] = Math.max(-1, Math.min(1, p[i])) * 0x7fff;
      for (let i = 0; i < i16.length; i += 1152) { const m = enc.encodeBuffer(i16.subarray(i, i + 1152)); if (m.length) data.push(new Uint8Array(m)); }
    }
    const end = enc.flush(); if (end.length) data.push(new Uint8Array(end));
    saveBlob(new Blob(data, { type: "audio/mpeg" }), "speech.mp3");
  } catch (err) { showError(msg, new Error("MP3 export failed. Download WAV instead.")); }
  b.disabled = false;
});

const count = () => { $("count").textContent = `${input.value.length.toLocaleString()} / ${MAX.toLocaleString()}`; $("count").style.color = input.value.length > MAX ? "var(--bad)" : ""; };
input.addEventListener("input", count); count();
$("speed").addEventListener("input", () => { $("speed-v").textContent = (+$("speed").value).toFixed(1) + "×"; });
input.addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") $("speak").click(); });
try { const v = localStorage.getItem("wz-tts-voice"); const el = v && document.querySelector(`input[name="voice"][value="${CSS.escape(v)}"]`); if (el) el.checked = true; } catch {}
