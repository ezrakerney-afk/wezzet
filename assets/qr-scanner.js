/* Wezzet QR scanner: read QR codes with your camera or from a picture, using jsQR in your browser.
   Wi-Fi, contact, event, email, phone and map codes are shown in plain words. Nothing is uploaded.
   Each mode is [name, slug, group, description]. */
(() => {
  const MODES = [
 ['Scan a QR code with your camera','qr-camera','Scan','Point your phone or laptop camera at a QR code. It reads the code as soon as it is in view.'],
 ['Read QR codes from a picture','qr-image','Scan','Open a photo or screenshot, drop it here or paste it with Ctrl V. It finds every QR code in the picture.'],
  ];
  const $ = (id) => document.getElementById(id);
  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const msg = $("msg"), video = $("qs-video"), over = $("qs-over"), results = $("qs-results");
  const say = (t) => { msg.textContent = t; msg.hidden = !t; };
  let mode = 0, stream = null, raf = 0, paused = false, seen = new Map(), work = document.createElement("canvas");
  const wctx = work.getContext("2d", { willReadFrequently: true });

  // ---------- Understanding what a code holds
  const unesc = (s) => s.replace(/\\([\\;,:"])/g, "$1");
  function fields(s, sep = ";") { const out = {}; let k = "", v = "", inKey = true; for (let i = 0; i < s.length; i++) { const c = s[i]; if (c === "\\" && i + 1 < s.length) { (inKey ? (k += s[++i]) : (v += s[++i])); continue; } if (inKey && c === ":") { inKey = false; continue; } if (c === sep) { if (k) out[k.toUpperCase()] = (out[k.toUpperCase()] ? out[k.toUpperCase()] + ", " : "") + v; k = v = ""; inKey = true; continue; } inKey ? (k += c) : (v += c); } if (k) out[k.toUpperCase()] = v; return out; }
  function vcard(s) {
    const o = {}; s.replace(/\r?\n[ \t]/g, "").split(/\r?\n/).forEach((l) => { const m = l.match(/^([A-Za-z-]+)(?:;[^:]*)?:(.*)$/); if (!m) return; const k = m[1].toUpperCase(), v = unesc(m[2]).replace(/\\n/gi, " "); if (k === "N" && !o.FN) o.FN = v.split(";").reverse().filter(Boolean).join(" "); else o[k] = o[k] ? o[k] + ", " + v : v; }); return o;
  }
  const icsDate = (v) => { const m = (v || "").match(/(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2}))?/); return m ? `${m[1]}-${m[2]}-${m[3]}${m[4] ? ` ${m[4]}:${m[5]}` : ""}${/Z$/.test(v) ? " UTC" : ""}` : v; };
  function understand(t) {
    const s = t.trim(), low = s.toLowerCase();
    if (/^https?:\/\//i.test(s)) { let host = ""; try { host = new URL(s).hostname; } catch (e) {} return { kind: "Web link", rows: [["Address", s], ["Website", host]], link: host ? s : null, note: "Check the address before you open it. QR codes on posters and parking meters are sometimes swapped for fake ones." }; }
    if (low.startsWith("wifi:")) { const f = fields(s.slice(5)); const sec = { WPA: "WPA or WPA2", WPA2: "WPA2", WPA3: "WPA3", WEP: "WEP", nopass: "Open (no password)", "": "Open (no password)" }[f.T ?? ""] || f.T; return { kind: "Wi-Fi network", rows: [["Network name", f.S || ""], ["Password", f.P || "(none)"], ["Security", sec], ...(f.H === "true" ? [["Hidden network", "Yes"]] : [])], copy: f.P }; }
    if (/^begin:vcard/i.test(s)) { const v = vcard(s); return { kind: "Contact card", rows: [["Name", v.FN], ["Phone", v.TEL], ["Email", v.EMAIL], ["Company", v.ORG], ["Job title", v.TITLE], ["Address", (v.ADR || "").replace(/;+/g, " ").trim()], ["Website", v.URL], ["Note", v.NOTE]].filter((r) => r[1]), save: { data: s, name: (v.FN || "contact").replace(/[^\w -]+/g, "") + ".vcf", type: "text/vcard", label: "Save contact (.vcf)" } }; }
    if (low.startsWith("mecard:")) { const f = fields(s.slice(7)); const name = (f.N || "").split(",").reverse().join(" ").trim(); const vcf = `BEGIN:VCARD\nVERSION:3.0\nFN:${name}\n${f.TEL ? `TEL:${f.TEL}\n` : ""}${f.EMAIL ? `EMAIL:${f.EMAIL}\n` : ""}${f.URL ? `URL:${f.URL}\n` : ""}${f.ADR ? `ADR:;;${f.ADR}\n` : ""}END:VCARD`; return { kind: "Contact card", rows: [["Name", name], ["Phone", f.TEL], ["Email", f.EMAIL], ["Website", f.URL], ["Address", f.ADR], ["Note", f.NOTE]].filter((r) => r[1]), save: { data: vcf, name: (name || "contact").replace(/[^\w -]+/g, "") + ".vcf", type: "text/vcard", label: "Save contact (.vcf)" } }; }
    if (/begin:vevent/i.test(s)) { const v = vcard(s); const ics = /begin:vcalendar/i.test(s) ? s : `BEGIN:VCALENDAR\nVERSION:2.0\n${s}\nEND:VCALENDAR`; return { kind: "Calendar event", rows: [["Event", v.SUMMARY], ["Starts", icsDate(v.DTSTART)], ["Ends", icsDate(v.DTEND)], ["Place", v.LOCATION], ["Details", v.DESCRIPTION]].filter((r) => r[1]), save: { data: ics, name: "event.ics", type: "text/calendar", label: "Add to calendar (.ics)" } }; }
    if (low.startsWith("mailto:") || low.startsWith("matmsg:")) { if (low.startsWith("matmsg:")) { const f = fields(s.slice(7)); return { kind: "Email", rows: [["To", f.TO], ["Subject", f.SUB], ["Message", f.BODY]].filter((r) => r[1]), link: `mailto:${f.TO || ""}?subject=${encodeURIComponent(f.SUB || "")}&body=${encodeURIComponent(f.BODY || "")}`, linkText: "Write this email" }; } const u = new URL(s), q = u.searchParams; return { kind: "Email", rows: [["To", decodeURIComponent(u.pathname)], ["Subject", q.get("subject")], ["Message", q.get("body")]].filter((r) => r[1]), link: s, linkText: "Write this email" }; }
    if (low.startsWith("tel:")) return { kind: "Phone number", rows: [["Number", s.slice(4)]], link: s, linkText: "Call", copy: s.slice(4) };
    if (/^(smsto|sms|mmsto):/i.test(s)) { const [, num = "", body = ""] = s.match(/^[a-z]+:([^:?]*)(?:[:?](?:body=)?(.*))?$/i) || []; return { kind: "Text message", rows: [["To", num], ["Message", decodeURIComponent(body)]].filter((r) => r[1]), link: `sms:${num}${body ? `?body=${encodeURIComponent(decodeURIComponent(body))}` : ""}`, linkText: "Send this text" }; }
    if (low.startsWith("geo:")) { const [lat, lon] = s.slice(4).split(/[,?;]/).map(Number); if (isFinite(lat) && isFinite(lon)) return { kind: "Map location", rows: [["Latitude", lat], ["Longitude", lon]], link: `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=16/${lat}/${lon}`, linkText: "Show on a map" }; }
    if (low.startsWith("otpauth://")) { try { const u = new URL(s), label = decodeURIComponent(u.pathname.slice(1)); return { kind: "Two-factor sign-in code setup", rows: [["Account", label], ["Issuer", u.searchParams.get("issuer") || label.split(":")[0]], ["Type", u.hostname.toUpperCase()], ["Secret", "Hidden. Scan this code with your authenticator app instead."]], note: "This QR code holds the secret for a sign-in code. Don't share a picture of it." }; } catch (e) {} }
    if (/^(bitcoin|ethereum|litecoin|monero|solana):/i.test(s)) return { kind: "Crypto payment request", rows: [["Content", s]], note: "Check every character of the address before paying. Wezzet never opens wallets or sends payments." };
    if (/^upi:\/\/pay/i.test(s)) { const q = new URL(s).searchParams; return { kind: "UPI payment request", rows: [["Pay to", q.get("pn") || q.get("pa")], ["UPI ID", q.get("pa")], ["Amount", q.get("am")], ["Note", q.get("tn")]].filter((r) => r[1]), note: "Check the UPI ID before paying from your banking app." }; }
    if (/^[\w.+-]+@[\w-]+\.[\w.-]+$/.test(s)) return { kind: "Email address", rows: [["Email", s]], link: `mailto:${s}`, linkText: "Write an email" };
    if (/^(www\.)?[\w-]+(\.[\w-]+)+(\/\S*)?$/i.test(s) && !/^\d+(\.\d+)+$/.test(s)) return { kind: "Web link", rows: [["Address", s]], link: "https://" + s, note: "Check the address before you open it." };
    if (/^\d{8,14}$/.test(s)) return { kind: "Number", rows: [["Number", s]], note: "This may be a product barcode number (GTIN)." };
    return { kind: "Text", rows: [["Text", s]] };
  }

  // ---------- Showing a result
  function show(text, source) {
    const key = text; if (seen.has(key)) { const card = seen.get(key); card.classList.remove("qs-flash"); void card.offsetWidth; card.classList.add("qs-flash"); return false; }
    const u = understand(text);
    const dl = el("dl", { className: "qs-rows" }, ...u.rows.map(([k, v]) => el("div", {}, el("dt", { textContent: k }), el("dd", { textContent: String(v ?? "") }))));
    const acts = el("div", { className: "fx-actions" });
    const copyBtn = (label, value) => el("button", { type: "button", className: "btn btn-quiet", textContent: label, onclick: async (e) => { try { await navigator.clipboard.writeText(value); e.target.textContent = "Copied"; setTimeout(() => (e.target.textContent = label), 1400); } catch (er) { say("Your browser blocked copying. Select the text and copy it yourself."); } } });
    if (u.link) acts.append(el("a", { className: "btn", href: u.link, target: "_blank", rel: "noopener noreferrer nofollow", textContent: u.linkText || "Open link" }));
    if (u.save) { const href = URL.createObjectURL(new Blob([u.save.data], { type: u.save.type })); acts.append(el("a", { className: "btn" + (u.link ? " btn-quiet" : ""), href, download: u.save.name, textContent: u.save.label })); }
    if (u.copy) acts.append(copyBtn(u.kind === "Wi-Fi network" ? "Copy password" : "Copy", u.copy));
    acts.append(copyBtn("Copy all text", text));
    const raw = el("details", { className: "qs-raw" }, el("summary", { textContent: "Raw text" }), el("pre", { className: "pt-info", textContent: text }));
    const card = el("article", { className: "qs-card qs-flash" }, el("p", { className: "qs-kind" }, el("strong", { textContent: u.kind }), el("span", { textContent: ` · ${source} · ${new Date().toLocaleTimeString()}` })), dl, ...(u.note ? [el("p", { className: "qs-note", textContent: u.note })] : []), acts, raw);
    seen.set(key, card); results.prepend(card); $("qs-none").hidden = true; $("qs-clear").hidden = false;
    return true;
  }

  // ---------- Finding codes in pixels
  function scanPixels(g, w, h, invert, max = 1) {
    const found = [];
    for (let k = 0; k < max; k++) {
      const d = g.getImageData(0, 0, w, h), r = window.jsQR(d.data, w, h, { inversionAttempts: invert });
      if (!r || !r.data) break; found.push(r);
      if (max === 1) break;
      const L = r.location, pts = [L.topLeftCorner, L.topRightCorner, L.bottomRightCorner, L.bottomLeftCorner];
      g.fillStyle = "#fff"; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.lineWidth = Math.max(8, w / 60); g.strokeStyle = "#fff"; g.fill(); g.stroke();
    }
    return found;
  }
  // Find dark, roughly square regions (each QR code is one) so pictures with several codes can be read one by one.
  function regions(g, w, h) {
    const cs = Math.max(2, Math.round(Math.max(w, h) / 320)), gw = Math.ceil(w / cs), gh = Math.ceil(h / cs), d = g.getImageData(0, 0, w, h).data, dark = new Uint8Array(gw * gh);
    let sum = 0; for (let i = 0; i < d.length; i += 16) sum += d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; const cut = Math.min(150, (sum / (d.length / 16)) * .6);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 4; if (d[o] * .3 + d[o + 1] * .59 + d[o + 2] * .11 < cut) dark[((y / cs) | 0) * gw + ((x / cs) | 0)] = 1; }
    const dil = new Uint8Array(gw * gh);
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) if (dark[y * gw + x]) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < gw && Y < gh) dil[Y * gw + X] = 1; }
    const seen = new Uint8Array(gw * gh), out = [], st = [];
    for (let i = 0; i < gw * gh; i++) {
      if (!dil[i] || seen[i]) continue;
      let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, n = 0; st.push(i); seen[i] = 1;
      while (st.length) { const j = st.pop(), x = j % gw, y = (j / gw) | 0; n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        if (x > 0 && dil[j - 1] && !seen[j - 1]) { seen[j - 1] = 1; st.push(j - 1); } if (x < gw - 1 && dil[j + 1] && !seen[j + 1]) { seen[j + 1] = 1; st.push(j + 1); }
        if (y > 0 && dil[j - gw] && !seen[j - gw]) { seen[j - gw] = 1; st.push(j - gw); } if (y < gh - 1 && dil[j + gw] && !seen[j + gw]) { seen[j + gw] = 1; st.push(j + gw); } }
      const bw = (x1 - x0 + 1) * cs, bh = (y1 - y0 + 1) * cs;
      if (bw >= 21 && bh >= 21 && bw / bh < 2.2 && bh / bw < 2.2 && n * cs * cs > bw * bh * .25 && bw * bh < w * h * .97) out.push([x0 * cs, y0 * cs, bw, bh]);
    }
    return out.sort((a, b) => b[2] * b[3] - a[2] * a[3]).slice(0, 40);
  }
  const corners = (L) => [L.topLeftCorner, L.topRightCorner, L.bottomRightCorner, L.bottomLeftCorner];
  async function scanImage(file, label) {
    say("");
    let bmp; try { bmp = await createImageBitmap(file); } catch (e) { return say(`${file.name || "That file"} couldn't be opened as a picture.`); }
    const prev = $("qs-preview"), pg = prev.getContext("2d"), all = new Map();
    const pk = Math.min(1, 900 / Math.max(bmp.width, bmp.height)); prev.width = Math.round(bmp.width * pk); prev.height = Math.round(bmp.height * pk); pg.drawImage(bmp, 0, 0, prev.width, prev.height); prev.hidden = false;
    $("qs-count").textContent = "Looking for QR codes…";
    const add = (r, k, ox = 0, oy = 0, sc = 1) => { if (!all.has(r.data)) all.set(r.data, corners(r.location).map((p) => ({ x: (p.x / sc + ox) / k, y: (p.y / sc + oy) / k }))); };
    for (const side of [1600, 1000, 640, 2400]) {
      const k = Math.min(1, side / Math.max(bmp.width, bmp.height)); work.width = Math.round(bmp.width * k); work.height = Math.round(bmp.height * k);
      wctx.fillStyle = "#fff"; wctx.fillRect(0, 0, work.width, work.height); wctx.drawImage(bmp, 0, 0, work.width, work.height);
      for (const r of scanPixels(wctx, work.width, work.height, "attemptBoth", 10)) add(r, k);
      if (all.size && side >= 1000) break;
    }
    // Then look at each code-shaped region on its own, which finds codes that sit next to each other.
    const k = Math.min(1, 1400 / Math.max(bmp.width, bmp.height)); work.width = Math.round(bmp.width * k); work.height = Math.round(bmp.height * k);
    wctx.fillStyle = "#fff"; wctx.fillRect(0, 0, work.width, work.height); wctx.drawImage(bmp, 0, 0, work.width, work.height);
    const crop = document.createElement("canvas"), cg = crop.getContext("2d", { willReadFrequently: true });
    for (const [x, y, w, h] of regions(wctx, work.width, work.height)) {
      const m = Math.max(w, h) * .12, X = Math.max(0, x - m), Y = Math.max(0, y - m), W = Math.min(work.width, x + w + m) - X, H = Math.min(work.height, y + h + m) - Y, sc = Math.max(1, 360 / Math.max(W, H));
      crop.width = Math.round(W * sc); crop.height = Math.round(H * sc); cg.fillStyle = "#fff"; cg.fillRect(0, 0, crop.width, crop.height); cg.imageSmoothingEnabled = sc < 1.5; cg.drawImage(work, X, Y, W, H, 0, 0, crop.width, crop.height);
      const r = window.jsQR(cg.getImageData(0, 0, crop.width, crop.height).data, crop.width, crop.height, { inversionAttempts: "attemptBoth" });
      if (r?.data) add(r, k, X, Y, sc);
      await new Promise((res) => setTimeout(res, 0));
    }
    pg.lineWidth = 4; pg.strokeStyle = "#cb2a35";
    for (const pts of all.values()) { pg.beginPath(); pts.forEach((p, i) => (i ? pg.lineTo(p.x * pk, p.y * pk) : pg.moveTo(p.x * pk, p.y * pk))); pg.closePath(); pg.stroke(); }
    $("qs-count").textContent = all.size > 1 ? `${all.size} QR codes found in this picture.` : "";
    if (!all.size) return say("No QR code found. Try a sharper or closer picture, with the whole code in view and not cut off.");
    [...all.keys()].reverse().forEach((t) => show(t, label || file.name || "Pasted picture"));
  }

  // ---------- Camera
  async function startCamera(deviceId) {
    say(""); stopCamera();
    if (!navigator.mediaDevices?.getUserMedia) return say("This browser can't use the camera here. Try Chrome, Edge, Safari or Firefox, on a page opened with https.");
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: deviceId ? { deviceId: { exact: deviceId } } : { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    } catch (e) { return say(e.name === "NotAllowedError" ? "Camera access was blocked. Allow the camera for wezzet.com in your browser's site settings, then try again." : e.name === "NotFoundError" ? "No camera was found on this device. Use Read QR codes from a picture instead." : `The camera couldn't start: ${e.message}`); }
    video.srcObject = stream; await video.play().catch(() => {});
    $("qs-cam").hidden = false; $("qs-start").textContent = "Stop camera"; paused = false; $("qs-state").textContent = "Looking for a QR code…";
    const cams = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput"), sel = $("qs-cams");
    const curId = stream.getVideoTracks()[0]?.getSettings().deviceId;
    sel.replaceChildren(...cams.map((c, i) => new Option(c.label || `Camera ${i + 1}`, c.deviceId))); sel.value = curId || ""; sel.parentElement.hidden = cams.length < 2;
    const track = stream.getVideoTracks()[0], caps = track?.getCapabilities?.() || {};
    $("qs-torch").hidden = !caps.torch; $("qs-torch").setAttribute("aria-pressed", "false");
    loop();
  }
  function stopCamera() { cancelAnimationFrame(raf); stream?.getTracks().forEach((t) => t.stop()); stream = null; $("qs-cam").hidden = true; $("qs-start").textContent = "Start camera"; $("qs-again").hidden = true; $("qs-state").textContent = "Press Start camera and allow the camera when your browser asks."; }
  let last = 0;
  function loop(now = 0) {
    raf = requestAnimationFrame(loop);
    if (paused || video.readyState < 2 || now - last < 90) return; last = now;
    const vw = video.videoWidth, vh = video.videoHeight; if (!vw) return;
    const k = Math.min(1, 720 / Math.max(vw, vh)); work.width = Math.round(vw * k); work.height = Math.round(vh * k);
    wctx.drawImage(video, 0, 0, work.width, work.height);
    const [r] = scanPixels(wctx, work.width, work.height, "dontInvert");
    over.width = over.clientWidth * (devicePixelRatio || 1); over.height = over.clientHeight * (devicePixelRatio || 1);
    const og = over.getContext("2d"); og.clearRect(0, 0, over.width, over.height);
    if (!r) return;
    const s = Math.max(over.width / work.width, over.height / work.height), ox = (over.width - work.width * s) / 2, oy = (over.height - work.height * s) / 2, L = r.location;
    og.lineWidth = 6; og.strokeStyle = "#22c55e"; og.beginPath(); [L.topLeftCorner, L.topRightCorner, L.bottomRightCorner, L.bottomLeftCorner].forEach((p, i) => (i ? og.lineTo(ox + p.x * s, oy + p.y * s) : og.moveTo(ox + p.x * s, oy + p.y * s))); og.closePath(); og.stroke();
    const fresh = show(r.data, "Camera");
    if (fresh) { if ($("qs-beep").checked) beep(); navigator.vibrate?.(60); if (!$("qs-keep").checked) { paused = true; $("qs-state").textContent = "Found it. Press Scan again for the next code."; $("qs-again").hidden = false; } }
  }
  let ac = null;
  function beep() { try { ac = ac || new AudioContext(); const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 1320; g.gain.setValueAtTime(0.12, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.15); o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.16); } catch (e) {} }

  // ---------- Controls
  $("qs-start").addEventListener("click", () => (stream ? stopCamera() : startCamera()));
  $("qs-cams").addEventListener("change", (e) => startCamera(e.target.value));
  $("qs-again").addEventListener("click", () => { paused = false; $("qs-again").hidden = true; $("qs-state").textContent = "Looking for a QR code…"; });
  $("qs-torch").addEventListener("click", async (e) => { const t = stream?.getVideoTracks()[0]; const on = e.currentTarget.getAttribute("aria-pressed") !== "true"; try { await t.applyConstraints({ advanced: [{ torch: on }] }); e.currentTarget.setAttribute("aria-pressed", String(on)); } catch (er) { say("This camera's light can't be switched on from the browser."); } });
  $("qs-clear").addEventListener("click", () => { seen.clear(); results.replaceChildren(); $("qs-none").hidden = false; $("qs-clear").hidden = true; });
  const input = $("files"), drop = $("drop");
  $("choose").addEventListener("click", () => input.click());
  input.addEventListener("change", async () => { for (const f of input.files) await scanImage(f); input.value = ""; });
  ["dragenter", "dragover"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add("dragging"); }));
  ["dragleave", "drop"].forEach((t) => drop.addEventListener(t, () => drop.classList.remove("dragging")));
  drop.addEventListener("drop", async (e) => { e.preventDefault(); if (MODES[mode][1] !== "qr-image") pick(1, true); for (const f of e.dataTransfer.files) await scanImage(f); });
  addEventListener("paste", async (e) => { const f = [...(e.clipboardData?.files || [])].find((x) => x.type.startsWith("image/")); if (!f) return; e.preventDefault(); if (MODES[mode][1] !== "qr-image") pick(1, true); await scanImage(f, "Pasted picture"); });
  $("qs-sample").addEventListener("click", async () => {
    const make = (t) => { const q = window.qrcode(0, "M"); q.addData(t); q.make(); const n = q.getModuleCount(), m = 8, c = document.createElement("canvas"); c.width = c.height = (n + 8) * m; const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.fillStyle = "#111"; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) g.fillRect((x + 4) * m, (y + 4) * m, m, m); return c; };
    const a = make("WIFI:T:WPA;S:Wezzet Guest;P:sample-pass-123;;"), b = make("https://wezzet.com/qr"), c = document.createElement("canvas"); c.width = a.width + b.width + 60; c.height = Math.max(a.height, b.height) + 40;
    const g = c.getContext("2d"); g.fillStyle = "#f3f4f6"; g.fillRect(0, 0, c.width, c.height); g.drawImage(a, 20, 20); g.drawImage(b, a.width + 40, 20);
    const blob = await new Promise((r) => c.toBlob(r, "image/png")); await scanImage(new File([blob], "sample-qr-codes.png", { type: "image/png" }), "Sample picture");
  });

  // ---------- Modes
  const list = $("qs-list"); let group = "";
  MODES.forEach(([name, , g], i) => { if (g !== group) { group = g; list.append(el("h3", { textContent: g })); } const b = el("button", { type: "button", className: "fx-chip", textContent: name, onclick: () => pick(i, true) }); b.dataset.i = i; list.append(b); });
  function pick(i, push) {
    mode = i; const [name, slug, , desc] = MODES[i];
    list.querySelectorAll(".fx-chip").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.i === i)));
    $("qs-name").textContent = name; $("qs-desc").textContent = desc;
    $("qs-camera-panel").hidden = slug !== "qr-camera"; $("qs-image-panel").hidden = slug !== "qr-image";
    if (slug !== "qr-camera") stopCamera();
    if (push) history.replaceState(null, "", location.pathname + "?t=" + slug);
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden && stream) stopCamera(); });
  const want = MODES.findIndex((m) => m[1] === new URLSearchParams(location.search).get("t"));
  pick(want >= 0 ? want : 0, false);
})();
