// Picks the paper-trading targets from today's combined score (run by the daily signals Action).
// Writes assets/signals/paper-targets.json; the site's /api/paper/rebalance trades an Alpaca PAPER account to match it.
import fs from "fs";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const W = require("../assets/signals-model.js");
const root = new URL("..", import.meta.url).pathname;
const N = 10;

const res = JSON.parse(fs.readFileSync(root + "assets/signals-results.json", "utf8"));
W.setLearned(res.learned);
const data = JSON.parse(fs.readFileSync(root + "assets/signals/data.json", "utf8"));
const live = W.scoreReal(data, W.VERSIONS[3]);
// US listings only (Alpaca can't trade foreign tickers like UBI.PA or 9684.T); only names the model likes
const picks = live.rows
  .filter((r) => r.score != null && r.score > 0 && /^[A-Z]{1,5}$/.test(r.ticker))
  .slice(0, N + 5) // spares: the site skips names Alpaca can't trade and keeps the top N
  .map((r) => ({ ticker: r.ticker, name: r.name, score: Math.round(r.score * 100) / 100 }));
const out = { date: data.updated.slice(0, 10), n: N, rule: "Top " + N + " US stocks by combined score, equal weight, rebalanced each trading day", picks };
fs.writeFileSync(root + "assets/signals/paper-targets.json", JSON.stringify(out, null, 1) + "\n");
console.log(out.date, picks.slice(0, N).map((p) => p.ticker).join(" "), "| spares:", picks.slice(N).map((p) => p.ticker).join(" "));
