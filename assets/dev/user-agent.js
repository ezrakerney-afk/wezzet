/* User-agent parser. Starts with this browser's own user agent; client hints fill in what the UA string hides. */
(() => {
  const { $, el } = DV;
  const ver = (ua, re) => { const m = ua.match(re); return m ? m[1].replace(/_/g, ".") : ""; };
  function parse(ua) {
    const r = { browser: "Unknown", version: "", engine: "", os: "Unknown", osVersion: "", device: "Desktop", vendor: "", model: "", bot: "" };
    const bot = ua.match(/(googlebot|bingbot|duckduckbot|yandex(?:bot)?|baiduspider|applebot|facebookexternalhit|twitterbot|linkedinbot|slackbot|discordbot|telegrambot|whatsapp|gptbot|chatgpt-user|oai-searchbot|claudebot|claude-user|claude-searchbot|anthropic-ai|perplexitybot|ccbot|bytespider|amazonbot|ahrefsbot|semrushbot|mj12bot|petalbot|headlesschrome|lighthouse|pingdom|uptimerobot|curl|wget|python-requests|python-urllib|go-http-client|okhttp|axios|node-fetch|postmanruntime|insomnia|httpie|java\/|libwww-perl|scrapy)/i);
    if (bot) { r.bot = bot[1]; r.device = /curl|wget|python|go-http|okhttp|axios|node-fetch|postman|insomnia|httpie|java|libwww|scrapy/i.test(bot[1]) ? "Script or tool" : "Bot or crawler"; }
    // browser (order matters: many browsers include "Chrome" and "Safari")
    const B = [[/Edg(?:e|A|iOS)?\/([\d.]+)/, "Microsoft Edge"], [/OPR\/([\d.]+)|Opera\/([\d.]+)/, "Opera"], [/SamsungBrowser\/([\d.]+)/, "Samsung Internet"], [/YaBrowser\/([\d.]+)/, "Yandex Browser"], [/Vivaldi\/([\d.]+)/, "Vivaldi"], [/Brave\/([\d.]+)/, "Brave"], [/UCBrowser\/([\d.]+)/, "UC Browser"], [/DuckDuckGo\/([\d.]+)/, "DuckDuckGo"], [/FxiOS\/([\d.]+)/, "Firefox"], [/CriOS\/([\d.]+)/, "Chrome"], [/Firefox\/([\d.]+)/, "Firefox"], [/Chrome\/([\d.]+)/, "Chrome"], [/Version\/([\d.]+).*Safari/, "Safari"], [/MSIE ([\d.]+)|Trident\/.*rv:([\d.]+)/, "Internet Explorer"]];
    for (const [re, name] of B) { const m = ua.match(re); if (m) { r.browser = name; r.version = m[1] || m[2] || ""; break; } }
    if (/wv\)|; wv/.test(ua) && r.browser === "Chrome") r.browser = "Android WebView";
    if (r.bot && r.browser === "Unknown") { r.browser = r.bot; r.version = ver(ua, new RegExp(r.bot.replace(/[/\\^$*+?.()|[\]{}]/g, "\\$&") + "\\/?([\\d.]+)", "i")); }
    r.engine = /Gecko\/\d/.test(ua) && /Firefox/.test(ua) ? "Gecko" : /AppleWebKit/.test(ua) ? (/Chrome|Chromium|Edg|OPR|CriOS/.test(ua) && !/iPhone|iPad|iPod/.test(ua) ? "Blink" : "WebKit") : /Trident/.test(ua) ? "Trident" : "";
    // OS
    if (/Windows NT/.test(ua)) { r.os = "Windows"; const v = ver(ua, /Windows NT ([\d.]+)/); r.osVersion = { "10.0": "10 or 11", "6.3": "8.1", "6.2": "8", "6.1": "7", "6.0": "Vista", "5.1": "XP" }[v] || v; }
    else if (/iPhone|iPad|iPod/.test(ua)) { r.os = /iPad/.test(ua) ? "iPadOS" : "iOS"; r.osVersion = ver(ua, /OS ([\d_]+) like Mac/); r.device = /iPad/.test(ua) ? "Tablet" : "Phone"; r.vendor = "Apple"; r.model = (ua.match(/(iPhone|iPad|iPod)/) || [])[1]; }
    else if (/Android/.test(ua)) { r.os = "Android"; r.osVersion = ver(ua, /Android ([\d.]+)/); r.device = /Mobile/.test(ua) ? "Phone" : "Tablet"; const m = ua.match(/Android [\d.]+; (?:[a-z]{2}[-_][a-z]{2}; )?([^;)]+?)(?: Build|\))/i); if (m && !/^K$/.test(m[1])) r.model = m[1].trim(); if (/^SM-/.test(r.model)) r.vendor = "Samsung"; else if (/Pixel/.test(r.model)) r.vendor = "Google"; else if (/^(M2|Redmi|Mi |22|23)/.test(r.model)) r.vendor = "Xiaomi"; }
    else if (/CrOS/.test(ua)) { r.os = "ChromeOS"; }
    else if (/Mac OS X|Macintosh/.test(ua)) { r.os = "macOS"; r.osVersion = ver(ua, /Mac OS X ([\d_.]+)/); r.vendor = "Apple"; }
    else if (/Linux/.test(ua)) { r.os = /Ubuntu/.test(ua) ? "Ubuntu" : /Fedora/.test(ua) ? "Fedora" : "Linux"; }
    if (/Smart-?TV|SMART-TV|Tizen|Web0S|webOS|BRAVIA|AppleTV|CrKey|Roku/.test(ua)) r.device = "TV";
    if (/PlayStation|Xbox|Nintendo/.test(ua)) r.device = "Game console";
    if (/Quest|OculusBrowser/.test(ua)) r.device = "VR headset";
    if (r.os === "macOS" && navigator.maxTouchPoints > 1 && ua === navigator.userAgent) { r.os = "iPadOS"; r.device = "Tablet"; }
    return r;
  }
  const inp = $("#in");
  async function run() {
    const ua = inp.value.trim();
    const cards = $("#cards"); cards.textContent = "";
    if (!ua) return DV.status("");
    const r = parse(ua);
    const own = ua === navigator.userAgent;
    if (own && navigator.userAgentData && navigator.userAgentData.getHighEntropyValues) {
      try {
        const h = await navigator.userAgentData.getHighEntropyValues(["platformVersion", "model", "fullVersionList", "architecture", "bitness"]);
        const main = (h.fullVersionList || []).find((b) => !/Not.?A.?Brand|Chromium/i.test(b.brand));
        if (main) { r.version = main.version; if (/Edge/.test(main.brand)) r.browser = "Microsoft Edge"; else if (/Opera/.test(main.brand)) r.browser = "Opera"; else if (/Brave/.test(main.brand)) r.browser = "Brave"; }
        if (r.os === "Windows" && h.platformVersion) r.osVersion = parseInt(h.platformVersion) >= 13 ? "11" : "10";
        else if (h.platformVersion && r.os !== "Linux") r.osVersion = h.platformVersion;
        if (h.model) r.model = h.model;
        if (h.architecture) r.arch = h.architecture + (h.bitness ? ` (${h.bitness}-bit)` : "");
      } catch (e) {}
    }
    const add = (k, v) => v && cards.append(el("div", { class: "dv-card" }, el("span", { text: k }), el("b", { text: v })));
    add("Browser", `${r.browser}${r.version ? " " + r.version : ""}`); add("Engine", r.engine); add("Operating system", `${r.os}${r.osVersion ? " " + r.osVersion : ""}`); add("Device type", r.device); add("Device", [r.vendor, r.model].filter(Boolean).join(" ")); add("CPU", r.arch); add("Bot or tool", r.bot); add("Length", ua.length + " characters");
    DV.status(own ? "This is your browser's user agent. Paste any other one to parse it." : "Parsed from the string above.", "good");
    $("#json").value = JSON.stringify(Object.fromEntries(Object.entries({ ...r, userAgent: ua }).filter(([, v]) => v)), null, 2);
  }
  inp.addEventListener("input", DV.debounce(run, 150));
  $("#mine").onclick = () => { inp.value = navigator.userAgent; run(); };
  document.querySelectorAll("[data-ua]").forEach((b) => b.addEventListener("click", () => { inp.value = b.dataset.ua; run(); }));
  $("#copy").onclick = () => DV.copy($("#json").value, $("#copy"));
  inp.value = navigator.userAgent; run();
})();
