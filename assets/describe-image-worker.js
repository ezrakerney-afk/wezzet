// Florence-2 image captioning in a worker. Model: Microsoft Florence-2 base (MIT); runtime: Transformers.js (Apache 2.0).
const LIB = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.3.3";
const ID = "onnx-community/Florence-2-base-ft";
let T = null, model = null, processor = null, tokenizer = null;

async function load(gpu) {
  if (model) return;
  T = await import(LIB); T.env.allowLocalModels = false;
  const files = new Map();
  const progress_callback = (p) => {
    if (p.file && (p.status === "progress" || p.status === "initiate")) files.set(p.file, { l: p.loaded || 0, t: p.total || 0 });
    let l = 0, t = 0; for (const f of files.values()) { l += f.l; t += f.t; }
    if (t > 1e6) self.postMessage({ type: "download", loaded: l, total: t });
  };
  const make = (device, dtype) => T.Florence2ForConditionalGeneration.from_pretrained(ID, { device, dtype, progress_callback });
  if (gpu) {
    try { model = await make("webgpu", { embed_tokens: "fp16", vision_encoder: "fp16", encoder_model: "q4", decoder_model_merged: "q4" }); } catch { model = null; }
  }
  if (!model) model = await make("wasm", { embed_tokens: "q8", vision_encoder: "q8", encoder_model: "q8", decoder_model_merged: "q8" });
  processor = await T.AutoProcessor.from_pretrained(ID);
  tokenizer = await T.AutoTokenizer.from_pretrained(ID);
}

self.onmessage = async ({ data }) => {
  try {
    if (data.type === "load") { await load(data.gpu); self.postMessage({ type: "ready" }); return; }
    if (data.type === "run") {
      const image = new T.RawImage(data.pixels, data.width, data.height, 4).rgb();
      const vision = await processor(image);
      for (const task of data.tasks) {
        const prompts = processor.construct_prompts(task);
        const text = tokenizer(prompts);
        const ids = await model.generate({ ...text, ...vision, max_new_tokens: task === "<MORE_DETAILED_CAPTION>" ? 256 : 120, num_beams: 1, do_sample: false });
        const raw = tokenizer.batch_decode(ids, { skip_special_tokens: false })[0];
        const res = processor.post_process_generation(raw, task, image.size);
        self.postMessage({ type: "result", id: data.id, task, text: String(res[task] || "").trim() });
      }
      self.postMessage({ type: "done", id: data.id });
    }
  } catch (e) {
    self.postMessage({ type: "error", id: data.id, message: (e && e.message) || "Couldn't describe this image." });
  }
};
