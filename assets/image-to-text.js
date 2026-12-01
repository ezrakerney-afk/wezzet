import { $, pickFiles, statusBar, saveBlob, copyText, showError } from "./ai-common.js?v=1";
/* Wezzet image to text (OCR) with Tesseract.js (Apache 2.0). Everything runs in the browser. */
const LIB = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";
const st = statusBar($("status"));
const msg = $("msg"), out = $("out"), text = $("text"), list = $("list"), view = $("view"), viewImg = $("view-img"), boxes = $("boxes");
let libP = null, worker = null, workerLangs = "", busy = false, queue = [], results = [];

function loadLib() {
  if (!libP) libP = new Promise((res, rej) => {
    const s = document.createElement("script"); s.src = LIB; s.onload = () => res(window.Tesseract); s.onerror = () => { libP = null; rej(new Error("The OCR engine couldn't load. Check your connection.")); };
    document.head.append(s);
  });
  return libP;
}
const langs = () => [$("lang").value, $("lang2").value].filter((v, i, a) => v && a.indexOf(v) === i).join("+");

let onProgress = () => {};
async function getWorker() {
  const L = langs();
  if (worker && workerLangs === L) return worker;
  const T = await loadLib();
  if (worker) { await worker.terminate().catch(() => {}); worker = null; }
  st.set("Loading the OCR engine and language data (only the first time)", null);
  worker = await T.createWorker(L.split("+"), 1, { logger: (m) => onProgress(m) });
  workerLangs = L;
  return worker;
}

// Small or low-resolution pictures read better when scaled up first.
async function prepare(file) {
  const bmp = await createImageBitmap(file);
  const long = Math.max(bmp.width, bmp.height);
  const k = long < 1400 ? Math.min(3, 1400 / long) : long > 5000 ? 5000 / long : 1;
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c;
}

function showBoxes(r, w, h) {
  boxes.replaceChildren();
  for (const line of r.data.lines || []) {
    const b = line.bbox, s = document.createElement("span");
    s.style.left = (b.x0 / w) * 100 + "%"; s.style.top = (b.y0 / h) * 100 + "%";
    s.style.width = ((b.x1 - b.x0) / w) * 100 + "%"; s.style.height = ((b.y1 - b.y0) / h) * 100 + "%";
    s.title = line.text.trim();
    boxes.append(s);
  }
}

function render() {
  text.value = results.length > 1 ? results.map((r) => `--- ${r.name} ---\n${r.text}`).join("\n\n") : (results[0]?.text || "");
  const words = text.value.trim() ? text.value.trim().split(/\s+/).length : 0;
  $("info").textContent = results.length ? `${words.toLocaleString()} words${results.length > 1 ? ` from ${results.length} images` : ""}` : "";
  out.hidden = !results.length;
}

async function process() {
  if (busy) return;
  busy = true; $("choose").disabled = true;
  try {
    while (queue.length) {
      const { file, li, meta } = queue.shift();
      try {
        const w = await getWorker();
        const url = URL.createObjectURL(file);
        viewImg.src = url; view.hidden = false; boxes.replaceChildren();
        meta.textContent = "Reading";
        const canvas = await prepare(file);
        onProgress = (m) => {
          if (m.status === "recognizing text") { st.set(`Reading ${file.name}`, m.progress * 100, Math.round(m.progress * 100) + "%"); meta.textContent = `Reading, ${Math.round(m.progress * 100)}%`; }
          else if (/loading|initializ/.test(m.status)) st.set("Loading the OCR engine and language data (only the first time)", m.progress ? m.progress * 100 : null);
        };
        const r = await w.recognize(canvas);
        showBoxes(r, canvas.width, canvas.height);
        const t = (r.data.text || "").replace(/\n{3,}/g, "\n\n").trim();
        results.push({ name: file.name, text: t });
        meta.textContent = t ? `Done, ${Math.round(r.data.confidence)}% confidence` : "No text found";
        const v = document.createElement("button"); v.type = "button"; v.className = "btn btn-quiet"; v.textContent = "View";
        v.addEventListener("click", () => { viewImg.src = url; showBoxes(r, canvas.width, canvas.height); view.scrollIntoView({ behavior: "smooth", block: "start" }); });
        li.querySelector(".factions").append(v);
        render();
      } catch (e) {
        console.error(e); li.classList.add("bad"); meta.textContent = e.message || "Couldn't read this image.";
      }
    }
    st.set(results.some((r) => r.text) ? "Done. Check the text for mistakes before you use it." : "Done, but no text was found. Try a sharper image or another language.", 100);
  } catch (e) { st.hide(); showError(msg, e); }
  finally { busy = false; $("choose").disabled = false; }
}

function add(files) {
  msg.hidden = true;
  for (const file of files) {
    if (!/^image\//.test(file.type)) { showError(msg, new Error(`${file.name} isn't an image. For PDFs, use PDF to text.`)); continue; }
    const li = document.createElement("li");
    const n = document.createElement("span"); n.className = "fname"; n.textContent = file.name;
    const meta = document.createElement("span"); meta.className = "fmeta"; meta.textContent = "Waiting";
    const a = document.createElement("span"); a.className = "factions";
    li.append(n, meta, a); list.append(li);
    queue.push({ file, li, meta });
  }
  process();
}

pickFiles({ drop: $("drop"), button: $("choose"), input: $("files"), onFiles: add, paste: true });
$("copy").addEventListener("click", (e) => copyText(text.value, e.currentTarget));
$("save").addEventListener("click", () => saveBlob(new Blob([text.value], { type: "text/plain" }), (results.length === 1 ? results[0].name.replace(/\.[^.]+$/, "") : "image-text") + ".txt"));
$("clear").addEventListener("click", () => { results = []; list.replaceChildren(); view.hidden = true; render(); st.hide(); });
try { const saved = localStorage.getItem("wz-ocr-lang"); if (saved) $("lang").value = saved; } catch {}
$("lang").addEventListener("change", () => { try { localStorage.setItem("wz-ocr-lang", $("lang").value); } catch {} });
