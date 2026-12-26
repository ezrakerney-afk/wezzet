// Tunes each tracker on practice mock markets, learns weights, then scores everything on fresh
// test markets and "null" markets (where trackers carry no information). Writes assets/signals-results.json.
// Run: node scripts/signals-tune.mjs
import { createRequire } from "module";
import fs from "fs";
const require = createRequire(import.meta.url);
const W = require("../assets/signals-model.js");
const TRAIN = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], TEST = [101, 102, 103, 104, 105, 106, 107, 108, 109, 110], NULLS = [201, 202, 203, 204, 205, 206];
const START = 250, LAG = 5;
const worlds = (seeds, o = {}) => seeds.map((s) => { const M = W.simulate({ seed: s, ...o }); return { M, preps: W.prepAll(M) }; });

// pooled correlation between a tracker's reading LAG days before each report and the surprise
function edge(ws, tk, F) {
  const xs = [], ys = [];
  for (const { M, preps } of ws) M.firms.forEach((f, i) => {
    if (!preps[i][tk.id]) return;
    for (const e of f.earnings) { if (e.t < START) continue; const x = W.feature(tk, preps[i][tk.id], e.t - LAG, F, false); if (x != null) { xs.push(x); ys.push(e.S); } }
  });
  return { r: xs.length > 30 ? W.spearman(xs, ys) : 0, n: xs.length };
}
// level windows are whole weeks, so weekday patterns cancel out
const grids = {
  signed: { half: [15, 30, 45, 90, 180], scale: [0.5, 0.9, 1.5] },
  rate: { recent: [30, 60, 90, 120], hist: [240, 365] },
  level: { recent: [7, 14, 21, 42, 63], hist: [90, 180, 365], gap: [10, 30] },
  ratio: { recent: [14, 28, 42, 63, 91], prior: [5, 15, 30, 60], gap: [10, 30] }
};
function combos(g) { let out = [{}]; for (const k of Object.keys(g)) out = out.flatMap((o) => g[k].map((v) => ({ ...o, [k]: v }))); return out; }

const t0 = Date.now();
const train = worlds(TRAIN);
const learned = { w: {}, feat: {} }, tuneLog = {};
for (const tk of W.TRACKERS) {
  const g = grids[tk.kind === "events" ? tk.mode : tk.kind];
  // score each setting by what we actually trade: the final strategy using this tracker alone
  const sharpe = (c) => { learned.feat[tk.id] = c; W.setLearned(learned); return train.reduce((a, { M, preps }) => a + W.backtest(M, W.VERSIONS[4], { only: [tk.id], preps, start: START }).stats.sharpe, 0) / train.length; };
  const base = sharpe({});
  let best = { c: {}, s: base };
  for (const c of combos(g)) { const F = { ...tk.feat, ...c }; if (F.hist != null && F.minHist != null && F.hist - (F.gap || 0) < F.minHist) continue; const s = sharpe(c); if (s > best.s + 0.02) best = { c, s }; } // keep defaults unless clearly better
  learned.feat[tk.id] = best.c; W.setLearned(learned);
  const e = edge(train, tk, W.featCfg(tk));
  tuneLog[tk.id] = { before: +base.toFixed(3), after: +best.s.toFixed(3), edge: +e.r.toFixed(3), settings: best.c };
  console.log(tk.id.padEnd(13), "train sharpe", base.toFixed(2), "->", best.s.toFixed(2), JSON.stringify(best.c));
}
W.setLearned(learned);

// weights: least squares of surprise on all tracker readings (missing = 0), no negative weights
function fitWeights(ws) {
  const ids = W.TRACKERS.map((t) => t.id), X = [], y = [];
  for (const { M, preps } of ws) M.firms.forEach((f, i) => {
    for (const e of f.earnings) {
      if (e.t < START) continue;
      const row = ids.map((id) => { const tk = W.TR[id]; const x = W.feature(tk, preps[i][id], e.t - LAG, W.featCfg(tk), false); return x == null ? 0 : x; });
      if (row.some((x) => x !== 0)) { X.push(row); y.push(e.S); }
    }
  });
  let active = ids.map(() => true), w;
  for (let it = 0; it < ids.length; it++) {
    const k = ids.length, A = Array.from({ length: k }, () => new Array(k).fill(0)), b = new Array(k).fill(0);
    X.forEach((r, n) => { for (let a = 0; a < k; a++) { if (!active[a]) continue; b[a] += r[a] * y[n]; for (let c = 0; c < k; c++) if (active[c]) A[a][c] += r[a] * r[c]; } });
    for (let a = 0; a < k; a++) A[a][a] += active[a] ? X.length * 0.05 : 1; // ridge
    w = solve(A, b);
    const neg = w.map((x, a) => active[a] && x < 0);
    if (!neg.some(Boolean)) break;
    neg.forEach((n, a) => { if (n) active[a] = false; });
  }
  const mx = Math.max(...w.map((x, a) => (active[a] ? x : 0)));
  const out = {}; ids.forEach((id, a) => { out[id] = active[a] && mx > 0 ? +(w[a] / mx).toFixed(3) : 0; });
  return out;
}
function solve(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < n; i++) { let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r; [M[i], M[p]] = [M[p], M[i]]; for (let r = 0; r < n; r++) { if (r === i) continue; const f = M[r][i] / M[i][i]; for (let c = i; c <= n; c++) M[r][c] -= f * M[i][c]; } }
  return M.map((r, i) => r[n] / r[i]);
}
// Weights: each tracker's practice-market Sharpe, squared (zero if it lost money). This beat a
// least-squares fit on surprises (Sharpe 1.86 vs 1.72 on the practice markets), so we use it.
const ridge = fitWeights(train);
const mx = Math.max(...W.TRACKERS.map((t) => Math.max(0, tuneLog[t.id].after) ** 2));
for (const t of W.TRACKERS) learned.w[t.id] = +((Math.max(0, tuneLog[t.id].after) ** 2) / mx).toFixed(3);
console.log("ridge would give", JSON.stringify(ridge));
console.log("weights", JSON.stringify(learned.w));
W.setLearned(learned);

