/* Homepage "drop any file": drop it anywhere on the page, choose it, or paste it. The file is handed to /convert
   (through IndexedDB, see handoff.js), which lists every tool that can open it. Nothing is uploaded. */
(() => {
  const box = document.getElementById("home-drop"), input = document.getElementById("home-file");
  if (!box || !input || !window.wzHandoff) return;
  const go = async (files) => {
    if (!files.length) return;
    box.classList.add("busy");
    box.querySelector("strong").textContent = files.length > 1 ? `Opening ${files.length} files…` : `Opening ${files[0].name}…`;
    try { await wzHandoff.put(files); location.href = "/convert?handoff=1"; }
    catch (e) { location.href = "/convert"; }
  };
  box.addEventListener("click", () => input.click());
  box.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.click(); } });
  input.addEventListener("change", () => go([...input.files]));
  // Dropping a file anywhere on the homepage works, not just on the box.
  let depth = 0;
  const hasFiles = (e) => [...(e.dataTransfer?.types || [])].includes("Files");
  addEventListener("dragenter", (e) => { if (hasFiles(e)) { depth++; box.classList.add("dragging"); } });
  addEventListener("dragleave", (e) => { if (hasFiles(e) && --depth <= 0) { depth = 0; box.classList.remove("dragging"); } });
  addEventListener("dragover", (e) => { if (hasFiles(e)) e.preventDefault(); });
  addEventListener("drop", (e) => { if (!hasFiles(e)) return; e.preventDefault(); depth = 0; box.classList.remove("dragging"); go([...e.dataTransfer.files]); });
  // Paste a copied file or screenshot, unless the visitor is typing somewhere.
  addEventListener("paste", (e) => {
    const t = e.target; if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    const files = [...(e.clipboardData?.files || [])]; if (files.length) { e.preventDefault(); go(files); }
  });
  // Ctrl/Cmd + O opens the file picker here instead of the browser's "open file" dialog.
  addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "o") { e.preventDefault(); input.click(); } });
})();
