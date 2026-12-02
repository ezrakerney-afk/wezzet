/* Wezzet PDF studio: view, search, present, annotate, redact and compare PDFs in your browser with pdf.js and pdf-lib.
   Redacted pages are flattened into images so the hidden text is really gone. Nothing is uploaded.
   Each mode is [name, slug, group, description]. */
import * as pdfjs from "/vendor/pdfjs-4.10.38/pdf.min.mjs";
pdfjs.GlobalWorkerOptions.workerSrc = "/vendor/pdfjs-4.10.38/pdf.worker.min.mjs";
const { PDFDocument, StandardFonts, rgb, degrees, BlendMode, LineCapStyle } = window.PDFLib;

const MODES = [
 ['PDF viewer','pdf-viewer','View','Read a PDF, zoom in, search its text and jump to any page.'],
 ['Present a PDF as a slideshow','pdf-presentation','View','Show a PDF full screen one page at a time, like slides. Use the arrow keys or click to move.'],
 ['Annotate a PDF','pdf-annotate','Edit','Highlight, draw, add boxes and text, or white out parts of a page. Your marks are saved into the PDF.'],
 ['Redact a PDF','pdf-redact','Edit','Black out text and pictures for good. Drag boxes or redact every match of a word.'],
 ['Compare two PDFs','pdf-compare','Check','See which pages changed and exactly what text was added or removed.'],
];
const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const msg = $("msg"), view = $("ps-view"), bar = $("ps-bar"), cmp = $("ps-compare");
const say = (t) => { msg.textContent = t; msg.hidden = !t; };
const DPR = Math.min(2, window.devicePixelRatio || 1);
let mode = 0, docs = [], pages = [], zoom = 1, fit = true, tool = "highlight", color = "#ffd400", undo = [], hits = [], hitAt = -1, observer = null;

// ---------- Loading
async function open(files) {
  say("");
  for (const f of files) {
    if (!/\.pdf$/i.test(f.name) && f.type !== "application/pdf") { say(`${f.name} is not a PDF.`); continue; }
    try {
      const bytes = await f.arrayBuffer();
      const pdf = await pdfjs.getDocument({ data: bytes.slice(0) }).promise;
      docs.push({ name: f.name, bytes, pdf });
    } catch (e) { say(/password/i.test(e.message) ? `${f.name} is password-protected. Remove the password first.` : `${f.name} couldn't be opened: ${e.message}`); }
  }
  docs = MODES[mode][1] === "pdf-compare" ? docs.slice(-2) : docs.slice(-1);
  showFiles(); await load();
}
function showFiles() {
  $("ps-empty").hidden = docs.length > 0;
  $("ps-files").replaceChildren(...docs.map((d, i) => el("li", { textContent: `${i + 1}. ${d.name} · ${d.pdf.numPages} page${d.pdf.numPages > 1 ? "s" : ""} · ${(d.bytes.byteLength / 1024).toFixed(0)} KB ` }, el("button", { type: "button", className: "linkish", textContent: "remove", onclick: () => { docs.splice(i, 1); showFiles(); load(); } }))));
}
async function load() {
  hits = []; hitAt = -1; undo = [];
  view.replaceChildren(); cmp.replaceChildren(); observer?.disconnect();
  const slug = MODES[mode][1];
  buildBar(); bar.hidden = !docs.length;
  if (slug === "pdf-compare") { view.hidden = true; cmp.hidden = false; if (docs.length >= 2) await compare(); else if (docs.length) cmp.append(el("p", { className: "fx-empty", textContent: "Add the second PDF to compare." })); return; }
  view.hidden = false; cmp.hidden = true;
  if (!docs.length) return;
  const d = docs[0];
  pages = [];
  for (let i = 1; i <= d.pdf.numPages; i++) { const p = await d.pdf.getPage(i); pages.push({ page: p, vp1: p.getViewport({ scale: 1 }), marks: [], drawn: 0 }); }
  setZoom(fit ? "fit" : zoom);
}