// evaluate
const agg = (list) => { const keys = Object.keys(list[0]); const o = {}; for (const k of keys) { const v = list.map((s) => s[k]); const m = v.reduce((a, b) => a + b, 0) / v.length; o[k] = +m.toFixed(4); o[k + "_sd"] = +Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length).toFixed(4); } return o; };
const test = worlds(TEST), nulls = worlds(NULLS, { strength: 0 });
const v5 = W.VERSIONS[4], res = { trackers: {}, versions: {}, nullTrackers: {}, nullVersions: {} };
for (const tk of W.TRACKERS) {
  res.trackers[tk.id] = agg(test.map(({ M, preps }) => W.backtest(M, v5, { only: [tk.id], preps, start: START }).stats));
  res.nullTrackers[tk.id] = agg(nulls.map(({ M, preps }) => W.backtest(M, v5, { only: [tk.id], preps, start: START }).stats));
  res.trackers[tk.id].coverage = +(test.reduce((a, { M }) => a + M.firms.filter((f) => f.tr[tk.id]).length / M.firms.length, 0) / test.length).toFixed(3);
  console.log(tk.id.padEnd(13), "test sharpe", res.trackers[tk.id].sharpe.toFixed(2), "hit", res.trackers[tk.id].hit.toFixed(3), "ic", res.trackers[tk.id].ic.toFixed(3), "| null sharpe", res.nullTrackers[tk.id].sharpe.toFixed(2));
}
for (const v of W.VERSIONS) {
  res.versions[v.id] = agg(test.map(({ M, preps }) => W.backtest(M, v, { preps, start: START }).stats));
  res.nullVersions[v.id] = agg(nulls.map(({ M, preps }) => W.backtest(M, v, { preps, start: START }).stats));
  console.log(v.id, v.name.padEnd(20), "test sharpe", res.versions[v.id].sharpe.toFixed(2), "cagr", res.versions[v.id].cagr.toFixed(3), "hit", res.versions[v.id].hit.toFixed(3), "| null sharpe", res.nullVersions[v.id].sharpe.toFixed(2));
}
// same final strategy, but only allowed to bet on niche small companies, or only on widely followed ones
res.byType = {};
for (const [k, types] of [["niche", ["niche"]], ["big", ["saas", "consumer"]]]) {
  res.byType[k] = agg(test.map(({ M, preps }) => W.backtest(M, v5, { preps, start: START, types }).stats));
  console.log("v5 only", k, "sharpe", res.byType[k].sharpe.toFixed(2), "hit", res.byType[k].hit.toFixed(3));
}
const mk = agg(test.map(({ M }) => { const eq = W.marketCurve(M, START); const d = eq.slice(1).map((x, i) => x / eq[i] - 1); const m = d.reduce((a, b) => a + b, 0) / d.length, s = Math.sqrt(d.reduce((a, b) => a + (b - m) ** 2, 0) / d.length); return { cagr: Math.pow(eq[eq.length - 1], 252 / (eq.length - 1)) - 1, sharpe: m / s * Math.sqrt(252) }; }));
res.market = mk;
const ds = (eq) => eq.filter((_, i) => i % 5 === 0).map((x) => +x.toFixed(4));
const ex = test[0];
res.curves = { seed: TEST[0], market: ds(W.marketCurve(ex.M, START)), versions: {}, trackers: {} };
for (const v of W.VERSIONS) res.curves.versions[v.id] = ds(W.backtest(ex.M, v, { preps: ex.preps, start: START }).equity);
for (const tk of W.TRACKERS) res.curves.trackers[tk.id] = ds(W.backtest(ex.M, v5, { only: [tk.id], preps: ex.preps, start: START }).equity);
const out = { generated: new Date().toISOString(), setup: { train: TRAIN, test: TEST, nulls: NULLS, firms: 100, days: 1008, start: START }, learned, tune: tuneLog, ...res };
fs.writeFileSync(new URL("../assets/signals-results.json", import.meta.url), JSON.stringify(out));
console.log("done in", ((Date.now() - t0) / 1000).toFixed(1), "s");
