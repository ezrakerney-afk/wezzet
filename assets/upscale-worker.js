// Runs the Real-ESRGAN tile model with ONNX Runtime Web, off the main thread.
// Model: Real-ESRGAN General x4v3 (BSD 3-Clause, Xintao Wang et al.). Runtime: ONNX Runtime Web (MIT).
const ORT = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/";
let ort = null, session = null, ep = "";

async function init(gpu, model) {
  if (session) return ep;
  ort = await import(ORT + "ort.webgpu.bundle.min.mjs");
  ort.env.wasm.wasmPaths = ORT;
  ort.env.wasm.numThreads = 1;
  if (gpu) {
    try { session = await ort.InferenceSession.create(model, { executionProviders: ["webgpu"] }); ep = "webgpu"; } catch { session = null; }
  }
  if (!session) { session = await ort.InferenceSession.create(model, { executionProviders: ["wasm"] }); ep = "wasm"; }
  return ep;
}

self.onmessage = async ({ data }) => {
  try {
    if (data.type === "init") {
      self.postMessage({ type: "ready", ep: await init(data.gpu, new Uint8Array(data.model)) });
    } else if (data.type === "tile") {
      const input = new ort.Tensor("float32", data.pixels, [1, 3, 128, 128]);
      const out = await session.run({ [session.inputNames[0]]: input });
      const t = out[session.outputNames[0]];
      const px = t.data instanceof Float32Array ? t.data : Float32Array.from(t.data);
      self.postMessage({ type: "tile", id: data.id, pixels: px }, [px.buffer]);
    }
  } catch (e) {
    self.postMessage({ type: "error", id: data.id, message: (e && e.message) || "Upscaling failed." });
  }
};
