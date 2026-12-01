/* Unicode inspector, Unicode escape converter and whitespace visualizer (data-tool picks one). */
(() => {
  const { $, el } = DV;
  const tool = $("#app").dataset.tool;
  const hex = (n, w = 4) => n.toString(16).toUpperCase().padStart(w, "0");
  const utf8 = (s) => [...new TextEncoder().encode(s)].map((b) => hex(b, 2)).join(" ");
  const NAMES = { 0x9: "Tab", 0xA: "Line feed", 0xD: "Carriage return", 0x20: "Space", 0xA0: "No-break space", 0xAD: "Soft hyphen", 0x200B: "Zero-width space", 0x200C: "Zero-width non-joiner", 0x200D: "Zero-width joiner", 0x200E: "Left-to-right mark", 0x200F: "Right-to-left mark", 0x2028: "Line separator", 0x2029: "Paragraph separator", 0x202F: "Narrow no-break space", 0x2060: "Word joiner", 0xFEFF: "Byte order mark / zero-width no-break space", 0x2002: "En space", 0x2003: "Em space", 0x2009: "Thin space", 0x200A: "Hair space", 0x3000: "Ideographic space", 0x2018: "Left single quote", 0x2019: "Right single quote / apostrophe", 0x201C: "Left double quote", 0x201D: "Right double quote", 0x2013: "En dash", 0x2014: "Em dash", 0x2026: "Ellipsis", 0x00B4: "Acute accent", 0xFE0F: "Variation selector-16 (emoji style)", 0x202E: "Right-to-left override", 0x0301: "Combining acute accent" };
  const CATS = [["Lu", "Uppercase letter"], ["Ll", "Lowercase letter"], ["Lt", "Titlecase letter"], ["Lm", "Modifier letter"], ["Lo", "Other letter"], ["Mn", "Combining mark"], ["Mc", "Spacing mark"], ["Me", "Enclosing mark"], ["Nd", "Digit"], ["Nl", "Letter number"], ["No", "Other number"], ["Pc", "Connector punctuation"], ["Pd", "Dash"], ["Ps", "Open bracket"], ["Pe", "Close bracket"], ["Pi", "Opening quote"], ["Pf", "Closing quote"], ["Po", "Punctuation"], ["Sm", "Math symbol"], ["Sc", "Currency symbol"], ["Sk", "Modifier symbol"], ["So", "Symbol"], ["Zs", "Space"], ["Zl", "Line separator"], ["Zp", "Paragraph separator"], ["Cc", "Control"], ["Cf", "Format (invisible)"], ["Co", "Private use"], ["Cn", "Unassigned"]].map(([c, n]) => [new RegExp(`^\\p{gc=${c}}$`, "u"), n, c]);
  const SCRIPTS = ["Latin", "Greek", "Cyrillic", "Armenian", "Hebrew", "Arabic", "Devanagari", "Bengali", "Thai", "Georgian", "Hangul", "Hiragana", "Katakana", "Han", "Ethiopic", "Tamil", "Telugu", "Gujarati", "Gurmukhi", "Khmer", "Common", "Inherited"].map((s) => [new RegExp(`^\\p{Script=${s}}$`, "u"), s]);
  const category = (ch) => { for (const [re, n, c] of CATS) if (re.test(ch)) return [n, c]; return ["Unknown", ""]; };
  const script = (ch) => { for (const [re, n] of SCRIPTS) if (re.test(ch)) return n; return "Other"; };
  const invisible = (cp) => (cp < 0x20 && cp !== 0x0A) || (cp >= 0x7F && cp <= 0xA0) || cp === 0xAD || (cp >= 0x2000 && cp <= 0x200F) || (cp >= 0x2028 && cp <= 0x202F) || (cp >= 0x2060 && cp <= 0x206F) || cp === 0xFEFF || cp === 0x3000 || (cp >= 0xFE00 && cp <= 0xFE0F);

  if (tool === "inspect") {
    const run = () => {
      const s = $("#in").value, host = $("#tbl");
      const chars = [...s];
      const graphemes = typeof Intl.Segmenter === "function" ? [...new Intl.Segmenter().segment(s)].length : chars.length;
      const rows = chars.slice(0, 3000).map((ch, i) => {
        const cp = ch.codePointAt(0), [cat, cc] = category(ch);
        return [String(i + 1), invisible(cp) ? "\u27E8" + (NAMES[cp] || "U+" + hex(cp)) + "\u27E9" : ch, "U+" + hex(cp), NAMES[cp] || cat, script(ch), utf8(ch), [...ch].map((c) => c.split("").map((u) => hex(u.charCodeAt(0))).join(" ")).join(""), `&#x${hex(cp, 1)};`, cp > 0xFFFF ? `\\u{${hex(cp, 1)}}` : `\\u${hex(cp)}`, cc];
      });
      DV.table(host, ["#", "Char", "Code point", "Type", "Script", "UTF-8", "UTF-16", "HTML", "JS"], rows.map((r) => r.slice(0, 9)), { cell: (td, v, i, r) => { td.textContent = v; if (i >= 2) td.className = "m dv-copy"; if (i === 1) { td.style.fontSize = "1.3rem"; td.className = "dv-copy"; } if (i === 3 && /Format|Control|space|Zero|mark|override|joiner/i.test(v)) td.style.color = "var(--bad)"; } });
      const inv = chars.filter((c) => invisible(c.codePointAt(0)) && c !== " ").length;
      const scripts = [...new Set(chars.filter((c) => /\p{L}/u.test(c)).map(script))];
      $("#sum").textContent = "";
      [["Characters (code points)", chars.length], ["What you see (graphemes)", graphemes], ["UTF-16 length (JS .length)", s.length], ["UTF-8 bytes", new TextEncoder().encode(s).length], ["Invisible or special", inv], ["Scripts", scripts.join(", ") || "none"]].forEach(([k, v]) => $("#sum").append(el("div", { class: "dv-card" }, el("span", { text: k }), el("b", { text: String(v) }))));
      DV.status(scripts.length > 1 ? "Mixed scripts found. Look-alike letters from different alphabets are a common trick in fake links." : inv ? `${inv} invisible or unusual character${inv === 1 ? "" : "s"} found.` : chars.length > 3000 ? "Showing the first 3,000 characters." : "", scripts.length > 1 || inv ? "bad" : "");
    };
    $("#in").addEventListener("input", DV.debounce(run, 150));
    if (!$("#in").value) $("#in").value = "Caf\u00E9 \u00BD \u201Cquotes\u201D \uD83D\uDC69\u200D\uD83D\uDCBB \u0440\u0430ypal\u200B.com";
    run();
  }

  if (tool === "escape") {
    DV.io((src, mode, o) => {
      if (mode === "unescape") {
        const r = src.replace(/\\u\{([0-9a-fA-F]+)\}|\\u([0-9a-fA-F]{4})|\\x([0-9a-fA-F]{2})|\\U([0-9a-fA-F]{8})|&#x([0-9a-fA-F]+);|&#(\d+);|U\+([0-9a-fA-F]{4,6})|%u([0-9a-fA-F]{4})/g, (m, a, b, c, d, e, f, g, h) => { const cp = parseInt(a || b || c || d || e || g || h, 16) || +f; try { return String.fromCodePoint(cp); } catch (x) { return m; } });
        return { text: r, status: `${[...r].length} characters` };
      }
      const keepAscii = o.ascii;
      const out = [...src].map((ch) => {
        const cp = ch.codePointAt(0);
        if (keepAscii && cp >= 0x20 && cp < 0x7F) return ch;
        if (keepAscii && (cp === 10 || cp === 9) && mode !== "codepoint") return mode === "html" ? ch : ch === "\n" ? (mode === "css" ? "\\A " : "\\n") : "\\t";
        switch (mode) {
          case "js": return cp > 0xFFFF ? ch.split("").map((u) => "\\u" + hex(u.charCodeAt(0))).join("") : "\\u" + hex(cp);
          case "es6": return `\\u{${hex(cp, 1)}}`;
          case "python": return cp > 0xFFFF ? "\\U" + hex(cp, 8) : cp < 0x100 ? "\\x" + hex(cp, 2).toLowerCase() : "\\u" + hex(cp);
          case "html": return `&#x${hex(cp, 1)};`;
          case "css": return `\\${hex(cp, 1)} `;
          default: return "U+" + hex(cp) + " ";
        }
      }).join("");
      return { text: mode === "codepoint" ? out.trim() : out, status: `${[...src].length} characters escaped` };
    }, { sample: (m) => (m === "unescape" ? "Caf\\u00e9 \\u{1F680} &#x2764; \\x41 U+263A" : "Caf\u00E9 \u2713 \uD83D\uDE80 na\u00EFve \u2014 \u201Cok\u201D"), swap: true });
  }

  if (tool === "whitespace") {
    const SHOW = { 0x20: "\u00B7", 0x09: "\u2192", 0x0A: "\u00B6", 0x0D: "\u240D", 0xA0: "\u237D", 0x200B: "\u27E8ZWSP\u27E9", 0x200C: "\u27E8ZWNJ\u27E9", 0x200D: "\u27E8ZWJ\u27E9", 0x2060: "\u27E8WJ\u27E9", 0xFEFF: "\u27E8BOM\u27E9", 0xAD: "\u27E8SHY\u27E9", 0x202F: "\u237D", 0x3000: "\u23B5", 0x2028: "\u27E8LS\u27E9", 0x2029: "\u27E8PS\u27E9", 0x200E: "\u27E8LRM\u27E9", 0x200F: "\u27E8RLM\u27E9", 0x202E: "\u27E8RLO\u27E9", 0x202D: "\u27E8LRO\u27E9" };
    const run = () => {
      const s = $("#in").value, view = $("#view");
      view.textContent = "";
      const counts = {};
      let trailing = 0;
      s.split("\n").forEach((line, li, arr) => { if (/[ \t]+\r?$/.test(line)) trailing++; });
      for (const ch of s) {
        const cp = ch.codePointAt(0);
        const special = SHOW[cp] || (invisible(cp) && cp !== 0x0A ? `\u27E8U+${hex(cp)}\u27E9` : (cp >= 0x2000 && cp <= 0x200A) ? "\u2423" : null);
        if (special) {
          const name = NAMES[cp] || "U+" + hex(cp);
          counts[name] = (counts[name] || 0) + 1;
          const span = el("span", { title: `${name} (U+${hex(cp)})`, text: special, style: `color:${cp === 0x20 ? "var(--ink-soft)" : cp === 0x0A || cp === 0x09 ? "var(--accent)" : "var(--bad)"};${cp > 0x7F ? "background:var(--bad-bg);border-radius:3px" : ""}` });
          view.append(span);
          if (cp === 0x0A) view.append("\n"); else if (cp === 0x20 || cp === 0x09) { /* symbol replaces it */ }
        } else view.append(ch);
      }
      const list = $("#counts"); list.textContent = "";
      Object.entries(counts).sort((a, b) => b[1] - a[1]).forEach(([k, v]) => list.append(el("div", { class: "dv-card" }, el("span", { text: k }), el("b", { text: v.toLocaleString() }))));
      if (trailing) list.append(el("div", { class: "dv-card" }, el("span", { text: "Lines with trailing spaces" }), el("b", { text: String(trailing) })));
      const bad = Object.keys(counts).filter((k) => !["Space", "Line feed", "Tab"].includes(k)).length;
      DV.status(bad ? "Unusual invisible characters found. Use Clean up to remove or replace them." : s ? "Only normal spaces, tabs and line breaks." : "", bad ? "bad" : "good");
    };
    const clean = () => {
      const o = DV.opts(); let s = $("#in").value;
      s = s.replace(/[\u200B-\u200D\u2060\uFEFF\u00AD\u200E\u200F\u202A-\u202E]/g, "");
      s = s.replace(/[\u00A0\u2000-\u200A\u202F\u205F\u3000]/g, " ").replace(/\r\n?/g, "\n").replace(/[\u2028\u2029]/g, "\n");
      if (o.tabs) s = s.replace(/\t/g, "  ");
      if (o.trailing) s = s.replace(/[ \t]+$/gm, "");
      if (o.multi) s = s.replace(/ {2,}/g, " ");
      if (o.blank) s = s.replace(/\n{3,}/g, "\n\n");
      $("#in").value = s; run(); DV.toast("Cleaned");
    };
    $("#in").addEventListener("input", DV.debounce(run, 150));
    $("#clean").onclick = clean;
    $("#copy").onclick = () => DV.copy($("#in").value, $("#copy"));
    if (!$("#in").value) $("#in").value = "Hello\u00A0world  \nTabbed\tline\t \nHidden\u200Bspace and a BOM\uFEFF here\r\n";
    run();
  }
})();
