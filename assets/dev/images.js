/* Developer image tools on canvas: code to image, placeholder image, Open Graph image, app icons, sprite sheet (data-tool picks one). */
(() => {
  const { $, el } = DV;
  const tool = $("#app").dataset.tool;
  const save = (canvas, name, type = "image/png", q) => canvas.toBlob((b) => DV.download(b, name), type, q);
  const fontsReady = () => (document.fonts ? document.fonts.ready : Promise.resolve());
  function wrapLines(ctx, text, maxW) {
    const out = [];
    for (const para of String(text).split("\n")) {
      let line = "";
      for (const w of para.split(/(\s+)/)) { const t = line + w; if (ctx.measureText(t).width > maxW && line.trim()) { out.push(line.trimEnd()); line = w.trimStart(); } else line = t; }
      out.push(line);
    }
    return out;
  }

  if (tool === "code") {
    const THEMES = {
      night: { bg: ["#1f2937", "#111827"], card: "#0d1117", text: "#e6edf3", kw: "#ff7b72", str: "#a5d6ff", num: "#79c0ff", com: "#8b949e", fn: "#d2a8ff", punct: "#e6edf3", bar: "#161b22" },
      red: { bg: ["#bd1f29", "#5c0f14"], card: "#1a1a1a", text: "#f5f5f5", kw: "#f9878f", str: "#a7e3b2", num: "#ffd27a", com: "#8a8a8a", fn: "#9ecbff", punct: "#d4d4d4", bar: "#242424" },
      paper: { bg: ["#e7e5e4", "#d6d3d1"], card: "#ffffff", text: "#1f2328", kw: "#cf222e", str: "#0a3069", num: "#0550ae", com: "#6e7781", fn: "#8250df", punct: "#1f2328", bar: "#f6f8fa" },
      ocean: { bg: ["#0ea5e9", "#6366f1"], card: "#0f172a", text: "#e2e8f0", kw: "#f472b6", str: "#86efac", num: "#fcd34d", com: "#64748b", fn: "#93c5fd", punct: "#cbd5e1", bar: "#1e293b" },
    };
    const KW = new Set("const let var function return if else for while do switch case break continue new class extends import from export default async await try catch finally throw typeof instanceof in of this super null undefined true false def lambda pass yield with as elif None True False self print fn let mut impl struct enum pub use match func package go defer type interface map chan select public private protected static void int string bool float double char long final override SELECT FROM WHERE JOIN ON GROUP BY ORDER INSERT INTO VALUES UPDATE SET DELETE AND OR NOT NULL AS LIMIT".split(" "));
    const tokenize = (line) => { const out = []; const re = /(\/\/.*$|#.*$|--.*$)|("(?:\\.|[^"])*"|'(?:\\.|[^'])*'|`(?:\\.|[^`])*`)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)(?=\s*\()|([A-Za-z_$][\w$]*)|(\s+)|([^\sA-Za-z_$\d"'`]+)/g; let m; while ((m = re.exec(line))) { if (m[1]) out.push(["com", m[1]]); else if (m[2]) out.push(["str", m[2]]); else if (m[3]) out.push(["num", m[3]]); else if (m[4]) out.push([KW.has(m[4]) ? "kw" : "fn", m[4]]); else if (m[5]) out.push([KW.has(m[5]) ? "kw" : "text", m[5]]); else if (m[6]) out.push(["text", m[6]]); else out.push(["punct", m[7]]); } return out; };
    async function draw() {
      await fontsReady();
      const th = THEMES[$("#theme").value], pad = +$("#pad").value, fs = +$("#fs").value, scale = 2;
      const code = $("#in").value.replace(/\t/g, "  ").replace(/\s+$/, "") || " ";
      const lines = code.split("\n"), title = $("#title").value, nums = $("#nums").checked, lh = fs * 1.55;
      const c = $("#cv"), x = c.getContext("2d");
      const font = `${fs}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
      x.font = font;
      const gutter = nums ? x.measureText(String(lines.length)).width + 18 : 0;
      const textW = Math.max(...lines.map((l) => x.measureText(l).width), 200);
      const cardW = Math.ceil(textW + gutter + 48), barH = 40, cardH = Math.ceil(barH + lines.length * lh + 32);
      const W = cardW + pad * 2, H = cardH + pad * 2;
      c.width = W * scale; c.height = H * scale; c.style.width = Math.min(W, c.parentElement.clientWidth) + "px";
      x.setTransform(scale, 0, 0, scale, 0, 0);
      if ($("#transparent").checked) x.clearRect(0, 0, W, H); else { const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, th.bg[0]); g.addColorStop(1, th.bg[1]); x.fillStyle = g; x.fillRect(0, 0, W, H); }
      x.save(); x.shadowColor = "rgba(0,0,0,.35)"; x.shadowBlur = 40; x.shadowOffsetY = 16;
      x.fillStyle = th.card; x.beginPath(); x.roundRect(pad, pad, cardW, cardH, 12); x.fill(); x.restore();
      x.fillStyle = th.bar; x.beginPath(); x.roundRect(pad, pad, cardW, barH, [12, 12, 0, 0]); x.fill();
      ["#ff5f57", "#febc2e", "#28c840"].forEach((col, i) => { x.fillStyle = col; x.beginPath(); x.arc(pad + 20 + i * 20, pad + barH / 2, 6, 0, 7); x.fill(); });
      if (title) { x.fillStyle = th.com; x.font = `13px Inter, system-ui, sans-serif`; x.textAlign = "center"; x.fillText(title, pad + cardW / 2, pad + barH / 2 + 4.5); x.textAlign = "left"; }
      x.font = font; x.textBaseline = "alphabetic";
      lines.forEach((l, i) => {
        const y = pad + barH + 20 + i * lh + fs;
        if (nums) { x.fillStyle = th.com; x.textAlign = "right"; x.fillText(String(i + 1), pad + 16 + gutter - 14, y); x.textAlign = "left"; }
        let cx = pad + 24 + gutter;
        for (const [t, s] of tokenize(l)) { x.fillStyle = th[t] || th.text; x.fillText(s, cx, y); cx += x.measureText(s).width; }
      });
      DV.status(`${W * scale} \u00d7 ${H * scale} px PNG (2\u00d7 for sharp text)`);
    }
    $("#app").addEventListener("input", DV.debounce(draw, 120)); $("#app").addEventListener("change", draw);
    $("#dl").onclick = () => save($("#cv"), "code.png");
    $("#copyimg").onclick = () => $("#cv").toBlob(async (b) => { try { await navigator.clipboard.write([new ClipboardItem({ "image/png": b })]); DV.toast("Image copied"); } catch (e) { DV.toast("Your browser can't copy images; use Download."); } });
    if (!$("#in").value) $("#in").value = 'async function getUser(id) {\n  const res = await fetch(`/api/users/${id}`);\n  if (!res.ok) throw new Error("Not found");\n  return res.json(); // { id, name, email }\n}';
    draw();
  }

  if (tool === "placeholder") {
    const draw = () => {
      const w = Math.min(4000, Math.max(1, +$("#w").value || 600)), h = Math.min(4000, Math.max(1, +$("#h").value || 400));
      const c = $("#cv"), x = c.getContext("2d"); c.width = w; c.height = h;
      x.fillStyle = $("#bg").value; x.fillRect(0, 0, w, h);
      if ($("#cross").checked) { x.strokeStyle = $("#fg").value; x.globalAlpha = 0.25; x.lineWidth = Math.max(1, Math.min(w, h) / 200); x.beginPath(); x.moveTo(0, 0); x.lineTo(w, h); x.moveTo(w, 0); x.lineTo(0, h); x.stroke(); x.globalAlpha = 1; }
      const label = $("#text").value || `${w} \u00d7 ${h}`;
      let fs = Math.max(8, Math.min(w / (label.length * 0.62), h / 3.5));
      x.font = `600 ${fs}px Inter, system-ui, sans-serif`; x.fillStyle = $("#fg").value; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(label, w / 2, h / 2);
      c.style.maxHeight = "420px";
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="${$("#bg").value}"/><text x="50%" y="50%" fill="${$("#fg").value}" font-family="system-ui,sans-serif" font-weight="600" font-size="${Math.round(fs)}" text-anchor="middle" dominant-baseline="middle">${DV.esc(label)}</text></svg>`;
      $("#svg").value = svg; $("#uri").value = "data:image/svg+xml," + encodeURIComponent(svg);
      DV.status(`${w} \u00d7 ${h}`);
    };
    document.querySelectorAll("[data-size]").forEach((b) => b.addEventListener("click", () => { const [w, h] = b.dataset.size.split("x"); $("#w").value = w; $("#h").value = h; draw(); }));
    $("#app").addEventListener("input", DV.debounce(draw, 80));
    document.querySelectorAll("[data-fmt]").forEach((b) => b.addEventListener("click", () => { const f = b.dataset.fmt, name = `placeholder-${$("#w").value}x${$("#h").value}`; if (f === "svg") DV.download($("#svg").value, name + ".svg", "image/svg+xml"); else save($("#cv"), `${name}.${f === "jpeg" ? "jpg" : f}`, "image/" + f, 0.9); }));
    $("#copyuri").onclick = () => DV.copy($("#uri").value, $("#copyuri"));
    draw();
  }

  if (tool === "og") {
    let logo = null;
    async function draw() {
      await fontsReady();
      const c = $("#cv"), x = c.getContext("2d"), W = 1200, H = 630; c.width = W; c.height = H;
      const style = $("#style").value, a = $("#c1").value, b = $("#c2").value;
      if (style === "gradient") { const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; } else x.fillStyle = a;
      x.fillRect(0, 0, W, H);
      if (style === "grid") { x.strokeStyle = b; x.globalAlpha = 0.18; x.lineWidth = 1; for (let i = 0; i < W; i += 40) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, H); x.stroke(); } for (let j = 0; j < H; j += 40) { x.beginPath(); x.moveTo(0, j); x.lineTo(W, j); x.stroke(); } x.globalAlpha = 1; }
      if (style === "split") { x.fillStyle = b; x.fillRect(0, H - 18, W, 18); }
      const ink = $("#ink").value, P = 80;
      let y = P;
      if (logo) { const s = 72 / logo.height; x.drawImage(logo, P, y, logo.width * s, 72); y += 110; } else y += 20;
      const tag = $("#tag").value.trim();
      if (tag) { x.font = "600 28px Inter, system-ui, sans-serif"; x.fillStyle = ink; x.globalAlpha = 0.75; x.fillText(tag.toUpperCase(), P, y + 20); x.globalAlpha = 1; y += 56; }
      const fs = +$("#fs").value;
      x.font = `${$("#serif").checked ? "400" : "700"} ${fs}px ${$("#serif").checked ? '"Instrument Serif", Georgia, serif' : "Inter, system-ui, sans-serif"}`; x.fillStyle = ink;
      const lines = wrapLines(x, $("#title").value, W - P * 2).slice(0, 4);
      lines.forEach((l, i) => x.fillText(l, P, y + fs + i * fs * 1.12));
      const foot = $("#foot").value.trim();
      if (foot) { x.font = "500 30px Inter, system-ui, sans-serif"; x.globalAlpha = 0.8; x.fillText(foot, P, H - P + 10); x.globalAlpha = 1; }
      $("#meta").value = `<meta property="og:image" content="https://example.com/og/page.png">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta name="twitter:card" content="summary_large_image">`;
    }
    $("#logo").onchange = (e) => { const f = e.target.files[0]; if (!f) return; const img = new Image(); img.onload = () => { logo = img; draw(); }; img.src = URL.createObjectURL(f); };
    document.querySelectorAll("[data-pal]").forEach((b) => b.addEventListener("click", () => { const [a, c2, ink] = b.dataset.pal.split(","); $("#c1").value = a; $("#c2").value = c2; $("#ink").value = ink; draw(); }));
    $("#app").addEventListener("input", DV.debounce(draw, 80)); $("#app").addEventListener("change", draw);
    $("#dl").onclick = () => save($("#cv"), "og-image.png");
    $("#dljpg").onclick = () => save($("#cv"), "og-image.jpg", "image/jpeg", 0.9);
    $("#copymeta").onclick = () => DV.copy($("#meta").value, $("#copymeta"));
    draw();
  }

  if (tool === "icons") {
    const SETS = {
      ios: [["AppIcon-1024.png", 1024, "App Store"], ["AppIcon-180.png", 180, "iPhone @3x"], ["AppIcon-120.png", 120, "iPhone @2x"], ["AppIcon-167.png", 167, "iPad Pro"], ["AppIcon-152.png", 152, "iPad @2x"], ["AppIcon-87.png", 87, "Settings @3x"], ["AppIcon-80.png", 80, "Spotlight @2x"], ["AppIcon-60.png", 60, "Notification @3x"], ["AppIcon-58.png", 58, "Settings @2x"], ["AppIcon-40.png", 40, "Spotlight / notification"]],
      android: [["mipmap-xxxhdpi/ic_launcher.png", 192, "xxxhdpi"], ["mipmap-xxhdpi/ic_launcher.png", 144, "xxhdpi"], ["mipmap-xhdpi/ic_launcher.png", 96, "xhdpi"], ["mipmap-hdpi/ic_launcher.png", 72, "hdpi"], ["mipmap-mdpi/ic_launcher.png", 48, "mdpi"], ["playstore-icon.png", 512, "Google Play"]],
      pwa: [["icon-512.png", 512, "PWA large"], ["icon-192.png", 192, "PWA"], ["maskable-512.png", 512, "Maskable (safe zone)"], ["apple-touch-icon.png", 180, "Apple touch icon"], ["favicon-32.png", 32, "Favicon"], ["favicon-16.png", 16, "Favicon small"]],
    };
    let img = null;
    const render = (size, opts) => {
      const c = document.createElement("canvas"); c.width = c.height = size; const x = c.getContext("2d");
      if (opts.bg !== "transparent") { x.fillStyle = opts.color; x.fillRect(0, 0, size, size); }
      if (opts.round) { x.globalCompositeOperation = "destination-in"; }
      const inset = size * (opts.maskable ? 0.2 : +opts.pad / 100), s = size - inset * 2;
      x.globalCompositeOperation = "source-over";
      const k = Math.min(s / img.width, s / img.height);
      x.imageSmoothingQuality = "high";
      x.drawImage(img, (size - img.width * k) / 2, (size - img.height * k) / 2, img.width * k, img.height * k);
      return c;
    };
    const opts = () => ({ bg: $("#bgmode").value, color: $("#color").value, pad: $("#pad").value });
    const preview = () => {
      const host = $("#prev"); host.textContent = "";
      if (!img) { DV.status("Choose a square image, ideally 1024 \u00d7 1024 PNG or SVG."); return; }
      const picked = Object.keys(SETS).filter((k) => $("#s-" + k).checked);
      picked.forEach((k) => SETS[k].forEach(([name, size, label]) => { const c = render(Math.min(size, 128), { ...opts(), maskable: /maskable/.test(name) }); c.style.cssText = `width:${Math.min(size, 96)}px;height:${Math.min(size, 96)}px;border-radius:${k === "ios" ? "22%" : /maskable/.test(name) ? "50%" : "8px"};border:1px solid var(--line)`; host.append(el("div", { class: "dv-card", style: "text-align:center" }, c, el("span", { text: `${label} \u00b7 ${size}px` }))); }));
      DV.status(`${picked.reduce((a, k) => a + SETS[k].length, 0)} icons${img.width !== img.height ? ". Your image isn't square, so it is centered with space around it." : img.width < 512 ? ". Your image is small; large sizes may look soft." : ""}`, img.width < 512 ? "" : "good");
    };
    $("#file").onchange = (e) => { const f = e.target.files[0]; if (!f) return; const i = new Image(); i.onload = () => { img = i; preview(); }; i.src = URL.createObjectURL(f); };
    $("#app").addEventListener("change", (e) => { if (e.target.id !== "file") preview(); }); $("#app").addEventListener("input", DV.debounce(preview, 150));
    $("#zip").onclick = async () => {
      if (!img) return DV.status("Choose an image first.", "bad");
      const files = {};
      const toBytes = (c) => new Promise((res) => c.toBlob(async (b) => res(new Uint8Array(await b.arrayBuffer())), "image/png"));
      for (const k of Object.keys(SETS).filter((k) => $("#s-" + k).checked)) for (const [name, size] of SETS[k]) files[`${k}/${name}`] = await toBytes(render(size, { ...opts(), bg: k === "ios" && opts().bg === "transparent" ? "color" : opts().bg, maskable: /maskable/.test(name) }));
      if ($("#s-pwa").checked) files["pwa/manifest-icons.json"] = new TextEncoder().encode(JSON.stringify({ icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png" }, { src: "/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }] }, null, 2));
      if ($("#s-ios").checked) files["ios/README.txt"] = new TextEncoder().encode("Drag the 1024 px icon into Xcode's AppIcon (single size) or use the individual sizes for older projects. iOS icons must not be transparent.");
      DV.download(new Blob([fflate.zipSync(files, { level: 0 })], { type: "application/zip" }), "app-icons.zip");
    };
    preview();
  }

  if (tool === "sprite") {
    let imgs = [];
    const pack = () => {
      const c = $("#cv"), x = c.getContext("2d"), gap = +$("#gap").value || 0, mode = $("#layout").value, cls = $("#cls").value.trim() || "icon";
      if (!imgs.length) { c.width = c.height = 1; $("#css").value = ""; $("#json").value = ""; DV.status("Add PNG, SVG, JPG or WebP images."); return; }
      let pos = [], W = 0, H = 0;
      if (mode === "row") { let cx = 0; imgs.forEach((im) => { pos.push([cx, 0]); cx += im.w + gap; H = Math.max(H, im.h); }); W = cx - gap; }
      else if (mode === "column") { let cy = 0; imgs.forEach((im) => { pos.push([0, cy]); cy += im.h + gap; W = Math.max(W, im.w); }); H = cy - gap; }
      else { const cols = Math.ceil(Math.sqrt(imgs.length)), cw = Math.max(...imgs.map((i) => i.w)), ch = Math.max(...imgs.map((i) => i.h)); imgs.forEach((im, i) => pos.push([(i % cols) * (cw + gap), Math.floor(i / cols) * (ch + gap)])); W = cols * (cw + gap) - gap; H = Math.ceil(imgs.length / cols) * (ch + gap) - gap; }
      c.width = W; c.height = H; x.clearRect(0, 0, W, H);
      imgs.forEach((im, i) => x.drawImage(im.el, pos[i][0], pos[i][1], im.w, im.h));
      c.style.maxWidth = "100%";
      const file = ($("#name").value.trim() || "sprite") + ".png";
      $("#css").value = `.${cls} {\n  display: inline-block;\n  background-image: url("${file}");\n  background-repeat: no-repeat;\n}\n` + imgs.map((im, i) => `.${cls}-${im.name} { width: ${im.w}px; height: ${im.h}px; background-position: ${-pos[i][0]}px ${-pos[i][1]}px; }`).join("\n");
      $("#json").value = JSON.stringify({ image: file, size: { w: W, h: H }, frames: Object.fromEntries(imgs.map((im, i) => [im.name, { x: pos[i][0], y: pos[i][1], w: im.w, h: im.h }])) }, null, 2);
      DV.status(`${imgs.length} images packed into ${W} \u00d7 ${H}`, "good");
    };
    const add = async (files) => {
      for (const f of files) {
        if (!/^image\//.test(f.type)) continue;
        const i = new Image(); i.src = URL.createObjectURL(f); await i.decode().catch(() => {});
        const name = f.name.replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "img";
        const s = +$("#size").value;
        const w = s ? s : i.naturalWidth || 64, h = s ? Math.round((i.naturalHeight / i.naturalWidth) * s) || s : i.naturalHeight || 64;
        imgs.push({ el: i, w, h, name: imgs.some((x) => x.name === name) ? name + "-" + imgs.length : name });
      }
      imgs.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
      pack();
    };
    $("#files").onchange = (e) => add(e.target.files);
    const dz = $("#drop"); dz.addEventListener("dragover", (e) => { e.preventDefault(); dz.classList.add("dragging"); }); dz.addEventListener("dragleave", () => dz.classList.remove("dragging")); dz.addEventListener("drop", (e) => { e.preventDefault(); dz.classList.remove("dragging"); add(e.dataTransfer.files); });
    $("#app").addEventListener("change", (e) => { if (e.target.id === "size") { const s = +$("#size").value; imgs.forEach((im) => { im.w = s || im.el.naturalWidth; im.h = s ? Math.round((im.el.naturalHeight / im.el.naturalWidth) * s) : im.el.naturalHeight; }); } if (e.target.id !== "files") pack(); });
    $("#app").addEventListener("input", DV.debounce(pack, 150));
    $("#clear").onclick = () => { imgs = []; pack(); };
    $("#dl").onclick = () => imgs.length && save($("#cv"), ($("#name").value.trim() || "sprite") + ".png");
    $("#copycss").onclick = () => DV.copy($("#css").value, $("#copycss"));
    $("#copyjson").onclick = () => DV.copy($("#json").value, $("#copyjson"));
    // demo icons so the page isn't empty
    const demo = ["#bd1f29", "#1d6b3a", "#7a5200", "#1a1a1a"].map((col, i) => { const c = document.createElement("canvas"); c.width = c.height = 48; const g = c.getContext("2d"); g.fillStyle = col; g.beginPath(); [() => g.arc(24, 24, 20, 0, 7), () => g.roundRect(6, 6, 36, 36, 8), () => { g.moveTo(24, 4); g.lineTo(44, 42); g.lineTo(4, 42); }, () => { g.moveTo(24, 4); g.lineTo(44, 24); g.lineTo(24, 44); g.lineTo(4, 24); }][i](); g.fill(); return { el: c, w: 48, h: 48, name: ["circle", "square", "triangle", "diamond"][i] }; });
    imgs = demo; pack();
  }
})();
