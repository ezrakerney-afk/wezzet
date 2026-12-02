import { wzUse } from "./limits.js?v=2";
import { $, pickFiles, statusBar, mb, copyText, showError, hasWebGPU } from "./ai-common.js?v=1";
/* Wezzet describe image: Florence-2 (MIT) captions and alt text, run in the browser. */
const TASKS = { short: "<CAPTION>", detailed: "<DETAILED_CAPTION>", more: "<MORE_DETAILED_CAPTION>" };
const st = statusBar($("status"));
const msg = $("msg"), res = $("res"), cap = $("caption"), preview = $("preview");
let worker = null, ready = null, busy = false, current = null, id = 0, url = null;

function start() {
  worker = new Worker("/assets/describe-image-worker.js?v=1", { type: "module" });
  ready = (async () => {
    const gpu = await hasWebGPU(true);
    return new Promise((ok, bad) => {
      worker.onmessage = ({ data }) => {
        if (data.type === "download") st.set("Downloading the vision model (only the first time)", (data.loaded / data.total) * 100, `${mb(data.loaded)} of ${mb(data.total)}`);
        else if (data.type === "ready") ok();
        else if (data.type === "error") bad(new Error(data.message));
      };
      worker.onerror = () => bad(new Error("The vision model couldn't start in this browser. Try Chrome or Edge on a computer."));
      worker.postMessage({ type: "load", gpu });
    });
  })();
  ready.catch(() => { worker.terminate(); worker = null; });
}

async function pixels(file) {
  const extra = window.wzDecodeExtra && await wzDecodeExtra(file).catch(() => null);
  const bmp = await createImageBitmap(extra || file);
  const k = Math.min(1, 1024 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
  return { width: c.width, height: c.height, pixels: ctx.getImageData(0, 0, c.width, c.height).data };
}

async function describe(kind) {
  if (busy || !current) return;
  busy = true; msg.hidden = true; setBusy(true);
  document.querySelectorAll("[data-kind]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.kind === kind)));
  cap.textContent = "Looking at the image…"; cap.classList.add("wait"); res.hidden = false;
  try {
    await wzUse("describe");
    if (!worker) start();
    st.set("Loading the vision model (about 270 MB, only the first time)", null);
    await ready;
    st.set("Describing the image", null);
    const p = await pixels(current), me = ++id, t0 = performance.now();
    const text = await new Promise((ok, bad) => {
      let out = "";
      worker.onmessage = ({ data }) => {
        if (data.id !== me) return;
        if (data.type === "result") out = data.text;
        else if (data.type === "done") ok(out);
        else if (data.type === "error") bad(new Error(data.message));
      };
      worker.postMessage({ type: "run", id: me, tasks: [TASKS[kind]], ...p }, [p.pixels.buffer]);
    });
    const clean = text.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
    const sentence = clean ? clean[0].toUpperCase() + clean.slice(1) + (/[.!?]$/.test(clean) ? "" : ".") : "";
    cap.textContent = sentence || "No description came back. Try another image.";
    cap.classList.toggle("wait", !sentence);
    $("alt").value = sentence ? `<img src="${current.name.replace(/"/g, "")}" alt="${sentence.replace(/"/g, "&quot;")}">` : "";
    st.set(`Done in ${((performance.now() - t0) / 1000).toFixed(1)} s. AI can get details wrong, so check it before you publish.`, 100);
  } catch (e) {
    st.hide(); res.hidden = true;
    showError(msg, /fetch|network/i.test(e.message || "") ? new Error("The vision model couldn't download. Check your connection and try again.") : e);
  } finally { busy = false; setBusy(false); }
}

function setBusy(on) { $("choose").disabled = on; document.querySelectorAll("[data-kind]").forEach((b) => { b.disabled = on; }); }

function open(files) {
  const f = files.find((x) => /^image\//.test(x.type) || /\.(heic|heif|avif)$/i.test(x.name));
  if (!f) return showError(msg, new Error("Choose a JPG, PNG, WebP or HEIC image."));
  current = f;
  if (url) URL.revokeObjectURL(url);
  url = URL.createObjectURL(f); preview.src = url; $("work").hidden = false;
  $("work").scrollIntoView({ behavior: "smooth", block: "start" });
  describe(document.querySelector('input[name="len"]:checked').value);
}

pickFiles({ drop: $("drop"), button: $("choose"), input: $("files"), onFiles: open, paste: true });
document.querySelectorAll("[data-kind]").forEach((b) => b.addEventListener("click", () => describe(b.dataset.kind)));
$("copy").addEventListener("click", (e) => copyText(cap.textContent, e.currentTarget));
$("copy-alt").addEventListener("click", (e) => copyText($("alt").value, e.currentTarget));
