/* Wezzet Word tools: open a .docx file in your browser with mammoth.js, then save it as PDF, HTML, Markdown or text,
   pull out its pictures, or count its words. Nothing is uploaded. Each tool is [name, slug, group, description]. */
(() => {
  const TOOLS = [
 ['Word to PDF','word-to-pdf','Convert','Turn a Word document into a PDF. Check the preview, pick the page size, then save it as PDF.'],
 ['Word to HTML','word-to-html','Convert','Get clean HTML from a Word document: headings, lists, tables, links and pictures, without Word\'s extra styling.'],
 ['Word to Markdown','word-to-markdown','Convert','Turn a Word document into Markdown for GitHub, Notion, Obsidian or a blog.'],
 ['Word to plain text','word-to-text','Convert','Pull all the text out of a Word document, with no formatting.'],
 ['Extract pictures from a Word file','docx-images','Check','Save every picture inside a Word document, in its original quality, as one ZIP file.'],
 ['Word document word count','docx-word-count','Check','Count the words, characters, paragraphs, headings, tables and pictures in a Word document.'],
  ];
  const $ = (id) => document.getElementById(id);
  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const msg = $("msg"), out = $("wd-out"), opts = $("wd-opts");
  const say = (t, ok) => { msg.textContent = t; msg.hidden = !t; msg.classList.toggle("error", !ok); };
  let cur = 0, doc = null, urls = [];
  const STYLE_MAP = ["p[style-name='Title'] => h1.doc-title:fresh", "p[style-name='Subtitle'] => p.doc-subtitle:fresh", "p[style-name='Quote'] => blockquote > p:fresh", "p[style-name='Intense Quote'] => blockquote > p:fresh", "r[style-name='Strong'] => strong", "p[style-name='Caption'] => p.doc-caption:fresh"];

  async function open(file) {
    say("");
    if (!/\.docx$/i.test(file.name)) { say(/\.doc$/i.test(file.name) ? "That is an old .doc file. Open it in Word, LibreOffice or Google Docs and save it as .docx first." : `${file.name} is not a Word .docx file.`); return; }
    try {
      const buf = await file.arrayBuffer(), images = [];
      const html = await window.mammoth.convertToHtml({ arrayBuffer: buf }, { styleMap: STYLE_MAP, convertImage: window.mammoth.images.imgElement(async (img) => { const b64 = await img.read("base64"); images.push({ type: img.contentType, b64, alt: img.altText || "" }); return { src: `data:${img.contentType};base64,${b64}`, alt: img.altText || "" }; }) });
      const text = await window.mammoth.extractRawText({ arrayBuffer: buf });
      doc = { name: file.name.replace(/\.docx$/i, ""), size: file.size, buf, html: html.value, warnings: html.messages.filter((m) => m.type === "warning"), text: text.value, images };
      $("wd-file").textContent = `${file.name} · ${(file.size / 1024).toFixed(0)} KB`; $("wd-empty").hidden = true; $("wd-loaded").hidden = false;
      run();
    } catch (e) { say(`${file.name} couldn't be read. It may be damaged or password-protected. (${e.message})`); }
  }

  // ---------- Converters
  function markdown(root) {
    const inline = (n) => [...n.childNodes].map((c) => {
      if (c.nodeType === 3) return c.textContent.replace(/([*_`[\]\\])/g, "\\$1").replace(/\s+/g, " ");
      const t = c.tagName.toLowerCase(), inner = inline(c);
      if (t === "strong" || t === "b") return inner.trim() ? `**${inner.trim()}**` : inner;
      if (t === "em" || t === "i") return inner.trim() ? `*${inner.trim()}*` : inner;
      if (t === "s" || t === "del") return `~~${inner}~~`;
      if (t === "code") return "`" + c.textContent + "`";
      if (t === "a") { const h = c.getAttribute("href") || ""; return h && !h.startsWith("#") ? `[${inner}](${h})` : inner; }
      if (t === "img") return `![${c.alt || "image"}](${$("wd-mdimg")?.value === "inline" ? c.src : "image"})`;
      if (t === "br") return "  \n";
      if (t === "sup") return "^" + inner; if (t === "sub") return "~" + inner;
      return inner;
    }).join("");
    const block = (n, depth = 0) => [...n.children].map((c) => {
      const t = c.tagName.toLowerCase();
      if (/^h[1-6]$/.test(t)) return "#".repeat(+t[1]) + " " + inline(c).trim();
      if (t === "p") { const s = inline(c).trim(); return c.classList.contains("doc-title") ? "# " + s : s; }
      if (t === "blockquote") return block(c).split("\n").map((l) => "> " + l).join("\n");
      if (t === "ul" || t === "ol") return [...c.children].map((li, i) => { const sub = [...li.children].filter((x) => /^(UL|OL)$/.test(x.tagName)); const clone = li.cloneNode(true); clone.querySelectorAll("ul,ol").forEach((x) => x.remove()); return "  ".repeat(depth) + (t === "ol" ? `${i + 1}. ` : "- ") + inline(clone).trim() + sub.map((s) => "\n" + block(el("div", {}, s.cloneNode(true)), depth + 1)).join(""); }).join("\n");
      if (t === "table") { const rows = [...c.querySelectorAll("tr")].map((r) => [...r.children].map((td) => inline(td).trim().replace(/\|/g, "\\|").replace(/\n+/g, " "))); if (!rows.length) return ""; const w = Math.max(...rows.map((r) => r.length)); rows.forEach((r) => { while (r.length < w) r.push(""); }); return [rows[0], Array(w).fill("---"), ...rows.slice(1)].map((r) => "| " + r.join(" | ") + " |").join("\n"); }
      if (t === "h1") return "# " + inline(c);
      return inline(c).trim();
    }).filter((s) => s !== "").join("\n\n");
    return block(root).replace(/\n{3,}/g, "\n\n").trim() + "\n";
  }
  const pretty = (html) => html.replace(/(<\/(p|h[1-6]|li|tr|table|ul|ol|blockquote)>)/g, "$1\n").replace(/(<(ul|ol|table|tr|blockquote)>)/g, "$1\n").replace(/\n{2,}/g, "\n").trim();
  const wordsOf = (t) => (t.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || []).length;
  const download = (data, name, type) => { const u = URL.createObjectURL(new Blob([data], { type })); urls.push(u); return el("a", { className: "btn", href: u, download: name, textContent: `Download ${name.split(".").pop().toUpperCase()}` }); };
  const copyBtn = (text) => el("button", { type: "button", className: "btn btn-quiet", textContent: "Copy", onclick: async (e) => { try { await navigator.clipboard.writeText(text); e.target.textContent = "Copied"; setTimeout(() => (e.target.textContent = "Copy"), 1400); } catch (er) { say("Your browser blocked copying. Select the text and copy it yourself."); } } });
  const ta = (text) => el("textarea", { className: "wd-code", readOnly: true, value: text, rows: 16, spellcheck: false });

  function setOpts(slug) {
    opts.replaceChildren();
    const sel = (id, label, choices, def) => { const s = el("select", { id }); choices.forEach(([v, t]) => s.add(new Option(t, v))); s.value = def; s.onchange = run; opts.append(el("label", {}, label, s)); };
    if (slug === "word-to-pdf") {
      sel("wd-page", "Page size", [["A4", "A4"], ["letter", "US Letter"], ["legal", "US Legal"], ["A5", "A5"]], /^en-(US|CA)|es-MX/.test(navigator.language) ? "letter" : "A4");
      sel("wd-margin", "Margins", [["25mm", "Normal"], ["15mm", "Narrow"], ["35mm", "Wide"]], "25mm");
      sel("wd-font", "Font", [["serif", "Serif (like Times)"], ["sans", "Sans-serif (like Calibri)"]], "sans");
      sel("wd-fs", "Text size", [["10.5pt", "Small"], ["11.5pt", "Normal"], ["13pt", "Large"]], "11.5pt");
    }
    if (slug === "word-to-html") sel("wd-full", "Output", [["body", "Just the content"], ["page", "A full web page with basic styles"]], "body");
    if (slug === "word-to-markdown") sel("wd-mdimg", "Pictures", [["inline", "Keep inside the file (base64)"], ["skip", "Placeholder links"]], "skip");
  }
  async function run() {
    urls.forEach(URL.revokeObjectURL); urls = []; out.replaceChildren();
    if (!doc) return;
    const slug = TOOLS[cur][1], acts = el("div", { className: "fx-actions" }), lost = doc.warnings.length ? el("p", { className: "wd-warn", textContent: `Some Word formatting can't be carried over (${[...new Set(doc.warnings.map((w) => w.message.replace(/:.*$/, "").replace(/Unrecognised (paragraph|run) style/, "custom $1 styles")))].slice(0, 3).join("; ")}). Text, headings, lists, tables, links and pictures are kept.` }) : "";
    if (slug === "word-to-pdf") {
      const paper = el("div", { className: "wd-paper", id: "wd-paper" }); paper.innerHTML = doc.html;
      const f = $("wd-font").value, fs = $("wd-fs").value, page = $("wd-page").value, mg = $("wd-margin").value;
      paper.style.setProperty("--wd-font", f === "serif" ? "Georgia, 'Times New Roman', serif" : "Calibri, Carlito, 'Segoe UI', Arial, sans-serif"); paper.style.fontSize = fs;
      paper.style.setProperty("--wd-w", { A4: "210mm", letter: "8.5in", legal: "8.5in", A5: "148mm" }[page]); paper.style.setProperty("--wd-m", mg);
      $("wd-page-css").textContent = `@page { size: ${page}; margin: ${mg}; }`;
      acts.append(el("button", { type: "button", className: "btn", textContent: "Save as PDF", onclick: printDoc }));
      out.append(el("p", { className: "wd-tip", textContent: "Press Save as PDF, then choose \"Save as PDF\" (or \"Microsoft Print to PDF\") as the printer. Turn off headers and footers in More settings for a clean page." }), acts, ...(lost ? [lost] : []), el("div", { className: "wd-desk" }, paper));
    } else if (slug === "word-to-html") {
      const full = $("wd-full").value === "page", body = pretty(doc.html);
      const html = full ? `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>${doc.name.replace(/</g, "&lt;")}</title>\n<style>body{max-width:46rem;margin:2rem auto;padding:0 1rem;font:17px/1.6 system-ui,sans-serif;color:#1f2937}img{max-width:100%;height:auto}table{border-collapse:collapse;width:100%}td,th{border:1px solid #d1d5db;padding:.4rem .6rem;vertical-align:top}blockquote{border-left:4px solid #d1d5db;margin:1rem 0;padding-left:1rem;color:#4b5563}</style>\n</head>\n<body>\n${body}\n</body>\n</html>\n` : body + "\n";
      acts.append(download(html, doc.name + ".html", "text/html"), copyBtn(html));
      const prev = el("div", { className: "wd-paper wd-small" }); prev.innerHTML = doc.html;
      out.append(acts, ...(lost ? [lost] : []), ta(html), el("h3", { className: "dv-h", textContent: "Preview" }), prev);
    } else if (slug === "word-to-markdown") {
      const holder = el("div"); holder.innerHTML = doc.html; const md = markdown(holder);
      acts.append(download(md, doc.name + ".md", "text/markdown"), copyBtn(md)); out.append(acts, ...(lost ? [lost] : []), ta(md));
    } else if (slug === "word-to-text") {
      const t = doc.text.replace(/\n{3,}/g, "\n\n").trim() + "\n"; acts.append(download(t, doc.name + ".txt", "text/plain"), copyBtn(t)); out.append(acts, ta(t));
    } else if (slug === "docx-images") {
      if (!doc.images.length) { out.append(el("p", { className: "fx-empty", textContent: "This document has no pictures." })); return; }
      const ext = (t) => ({ "image/jpeg": "jpg", "image/png": "png", "image/gif": "gif", "image/bmp": "bmp", "image/tiff": "tif", "image/svg+xml": "svg", "image/x-emf": "emf", "image/x-wmf": "wmf", "image/webp": "webp" }[t] || "bin");
      const files = {}, grid = el("div", { className: "wd-imgs" });
      doc.images.forEach((im, i) => { const bin = Uint8Array.from(atob(im.b64), (c) => c.charCodeAt(0)), name = `${doc.name}-image-${String(i + 1).padStart(2, "0")}.${ext(im.type)}`; files[name] = bin; const u = URL.createObjectURL(new Blob([bin], { type: im.type })); urls.push(u); grid.append(el("figure", {}, /emf|wmf|tiff/.test(im.type) ? el("div", { className: "wd-noprev", textContent: ext(im.type).toUpperCase() }) : el("img", { src: u, alt: im.alt || `Picture ${i + 1}`, loading: "lazy" }), el("figcaption", {}, el("a", { href: u, download: name, textContent: `${name.split("-image-")[1]} · ${(bin.length / 1024).toFixed(0)} KB` })))); });
      if (window.fflate) acts.append(download(window.fflate.zipSync(files, { level: 0 }), doc.name + "-images.zip", "application/zip"));
      out.append(el("p", { className: "wd-tip", textContent: `${doc.images.length} picture${doc.images.length > 1 ? "s" : ""} found, saved in their original format and quality.` }), acts, grid);
    } else if (slug === "docx-word-count") {
      const h = el("div"); h.innerHTML = doc.html; const t = doc.text, w = wordsOf(t), paras = t.split(/\n+/).filter((p) => p.trim()).length;
      const rows = [["Words", w], ["Characters", [...t.replace(/\n/g, "")].length], ["Characters without spaces", [...t.replace(/\s/g, "")].length], ["Paragraphs", paras], ["Sentences", (t.match(/[^.!?\n]+[.!?]+/g) || []).length], ["Headings", h.querySelectorAll("h1,h2,h3,h4,h5,h6").length], ["Tables", h.querySelectorAll("table").length], ["Pictures", doc.images.length], ["Links", h.querySelectorAll("a[href^='http']").length], ["Pages (estimate)", `about ${Math.max(1, Math.round(w / 500))} at 500 words a page`], ["Reading time", `${Math.max(1, Math.round(w / 238))} min`], ["Speaking time", `${Math.max(1, Math.round(w / 140))} min`]];
      out.append(el("dl", { className: "qs-rows dv-info" }, ...rows.map(([a, b]) => el("div", {}, el("dt", { textContent: a }), el("dd", { textContent: typeof b === "number" ? b.toLocaleString() : b })))));
      const heads = [...h.querySelectorAll("h1,h2,h3,.doc-title")]; if (heads.length) out.append(el("h3", { className: "dv-h", textContent: "Outline" }), el("ol", { className: "wd-outline" }, ...heads.map((x) => el("li", { textContent: x.textContent, style: `margin-left:${(+(x.tagName[1] || 1) - 1) * 1.2}rem` }))));
    }
  }
  function printDoc() {
    const root = el("div", { id: "wd-print-root" }); root.append($("wd-paper").cloneNode(true)); root.firstChild.removeAttribute("id"); document.body.append(root);
    const title = document.title; document.title = doc.name; document.documentElement.classList.add("wd-printing");
    const done = () => { root.remove(); document.title = title; document.documentElement.classList.remove("wd-printing"); removeEventListener("afterprint", done); };
    addEventListener("afterprint", done); setTimeout(() => print(), 60);
  }

  // ---------- Sample: a small .docx built in the browser
  async function sample() {
    const { zipSync, strToU8 } = window.fflate;
    const pc = document.createElement("canvas"); pc.width = 480; pc.height = 240; const g = pc.getContext("2d");
    g.fillStyle = "#fff"; g.fillRect(0, 0, 480, 240); [[60, "#cb2a35"], [110, "#1f3a5f"], [150, "#e0a526"], [190, "#2a9d8f"]].forEach(([h, c], i) => { g.fillStyle = c; g.fillRect(50 + i * 105, 220 - h, 70, h); });
    g.fillStyle = "#1f2937"; g.font = "bold 22px sans-serif"; g.fillText("Tools added each month", 50, 30);
    const png = new Uint8Array(await (await new Promise((r) => pc.toBlob(r, "image/png"))).arrayBuffer());
    const pic = `<w:p><w:r><w:drawing><wp:inline><wp:extent cx="3657600" cy="1828800"/><wp:docPr id="1" name="Chart" descr="Bar chart of tools added each month"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="1" name="chart.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId3"/></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="3657600" cy="1828800"/></a:xfrm><a:prstGeom prst="rect"/></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
    const p = (t, style) => `<w:p>${style ? `<w:pPr><w:pStyle w:val="${style}"/></w:pPr>` : ""}${t}</w:p>`, r = (t, b, i) => `<w:r>${b || i ? `<w:rPr>${b ? "<w:b/>" : ""}${i ? "<w:i/>" : ""}</w:rPr>` : ""}<w:t xml:space="preserve">${t}</w:t></w:r>`;
    const cell = (t, b) => `<w:tc><w:tcPr><w:tcW w:w="3000" w:type="dxa"/></w:tcPr>${p(r(t, b))}</w:tc>`, row = (a, b, c, bold) => `<w:tr>${cell(a, bold)}${cell(b, bold)}${cell(c, bold)}</w:tr>`;
    const li = (t) => `<w:p><w:pPr><w:pStyle w:val="ListParagraph"/><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr></w:pPr>${r(t)}</w:p>`;
    const body = [p(r("Wezzet project plan"), "Title"), p(r("Written by Ezra and Noah. ") + r("This is a sample document", true) + r(" made in your browser to show how the Word tools work.")), p(r("Goals"), "Heading1"),
      li("Convert any file for free, with nothing uploaded"), li("Keep every tool fast on phones"), li("Explain each tool in plain words"),
      p(r("Timeline"), "Heading1"), `<w:tbl><w:tblPr><w:tblStyle w:val="TableGrid"/><w:tblW w:w="9000" w:type="dxa"/><w:tblBorders><w:top w:val="single" w:sz="4"/><w:left w:val="single" w:sz="4"/><w:bottom w:val="single" w:sz="4"/><w:right w:val="single" w:sz="4"/><w:insideH w:val="single" w:sz="4"/><w:insideV w:val="single" w:sz="4"/></w:tblBorders></w:tblPr>${row("Step", "Who", "When", true)}${row("PDF editor", "Noah", "December")}${row("Chart maker", "Ezra", "January")}</w:tbl>`,
      pic, p(r("Notes"), "Heading2"), p(r("Every tool should work on a phone as well as on a computer.", false, true))].join("");
    const files = {
      "[Content_Types].xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/></Types>`),
      "_rels/.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`),
      "word/_rels/document.xml.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/chart.png"/></Relationships>`),
      "word/styles.xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">${[["Title", "Title"], ["Heading1", "heading 1"], ["Heading2", "heading 2"], ["ListParagraph", "List Paragraph"]].map(([id, n]) => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${n}"/></w:style>`).join("")}<w:style w:type="table" w:styleId="TableGrid"><w:name w:val="Table Grid"/></w:style></w:styles>`),
      "word/numbering.xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`),
      "word/media/chart.png": png,
      "word/document.xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>${body}</w:body></w:document>`),
    };
    return new File([zipSync(files)], "wezzet-sample.docx", { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
  }

  // ---------- Page wiring
  const list = $("wd-list"); let group = "";
  TOOLS.forEach(([name, , g], i) => { if (g !== group) { group = g; list.append(el("h3", { textContent: g })); } const b = el("button", { type: "button", className: "fx-chip", textContent: name, onclick: () => pick(i, true) }); b.dataset.i = i; list.append(b); });
  function pick(i, push) {
    cur = i; const [name, slug, , desc] = TOOLS[i];
    list.querySelectorAll(".fx-chip").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.i === i)));
    $("wd-name").textContent = name; $("wd-desc").textContent = desc; setOpts(slug);
    if (push) history.replaceState(null, "", location.pathname + "?t=" + slug);
    run();
  }
  const input = $("files"), drop = $("drop");
  $("choose").addEventListener("click", () => input.click());
  input.addEventListener("change", () => { if (input.files[0]) open(input.files[0]); input.value = ""; });
  ["dragenter", "dragover"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add("dragging"); }));
  ["dragleave", "drop"].forEach((t) => drop.addEventListener(t, () => drop.classList.remove("dragging")));
  drop.addEventListener("drop", (e) => { e.preventDefault(); if (e.dataTransfer.files[0]) open(e.dataTransfer.files[0]); });
  $("wd-sample").addEventListener("click", async () => open(await sample()));
  $("wd-another").addEventListener("click", () => input.click());
  const want = TOOLS.findIndex((t) => t[1] === new URLSearchParams(location.search).get("t"));
  pick(want >= 0 ? want : 0, false);
})();