// ---------- Layout and rendering
function setZoom(z) {
  if (!pages.length) return;
  const avail = Math.max(240, view.parentElement.clientWidth - 64), widest = Math.max(...pages.map((p) => p.vp1.width));
  fit = z === "fit"; zoom = fit ? Math.min(2, avail / widest) : Math.max(0.25, Math.min(5, z));
  $("ps-zoom") && ($("ps-zoom").textContent = Math.round(zoom * 100) + "%");
  observer?.disconnect(); view.replaceChildren();
  observer = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) draw(+e.target.dataset.i); }), { root: null, rootMargin: "600px 0px" });
  pages.forEach((p, i) => {
    const w = p.vp1.width * zoom, h = p.vp1.height * zoom;
    const box = el("div", { className: "ps-page" }); box.dataset.i = i; box.style.width = w + "px"; box.style.height = h + "px";
    const c = el("canvas", { className: "ps-canvas" }), ink = el("canvas", { className: "ps-ink" }), hl = el("div", { className: "ps-hits" });
    for (const k of [c, ink]) { k.width = Math.round(w * DPR); k.height = Math.round(h * DPR); k.style.width = w + "px"; k.style.height = h + "px"; }
    box.append(c, hl, ink, el("span", { className: "ps-num", textContent: `${i + 1}` }));
    p.box = box; p.canvas = c; p.ink = ink; p.hl = hl; p.drawn = 0;
    wireInk(i); view.append(box); observer.observe(box);
    paintInk(i); paintHits(i);
  });
  updatePageNo();
}
async function draw(i) {
  const p = pages[i]; if (!p || p.drawn === zoom) return; p.drawn = zoom;
  p.task?.cancel();
  const vp = p.page.getViewport({ scale: zoom * DPR });
  p.task = p.page.render({ canvasContext: p.canvas.getContext("2d"), viewport: vp });
  try { await p.task.promise; } catch (e) { if (e?.name !== "RenderingCancelledException") p.drawn = 0; }
}
const toV = (p, x, y) => [x * zoom, y * zoom];
function paintInk(i) {
  const p = pages[i], g = p.ink.getContext("2d"); g.setTransform(DPR * zoom, 0, 0, DPR * zoom, 0, 0); g.clearRect(0, 0, p.vp1.width, p.vp1.height);
  const redact = MODES[mode][1] === "pdf-redact";
  for (const m of p.marks) paintMark(g, m, redact);
}
function paintMark(g, m, redact) {
  g.save();
  if (m.t === "redact") { g.fillStyle = "rgba(0,0,0,.85)"; g.fillRect(m.x, m.y, m.w, m.h); g.strokeStyle = "#cb2a35"; g.lineWidth = 1; g.strokeRect(m.x, m.y, m.w, m.h); }
  else if (m.t === "highlight") { g.globalCompositeOperation = "multiply"; g.globalAlpha = .4; g.fillStyle = m.c; g.fillRect(m.x, m.y, m.w, m.h); }
  else if (m.t === "whiteout") { g.fillStyle = "#fff"; g.fillRect(m.x, m.y, m.w, m.h); }
  else if (m.t === "rect") { g.strokeStyle = m.c; g.lineWidth = m.s; g.strokeRect(m.x, m.y, m.w, m.h); }
  else if (m.t === "underline") { g.strokeStyle = m.c; g.lineWidth = m.s; g.beginPath(); g.moveTo(m.x, m.y + m.h); g.lineTo(m.x + m.w, m.y + m.h); g.stroke(); }
  else if (m.t === "pen") { g.strokeStyle = m.c; g.lineWidth = m.s; g.lineCap = g.lineJoin = "round"; g.beginPath(); m.pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
  else if (m.t === "text") { g.fillStyle = m.c; g.font = `${m.s}px Helvetica, Arial, sans-serif`; g.textBaseline = "alphabetic"; m.text.split("\n").forEach((l, k) => g.fillText(l, m.x, m.y + m.s * 0.82 + k * m.s * 1.2)); }
  g.restore();
}
function wireInk(i) {
  const p = pages[i], ink = p.ink; let start = null, cur = null;
  const pt = (e) => { const b = ink.getBoundingClientRect(); return [(e.clientX - b.left) / zoom, (e.clientY - b.top) / zoom]; };
  ink.addEventListener("pointerdown", (e) => {
    const slug = MODES[mode][1]; if (slug !== "pdf-annotate" && slug !== "pdf-redact") return;
    e.preventDefault(); const [x, y] = pt(e);
    if (slug === "pdf-annotate" && tool === "eraser") { const k = p.marks.findLastIndex((m) => hit(m, x, y)); if (k >= 0) { undo.push({ i, m: p.marks[k], removed: true }); p.marks.splice(k, 1); paintInk(i); counts(); } return; }
    if (slug === "pdf-annotate" && tool === "text") { const t = $("ps-text").value.trim(); if (!t) { say("Type the text to add in the box above, then click on the page."); return; } say(""); const m = { t: "text", x, y, text: t.replace(/\\n/g, "\n"), s: +$("ps-size").value || 14, c: color }; p.marks.push(m); undo.push({ i, m }); paintInk(i); counts(); return; }
    start = [x, y]; ink.setPointerCapture(e.pointerId);
    const t = slug === "pdf-redact" ? "redact" : tool;
    cur = t === "pen" ? { t, pts: [[x, y]], c: color, s: +$("ps-size").value / 4 || 2 } : { t, x, y, w: 0, h: 0, c: color, s: Math.max(1, (+$("ps-size")?.value || 8) / 5) };
  });
  ink.addEventListener("pointermove", (e) => {
    if (!cur) return; const [x, y] = pt(e);
    if (cur.t === "pen") cur.pts.push([x, y]); else Object.assign(cur, { x: Math.min(x, start[0]), y: Math.min(y, start[1]), w: Math.abs(x - start[0]), h: Math.abs(y - start[1]) });
    paintInk(i); const g = ink.getContext("2d"); g.setTransform(DPR * zoom, 0, 0, DPR * zoom, 0, 0); paintMark(g, cur);
  });
  const end = () => { if (!cur) return; if (cur.t === "pen" ? cur.pts.length > 1 : cur.w > 2 && cur.h > 2) { p.marks.push(cur); undo.push({ i, m: cur }); } cur = null; paintInk(i); counts(); };
  ink.addEventListener("pointerup", end); ink.addEventListener("pointercancel", end);
}
const hit = (m, x, y) => m.t === "pen" ? m.pts.some(([a, b]) => Math.hypot(a - x, b - y) < 6) : m.t === "text" ? x >= m.x && x <= m.x + m.text.length * m.s * 0.55 && y >= m.y && y <= m.y + m.s * 1.2 * m.text.split("\n").length : x >= m.x - 3 && x <= m.x + m.w + 3 && y >= m.y - 3 && y <= m.y + m.h + 3;
function counts() { const n = pages.reduce((s, p) => s + p.marks.length, 0); const c = $("ps-count"); if (c) c.textContent = n ? `${n} mark${n > 1 ? "s" : ""}` : ""; }
function updatePageNo() {
  const n = $("ps-pageno"); if (!n || !pages.length) return;
  const mid = window.innerHeight / 2; let best = 0;
  pages.forEach((p, i) => { const r = p.box.getBoundingClientRect(); if (r.top < mid) best = i; });
  n.value = best + 1; $("ps-of").textContent = `/ ${pages.length}`;
}
addEventListener("scroll", () => requestAnimationFrame(updatePageNo), { passive: true });
const goPage = (i) => { const p = pages[Math.max(0, Math.min(pages.length - 1, i))]; p?.box.scrollIntoView({ behavior: "smooth", block: "start" }); };

// ---------- Search (and redact by search)
const mctx = document.createElement("canvas").getContext("2d");
async function textOf(i) {
  const p = pages[i]; if (p.text) return p.text;
  const tc = await p.page.getTextContent(); p.text = tc.items.filter((t) => t.str); p.text.forEach((t) => (t.family = tc.styles[t.fontName]?.fontFamily || "sans-serif")); return p.text;
}
async function find(q) {
  hits = []; hitAt = -1; q = q.trim().toLowerCase();
  if (q) for (let i = 0; i < pages.length; i++) {
    for (const it of await textOf(i)) {
      const s = it.str.toLowerCase(); let k = s.indexOf(q);
      while (k >= 0) {
        const [a, b, c, d, e, f] = it.transform, fh = Math.hypot(c, d) || it.height || 10, wTot = it.width || fh * s.length * 0.5;
        mctx.font = `100px ${it.family}`; const full = mctx.measureText(it.str).width || 1, frac = (n) => mctx.measureText(it.str.slice(0, n)).width / full;
        const x0 = e + wTot * frac(k), x1 = e + wTot * frac(k + q.length);
        const r = pages[i].vp1.convertToViewportRectangle([x0, f - fh * 0.25, x1, f + fh * 0.95]);
        hits.push({ i, x: Math.min(r[0], r[2]), y: Math.min(r[1], r[3]), w: Math.abs(r[2] - r[0]), h: Math.abs(r[3] - r[1]) });
        k = s.indexOf(q, k + q.length);
      }
    }
  }
  pages.forEach((_, i) => paintHits(i));
  return hits.length;
}
function paintHits(i) {
  const p = pages[i]; if (!p?.hl) return;
  p.hl.replaceChildren(...hits.map((h, k) => [h, k]).filter(([h]) => h.i === i).map(([h, k]) => { const d = el("span", { className: "ps-hit" + (k === hitAt ? " on" : "") }); Object.assign(d.style, { left: h.x * zoom + "px", top: h.y * zoom + "px", width: h.w * zoom + "px", height: h.h * zoom + "px" }); return d; }));
}
function step(dir) {
  if (!hits.length) return; hitAt = (hitAt + dir + hits.length) % hits.length; const h = hits[hitAt];
  pages.forEach((_, i) => paintHits(i)); $("ps-found").textContent = `${hitAt + 1} of ${hits.length}`;
  const top = pages[h.i].box.getBoundingClientRect().top + scrollY + h.y * zoom - innerHeight / 3; scrollTo({ top, behavior: "smooth" });
}

// ---------- Saving
const hexRgb = (h) => rgb(...[1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16) / 255));
function box(vp, m) { const [x1, y1] = vp.convertToPdfPoint(m.x, m.y), [x2, y2] = vp.convertToPdfPoint(m.x + m.w, m.y + m.h); return { x: Math.min(x1, x2), y: Math.min(y1, y2), width: Math.abs(x2 - x1), height: Math.abs(y2 - y1) }; }
async function saveAnnotated() {
  const d = docs[0], out = await PDFDocument.load(d.bytes, { ignoreEncryption: true }), font = await out.embedFont(StandardFonts.Helvetica), lp = out.getPages();
  pages.forEach((p, i) => {
    const pg = lp[i], vp = p.vp1, rot = pg.getRotation().angle || 0;
    for (const m of p.marks) {
      const c = hexRgb(m.c || "#000000");
      if (m.t === "highlight") pg.drawRectangle({ ...box(vp, m), color: c, opacity: 0.4, blendMode: BlendMode.Multiply });
      else if (m.t === "whiteout") pg.drawRectangle({ ...box(vp, m), color: rgb(1, 1, 1) });
      else if (m.t === "rect") pg.drawRectangle({ ...box(vp, m), borderColor: c, borderWidth: m.s });
      else if (m.t === "underline") { const [x1, y1] = vp.convertToPdfPoint(m.x, m.y + m.h), [x2, y2] = vp.convertToPdfPoint(m.x + m.w, m.y + m.h); pg.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: m.s, color: c }); }
      else if (m.t === "pen") for (let k = 1; k < m.pts.length; k++) { const [x1, y1] = vp.convertToPdfPoint(...m.pts[k - 1]), [x2, y2] = vp.convertToPdfPoint(...m.pts[k]); pg.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: m.s, color: c, lineCap: LineCapStyle.Round }); }
      else if (m.t === "text") m.text.split("\n").forEach((l, k) => { const [x, y] = vp.convertToPdfPoint(m.x, m.y + m.s * 0.82 + k * m.s * 1.2); pg.drawText(l, { x, y, size: m.s, font, color: c, rotate: degrees(rot) }); });
    }
  });
  return out.save();
}
async function saveRedacted(dpi) {
  const d = docs[0], src = await PDFDocument.load(d.bytes, { ignoreEncryption: true }), out = await PDFDocument.create();
  for (let i = 0; i < pages.length; i++) {
    const p = pages[i];
    if (!p.marks.length) { const [cp] = await out.copyPages(src, [i]); out.addPage(cp); continue; }
    $("ps-save").textContent = `Flattening page ${i + 1}…`;
    const k = dpi / 72, vp = p.page.getViewport({ scale: k }), c = el("canvas"); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
    await p.page.render({ canvasContext: g, viewport: vp }).promise;
    g.fillStyle = "#000"; p.marks.forEach((m) => g.fillRect(Math.floor(m.x * k), Math.floor(m.y * k), Math.ceil(m.w * k) + 1, Math.ceil(m.h * k) + 1));
    const jpg = await out.embedJpg(await (await new Promise((r) => c.toBlob(r, "image/jpeg", 0.92))).arrayBuffer());
    const pg = out.addPage([p.vp1.width, p.vp1.height]); pg.drawImage(jpg, { x: 0, y: 0, width: p.vp1.width, height: p.vp1.height });
  }
  out.setTitle(""); out.setAuthor(""); out.setSubject(""); out.setKeywords([]); out.setProducer("Wezzet"); out.setCreator("Wezzet");
  return out.save();
}
function download(bytes, suffix) {
  const a = el("a", { href: URL.createObjectURL(new Blob([bytes], { type: "application/pdf" })), download: docs[0].name.replace(/\.pdf$/i, "") + suffix + ".pdf" });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 8000);
}

