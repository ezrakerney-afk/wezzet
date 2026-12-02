/* Wezzet chart maker: paste a table or open a CSV and get a clean SVG or PNG chart. Drawn in your browser, nothing uploaded.
   Each chart is [name, slug, group, description]. */
(() => {
  const CHARTS = [
 ['Bar chart maker','bar-chart','Bars','Compare values side by side. Each column after the first becomes a set of bars.'],
 ['Horizontal bar chart maker','horizontal-bar-chart','Bars','Bars that run left to right. Good for long names and rankings.'],
 ['Stacked bar chart maker','stacked-bar-chart','Bars','Stack each column on top of the last to show a total and its parts.'],
 ['Line graph maker','line-chart','Lines','Show how values change over time. Each column becomes a line.'],
 ['Area chart maker','area-chart','Lines','A line chart with the space below each line filled in.'],
 ['Pie chart maker','pie-chart','Parts of a whole','Show each part as a slice of the whole. Uses the first column of numbers.'],
 ['Donut chart maker','donut-chart','Parts of a whole','A pie chart with a hole in the middle for the total.'],
 ['Scatter plot maker','scatter-plot','Spread','Plot pairs of numbers as dots to see whether they move together. The first column is the x axis.'],
 ['Histogram maker','histogram','Spread','Group a list of numbers into ranges and count how many fall into each.'],
  ];
  const SAMPLES = {
    def: "Month,Online,In store\nJan,120,80\nFeb,135,76\nMar,160,90\nApr,152,94\nMay,180,101\nJun,210,98",
    pie: "Browser,Share\nChrome,65\nSafari,19\nEdge,5\nFirefox,3\nSamsung Internet,3\nOther,5",
    scatter: "Hours studied,Test score\n1,52\n2,58\n2.5,61\n3,65\n3.5,63\n4,71\n5,74\n5.5,80\n6,78\n7,86\n8,90\n9,93",
    histogram: "Score\n52\n58\n61\n65\n63\n71\n74\n80\n78\n86\n90\n93\n67\n72\n75\n77\n81\n84\n69\n73\n88\n59\n70\n76\n79",
    hbar: "Language,Developers (%)\nJavaScript,62\nPython,51\nTypeScript,38\nJava,30\nC#,27\nC++,23\nGo,13\nRust,13",
  };
  const PALETTES = {
    wezzet: ["#cb2a35", "#1f3a5f", "#e0a526", "#2a9d8f", "#7c4dff", "#f4844c", "#3b82f6", "#6b7280", "#b5179e", "#8ab17d"],
    safe: ["#0072B2", "#E69F00", "#009E73", "#D55E00", "#CC79A7", "#56B4E9", "#F0E442", "#000000"],
    bright: ["#ef4444", "#3b82f6", "#f59e0b", "#10b981", "#8b5cf6", "#ec4899", "#14b8a6", "#f97316", "#6366f1", "#84cc16"],
    pastel: ["#f4a6a6", "#a6c8f4", "#f4d6a6", "#a6e3c8", "#cbb6f4", "#f4b6dc", "#a6e1e3", "#f4c6a6"],
    mono: ["#1f2937", "#4b5563", "#6b7280", "#9ca3af", "#374151", "#d1d5db", "#111827", "#e5e7eb"],
    blues: ["#08306b", "#08519c", "#2171b5", "#4292c6", "#6baed6", "#9ecae1", "#c6dbef"],
  };
  const $ = (id) => document.getElementById(id);
  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const OPTS = [
    ["title", "Title", "text", ""], ["xl", "X axis label", "text", ""], ["yl", "Y axis label", "text", ""],
    ["pal", "Colors", "select", "wezzet", [["wezzet", "Wezzet"], ["safe", "Color-blind safe"], ["bright", "Bright"], ["pastel", "Pastel"], ["blues", "Shades of blue"], ["mono", "Grays"]]],
    ["size", "Size", "select", "1200x675", [["1200x675", "1200 × 675 (16:9, slides)"], ["1080x1080", "1080 × 1080 (square)"], ["1080x1350", "1080 × 1350 (portrait)"], ["800x500", "800 × 500 (small)"], ["1600x900", "1600 × 900 (large)"]]],
    ["bg", "Background", "select", "white", [["white", "White"], ["dark", "Dark"], ["none", "Transparent"]]],
    ["vals", "Show values", "select", "1", [["1", "Yes"], ["0", "No"]]],
    ["grid", "Grid lines", "select", "1", [["1", "Yes"], ["0", "No"]]],
    ["bins", "Ranges (histogram)", "number", "0"],
    ["sort", "Sort", "select", "none", [["none", "As typed"], ["desc", "Largest first"], ["asc", "Smallest first"]]],
  ];

  // ---------- Data
  function parse(text) {
    const first = text.split(/\r?\n/).find((l) => l.trim()) || "", d = first.includes("\t") ? "\t" : (first.split(";").length > first.split(",").length ? ";" : ",");
    const rows = []; let row = [], f = "", q = false;
    for (let i = 0; i < text.length; i++) { const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true; else if (c === d) { row.push(f.trim()); f = ""; } else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(f.trim()); if (row.some((x) => x !== "")) rows.push(row); row = []; f = ""; } else f += c; }
    row.push(f.trim()); if (row.some((x) => x !== "")) rows.push(row);
    return rows;
  }
  const num = (s) => { if (s == null) return NaN; const t = String(s).replace(/[\s$€£¥₹%]/g, "").replace(/,(?=\d{3}(\D|$))/g, ""); return t === "" ? NaN : Number(t.replace(",", ".")); };
  function table(text, slug) {
    const rows = parse(text); if (!rows.length) throw Error("Paste a table: a header row, then one row per item.");
    const hasHead = rows[0].slice(slug === "histogram" ? 0 : 1).some((c) => c && isNaN(num(c))) || (rows.length > 1 && rows[0].every((c) => isNaN(num(c))));
    const head = hasHead ? rows[0] : rows[0].map((_, i) => (i ? `Series ${i}` : "Label")), body = hasHead ? rows.slice(1) : rows;
    if (!body.length) throw Error("Add at least one row of numbers under the header.");
    return { head, body };
  }

  // ---------- Scales
  function nice(min, max, n = 5) {
    if (min === max) { max = min + (min === 0 ? 1 : Math.abs(min) * .5); }
    const span = max - min, raw = span / n, mag = Math.pow(10, Math.floor(Math.log10(raw))), step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) || 10 * mag;
    const lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step, ticks = [];
    for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v / step) * step);
    return { lo, hi, ticks, step };
  }
  const short = (v, step = 1) => { const a = Math.abs(v); if (a >= 1e9) return +(v / 1e9).toFixed(2) + "B"; if (a >= 1e6) return +(v / 1e6).toFixed(2) + "M"; if (a >= 1e4) return +(v / 1e3).toFixed(1) + "K"; const d = step < 1 ? Math.min(6, Math.ceil(-Math.log10(step)) + 1) : 2; return (+v.toFixed(d)).toLocaleString(); };
  const textW = (s, size) => String(s).length * size * 0.56;

  // ---------- Drawing
  function render(slug, text, o) {
    const [W, H] = o.size.split("x").map(Number), pal = PALETTES[o.pal] || PALETTES.wezzet, dark = o.bg === "dark";
    const ink = dark ? "#e5e7eb" : "#1f2937", soft = dark ? "#9ca3af" : "#6b7280", line = dark ? "rgba(255,255,255,.14)" : "rgba(0,0,0,.1)";
    const fs = Math.round(Math.max(14, Math.min(W, H) / 36)), out = [];
    const T = (x, y, s, opt = {}) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${opt.size || fs}" fill="${opt.fill || ink}"${opt.anchor ? ` text-anchor="${opt.anchor}"` : ""}${opt.weight ? ` font-weight="${opt.weight}"` : ""}${opt.rot ? ` transform="rotate(${opt.rot} ${x.toFixed(1)} ${y.toFixed(1)})"` : ""}${opt.base ? ` dominant-baseline="${opt.base}"` : ""}>${esc(s)}</text>`;
    let { head, body } = table(text, slug);
    let top = fs * 1.6;
    if (o.title) { out.push(T(W / 2, top + fs * .4, o.title, { size: Math.round(fs * 1.5), anchor: "middle", weight: 700 })); top += fs * 2.4; }
    const legend = (names, y) => { const items = names.map((n, i) => [n, pal[i % pal.length]]); let widths = items.map(([n]) => fs * 1.6 + textW(n, fs) + fs * 1.2), total = widths.reduce((a, b) => a + b, 0), x = Math.max(fs, (W - total) / 2), yy = y; items.forEach(([n, c], i) => { if (x + widths[i] > W - fs) { x = fs; yy += fs * 1.6; } out.push(`<rect x="${x}" y="${yy - fs * .75}" width="${fs * .9}" height="${fs * .9}" rx="${fs * .2}" fill="${c}"/>`, T(x + fs * 1.3, yy, n, { fill: soft })); x += widths[i]; }); return yy + fs * 1.4; };

    if (slug === "pie-chart" || slug === "donut-chart") {
      let items = body.map((r) => [r[0], num(r[1])]).filter(([, v]) => v > 0);
      if (!items.length) throw Error("Pie charts need positive numbers in the second column.");
      if (o.sort === "desc") items.sort((a, b) => b[1] - a[1]); if (o.sort === "asc") items.sort((a, b) => a[1] - b[1]);
      const total = items.reduce((s, [, v]) => s + v, 0), side = W >= H * 1.2, legW = side ? Math.min(W * .42, Math.max(...items.map(([n]) => textW(`${n} 100%`, fs))) + fs * 3) : 0;
      const legH = side ? 0 : items.length * fs * 1.7 + fs;
      const cx = side ? (W - legW) / 2 + fs : W / 2, cy = top + (H - top - legH - fs) / 2, R = Math.max(30, Math.min((W - legW) / 2 - fs * 2, (H - top - legH) / 2 - fs * 1.5)), r0 = slug === "donut-chart" ? R * .58 : 0;
      let a = -Math.PI / 2;
      items.forEach(([n, v], i) => {
        const a1 = a + (v / total) * Math.PI * 2, c = pal[i % pal.length], large = a1 - a > Math.PI ? 1 : 0, P = (rr, t) => `${(cx + rr * Math.cos(t)).toFixed(2)} ${(cy + rr * Math.sin(t)).toFixed(2)}`;
        const d = items.length === 1 ? (r0 ? `M${cx - R} ${cy}a${R} ${R} 0 1 0 ${2 * R} 0a${R} ${R} 0 1 0 ${-2 * R} 0M${cx - r0} ${cy}a${r0} ${r0} 0 1 1 ${2 * r0} 0a${r0} ${r0} 0 1 1 ${-2 * r0} 0Z` : `M${cx - R} ${cy}a${R} ${R} 0 1 0 ${2 * R} 0a${R} ${R} 0 1 0 ${-2 * R} 0Z`)
          : r0 ? `M${P(R, a)}A${R} ${R} 0 ${large} 1 ${P(R, a1)}L${P(r0, a1)}A${r0} ${r0} 0 ${large} 0 ${P(r0, a)}Z` : `M${cx} ${cy}L${P(R, a)}A${R} ${R} 0 ${large} 1 ${P(R, a1)}Z`;
        out.push(`<path d="${d}" fill="${c}" fill-rule="evenodd" stroke="${o.bg === "none" ? "none" : dark ? "#111827" : "#fff"}" stroke-width="2"><title>${esc(n)}: ${esc(short(v))} (${(v / total * 100).toFixed(1)}%)</title></path>`);
        const pct = v / total * 100, mid = (a + a1) / 2, lr = r0 ? (R + r0) / 2 : R * .64;
        if (o.vals === "1" && pct >= 4) out.push(T(cx + lr * Math.cos(mid), cy + lr * Math.sin(mid), `${pct < 10 ? pct.toFixed(1) : Math.round(pct)}%`, { anchor: "middle", base: "central", fill: "#fff", weight: 700, size: Math.round(fs * .95) }));
        a = a1;
      });
      if (r0) { out.push(T(cx, cy - fs * .2, short(total), { anchor: "middle", size: Math.round(fs * 1.7), weight: 700 }), T(cx, cy + fs * 1.3, "Total", { anchor: "middle", fill: soft })); }
      const lx = side ? W - legW : fs * 2, ly0 = side ? cy - (items.length * fs * 1.7) / 2 + fs : H - legH + fs * .5;
      items.forEach(([n, v], i) => { const y = ly0 + i * fs * 1.7, x = side ? lx : Math.max(fs, W / 2 - Math.max(...items.map(([m]) => textW(m + " 100%", fs))) / 2 - fs); out.push(`<rect x="${x}" y="${y - fs * .8}" width="${fs}" height="${fs}" rx="${fs * .2}" fill="${pal[i % pal.length]}"/>`, T(x + fs * 1.5, y, `${n}  ${(v / total * 100).toFixed(1)}%`, { fill: ink })); });
      return wrap(W, H, o, out);
    }

    // Grid charts
    let labels, series, xNumeric = false, xs = null;
    if (slug === "histogram") {
      const col = head.findIndex((_, i) => body.some((r) => !isNaN(num(r[i])))), vals = body.map((r) => num(r[col])).filter((v) => !isNaN(v));
      if (vals.length < 2) throw Error("Paste a list of numbers, one per line.");
      const mn = Math.min(...vals), mx = Math.max(...vals), k = +o.bins > 0 ? Math.min(100, Math.round(+o.bins)) : Math.max(3, Math.ceil(Math.log2(vals.length) + 1)), sc = nice(mn, mx, k), w = sc.step;
      const edges = Array.from({ length: Math.max(1, Math.round((sc.hi - sc.lo) / w)) }, (_, i) => sc.lo + i * w);
      const counts = edges.map((e, i) => vals.filter((v) => v >= e && (i === edges.length - 1 ? v <= e + w : v < e + w)).length);
      labels = edges.map((e) => `${short(e, w)}–${short(e + w, w)}`); series = [{ name: "Count", vals: counts }]; head = [head[col], "Count"]; o = { ...o, xl: o.xl || head[0], yl: o.yl || "Count" };
    } else if (slug === "scatter-plot") {
      xNumeric = true; xs = body.map((r) => num(r[0]));
      series = head.slice(1).map((n, j) => ({ name: n, vals: body.map((r) => num(r[j + 1])) })).filter((s) => s.vals.some((v) => !isNaN(v)));
      if (!series.length || xs.every(isNaN)) throw Error("Scatter plots need two columns of numbers: x, then y.");
      o = { ...o, xl: o.xl || head[0], yl: o.yl || (series.length === 1 ? series[0].name : "") };
    } else {
      series = head.slice(1).map((n, j) => ({ name: n || `Series ${j + 1}`, vals: body.map((r) => num(r[j + 1])) })).filter((s) => s.vals.some((v) => !isNaN(v)));
      if (!series.length) throw Error("Add at least one column of numbers after the label column.");
      let idx = body.map((_, i) => i);
      if (o.sort !== "none" && !/line|area/.test(slug)) { const key = (i) => series.reduce((s, x) => s + (x.vals[i] || 0), 0); idx.sort((a, b) => (o.sort === "desc" ? key(b) - key(a) : key(a) - key(b))); }
      labels = idx.map((i) => body[i][0]); series.forEach((s) => (s.vals = idx.map((i) => s.vals[i])));
    }
    const stacked = slug === "stacked-bar-chart", horiz = slug === "horizontal-bar-chart", bars = /bar|histogram/.test(slug), multi = series.length > 1;
    if (multi) top = legend(series.map((s) => s.name), top + fs * .2) + fs * .2;
    let lo, hi;
    if (stacked) { const sums = labels.map((_, i) => series.reduce((s, x) => s + Math.max(0, x.vals[i] || 0), 0)), negs = labels.map((_, i) => series.reduce((s, x) => s + Math.min(0, x.vals[i] || 0), 0)); lo = Math.min(0, ...negs); hi = Math.max(0, ...sums); }
    else { const all = series.flatMap((s) => s.vals).filter((v) => !isNaN(v)); lo = Math.min(...all); hi = Math.max(...all); if (bars || slug === "area-chart") { lo = Math.min(0, lo); hi = Math.max(0, hi); } }
    const ys = nice(lo, hi, Math.max(3, Math.round((horiz ? W : H) / 140)));
    const xsc = xNumeric ? nice(Math.min(...xs.filter((v) => !isNaN(v))), Math.max(...xs.filter((v) => !isNaN(v))), Math.max(3, Math.round(W / 160))) : null;
    const valTicks = ys.ticks.map((t) => short(t, ys.step));
    const catLabels = labels || [];
    const left = fs * 1.2 + (o.yl ? fs * 1.6 : 0) + (horiz ? Math.min(W * .32, Math.max(...catLabels.map((l) => textW(l, fs)))) : Math.max(...valTicks.map((t) => textW(t, fs)))) + fs * .6;
    const n = xNumeric ? 0 : catLabels.length, slotW = (W - left - fs * 2) / Math.max(1, n);
    const rotate = !horiz && !xNumeric && Math.max(...catLabels.map((l) => textW(l, fs))) > slotW * .95;
    const bottomLab = horiz ? fs * 2 : rotate ? Math.min(H * .3, Math.max(...catLabels.map((l) => textW(l, fs))) * .7 + fs) : fs * 2;
    const right = W - fs * 2, bottom = H - fs * .8 - bottomLab - (o.xl ? fs * 1.8 : 0), plotT = top + fs * .6;
    const PW = right - left, PH = bottom - plotT;
    if (PW < 60 || PH < 60) throw Error("Too much text for this size. Pick a bigger size or shorten the labels.");
    const V = (v) => horiz ? left + ((v - ys.lo) / (ys.hi - ys.lo)) * PW : bottom - ((v - ys.lo) / (ys.hi - ys.lo)) * PH;
    const X = (v) => left + ((v - xsc.lo) / (xsc.hi - xsc.lo)) * PW;
    // grid and value axis
    ys.ticks.forEach((t, i) => {
      const p = V(t);
      if (horiz) { if (o.grid === "1" || t === 0) out.push(`<line x1="${p}" y1="${plotT}" x2="${p}" y2="${bottom}" stroke="${t === 0 ? soft : line}"/>`); out.push(T(p, bottom + fs * 1.4, valTicks[i], { anchor: "middle", fill: soft })); }
      else { if (o.grid === "1" || t === 0) out.push(`<line x1="${left}" y1="${p}" x2="${right}" y2="${p}" stroke="${t === 0 ? soft : line}"/>`); out.push(T(left - fs * .5, p, valTicks[i], { anchor: "end", base: "central", fill: soft })); }
    });
    if (xNumeric) xsc.ticks.forEach((t) => { const p = X(t); if (o.grid === "1") out.push(`<line x1="${p}" y1="${plotT}" x2="${p}" y2="${bottom}" stroke="${line}"/>`); out.push(T(p, bottom + fs * 1.4, short(t, xsc.step), { anchor: "middle", fill: soft })); });
    if (o.yl) out.push(horiz ? T(left + PW / 2, H - fs * .8, o.yl, { anchor: "middle", fill: soft }) : T(fs * 1.4, plotT + PH / 2, o.yl, { anchor: "middle", rot: -90, fill: soft }));
    if (o.xl && !horiz) out.push(T(left + PW / 2, H - fs * .8, o.xl, { anchor: "middle", fill: soft }));
    if (o.xl && horiz) out.push(T(fs * 1.4, plotT + PH / 2, o.xl, { anchor: "middle", rot: -90, fill: soft }));
    // category labels
    if (!xNumeric) catLabels.forEach((l, i) => {
      if (horiz) { const y = plotT + (i + .5) * (PH / n); out.push(T(left - fs * .5, y, l.length > 40 ? l.slice(0, 38) + "…" : l, { anchor: "end", base: "central" })); }
      else { const x = left + (i + .5) * slotW; if (rotate) out.push(T(x, bottom + fs * 1.2, l.length > 30 ? l.slice(0, 28) + "…" : l, { anchor: "end", rot: -40 })); else out.push(T(x, bottom + fs * 1.4, l, { anchor: "middle" })); }
    });
    const vfs = Math.round(fs * .82), lab = (v) => short(v, ys.step / 10);
    if (bars) {
      const slot = horiz ? PH / n : slotW, inner = slot * (slug === "histogram" ? .98 : .72), bw = stacked || slug === "histogram" ? inner : inner / series.length;
      catLabels.forEach((_, i) => {
        let pos = 0, neg = 0;
        series.forEach((s, j) => {
          const v = s.vals[i]; if (isNaN(v)) return; const c = pal[(multi ? j : (slug === "histogram" ? 0 : 0)) % pal.length];
          let a, b; if (stacked) { if (v >= 0) { a = pos; b = pos + v; pos = b; } else { a = neg; b = neg + v; neg = b; } } else { a = 0; b = v; }
          const off = (slot - inner) / 2 + (stacked || slug === "histogram" ? 0 : j * bw), p0 = V(Math.max(ys.lo, Math.min(a, b))), p1 = V(Math.max(a, b)), tip = `<title>${esc(catLabels[i])} · ${esc(s.name)}: ${esc(lab(v))}</title>`;
          if (horiz) { const y = plotT + i * slot + off; out.push(`<rect x="${Math.min(p0, p1).toFixed(1)}" y="${y.toFixed(1)}" width="${Math.abs(p1 - p0).toFixed(1)}" height="${(bw - 1).toFixed(1)}" rx="${Math.min(4, bw / 6).toFixed(1)}" fill="${c}">${tip}</rect>`); if (o.vals === "1" && !stacked) out.push(T(Math.max(p0, p1) + fs * .4, y + bw / 2, lab(v), { base: "central", size: vfs, fill: soft })); if (o.vals === "1" && stacked && Math.abs(p1 - p0) > textW(lab(v), vfs) + 6) out.push(T((p0 + p1) / 2, y + bw / 2, lab(v), { anchor: "middle", base: "central", size: vfs, fill: "#fff" })); }
          else { const x = left + i * slot + off; out.push(`<rect x="${x.toFixed(1)}" y="${Math.min(p0, p1).toFixed(1)}" width="${(bw - (slug === "histogram" ? 1 : 1.5)).toFixed(1)}" height="${Math.abs(p1 - p0).toFixed(1)}" rx="${slug === "histogram" ? 0 : Math.min(4, bw / 6).toFixed(1)}" fill="${c}">${tip}</rect>`); if (o.vals === "1" && !stacked && bw > textW(lab(v), vfs) * .7) out.push(T(x + bw / 2, (v >= 0 ? Math.min(p0, p1) : Math.max(p0, p1)) + (v >= 0 ? -fs * .4 : fs * 1.1), lab(v), { anchor: "middle", size: vfs, fill: soft })); if (o.vals === "1" && stacked && Math.abs(p1 - p0) > vfs * 1.3 && bw > textW(lab(v), vfs)) out.push(T(x + bw / 2, (p0 + p1) / 2, lab(v), { anchor: "middle", base: "central", size: vfs, fill: "#fff" })); }
        });
        if (stacked && o.vals === "1") { const t = series.reduce((s, x) => s + (x.vals[i] || 0), 0); if (horiz) out.push(T(V(pos) + fs * .4, plotT + i * slot + (slot - inner) / 2 + inner / 2, lab(t), { base: "central", size: vfs, fill: ink, weight: 700 })); else out.push(T(left + i * slot + slot / 2, V(pos) - fs * .4, lab(t), { anchor: "middle", size: vfs, fill: ink, weight: 700 })); }
      });
    } else if (slug === "scatter-plot") {
      const r = Math.max(4, fs * .38);
      series.forEach((s, j) => { const c = pal[j % pal.length]; s.vals.forEach((v, i) => { if (isNaN(v) || isNaN(xs[i])) return; out.push(`<circle cx="${X(xs[i]).toFixed(1)}" cy="${V(v).toFixed(1)}" r="${r}" fill="${c}" fill-opacity=".8" stroke="${dark ? "#111827" : "#fff"}" stroke-width="1.2"><title>${esc(s.name)}: (${esc(short(xs[i]))}, ${esc(short(v))})</title></circle>`); }); });
      if (series.length === 1) { const pts = xs.map((x, i) => [x, series[0].vals[i]]).filter(([a, b]) => !isNaN(a) && !isNaN(b)); if (pts.length > 2) { const mx = pts.reduce((s, p) => s + p[0], 0) / pts.length, my = pts.reduce((s, p) => s + p[1], 0) / pts.length, sxy = pts.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0), sxx = pts.reduce((s, p) => s + (p[0] - mx) ** 2, 0), syy = pts.reduce((s, p) => s + (p[1] - my) ** 2, 0); if (sxx && syy) { const m = sxy / sxx, b = my - m * mx, r2 = (sxy * sxy) / (sxx * syy), x0 = xsc.lo, x1 = xsc.hi; out.push(`<line x1="${X(x0)}" y1="${V(m * x0 + b)}" x2="${X(x1)}" y2="${V(m * x1 + b)}" stroke="${soft}" stroke-dasharray="6 5" stroke-width="1.5" clip-path="url(#plot)"/>`, T(right, plotT + fs, `Trend line · R² = ${r2.toFixed(2)}`, { anchor: "end", fill: soft, size: vfs })); } } }
    } else {
      const step = slotW, area = slug === "area-chart";
      series.forEach((s, j) => {
        const c = pal[j % pal.length], pts = s.vals.map((v, i) => (isNaN(v) ? null : [left + (i + .5) * step, V(v)]));
        const segs = []; let cur = []; pts.forEach((p) => { if (p) cur.push(p); else if (cur.length) { segs.push(cur); cur = []; } }); if (cur.length) segs.push(cur);
        segs.forEach((g) => {
          const d = g.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("");
          if (area) out.push(`<path d="${d}L${g[g.length - 1][0].toFixed(1)} ${V(Math.max(ys.lo, 0)).toFixed(1)}L${g[0][0].toFixed(1)} ${V(Math.max(ys.lo, 0)).toFixed(1)}Z" fill="${c}" fill-opacity="${multi ? .22 : .3}"/>`);
          out.push(`<path d="${d}" fill="none" stroke="${c}" stroke-width="${Math.max(2.5, fs / 5)}" stroke-linejoin="round" stroke-linecap="round"/>`);
        });
        pts.forEach((p, i) => { if (!p) return; out.push(`<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${Math.max(3.5, fs / 4)}" fill="${o.bg === "dark" ? "#111827" : "#fff"}" stroke="${c}" stroke-width="2.5"><title>${esc(catLabels[i])} · ${esc(s.name)}: ${esc(lab(s.vals[i]))}</title></circle>`); if (o.vals === "1" && (n <= 16 || !multi)) out.push(T(p[0], p[1] - fs * .7, lab(s.vals[i]), { anchor: "middle", size: vfs, fill: soft })); });
      });
    }
    out.unshift(`<defs><clipPath id="plot"><rect x="${left}" y="${plotT}" width="${PW}" height="${PH}"/></clipPath></defs>`);
    return wrap(W, H, o, out);
  }
  const wrap = (W, H, o, out) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif">${o.bg === "none" ? "" : `<rect width="100%" height="100%" fill="${o.bg === "dark" ? "#111827" : "#ffffff"}"/>`}${out.join("")}</svg>`;

  // ---------- Page
  const list = $("cm-list"), opts = $("cm-opts"), data = $("cm-data"), view = $("cm-view"), msg = $("msg");
  let cur = 0, vals = {}, svg = "", timer = 0, lastSample = "";
  OPTS.forEach(([k, label, type, def, choices]) => {
    vals[k] = def; const l = el("label", { textContent: label }); let i;
    if (type === "select") { i = el("select"); choices.forEach(([v, t]) => i.add(new Option(t, v))); } else { i = el("input", { type }); if (type === "number") { i.min = 0; i.max = 100; i.placeholder = "Auto"; } }
    i.value = def === "0" && type === "number" ? "" : def; i.id = "cm-" + k; i.addEventListener("input", () => { vals[k] = i.value; schedule(); }); l.append(i); opts.append(l);
  });
  const sampleFor = (slug) => slug === "pie-chart" || slug === "donut-chart" ? SAMPLES.pie : slug === "scatter-plot" ? SAMPLES.scatter : slug === "histogram" ? SAMPLES.histogram : slug === "horizontal-bar-chart" ? SAMPLES.hbar : SAMPLES.def;
  let group = "";
  CHARTS.forEach(([name, , g], i) => { if (g !== group) { group = g; list.append(el("h3", { textContent: g })); } const b = el("button", { type: "button", className: "fx-chip", textContent: name, onclick: () => pick(i, true) }); b.dataset.i = i; list.append(b); });
  function pick(i, push) {
    cur = i; const [name, slug, , desc] = CHARTS[i];
    list.querySelectorAll(".fx-chip").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.i === i)));
    $("cm-name").textContent = name; $("cm-desc").textContent = desc;
    if (!data.value.trim() || data.value === lastSample) { lastSample = sampleFor(slug); data.value = lastSample; }
    $("cm-bins").parentElement.hidden = slug !== "histogram"; $("cm-sort").parentElement.hidden = /line|area|scatter|histogram/.test(slug);
    if (push) history.replaceState(null, "", location.pathname + "?t=" + slug);
    schedule(0);
  }
  function schedule(ms = 250) { clearTimeout(timer); timer = setTimeout(draw, ms); }
  function draw() {
    msg.hidden = true;
    try { svg = render(CHARTS[cur][1], data.value, vals); view.innerHTML = svg; view.classList.toggle("cm-dark", vals.bg === "dark"); }
    catch (e) { view.replaceChildren(); svg = ""; msg.textContent = e.message; msg.hidden = false; }
  }
  data.addEventListener("input", () => schedule());
  const save = (blob, ext) => { const a = el("a", { href: URL.createObjectURL(blob), download: `${(vals.title || CHARTS[cur][1]).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "chart"}.${ext}` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
  $("cm-svg").addEventListener("click", () => svg && save(new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n` + svg], { type: "image/svg+xml" }), "svg"));
  $("cm-png").addEventListener("click", async () => {
    if (!svg) return; const [W, H] = vals.size.split("x").map(Number), img = new Image(), url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    img.onload = () => { const c = el("canvas"); c.width = W * 2; c.height = H * 2; const g = c.getContext("2d"); g.scale(2, 2); g.drawImage(img, 0, 0, W, H); URL.revokeObjectURL(url); c.toBlob((b) => save(b, "png"), "image/png"); };
    img.src = url;
  });
  $("cm-copy").addEventListener("click", async (e) => { if (!svg) return; try { await navigator.clipboard.writeText(svg); e.target.textContent = "Copied"; setTimeout(() => (e.target.textContent = "Copy SVG code"), 1400); } catch (er) {} });
  $("cm-file").addEventListener("click", () => $("cm-input").click());
  $("cm-input").addEventListener("change", async (e) => { const f = e.target.files[0]; if (!f) return; if (/\.(xlsx|xls|ods)$/i.test(f.name)) { msg.textContent = "Save the spreadsheet as CSV first (File → Save as → CSV), or copy the cells and paste them here."; msg.hidden = false; return; } data.value = await f.text(); lastSample = ""; schedule(0); e.target.value = ""; });
  $("cm-reset").addEventListener("click", () => { lastSample = sampleFor(CHARTS[cur][1]); data.value = lastSample; schedule(0); });
  const want = CHARTS.findIndex((c) => c[1] === new URLSearchParams(location.search).get("t"));
  pick(want >= 0 ? want : 0, false);
})();
