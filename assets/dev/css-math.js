/* CSS clamp() generator, viewport unit calculator, spacing grid and golden ratio (data-tool picks one). */
(() => {
  const { $, el } = DV;
  const tool = $("#app").dataset.tool;
  const r = (n, d = 4) => +n.toFixed(d);
  if (tool === "clamp") {
    const run = () => {
      const unit = $("#unit").value, root = +$("#root").value || 16;
      const minV = +$("#minv").value, maxV = +$("#maxv").value, minW = +$("#minw").value, maxW = +$("#maxw").value;
      if (!(maxW > minW)) { DV.status("The large screen width must be bigger than the small one.", "bad"); return; }
      const slope = (maxV - minV) / (maxW - minW), inter = minV - slope * minW;
      const u = (px) => (unit === "rem" ? r(px / root) + "rem" : r(px, 2) + "px");
      const lo = Math.min(minV, maxV), hi = Math.max(minV, maxV);
      const pref = `${u(inter)} + ${r(slope * 100, 4)}vw`.replace("+ -", "- ");
      const css = `clamp(${u(lo)}, ${pref}, ${u(hi)})`;
      const prop = $("#prop").value.trim() || "font-size";
      $("#out").value = `${prop}: ${css};`;
      DV.status(`${u(minV)} at ${minW}px wide, growing to ${u(maxV)} at ${maxW}px.`, "good");
      // preview table
      const tb = $("#prev"); tb.textContent = "";
      [320, 375, 768, 1024, 1280, 1440, 1920].forEach((w) => { const v = Math.min(hi, Math.max(lo, inter + slope * w)); tb.append(el("tr", {}, el("td", { class: "m", text: w + "px" }), el("td", { class: "m", text: r(v, 2) + "px" + (unit === "rem" ? ` (${r(v / root, 3)}rem)` : "") }))); });
      $("#sample").style.fontSize = Math.min(hi, Math.max(lo, inter + slope * innerWidth)) + "px";
    };
    $("#app").addEventListener("input", run); $("#app").addEventListener("change", run); addEventListener("resize", run);
    $("#copy").onclick = () => DV.copy($("#out").value, $("#copy"));
    run();
  }
  if (tool === "viewport") {
    const run = () => {
      const w = +$("#vw").value || 0, h = +$("#vh").value || 0, val = +$("#val").value || 0, from = $("#from").value;
      const host = $("#cards"); host.textContent = "";
      const vmin = Math.min(w, h), vmax = Math.max(w, h);
      let px;
      if (from === "px") px = val; else px = val * ({ vw: w, vh: h, vmin, vmax, svh: h, dvh: h, lvh: h }[from] || w) / 100;
      const add = (k, v) => host.append(el("div", { class: "dv-card" }, el("span", { text: k }), el("b", { text: v })));
      add("Pixels", r(px, 2) + "px");
      add("vw", r((px / w) * 100, 3) + "vw"); add("vh", r((px / h) * 100, 3) + "vh"); add("vmin", r((px / vmin) * 100, 3) + "vmin"); add("vmax", r((px / vmax) * 100, 3) + "vmax");
      add("rem (16px root)", r(px / 16, 4) + "rem");
      DV.status(`On a ${w} \u00d7 ${h} viewport.`);
    };
    document.querySelectorAll("[data-vp]").forEach((b) => b.addEventListener("click", () => { const [w, h] = b.dataset.vp.split("x"); $("#vw").value = w; $("#vh").value = h; run(); }));
    $("#mine").onclick = () => { $("#vw").value = innerWidth; $("#vh").value = innerHeight; run(); };
    $("#app").addEventListener("input", run); $("#app").addEventListener("change", run);
    run();
  }
  if (tool === "grid") {
    const run = () => {
      const base = +$("#base").value || 8, val = +$("#val").value || 0;
      const down = Math.floor(val / base) * base, up = Math.ceil(val / base) * base, near = Math.round(val / base) * base;
      const host = $("#cards"); host.textContent = "";
      [["Nearest", near], ["Round down", down], ["Round up", up], ["Grid steps", r(near / base, 2)]].forEach(([k, v]) => host.append(el("div", { class: "dv-card" }, el("span", { text: k }), el("b", { text: k === "Grid steps" ? v : v + "px" }))));
      DV.status(val % base === 0 ? `${val}px is already on the ${base}px grid.` : `${val}px is off the grid by ${r(val - down, 2)}px.`, val % base === 0 ? "good" : "");
      const sc = $("#scale"); sc.textContent = "";
      const names = ["3xs", "2xs", "xs", "sm", "md", "lg", "xl", "2xl", "3xl", "4xl", "5xl"];
      const steps = [0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10, 12];
      const css = [];
      steps.forEach((m, i) => { const v = r(base * m, 2); css.push(`  --space-${names[i]}: ${v}px;`); sc.append(el("li", {}, el("span", { text: `--space-${names[i]}` }), el("span", { style: "display:flex;align-items:center;gap:10px" }, el("i", { style: `display:inline-block;height:10px;width:${Math.min(v, 300)}px;background:var(--accent);border-radius:3px` }), el("b", { class: "dv-copy", text: v + "px" })))); });
      $("#css").value = `:root {\n${css.join("\n")}\n}`;
    };
    $("#app").addEventListener("input", run);
    $("#copy").onclick = () => DV.copy($("#css").value, $("#copy"));
    run();
  }
  if (tool === "golden") {
    const PHI = (1 + Math.sqrt(5)) / 2;
    const run = () => {
      const v = +$("#val").value || 0, ratio = +$("#ratio").value || PHI, base = +$("#base").value || 16;
      const host = $("#cards"); host.textContent = "";
      const add = (k, x) => host.append(el("div", { class: "dv-card" }, el("span", { text: k }), el("b", { text: x })));
      add("Larger part (a)", r(v / ratio, 2)); add("Smaller part (b)", r(v - v / ratio, 2)); add(`\u00d7 ratio`, r(v * ratio, 2)); add(`\u00f7 ratio`, r(v / ratio, 2)); add("Ratio", r(ratio, 5));
      DV.status(`${v} splits into ${r(v / ratio, 2)} and ${r(v - v / ratio, 2)}.`);
      const sc = $("#scale"); sc.textContent = ""; const css = [];
      const labels = ["xs", "sm", "base", "lg", "xl", "2xl", "3xl", "4xl"];
      labels.forEach((l, i) => { const px = base * ratio ** (i - 2); css.push(`  --text-${l}: ${r(px / 16, 3)}rem; /* ${r(px, 1)}px */`); sc.append(el("li", { style: "align-items:baseline" }, el("span", { text: `--text-${l}  ${r(px, 1)}px` }), el("b", { style: `font-family:var(--font-serif, Georgia, serif);font-weight:400;font-size:${Math.min(px, 90)}px;line-height:1.1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:60%`, text: "Aa" }))); });
      $("#css").value = `:root {\n${css.join("\n")}\n}`;
    };
    $("#app").addEventListener("input", run); $("#app").addEventListener("change", run);
    $("#copy").onclick = () => DV.copy($("#css").value, $("#copy"));
    run();
  }
})();
