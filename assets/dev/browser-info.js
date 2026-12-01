/* What this browser and device report about themselves. Nothing is sent anywhere. */
(() => {
  const { $, el } = DV;
  const n = navigator, mm = (q) => matchMedia(q).matches;
  function gpu() { try { const c = document.createElement("canvas"); const g = c.getContext("webgl2") || c.getContext("webgl"); if (!g) return ["None", ""]; const d = g.getExtension("WEBGL_debug_renderer_info"); return [g instanceof (window.WebGL2RenderingContext || Object) ? "WebGL 2" : "WebGL 1", d ? g.getParameter(d.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER)]; } catch (e) { return ["Unknown", ""]; } }
  function collect() {
    const [gl, renderer] = gpu();
    const tz = Intl.DateTimeFormat().resolvedOptions();
    const conn = n.connection || {};
    const sections = {
      Browser: [["User agent", n.userAgent], ["Language", n.language], ["Languages", (n.languages || []).join(", ")], ["Cookies enabled", n.cookieEnabled ? "Yes" : "No"], ["Do Not Track", n.doNotTrack === "1" ? "On" : "Off"], ["Global Privacy Control", n.globalPrivacyControl ? "On" : "Off"], ["Online", n.onLine ? "Yes" : "No"], ["PDF viewer built in", n.pdfViewerEnabled ? "Yes" : "No"], ["Referrer", document.referrer || "(none)"]],
      Screen: [["Screen size", `${screen.width} \u00D7 ${screen.height}`], ["Available screen", `${screen.availWidth} \u00D7 ${screen.availHeight}`], ["Window (viewport)", `${innerWidth} \u00D7 ${innerHeight}`], ["Device pixel ratio", String(devicePixelRatio)], ["Real pixels", `${Math.round(screen.width * devicePixelRatio)} \u00D7 ${Math.round(screen.height * devicePixelRatio)}`], ["Color depth", screen.colorDepth + "-bit"], ["Orientation", screen.orientation ? screen.orientation.type : "Unknown"], ["Wide color (P3)", mm("(color-gamut: p3)") ? "Yes" : "No"], ["HDR", mm("(dynamic-range: high)") ? "Yes" : "No"]],
      Preferences: [["Color scheme", mm("(prefers-color-scheme: dark)") ? "Dark" : "Light"], ["Reduced motion", mm("(prefers-reduced-motion: reduce)") ? "Yes" : "No"], ["More contrast", mm("(prefers-contrast: more)") ? "Yes" : "No"], ["Forced colors", mm("(forced-colors: active)") ? "Yes" : "No"], ["Pointer", mm("(pointer: coarse)") ? "Touch (coarse)" : mm("(pointer: fine)") ? "Mouse (fine)" : "None"], ["Hover", mm("(hover: hover)") ? "Yes" : "No"], ["Touch points", String(n.maxTouchPoints || 0)]],
      "Time and place": [["Time zone", tz.timeZone], ["UTC offset", (() => { const o = -new Date().getTimezoneOffset(); return `UTC${o >= 0 ? "+" : "\u2212"}${String(Math.floor(Math.abs(o) / 60)).padStart(2, "0")}:${String(Math.abs(o) % 60).padStart(2, "0")}`; })()], ["Locale", tz.locale], ["Calendar", tz.calendar], ["Number format", (1234567.89).toLocaleString()], ["Date format", new Date(2026, 11, 31).toLocaleDateString()]],
      Hardware: [["CPU threads", String(n.hardwareConcurrency || "Unknown")], ["Memory (approx.)", n.deviceMemory ? n.deviceMemory + " GB or more" : "Not shared by this browser"], ["Graphics", gl], ["GPU", renderer || "Hidden by the browser"], ["Network type", conn.effectiveType ? conn.effectiveType.toUpperCase() + (conn.downlink ? `, about ${conn.downlink} Mbps` : "") : "Not shared"], ["Data saver", conn.saveData ? "On" : "Off"]],
    };
    const F = [["WebAssembly", typeof WebAssembly === "object"], ["WebGPU", "gpu" in n], ["Service workers", "serviceWorker" in n], ["Web workers", typeof Worker === "function"], ["SharedArrayBuffer", typeof SharedArrayBuffer === "function" && self.crossOriginIsolated], ["WebRTC", typeof RTCPeerConnection === "function"], ["WebSockets", typeof WebSocket === "function"], ["WebTransport", typeof WebTransport === "function"], ["IndexedDB", "indexedDB" in self], ["Local storage", (() => { try { localStorage.setItem("_t", "1"); localStorage.removeItem("_t"); return true; } catch (e) { return false; } })()], ["Clipboard", !!n.clipboard], ["Web Share", "share" in n], ["Notifications", "Notification" in self], ["Push", "PushManager" in self], ["Geolocation", "geolocation" in n], ["Camera and mic", !!(n.mediaDevices && n.mediaDevices.getUserMedia)], ["Screen capture", !!(n.mediaDevices && n.mediaDevices.getDisplayMedia)], ["Web Bluetooth", "bluetooth" in n], ["WebUSB", "usb" in n], ["Web Serial", "serial" in n], ["WebHID", "hid" in n], ["Web MIDI", "requestMIDIAccess" in n], ["Gamepads", "getGamepads" in n], ["Vibration", "vibrate" in n], ["Wake Lock", "wakeLock" in n], ["File System Access", "showOpenFilePicker" in self], ["Payment Request", "PaymentRequest" in self], ["Passkeys (WebAuthn)", "PublicKeyCredential" in self], ["Speech synthesis", "speechSynthesis" in self], ["Speech recognition", "SpeechRecognition" in self || "webkitSpeechRecognition" in self], ["View transitions", "startViewTransition" in document], ["Popover", HTMLElement.prototype.hasOwnProperty("popover")], ["CSS container queries", CSS.supports("container-type: inline-size")], ["CSS :has()", CSS.supports("selector(:has(a))")], ["CSS nesting", CSS.supports("selector(&)")], ["AVIF images", null], ["WebP images", null]];
    return { sections, F };
  }
  function draw() {
    const { sections, F } = collect();
    const host = $("#info"); host.textContent = "";
    for (const [name, rows] of Object.entries(sections)) {
      host.append(el("h3", { text: name, style: "margin:18px 0 8px" }));
      host.append(el("div", { class: "dv-cards", style: "margin-top:0" }, rows.map(([k, v]) => el("div", { class: "dv-card" }, el("span", { text: k }), el("b", { text: v || "\u2014" })))));
    }
    host.append(el("h3", { text: "Supported features", style: "margin:18px 0 8px" }));
    const ul = el("div", { class: "dv-row" });
    F.forEach(([k, v]) => { const t = el("span", { class: "dv-tag " + (v ? "c2" : v === false ? "c4" : ""), text: (v ? "\u2713 " : v === false ? "\u2717 " : "\u2026 ") + k, "data-f": k }); ul.append(t); });
    host.append(ul);
    // image format checks are async
    [["AVIF images", "data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADybWV0YQAAAAAAAAAoaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAGxpYmF2aWYAAAAADnBpdG0AAAAAAAEAAAAeaWxvYwAAAABEAAABAAEAAAABAAABGgAAAB0AAAAoaWluZgAAAAAAAQAAABppbmZlAgAAAAABAABhdjAxQ29sb3IAAAAAamlwcnAAAABLaXBjbwAAABRpc3BlAAAAAAAAAAIAAAACAAAAEHBpeGkAAAAAAwgICAAAAAxhdjFDgQ0MAAAAABNjb2xybmNseAACAAIAAYAAAAAXaXBtYQAAAAAAAAABAAEEAQKDBAAAACVtZGF0EgAKCBgANogQEAwgMg8f8D///8WfhwB8+ErK42A="], ["WebP images", "data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA"]].forEach(([k, src]) => { const img = new Image(); const set = (ok) => { const t = host.querySelector(`[data-f="${k}"]`); if (t) { t.className = "dv-tag " + (ok ? "c2" : "c4"); t.textContent = (ok ? "\u2713 " : "\u2717 ") + k; } }; img.onload = () => set(img.width > 0); img.onerror = () => set(false); img.src = src; });
  }
  function asText() {
    const { sections, F } = collect();
    return Object.entries(sections).map(([n, rows]) => `## ${n}\n` + rows.map(([k, v]) => `- ${k}: ${v}`).join("\n")).join("\n\n") + "\n\n## Features\n" + [...document.querySelectorAll("[data-f]")].map((t) => "- " + t.textContent).join("\n");
  }
  $("#copy").onclick = () => DV.copy(asText(), $("#copy"));
  $("#dl").onclick = () => DV.download(asText(), "browser-info.md");
  addEventListener("resize", DV.debounce(draw, 300));
  draw();
})();
