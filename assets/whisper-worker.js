// Whisper speech recognition in a worker so the page stays responsive.
// Model: OpenAI Whisper (MIT license), run by Transformers.js (Apache 2.0).
const LIB = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.3.3";
let T = null, asr = null, key = "";

async function load(model, gpu) {
  const k = model + (gpu ? ":gpu" : "");
  if (asr && key === k) return;
  if (!T) { T = await import(LIB); T.env.allowLocalModels = false; }
  if (asr) { try { await asr.dispose(); } catch {} asr = null; }
  const files = new Map();
  const progress_callback = (p) => {
    if (p.file && (p.status === "progress" || p.status === "initiate")) files.set(p.file, { l: p.loaded || 0, t: p.total || 0 });
    if (p.status === "done" && files.has(p.file)) { const f = files.get(p.file); f.l = f.t; }
    let l = 0, t = 0; for (const f of files.values()) { l += f.l; t += f.t; }
    if (t > 1e6) self.postMessage({ type: "download", loaded: l, total: t });
  };
  const opts = gpu
    ? { device: "webgpu", dtype: { encoder_model: "fp32", decoder_model_merged: "q4" }, progress_callback }
    : { device: "wasm", dtype: "q8", progress_callback };
  asr = await T.pipeline("automatic-speech-recognition", model, opts);
  key = k;
}

// Transformers.js doesn't detect the language itself, so ask Whisper for its most likely language token.
async function detect(audio) {
  const { input_features } = await asr.processor(audio);
  const sot = asr.tokenizer.model.tokens_to_ids.get("<|startoftranscript|>");
  const out = await asr.model({ input_features, decoder_input_ids: new T.Tensor("int64", BigInt64Array.from([BigInt(sot)]), [1, 1]) });
  const logits = out.logits.data, langs = asr.model.generation_config.lang_to_id || {};
  let best = null, bestV = -Infinity;
  for (const [tok, id] of Object.entries(langs)) if (logits[id] > bestV) { bestV = logits[id]; best = tok; }
  return best ? best.replace(/[<|>]/g, "") : "en";
}

self.onmessage = async ({ data }) => {
  try {
    if (data.type === "load") {
      try { await load(data.model, data.gpu); }
      catch (e) { if (!data.gpu) throw e; await load(data.model, false); self.postMessage({ type: "fallback" }); }
      self.postMessage({ type: "ready" });
    } else if (data.type === "detect") {
      self.postMessage({ type: "lang", language: await detect(data.audio) });
    } else if (data.type === "run") {
      const opts = { return_timestamps: true, chunk_length_s: 30, stride_length_s: 0, task: data.task };
      if (data.language) opts.language = data.language;
      const out = await asr(data.audio, opts);
      self.postMessage({ type: "result", id: data.id, text: out.text || "", chunks: out.chunks || [] });
    }
  } catch (e) {
    self.postMessage({ type: "error", id: data.id, message: (e && e.message) || "Speech recognition failed." });
  }
};
