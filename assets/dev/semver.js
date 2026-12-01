/* SemVer calculator: parse, compare, bump, and test npm-style ranges. */
(() => {
  const { $, el } = DV;
  const RE = /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/;
  const parse = (s) => { const m = RE.exec(String(s).trim()); if (!m) return null; return { major: +m[1], minor: +m[2], patch: +m[3], pre: m[4] ? m[4].split(".") : [], build: m[5] || "" }; };
  const str = (v, build = true) => `${v.major}.${v.minor}.${v.patch}${v.pre.length ? "-" + v.pre.join(".") : ""}${build && v.build ? "+" + v.build : ""}`;
  function cmp(a, b) {
    for (const k of ["major", "minor", "patch"]) if (a[k] !== b[k]) return a[k] > b[k] ? 1 : -1;
    if (!a.pre.length || !b.pre.length) return a.pre.length === b.pre.length ? 0 : a.pre.length ? -1 : 1;
    for (let i = 0; i < Math.max(a.pre.length, b.pre.length); i++) {
      const x = a.pre[i], y = b.pre[i];
      if (x === undefined) return -1; if (y === undefined) return 1;
      const nx = /^\d+$/.test(x), ny = /^\d+$/.test(y);
      if (nx && ny) { if (+x !== +y) return +x > +y ? 1 : -1; }
      else if (nx !== ny) return nx ? -1 : 1;
      else if (x !== y) return x > y ? 1 : -1;
    }
    return 0;
  }
  function bump(v, kind, id = "beta") {
    const n = { ...v, pre: [...v.pre], build: "" };
    if (kind === "major") { if (!(v.pre.length && v.minor === 0 && v.patch === 0)) n.major++; n.minor = 0; n.patch = 0; n.pre = []; }
    else if (kind === "minor") { if (!(v.pre.length && v.patch === 0)) n.minor++; n.patch = 0; n.pre = []; }
    else if (kind === "patch") { if (!v.pre.length) n.patch++; n.pre = []; }
    else if (kind === "prerelease") { if (v.pre.length && v.pre[0] === id && /^\d+$/.test(v.pre[v.pre.length - 1])) n.pre[n.pre.length - 1] = String(+n.pre[n.pre.length - 1] + 1); else { if (!v.pre.length) n.patch++; n.pre = [id, "0"]; } }
    else { n[{ premajor: "major", preminor: "minor", prepatch: "patch" }[kind]]++; if (kind === "premajor") { n.minor = 0; n.patch = 0; } if (kind === "preminor") n.patch = 0; n.pre = [id, "0"]; }
    return n;
  }
  // ---- ranges (npm style) -> list of comparator sets ----
  function partial(s) { const m = /^v?(\d+|[xX*])(?:\.(\d+|[xX*]))?(?:\.(\d+|[xX*]))?(?:-([\w.-]+))?(?:\+[\w.-]+)?$/.exec(s); if (!m) throw new Error(`Can't read \u201C${s}\u201D in the range`); const w = (x) => x === undefined || /^[xX*]$/.test(x); return { M: w(m[1]) ? null : +m[1], m: w(m[2]) ? null : +m[2], p: w(m[3]) ? null : +m[3], pre: m[4] ? m[4].split(".") : [] }; }
  const V = (M, m, p, pre = []) => ({ major: M, minor: m, patch: p, pre, build: "" });
  const U = (M, m, p) => ({ major: M, minor: m, patch: p, pre: ["0"], build: "", syn: true }); // exclusive upper bound below any pre-release
  function setFor(part) {
    part = part.trim().replace(/(>=|<=|>|<|=|~|\^)\s+/g, "$1");
    const hy = part.match(/^(\S+)\s+-\s+(\S+)$/);
    if (hy) { const a = partial(hy[1]), b = partial(hy[2]); const lo = [">=", V(a.M ?? 0, a.m ?? 0, a.p ?? 0, a.pre)]; const hi = b.M == null ? null : b.m == null ? ["<", U(b.M + 1, 0, 0)] : b.p == null ? ["<", U(b.M, b.m + 1, 0)] : ["<=", V(b.M, b.m, b.p, b.pre)]; return [lo, hi].filter(Boolean); }
    if (!part || part === "*" || /^[xX]$/.test(part)) return [[">=", V(0, 0, 0)]];
    const out = [];
    for (const tok of part.split(/\s+/)) {
      const m = /^(>=|<=|>|<|=|~>|~|\^)?(.*)$/.exec(tok); const op = m[1] || "", p = partial(m[2]);
      const lo = V(p.M ?? 0, p.m ?? 0, p.p ?? 0, p.pre);
      if (op === "^") { out.push([">=", lo]); out.push(["<", p.M > 0 || p.M == null || p.m == null ? U((p.M ?? 0) + 1, 0, 0) : p.m > 0 || p.p == null ? U(0, (p.m ?? 0) + 1, 0) : U(0, 0, (p.p ?? 0) + 1)]); }
      else if (op === "~" || op === "~>") { out.push([">=", lo]); out.push(["<", p.m == null ? U(p.M + 1, 0, 0) : U(p.M, p.m + 1, 0)]); }
      else if (p.M == null) out.push([">=", V(0, 0, 0)]);
      else if (p.m == null || p.p == null) {
        const hi = p.m == null ? U(p.M + 1, 0, 0) : U(p.M, p.m + 1, 0);
        if (op === "" || op === "=") { out.push([">=", lo]); out.push(["<", hi]); }
        else if (op === ">") out.push([">=", hi]); else if (op === "<=") out.push(["<", hi]); else out.push([op, lo]);
      } else out.push([op === "=" ? "" : op, lo]);
    }
    return out;
  }
  function satisfies(v, range) {
    return range.split("||").some((part) => {
      const set = setFor(part);
      const ok = set.every(([op, c]) => { const r = cmp(v, c); return op === ">=" ? r >= 0 : op === ">" ? r > 0 : op === "<=" ? r <= 0 : op === "<" ? r < 0 : r === 0; });
      if (!ok) return false;
      // npm rule: a pre-release only matches when a comparator names the same version with a pre-release tag
      if (v.pre.length) return set.some(([, c]) => c.pre.length && !c.syn && c.major === v.major && c.minor === v.minor && c.patch === v.patch);
      return true;
    });
  }
  const explain = (range) => range.split("||").map((p) => setFor(p).map(([op, c]) => `${op || "="}${c.syn ? `${c.major}.${c.minor}.${c.patch}` : str(c)}`).join(" ")).join("  or  ");
  function run() {
    const v = parse($("#v").value), cards = $("#cards");
    cards.textContent = "";
    if (!v) { DV.status($("#v").value.trim() ? "Not a valid semantic version. It should look like 1.4.2 or 2.0.0-beta.1" : "", "bad"); $("#bumps").textContent = ""; }
    else {
      DV.status("Valid semantic version" + (v.major === 0 ? ". Major version 0 means anything may change." : ""), "good");
      [["Major", v.major], ["Minor", v.minor], ["Patch", v.patch], ["Pre-release", v.pre.join(".") || "none"], ["Build", v.build || "none"], ["Stable", v.pre.length ? "no" : "yes"]].forEach(([k, x]) => cards.append(el("div", { class: "dv-card" }, el("span", { text: k }), el("b", { text: String(x) }))));
      const b = $("#bumps"); b.textContent = "";
      const id = $("#preid").value.trim() || "beta";
      ["major", "minor", "patch", "premajor", "preminor", "prepatch", "prerelease"].forEach((k) => b.append(el("li", {}, el("span", { text: k }), el("b", { class: "dv-copy", title: "Click to copy", text: str(bump(v, k, id), false) }))));
    }
    // compare
    const a = parse($("#v").value), c = parse($("#v2").value);
    $("#cmp").textContent = a && c ? `${str(a)} ${["is lower than", "is equal to", "is higher than"][cmp(a, c) + 1]} ${str(c)}` : $("#v2").value.trim() ? "Enter two valid versions to compare." : "";
    // range
    const r = $("#range").value.trim(), rv = $("#rv").value.split(/[\s,]+/).filter(Boolean);
    const res = $("#rres"); res.textContent = "";
    if (r) {
      try {
        $("#rexp").textContent = "Means: " + explain(r);
        rv.forEach((x) => { const p = parse(x); res.append(el("li", {}, el("span", { text: x }), el("b", { style: `color:var(--${!p ? "bad" : satisfies(p, r) ? "good" : "bad"})`, text: !p ? "not a version" : satisfies(p, r) ? "\u2713 matches" : "\u2717 no match" }))); });
        const ok = rv.map(parse).filter((p) => p && satisfies(p, r)).sort(cmp);
        if (ok.length) res.append(el("li", {}, el("span", { text: "Highest match" }), el("b", { text: str(ok[ok.length - 1]) })));
      } catch (e) { $("#rexp").textContent = e.message; }
    } else $("#rexp").textContent = "";
    // sort list
    const list = $("#sortin").value.split(/[\s,]+/).filter(Boolean);
    const good = list.map(parse).filter(Boolean).sort(cmp);
    $("#sorted").textContent = list.length ? good.map((x) => str(x)).join("  <  ") + (good.length < list.length ? `   (${list.length - good.length} invalid skipped)` : "") : "";
  }
  $("#app").addEventListener("input", DV.debounce(run, 100));
  run();
})();
