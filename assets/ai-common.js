// Small helpers shared by the in-browser AI tools.
export const $ = (id) => document.getElementById(id);

// Wires a dropzone, its "Choose" button and hidden file input, plus Ctrl+V paste of images.
export function pickFiles({ drop, button, input, onFiles, paste = false }) {
  button.addEventListener("click", () => input.click());
  input.addEventListener("change", () => { if (input.files.length) onFiles([...input.files]); input.value = ""; });
  ["dragenter", "dragover"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add("dragging"); }));
  ["dragleave", "drop"].forEach((t) => drop.addEventListener(t, () => drop.classList.remove("dragging")));
  drop.addEventListener("drop", (e) => { e.preventDefault(); if (e.dataTransfer.files.length) onFiles([...e.dataTransfer.files]); });
  window.addEventListener("dragover", (e) => e.preventDefault());
  window.addEventListener("drop", (e) => e.preventDefault());
  if (paste) window.addEventListener("paste", (e) => {
    if (e.target.closest && e.target.closest("textarea, input")) return;
    const files = [...(e.clipboardData?.files || [])].filter((f) => /^image\//.test(f.type));
    if (files.length) { e.preventDefault(); onFiles(files); }
  });
}

// Status line with a progress bar. pct: 0-100, or null for an indeterminate bar.
export function statusBar(root) {
  const label = root.querySelector("[data-label]"), right = root.querySelector("[data-right]"), bar = root.querySelector(".ai-bar"), fill = bar.querySelector("i");
  return {
    set(text, pct = null, extra = "") {
      root.hidden = false; label.textContent = text; right.textContent = extra;
      if (pct == null) bar.classList.add("busy"); else { bar.classList.remove("busy"); fill.style.width = Math.max(0, Math.min(100, pct)) + "%"; }
    },
    hide() { root.hidden = true; },
  };
}

// Builds a Transformers.js progress callback that reports one combined download percentage.
export function downloadTracker(report) {
  const files = new Map();
  return (p) => {
    if (p.status === "initiate" || p.status === "download") { if (!files.has(p.file)) files.set(p.file, { loaded: 0, total: 0 }); }
    if (p.status === "progress" && p.file) { files.set(p.file, { loaded: p.loaded || 0, total: p.total || 0 }); }
    if (p.status === "done" && files.has(p.file)) { const f = files.get(p.file); f.loaded = f.total = Math.max(f.total, f.loaded, 1); }
    let l = 0, t = 0; for (const f of files.values()) { l += f.loaded; t += f.total; }
    if (t > 1e6) report(Math.round((l / t) * 100), l, t);
  };
}

export const mb = (n) => (n / 1048576).toFixed(n > 104857600 ? 0 : 1) + " MB";

export function saveBlob(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

export async function copyText(text, btn) {
  try { await navigator.clipboard.writeText(text); } catch {
    const t = document.createElement("textarea"); t.value = text; document.body.append(t); t.select(); document.execCommand("copy"); t.remove();
  }
  if (btn) { const old = btn.textContent; btn.textContent = "Copied"; setTimeout(() => { btn.textContent = old; }, 1400); }
}

export function showError(el, e) {
  console.error(e);
  el.textContent = (e && e.message) || String(e);
  el.hidden = false;
}

// True when WebGPU is usable (optionally with 16-bit float shaders).
export async function hasWebGPU(f16 = false) {
  try {
    if (!navigator.gpu) return false;
    const a = await navigator.gpu.requestAdapter();
    return !!a && (!f16 || a.features.has("shader-f16"));
  } catch { return false; }
}

export function fmtTime(s, sep = ".", hours = true) {
  s = Math.max(0, s);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = Math.floor(s % 60), ms = Math.round((s % 1) * 1000) % 1000;
  const p = (n, w = 2) => String(n).padStart(w, "0");
  return (hours || h ? p(h) + ":" : "") + p(m) + ":" + p(sec) + (sep ? sep + p(ms, 3) : "");
}