// ---------- Compare
async function linesOf(pdf, n) {
  if (n > pdf.numPages) return [];
  const tc = await (await pdf.getPage(n)).getTextContent(), rows = [];
  for (const it of tc.items) { if (!it.str?.trim()) continue; const y = Math.round(it.transform[5] / 3); let r = rows.find((q) => Math.abs(q.y - y) <= 1); if (!r) rows.push((r = { y, parts: [] })); r.parts.push([it.transform[4], it.str]); }
  return rows.sort((a, b) => b.y - a.y).map((r) => r.parts.sort((a, b) => a[0] - b[0]).map((p) => p[1]).join(" ").replace(/\s+/g, " ").trim()).filter(Boolean);
}
function diff(a, b) {
  const n = a.length, m = b.length;
  if (n * m > 4e6) return [...a.map((t) => ["-", t]), ...b.map((t) => ["+", t])];
  const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = []; let i = 0, j = 0;
  while (i < n && j < m) { if (a[i] === b[j]) { out.push(["=", a[i]]); i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) out.push(["-", a[i++]]); else out.push(["+", b[j++]]); }
  while (i < n) out.push(["-", a[i++]]); while (j < m) out.push(["+", b[j++]]);
  return out;
}
async function pixels(pdf, n, w) {
  if (n > pdf.numPages) return null;
  const p = await pdf.getPage(n), vp0 = p.getViewport({ scale: 1 }), vp = p.getViewport({ scale: w / vp0.width }), c = el("canvas"); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
  const g = c.getContext("2d", { willReadFrequently: true }); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); await p.render({ canvasContext: g, viewport: vp }).promise; return c;
}
async function compare() {
  const [A, B] = docs, N = Math.max(A.pdf.numPages, B.pdf.numPages), visual = $("ps-visual")?.checked !== false;
  const sum = el("p", { className: "ps-sum", textContent: "Comparing…" }); cmp.append(sum);
  let changed = 0, added = 0, removed = 0;
  for (let n = 1; n <= N; n++) {
    const [la, lb] = await Promise.all([linesOf(A.pdf, n), linesOf(B.pdf, n)]), d = diff(la, lb);
    const plus = d.filter((x) => x[0] === "+").length, minus = d.filter((x) => x[0] === "-").length;
    let pct = null, thumb = null;
    if (visual && n <= 60) {
      const [ca, cb] = await Promise.all([pixels(A.pdf, n, 600), pixels(B.pdf, n, 600)]);
      if (ca && cb) {
        const W = ca.width, H = Math.min(ca.height, cb.height), da = ca.getContext("2d").getImageData(0, 0, W, H), db = cb.getContext("2d").getImageData(0, 0, Math.min(W, cb.width), H).data, px = da.data; let k = 0;
        for (let q = 0; q < px.length; q += 4) { const dd = Math.abs(px[q] - db[q]) + Math.abs(px[q + 1] - db[q + 1]) + Math.abs(px[q + 2] - db[q + 2]); if (dd > 60) { k++; px[q] = 230; px[q + 1] = 30; px[q + 2] = 50; } else { const g = 200 + (px[q] + px[q + 1] + px[q + 2]) / 3 * 0.2; px[q] = px[q + 1] = px[q + 2] = g; } }
        pct = (k / (W * H)) * 100; if (pct > 0.01) { ca.getContext("2d").putImageData(da, 0, 0); thumb = ca; thumb.className = "ps-thumb"; }
      }
    }
    const same = !plus && !minus && (pct === null || pct < 0.01) && n <= A.pdf.numPages && n <= B.pdf.numPages;
    if (!same) changed++; added += plus; removed += minus;
    const head = el("h3", { textContent: `Page ${n}: ` + (n > A.pdf.numPages ? "only in the second PDF" : n > B.pdf.numPages ? "only in the first PDF" : same ? "no changes" : `${plus} line${plus === 1 ? "" : "s"} added, ${minus} removed${pct !== null ? `, ${pct.toFixed(2)}% of the page looks different` : ""}`) });
    const sec = el("details", { className: "ps-diff" + (same ? " same" : ""), open: !same && changed <= 8 }, el("summary", {}, head));
    if (!same) {
      const pre = el("div", { className: "ps-lines" }); let skip = 0;
      const flush = () => { if (skip) { pre.append(el("div", { className: "ps-skip", textContent: `… ${skip} unchanged line${skip > 1 ? "s" : ""}` })); skip = 0; } };
      d.forEach(([t, s]) => { if (t === "=") skip++; else { flush(); pre.append(el("div", { className: t === "+" ? "ps-add" : "ps-del", textContent: (t === "+" ? "+ " : "− ") + s })); } }); flush();
      if (thumb) sec.append(el("div", { className: "ps-thumbwrap" }, thumb));
      sec.append(pre);
    }
    cmp.append(sec);
  }
  sum.textContent = changed ? `${changed} of ${N} pages changed · ${added} lines added · ${removed} lines removed. Red marks on the page pictures show where the layout differs.` : `The two PDFs match: same text on all ${N} pages${visual ? " and no visible differences" : ""}.`;
}

