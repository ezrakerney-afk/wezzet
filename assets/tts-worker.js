// Kokoro text to speech in a worker. Model: Kokoro-82M (Apache 2.0) by hexgrad; library: kokoro-js (Apache 2.0).
const LIB = "https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/dist/kokoro.web.js";
let tts = null;

async function load() {
  if (tts) return;
  const { KokoroTTS } = await import(LIB);
  const files = new Map();
  tts = await KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", {
    dtype: "q8", device: "wasm",
    progress_callback: (p) => {
      if (p.file && (p.status === "progress" || p.status === "initiate")) files.set(p.file, { l: p.loaded || 0, t: p.total || 0 });
      let l = 0, t = 0; for (const f of files.values()) { l += f.l; t += f.t; }
      if (t > 1e6) self.postMessage({ type: "download", loaded: l, total: t });
    },
  });
}

self.onmessage = async ({ data }) => {
  try {
    if (data.type === "load") { await load(); self.postMessage({ type: "ready" }); return; }
    if (data.type === "speak") {
      await load();
      for (let i = 0; i < data.parts.length; i++) {
        const a = await tts.generate(data.parts[i], { voice: data.voice, speed: data.speed });
        const pcm = a.audio instanceof Float32Array ? a.audio : Float32Array.from(a.audio);
        self.postMessage({ type: "chunk", job: data.job, index: i, rate: a.sampling_rate, pcm }, [pcm.buffer]);
      }
      self.postMessage({ type: "end", job: data.job });
    }
  } catch (e) {
    self.postMessage({ type: "error", job: data.job, message: (e && e.message) || "Speech generation failed." });
  }
};