// ---------- Presentation
let slide = 0;
async function present(start = 0) {
  if (!docs.length) return say("Add a PDF first.");
  const P = $("ps-present"), c = $("ps-slide"); P.hidden = false; slide = start;
  try { await P.requestFullscreen?.(); } catch (e) {}
  const show = async () => {
    const p = pages[slide], W = P.clientWidth, H = P.clientHeight, k = Math.min(W / p.vp1.width, H / p.vp1.height), vp = p.page.getViewport({ scale: k * DPR });
    c.width = Math.round(vp.width); c.height = Math.round(vp.height); c.style.width = vp.width / DPR + "px"; c.style.height = vp.height / DPR + "px";
    await p.page.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise; $("ps-slideno").textContent = `${slide + 1} / ${pages.length}`;
  };
  P._show = show; show(); P.focus();
}
function endPresent() { const P = $("ps-present"); P.hidden = true; if (document.fullscreenElement) document.exitFullscreen?.(); }
$("ps-present").addEventListener("keydown", (e) => {
  const k = e.key; if (k === "Escape") return endPresent();
  const go = ["ArrowRight", "ArrowDown", "PageDown", " ", "Enter"].includes(k) ? 1 : ["ArrowLeft", "ArrowUp", "PageUp", "Backspace"].includes(k) ? -1 : k === "Home" ? -1e9 : k === "End" ? 1e9 : 0;
  if (!go) return; e.preventDefault(); slide = Math.max(0, Math.min(pages.length - 1, slide + go)); $("ps-present")._show();
});
$("ps-present").addEventListener("click", (e) => { if (e.target.closest("button")) return; slide = Math.min(pages.length - 1, slide + (e.clientX < innerWidth / 3 ? -1 : 1)); if (slide < 0) slide = 0; $("ps-present")._show(); });
$("ps-exit").addEventListener("click", endPresent);
document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement && !$("ps-present").hidden) $("ps-present").hidden = true; else if (document.fullscreenElement) $("ps-present")._show?.(); });

// ---------- Toolbar for each mode
function buildBar() {
  const slug = MODES[mode][1]; bar.replaceChildren();
  const btn = (text, fn, cls = "btn btn-quiet") => el("button", { type: "button", className: cls, textContent: text, onclick: fn });
  if (slug === "pdf-compare") {
    const v = el("label", { className: "ps-check" }, el("input", { type: "checkbox", id: "ps-visual", checked: true, onchange: () => load() }), " Also compare how pages look");
    bar.append(v); return;
  }
  const nav = el("div", { className: "ps-group" },
    btn("−", () => setZoom(zoom / 1.2)), el("span", { id: "ps-zoom", className: "ps-zoom", textContent: Math.round(zoom * 100) + "%" }), btn("+", () => setZoom(zoom * 1.2)), btn("Fit", () => setZoom("fit")),
    el("input", { id: "ps-pageno", type: "number", min: 1, value: 1, className: "ps-pageno", "aria-label": "Page number", onchange: (e) => goPage(e.target.value - 1) }), el("span", { id: "ps-of", className: "ps-of", textContent: "/ 0" }));
  bar.append(nav);
  if (slug === "pdf-viewer" || slug === "pdf-presentation") {
    const q = el("input", { type: "search", id: "ps-q", placeholder: "Search the text", className: "ps-q" });
    const go = async () => { const n = await find(q.value); $("ps-found").textContent = q.value.trim() ? (n ? `${n} found` : "Not found") : ""; if (n) step(1); };
    q.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); hits.length && q.value.trim().toLowerCase() === q.dataset.last ? step(e.shiftKey ? -1 : 1) : (q.dataset.last = q.value.trim().toLowerCase(), go()); } });
    bar.append(el("div", { className: "ps-group" }, q, btn("Find", () => { q.dataset.last = q.value.trim().toLowerCase(); go(); }), btn("↑", () => step(-1)), btn("↓", () => step(1)), el("span", { id: "ps-found", className: "ps-of" })));
    bar.append(el("div", { className: "ps-group" }, btn("Present full screen", () => { const n = +($("ps-pageno")?.value || 1) - 1; present(slug === "pdf-presentation" ? 0 : n); }, "btn"), btn("Download", () => download(docs[0].bytes, ""))));
  }
  if (slug === "pdf-annotate") {
    const TOOLS = [["highlight", "Highlight"], ["underline", "Underline"], ["pen", "Draw"], ["rect", "Box"], ["text", "Text"], ["whiteout", "White-out"], ["eraser", "Eraser"]];
    const tools = el("div", { className: "ps-group ps-tools", role: "group", "aria-label": "Markup tool" });
    TOOLS.forEach(([k, n]) => { const b = btn(n, () => { tool = k; tools.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.k === tool))); if (k === "highlight" && color === "#cb2a35") setColor("#ffd400"); }); b.dataset.k = k; b.setAttribute("aria-pressed", String(k === tool)); tools.append(b); });
    const col = el("input", { type: "color", id: "ps-color", value: color, "aria-label": "Color", oninput: (e) => (color = e.target.value) });
    const size = el("input", { type: "number", id: "ps-size", min: 4, max: 96, value: 14, className: "ps-pageno", "aria-label": "Size", title: "Text size, or pen and line thickness" });
    bar.append(tools, el("div", { className: "ps-group" }, el("label", { className: "ps-mini" }, "Color ", col), el("label", { className: "ps-mini" }, "Size ", size), el("input", { id: "ps-text", type: "text", placeholder: "Text to add, then click the page", className: "ps-q" })),
      el("div", { className: "ps-group" }, btn("Undo", doUndo), el("span", { id: "ps-count", className: "ps-of" }), el("button", { type: "button", id: "ps-save", className: "btn", textContent: "Save annotated PDF", onclick: async (e) => { if (!docs.length) return say("Add a PDF first."); e.target.disabled = true; try { download(await saveAnnotated(), "-annotated"); } catch (er) { say(/WinAnsi|encode/i.test(er.message) ? "The built-in PDF font only has Latin letters. Remove emoji or other scripts from your text." : er.message); } e.target.disabled = false; } })));
  }
  if (slug === "pdf-redact") {
    const q = el("input", { type: "search", id: "ps-q", placeholder: "Word or number to redact everywhere", className: "ps-q" });
    const dpi = el("select", { id: "ps-dpi", className: "ps-sel", "aria-label": "Quality of redacted pages" }); [["150", "150 DPI (smaller)"], ["200", "200 DPI"], ["300", "300 DPI (sharpest)"]].forEach(([v, t]) => dpi.add(new Option(t, v))); dpi.value = "200";
    bar.append(el("div", { className: "ps-group" }, q, btn("Redact all matches", async () => { const n = await find(q.value); hits.forEach((h) => { const pad = h.h * 0.12; const m = { t: "redact", x: h.x - pad, y: h.y - 1, w: h.w + pad * 2, h: h.h + 2 }; pages[h.i].marks.push(m); undo.push({ i: h.i, m }); }); hits = []; pages.forEach((_, i) => { paintHits(i); paintInk(i); }); counts(); say(q.value.trim() ? (n ? "" : `"${q.value.trim()}" was not found in the text. Scanned pages have no text: drag boxes instead.`) : "Type a word to find."); $("ps-found").textContent = n ? `${n} added` : ""; }), el("span", { id: "ps-found", className: "ps-of" })),
      el("div", { className: "ps-group" }, btn("Undo", doUndo), el("span", { id: "ps-count", className: "ps-of" }), dpi, el("button", { type: "button", id: "ps-save", className: "btn", textContent: "Apply redactions and download", onclick: async (e) => { if (!docs.length) return say("Add a PDF first."); if (!pages.some((p) => p.marks.length)) return say("Drag over the page to mark what to hide, or redact a word above."); e.target.disabled = true; try { download(await saveRedacted(+dpi.value), "-redacted"); say(""); } catch (er) { say(er.message); } e.target.textContent = "Apply redactions and download"; e.target.disabled = false; } })));
  }
  counts();
}
function setColor(c) { color = c; const i = $("ps-color"); if (i) i.value = c; }
function doUndo() { const u = undo.pop(); if (!u) return; const p = pages[u.i]; if (u.removed) p.marks.push(u.m); else p.marks.splice(p.marks.indexOf(u.m), 1); paintInk(u.i); counts(); }
addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && e.key === "z" && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName)) { const s = MODES[mode][1]; if (s === "pdf-annotate" || s === "pdf-redact") { e.preventDefault(); doUndo(); } } });
let rz = 0; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => fit && setZoom("fit"), 200); });

// ---------- Modes list, files, sample
const list = $("ps-list"); let group = "";
MODES.forEach(([name, , g], i) => {
  if (g !== group) { group = g; list.append(el("h3", { textContent: g })); }
  const b = el("button", { type: "button", className: "fx-chip", textContent: name, onclick: () => pick(i, true) }); b.dataset.i = i; list.append(b);
});
function pick(i, push) {
  const was = MODES[mode][1]; mode = i; const [name, slug, , desc] = MODES[i];
  list.querySelectorAll(".fx-chip").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.i === i)));
  $("ps-name").textContent = name; $("ps-desc").textContent = desc;
  $("ps-empty-text").textContent = slug === "pdf-compare" ? "Add two PDFs above, the old version first." : "Add a PDF above.";
  view.classList.toggle("ps-drawing", slug === "pdf-annotate" || slug === "pdf-redact");
  if (push) history.replaceState(null, "", location.pathname + "?t=" + slug);
  if (slug !== "pdf-compare" && docs.length > 1) docs = docs.slice(0, 1);
  showFiles();
  if (was === slug && pages.length) { buildBar(); pages.forEach((_, k) => paintInk(k)); } else load();
}
const input = $("files"), drop = $("drop");
$("choose").addEventListener("click", () => input.click());
input.addEventListener("change", () => { if (input.files.length) open([...input.files]); input.value = ""; });
["dragenter", "dragover"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add("dragging"); }));
["dragleave", "drop"].forEach((t) => drop.addEventListener(t, () => drop.classList.remove("dragging")));
drop.addEventListener("drop", (e) => { e.preventDefault(); open([...e.dataTransfer.files]); });
async function samplePdf(v) {
  const d = await PDFDocument.create(), f = await d.embedFont(StandardFonts.Helvetica), b = await d.embedFont(StandardFonts.HelveticaBold);
  const text = [
    ["Wezzet sample contract", ["This agreement is between Ezra Example and Noah Sample.", "Phone: 555-0100. Email: hello@example.com", `The monthly fee is ${v ? "$12" : "$10"} and is billed on the first day.`, "Either side may end this agreement with 30 days notice."]],
    ["Section 2: Services", ["Wezzet provides file conversion, PDF tools and calculators.", v ? "Support replies within one business day." : "Support replies within two business days.", "All tools run in the browser and files stay on the device."]],
    ["Section 3: Signatures", ["Signed by Ezra Example on 1 December 2026.", "Signed by Noah Sample on 2 December 2026.", ...(v ? ["A copy is kept by both sides."] : [])]],
  ];
  text.forEach(([h, lines]) => { const p = d.addPage([612, 792]); p.drawText(h, { x: 72, y: 700, size: 22, font: b, color: rgb(0.8, 0.16, 0.2) }); lines.forEach((l, k) => p.drawText(l, { x: 72, y: 650 - k * 26, size: 13, font: f })); p.drawRectangle({ x: 72, y: 120, width: 468, height: 140, borderColor: rgb(0.85, 0.85, 0.88), borderWidth: 1, color: v && h.includes("Services") ? rgb(0.95, 0.97, 1) : rgb(1, 1, 1) }); });
  return new File([await d.save()], v ? "contract-v2.pdf" : "contract-v1.pdf", { type: "application/pdf" });
}
$("ps-sample").addEventListener("click", async () => { const files = [await samplePdf(0)]; if (MODES[mode][1] === "pdf-compare") files.push(await samplePdf(1)); docs = []; open(files); });
const want = MODES.findIndex((m) => m[1] === new URLSearchParams(location.search).get("t"));
pick(want >= 0 ? want : 0, false);
