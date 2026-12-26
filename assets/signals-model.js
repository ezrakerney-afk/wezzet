/* Wezzet market signals: trackers, mock market, features, strategies and backtest.
   Shared by the /signals page and scripts/signals-tune.mjs. No dependencies. */
(function (root) {
  "use strict";

  /* ---------- seeded random numbers, so every run can be repeated ---------- */
  function rng(seed) {
    var a = (seed >>> 0) || 1, spare = null;
    var r = function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    r.norm = function () { if (spare !== null) { var s = spare; spare = null; return s; } var u = 0; while (u === 0) u = r(); var v = r(), m = Math.sqrt(-2 * Math.log(u)); spare = m * Math.sin(2 * Math.PI * v); return m * Math.cos(2 * Math.PI * v); };
    r.pois = function (l) { if (l <= 0) return 0; if (l > 30) return Math.max(0, Math.round(l + Math.sqrt(l) * r.norm())); var L = Math.exp(-l), k = 0, p = 1; do { k++; p *= r(); } while (p > L); return k - 1; };
    r.binom = function (n, p) { if (n <= 0) return 0; if (n < 40) { var k = 0; for (var i = 0; i < n; i++) if (r() < p) k++; return k; } return Math.min(n, Math.max(0, Math.round(n * p + Math.sqrt(n * p * (1 - p)) * r.norm()))); };
    return r;
  }
  var logistic = function (x) { return 1 / (1 + Math.exp(-x)); };
  var clip = function (x, a) { return Math.max(-a, Math.min(a, x)); };

  /* ---------- the trackers ----------
     kind "events": dated events with a sign (+ good, - bad). mode "signed" sums them with decay;
                    mode "rate" compares how often they happen now against the company's normal.
     kind "level":  one number a day. dir says whether up is good (+1) or bad (-1).
     kind "ratio":  a daily count n and a count k of "bad" items (k/n is the share).
     sim:  how the tracker behaves in the mock market (our best guess at the real thing):
           lead = days ahead of true demand it sees (negative = behind), load = how strongly,
           cov = share of companies it covers by type, and its noise and quirks.
     feat: the settings the strategy uses to read it (tuned on practice markets). */
  var TRACKERS = [
    { id: "pricing", name: "Pricing page changes", short: "Pricing", kind: "events", mode: "signed", dir: 1,
      about: "Daily snapshot of public pricing pages. Price up, free tier cut, shorter trial or promo removed = demand strong. The reverse = sales weak.",
      source: "Company pricing pages", sim: { cov: { saas: 0.8, consumer: 0.4 , niche: 0.2 }, lead: 25, rate: 0.005, load: 1.7, misread: 0.12, junk: 0.0015 },
      feat: { half: 45, scale: 0.9 } },
    { id: "jobAge", name: "How long sales jobs stay open", short: "Job age", kind: "level", dir: -1,
      about: "Median days that open sales and support roles have been posted. Filled fast = company expects growth. Left open = quiet freeze.",
      source: "Greenhouse, Lever and Ashby job boards", sim: { cov: { saas: 0.9, consumer: 0.8 , niche: 0.5 }, lead: 45, base: [25, 70], load: -12, pers: 0.97, noise: 7, rolesNoise: true, season: 9 },
      feat: { recent: 14, hist: 180, gap: 30, minHist: 40, floor: 2 } },
    { id: "jobCount", name: "Open job count trend", short: "Job count", kind: "level", dir: 1, log: true,
      about: "Total open roles. Growing = budget for growth. Shrinking = cuts. The common version of hiring data, here for comparison.",
      source: "Greenhouse, Lever and Ashby job boards", sim: { cov: { saas: 0.9, consumer: 0.8 , niche: 0.5 }, lead: 30, base: [3, 6], load: 0.12, pers: 0.985, noise: 0.04, season: 0, react: 0.6 },
      feat: { recent: 7, hist: 180, gap: 30, minHist: 40, floor: 0.02 } },
    { id: "quota", name: "New sales roles vs reposts", short: "Sales roles", kind: "ratio", dir: -1,
      about: "Of sales roles that appear, the share that are reposts of roles already pulled. New quota-carrying roles = growth plan. Reposts = churned or stalled hiring.",
      source: "Greenhouse, Lever and Ashby job boards", sim: { cov: { saas: 0.9, consumer: 0.8 , niche: 0.5 }, lead: 45, n: [0.1, 1.2], b: -1.5, load: 0.6 },
      feat: { recent: 45, hist: 240, gap: 45, minHist: 15, prior: 6 } },
    { id: "churn", name: "Cancel and switch talk in reviews", short: "Churn talk", kind: "ratio", dir: -1,
      about: "Share of new App Store reviews that mention cancelling, refunds, price, or switching to a rival. Churn shows here weeks before subscriber numbers.",
      source: "Apple App Store reviews", sim: { cov: { saas: 0.15, consumer: 0.8 , niche: 0.1 }, lead: -3, n: [10, 160], b: -2.6, load: 0.55, ar: 0.15, holiday: 0.3 },
      feat: { recent: 28, hist: 180, gap: 30, minHist: 150, prior: 30 } },
    { id: "stars", name: "One and two star review share", short: "Low stars", kind: "ratio", dir: -1,
      about: "Share of new reviews with 1 or 2 stars. Mostly driven by app bugs and updates, so we expect it to be weaker than churn talk.",
      source: "Apple App Store reviews", sim: { cov: { saas: 0.15, consumer: 0.8 , niche: 0.1 }, lead: -3, n: [10, 160], b: -1.4, load: 0.2, ar: 0.25, shocks: 0.01 },
      feat: { recent: 28, hist: 180, gap: 30, minHist: 150, prior: 30 } },
    { id: "appRank", name: "Top grossing app chart rank", short: "App rank", kind: "level", dir: 1, rank: true,
      about: "Rank in the US App Store top grossing chart. A climb means more in-app spending, which is revenue directly. Only covers big consumer apps.",
      source: "Apple top grossing chart", sim: { cov: { saas: 0, consumer: 0.55 , niche: 0.05 }, lead: 0, base: [-4.5, -1.5], load: 0.25, pers: 0.95, noise: 0.08, season: 0, promo: 0.01 },
      feat: { recent: 7, hist: 180, gap: 30, minHist: 40, floor: 0.05 } },
    { id: "wiki", name: "Wikipedia page views", short: "Wiki views", kind: "level", dir: 1, log: true,
      about: "Daily views of the company's Wikipedia page. Measures attention, which spikes on news and after big stock moves, so it can mislead.",
      source: "Wikimedia page view API", sim: { cov: { saas: 0.95, consumer: 0.95 , niche: 0.9 }, lead: 0, base: [6, 9], load: 0.06, pers: 0.6, noise: 0.25, season: 0, react: 4, spikes: 0.01 },
      feat: { recent: 14, hist: 180, gap: 30, minHist: 60, floor: 0.05 } },
    { id: "webRank", name: "Website traffic rank", short: "Web rank", kind: "level", dir: 1, rank: true,
      about: "Rank of the company's main site in the Tranco top million list (a 30 day average of several traffic sources). Slow but broad.",
      source: "Tranco list", sim: { cov: { saas: 0.9, consumer: 0.9 , niche: 0.7 }, lead: -10, base: [-10, -5], load: 0.06, pers: 0.993, noise: 0.03, season: 0 },
      feat: { recent: 7, hist: 180, gap: 30, minHist: 60, floor: 0.02 } },
    { id: "devDownloads", name: "Developer SDK downloads", short: "SDK downloads", kind: "level", dir: 1, log: true,
      about: "Daily downloads of the company's official npm and PyPI packages. Usage of developer platforms before it turns into a bill.",
      source: "npm and PyPI download stats", sim: { cov: { saas: 0.5, consumer: 0.05 , niche: 0 }, lead: 20, base: [8, 13], load: 0.1, pers: 0.9, noise: 0.06, season: 0, weekly: 0.35, trend: 0.0006 },
      feat: { recent: 28, hist: 180, gap: 30, minHist: 60, floor: 0.03 } },
    { id: "incidents", name: "Outages on status pages", short: "Outages", kind: "events", mode: "rate", dir: -1,
      about: "Incidents posted on the company's public status page. More outages than usual can push customers away. We expect this to be weak.",
      source: "Statuspage incident feeds", sim: { cov: { saas: 0.55, consumer: 0.3 , niche: 0.1 }, lead: 0, rate: 0.03, load: 0.15 },
      feat: { recent: 60, hist: 365, gap: 60, minHist: 120 } },
    /* niche trackers: small companies few analysts follow, where one odd public source maps to revenue */
    { id: "trials", name: "Clinical trial sites", short: "Trial sites", kind: "level", dir: 1, log: true, niche: true,
      about: "Number of hospital sites running a small biotech's active trials on ClinicalTrials.gov. More sites = trials enrolling and cash going into the pipeline. Fewer = trials winding down or pulled.",
      source: "ClinicalTrials.gov API", sim: { cov: { saas: 0, consumer: 0, niche: 0.3 }, lead: 30, base: [2, 5], load: 0.1, pers: 0.99, noise: 0.05, season: 0 },
      feat: { recent: 14, hist: 180, gap: 30, minHist: 40, floor: 0.03 } },
    { id: "faers", name: "FDA side effect reports for launch drugs", short: "FDA reports", kind: "level", dir: 1, log: true, niche: true,
      about: "Monthly count of FDA side effect reports naming a small drug maker's newly launched drugs. Reports rise with prescriptions, so the count tracks how a launch is going. The FDA posts them about 3 months late.",
      source: "openFDA adverse event API", sim: { cov: { saas: 0, consumer: 0, niche: 0.3 }, lead: -75, base: [1, 4], load: 0.25, pers: 0.9, noise: 0.35, season: 0, weekly: 0.5 },
      feat: { recent: 60, hist: 365, gap: 30, minHist: 90, floor: 0.1 } },
    { id: "gov", name: "New federal contract money", short: "Gov contracts", kind: "level", dir: 1, log: true, niche: true,
      about: "Dollars of new federal contract obligations to small defense and government IT companies on USAspending.gov. Money is obligated months before it shows up as revenue.",
      source: "USAspending.gov API", sim: { cov: { saas: 0, consumer: 0, niche: 0.3 }, lead: 60, base: [14, 19], load: 0.3, pers: 0.97, noise: 0.5, season: 0 },
      feat: { recent: 90, hist: 365, gap: 30, minHist: 120, floor: 0.2 } },
    { id: "steam", name: "Steam players of a publisher's games", short: "Steam players", kind: "level", dir: 1, log: true, niche: true,
      about: "Players online right now across a game publisher's top titles on Steam, read at the same hour each day. Engagement drives in-game spending and DLC sales, for publishers like Paradox, CD Projekt and Remedy.",
      source: "Steam Web API and SteamCharts", sim: { cov: { saas: 0, consumer: 0.05, niche: 0.3 }, lead: 0, base: [8, 12], load: 0.2, pers: 0.95, noise: 0.1, season: 0, weekly: 0.15, spikes: 0.02 },
      feat: { recent: 28, hist: 180, gap: 30, minHist: 60, floor: 0.05 } },
    { id: "discount", name: "Share of store items on sale", short: "Discounting", kind: "ratio", dir: -1, niche: true,
      about: "Share of products on small online brands' own Shopify stores marked down from their list price. Heavy discounting = stuck inventory and weak demand. We also log how many items are sold out.",
      source: "Shopify store product feeds", sim: { cov: { saas: 0, consumer: 0.1, niche: 0.3 }, lead: 0, n: [300, 2000], b: -1.5, load: 0.5, ar: 0.3, holiday: 0.8 },
      feat: { recent: 14, hist: 180, gap: 30, minHist: 2000, prior: 50 } },
    { id: "snow", name: "Snowfall at a ski operator's resorts", short: "Snowfall", kind: "level", dir: 1, niche: true,
      about: "Season snowfall at Vail Resorts' biggest mountains compared with the last 10 years. Snow brings skiers and lift ticket sales, and the weather data is exact and free.",
      source: "Open-Meteo weather archive", sim: { cov: { saas: 0, consumer: 0, niche: 0.15 }, lead: 0, base: [-0.2, 0.2], load: 0.8, pers: 0.98, noise: 0.1, season: 0 },
      feat: { recent: 7, hist: 365, gap: 30, minHist: 60, floor: 0.2 } },
    { id: "stores", name: "Restaurant and venue locations", short: "Locations", kind: "level", dir: 1, log: true, niche: true,
      about: "Number of location pages in a fast-growing chain's sitemap. New pages appear before a store opens, so the count shows whether openings are on plan.",
      source: "Company sitemaps", sim: { cov: { saas: 0, consumer: 0.05, niche: 0.2 }, lead: 90, base: [4, 7], load: 0.03, pers: 0.995, noise: 0.005, season: 0 },
      feat: { recent: 14, hist: 365, gap: 30, minHist: 60, floor: 0.005 } }
  ];
  var TR = {}; TRACKERS.forEach(function (t) { TR[t.id] = t; });

  var PRICING_UP = ["price_up", "free_removed", "trial_shorter", "promo_removed"];
  var PRICING_DOWN = ["price_down", "free_added", "trial_longer", "promo_added"];
  var EVENT_W = { price_up: 1, price_down: 1, free_removed: 0.8, free_added: 0.8, trial_shorter: 0.5, trial_longer: 0.5, promo_removed: 0.4, promo_added: 0.4, incident: 1 };
  function eventSign(type) { return PRICING_UP.indexOf(type) >= 0 ? 1 : PRICING_DOWN.indexOf(type) >= 0 ? -1 : type === "incident" ? -1 : 0; }

  /* ---------- the mock market ----------
     Each company has a hidden demand growth rate g(t). Every 63 trading days it reports, and the
     stock jumps on the surprise against what analysts expected. Trackers see g early, late, or
     through noise and quirks (seasons, news spikes, stock-move reactions). strength 0 = a "null"
     market where trackers follow a separate random process and carry no information. */
  function simulate(o) {
    o = o || {};
    var N = o.N || 100, T = o.T || 1008, seed = o.seed || 1, only = o.trackers || null;
    var strength = o.strength == null ? 1 : o.strength, noise = o.noise == null ? 1 : o.noise;
    var R = rng(seed * 7919 + 13), Q = 63, PAD = 90, sd = 0.15, PHI = o.phi == null ? 0.8 : o.phi; // PHI = share of each quarter's change analysts already know
    var mkt = new Float64Array(T), firms = [], ret = [];
    for (var t = 0; t < T; t++) mkt[t] = 0.0003 + 0.009 * R.norm();
    var names = "Aster Bolt Cirrus Dyno Ember Flux Gale Halo Iris Jolt Kite Lumen Mesa Nova Onyx Pike Quill Rook Sable Tide Umbra Vale Wisp Xeno Yarrow Zest".split(" ");
    for (var i = 0; i < N; i++) {
      var mu = 0.12 + 0.08 * R.norm(), kap = 1 / 110, sig = sd * Math.sqrt(2 * kap);
      var g = new Float64Array(T + PAD), h = new Float64Array(T + PAD);
      g[0] = mu + sd * R.norm(); h[0] = mu + sd * R.norm();
      for (t = 1; t < T + PAD; t++) {
        g[t] = g[t - 1] + kap * (mu - g[t - 1]) + sig * R.norm() + (R() < 1 / 300 ? 0.2 * R.norm() : 0);
        h[t] = h[t - 1] + kap * (mu - h[t - 1]) + sig * R.norm() + (R() < 1 / 300 ? 0.2 * R.norm() : 0);
      }
      // pricing moves happen whether or not we watch the page, and they move revenue themselves:
      // a price rise adds to growth for a year (less for trials and promos). Companies raise prices
      // when demand looks strong about a month ahead.
      var acts = [], Ra = rng(seed * 15485863 + i * 7 + 3), BUMP = { price: 0.03, free: 0.02, trial: 0.012, promo: 0.008 };
      for (t = 0; t < T; t++) if (Ra() < TR.pricing.sim.rate) {
        var zz = (g[Math.min(T + PAD - 1, t + 25)] - mu) / sd, upA = Ra() < logistic(TR.pricing.sim.load * zz), pk = Ra() < 0.45 ? 0 : 1 + Math.floor(Ra() * 3);
        var size = [BUMP.price, BUMP.free, BUMP.trial, BUMP.promo][pk] * (upA ? 1 : -1);
        for (var u = t; u < Math.min(T + PAD, t + 252); u++) g[u] += size;
        acts.push({ t: t, up: upA, pick: pk });
      }
      var beta = 0.8 + 0.6 * R(), idio = 0.016 + 0.01 * R(), off = Math.floor(R() * Q);
      var f = { id: i, name: names[i % 26] + (i >= 26 ? " " + (Math.floor(i / 26) + 1) : ""), type: (function (u) { return u < 0.4 ? "saas" : u < 0.75 ? "consumer" : "niche"; })(R()), beta: beta, earnings: [], tr: {} };
      var lastRep = mu, r = new Float64Array(T), jump = new Float64Array(T);
      for (t = off + Q; t < T; t += Q) {
        var qg = 0; for (var k = t - Q; k < t; k++) qg += g[k]; qg /= Q;
        // analysts already know most of the change from their own channel checks (phi), so most
        // of the surprise is noise that no tracker can see, as in real markets
        var naive = 0.5 * lastRep + 0.5 * g[t - Q], phi = f.type === "niche" ? Math.max(0, PHI - 0.25) : PHI; // fewer analysts follow small niche companies
        var rep = qg + 0.04 * R.norm(), cons = naive + phi * (qg - naive) + 0.02 * R.norm(), S = rep - cons;
        lastRep = rep; f.earnings.push({ t: t, S: S }); jump[t] = 1.1 * S + 0.04 * R.norm();
      }
      for (t = 0; t < T; t++) r[t] = beta * mkt[t] + idio * R.norm() + jump[t] + (t > 0 ? 0.12 * (g[t] - g[t - 1]) : 0);
      ret.push(r);
      var zf = (function (g, h, mu) { return function (t2) { t2 = Math.min(T + PAD - 1, Math.max(0, t2)); return (strength * (g[t2] - mu) + (1 - strength) * (h[t2] - mu)) / sd; }; })(g, h, mu);
      // each tracker gets its own random stream so adding one never changes the others
      TRACKERS.forEach(function (tk, ti) {
        if (only && only.indexOf(tk.id) < 0) return;
        var Rt = rng(seed * 104729 + i * 131 + ti * 17 + 1);
        if (Rt() >= (tk.sim.cov[f.type] || 0)) return;
        f.tr[tk.id] = genTracker(tk, Rt, zf, r, T, noise, strength ? acts : null);
      });
      firms.push(f);
    }
    return { T: T, firms: firms, ret: ret, mkt: mkt, seed: seed, strength: strength };
  }

  function genTracker(tk, R, z, r, T, noise, acts) {
    var s = tk.sim, t, out;
    if (tk.id === "pricing" && acts) { // we see the real moves, a couple of days late, sometimes misread, plus redesign noise
      out = [];
      acts.forEach(function (a) { var up = R() < s.misread * noise ? !a.up : a.up; if (a.t + 2 < T) out.push({ t: a.t + 2, type: (up ? PRICING_UP : PRICING_DOWN)[a.pick] }); });
      for (t = 0; t < T - 2; t++) if (R() < s.junk * noise) { var al = PRICING_UP.concat(PRICING_DOWN); out.push({ t: t + 2, type: al[Math.floor(R() * al.length)] }); }
      return { events: out };
    }
    if (tk.kind === "events") {
      out = [];
      for (t = 0; t < T - 2; t++) {
        if (tk.mode === "signed") {
          if (R() < s.rate) {
            var up = R() < logistic(s.load * z(t + s.lead));
            if (R() < s.misread * noise) up = !up;
            var list = up ? PRICING_UP : PRICING_DOWN, pick = R() < 0.45 ? 0 : 1 + Math.floor(R() * 3);
            out.push({ t: t + 2, type: list[pick] }); // logged once it holds for 2 daily snapshots
          }
          if (R() < s.junk * noise) { var all = PRICING_UP.concat(PRICING_DOWN); out.push({ t: t + 2, type: all[Math.floor(R() * all.length)] }); }
        } else if (R() < s.rate * Math.exp(-s.load * z(t + s.lead))) out.push({ t: t, type: "incident" });
      }
      return { events: out };
    }
    if (tk.kind === "level") {
      var base = s.base[0] + (s.base[1] - s.base[0]) * R(), L = base, rolesN = 5 + 75 * R(), v = [], spike = 0, promo = 0, trend = s.trend ? s.trend * (0.5 + R()) : 0;
      for (t = 0; t < T; t++) {
        var season = s.season && (t % 252) > 225 ? s.season : 0;
        var react = s.react && t > 0 ? s.react * (Math.abs(r[t - 1]) - 0.015) + (tk.id === "jobCount" ? 0 : 0) : 0;
        if (tk.id === "jobCount" && t > 20) { var r20 = 0; for (var q = t - 20; q < t; q++) r20 += r[q]; react = s.react * r20 * 0.2; } // hiring budgets follow the stock a little
        L = s.pers * L + (1 - s.pers) * (base + s.load * z(t + s.lead) + season) + (trend || 0);
        if (s.spikes && R() < s.spikes) spike = 1 + 1.5 * R(); spike *= 0.7;
        if (s.promo && R() < s.promo) promo = 0.6 * R(); promo *= 0.9;
        var nz = s.noise * noise * R.norm() / (s.rolesNoise ? Math.sqrt(rolesN / 10) : 1);
        var wk = s.weekly && (t % 7) >= 5 ? -s.weekly : 0;
        var x = L + nz + spike + promo + wk + (tk.id === "wiki" ? react : 0);
        if (tk.id === "jobAge") x = Math.max(0, x);
        v.push(x);
      }
      return { v: v, raw: false };
    }
    // ratio
    var nB = Math.exp(Math.log(s.n[0]) + (Math.log(s.n[1]) - Math.log(s.n[0])) * R()), b = s.b + 0.5 * R.norm(), ar = 0, shock = 0, n = [], k = [];
    for (t = 0; t < T; t++) {
      ar = 0.9 * ar + (s.ar || 0) * noise * R.norm();
      if (s.shocks && R() < s.shocks) shock = 1.2; shock *= 0.85;
      var hol = s.holiday && (t % 252) < 15 ? s.holiday : 0;
      var p = logistic(b - s.load * z(t + s.lead) + hol + ar + shock), nn = R.pois(nB);
      n.push(nn); k.push(R.binom(nn, p));
    }
    return { n: n, k: k };
  }

  /* ---------- features: identical code for the mock market and the real data ---------- */
  function cum(arr, T, sq) { var c = new Float64Array(T + 1); for (var i = 0; i < T; i++) { var x = arr[i]; c[i + 1] = c[i] + (x == null || x !== x ? 0 : sq ? x * x : x); } return c; }
  function cumHas(arr, T) { var c = new Float64Array(T + 1); for (var i = 0; i < T; i++) c[i + 1] = c[i] + (arr[i] == null || arr[i] !== arr[i] ? 0 : 1); return c; }
  function win(c, a, b) { a = Math.max(0, a); b = Math.max(a, b); return c[b] - c[a]; }

  // data for one tracker of one company -> fast window sums
  function prep(tk, d, T) {
    if (!d) return null;
    if (tk.kind === "events") return { ev: (d.events || []).slice().sort(function (a, b) { return a.t - b.t; }), cnt: (function () { var a = new Float64Array(T); (d.events || []).forEach(function (e) { if (e.t >= 0 && e.t < T) a[e.t]++; }); return cum(a, T); })(), since: d.since == null ? 0 : d.since };
    if (tk.kind === "level") {
      var v = d.v.map(function (x) { return x == null ? null : tk.rank ? -Math.log(Math.max(1, x)) : tk.log ? Math.log(1 + Math.max(0, x)) : x; });
      if (d.raw === false) v = d.v; // mock data is already on the model scale
      return { s: cum(v, T), s2: cum(v, T, true), h: cumHas(v, T) };
    }
    return { n: cum(d.n, T), k: cum(d.k, T) };
  }

  function feature(tk, P, t, F, naive) {
    if (!P) return null;
    var e = t + 1;
    if (tk.kind === "events") {
      if (tk.mode === "signed") {
        if (t < P.since) return null; // before we started watching the page
        var s = 0;
        for (var i = 0; i < P.ev.length; i++) { var ev = P.ev[i]; if (ev.t > t) break; s += eventSign(ev.type) * (naive ? 1 : (EVENT_W[ev.type] || 0.5) * Math.exp(-(t - ev.t) / F.half)); }
        return naive ? s : Math.tanh(s / F.scale);
      }
      var span = t - P.since; if (span < F.minHist) return null;
      var rec = win(P.cnt, e - F.recent, e), recDays = Math.min(F.recent, span);
      if (naive) return -rec / recDays * 30;
      var hdays = Math.min(F.hist, span) - F.gap; if (hdays < 30) return null;
      var base = (win(P.cnt, e - F.gap - hdays, e - F.gap) + 0.5) / hdays, expct = base * recDays;
      return clip(-(rec - expct) / Math.sqrt(expct + 0.5), 3);
    }
    if (tk.kind === "level") {
      var rn = win(P.h, e - F.recent, e); if (!rn) return null;
      var rm = win(P.s, e - F.recent, e) / rn;
      if (naive) return tk.dir * rm;
      var hn = win(P.h, e - F.hist, e - F.gap); if (hn < F.minHist) return null;
      var hm = win(P.s, e - F.hist, e - F.gap) / hn, hv = Math.max(win(P.s2, e - F.hist, e - F.gap) / hn - hm * hm, 0);
      return clip(tk.dir * (rm - hm) / Math.sqrt(hv + F.floor * F.floor), 3);
    }
    var nR = win(P.n, e - F.recent, e), kR = win(P.k, e - F.recent, e); if (!nR) return null;
    if (naive) return tk.dir * kR / nR;
    var nH = win(P.n, e - F.hist, e - F.gap), kH = win(P.k, e - F.hist, e - F.gap); if (nH < F.minHist) return null;
    var pH = (kH + 1) / (nH + 2), pR = (kR + F.prior * pH) / (nR + F.prior), se = Math.sqrt(pH * (1 - pH) * (1 / (nR + F.prior) + 1 / nH));
    return clip(tk.dir * (pR - pH) / se, 3);
  }

  /* ---------- strategy versions: each row is one change we tested ---------- */
  var VERSIONS = [
    { id: "v1", name: "Raw levels", note: "Ranks companies on raw numbers against each other: longest-open jobs, most complaints, most price hikes ever.", naive: true, port: "quintile", demean: "z" },
    { id: "v2", name: "Change vs own past", note: "Compares each company with its own last 6 months instead of with other companies.", plain: true, port: "quintile", demean: false },
    { id: "v3", name: "Noise handling", note: "Shrinks small samples, lets old events fade, and removes swings every company shares (seasons, market mood).", port: "quintile", demean: true },
    { id: "v4", name: "Learned weights", note: "Weights each tracker by how well it called surprises in 20 practice markets. Trackers that didn't help get zero.", port: "quintile", demean: true, learned: true },
    { id: "v5", name: "Earnings timing", note: "Only bets on companies that report in the next 6 weeks, sizes by conviction, and hedges out market moves.", port: "earnings", demean: true, learned: true }
  ];
  var COMBINE = "z"; // each company's score = weighted sum / sqrt(sum of squared weights of the trackers that cover it)
  var LEARNED = { w: {}, feat: {} }; // filled in by scripts/signals-tune.mjs (see signals-results.json)
  function featCfg(tk, v) {
    var F = {}, k; for (k in tk.feat) F[k] = tk.feat[k];
    if (v && v.plain) { F.half = 1e9; F.prior = 0; F.floor = 1e-6; return F; }
    if (LEARNED.feat[tk.id]) for (k in LEARNED.feat[tk.id]) F[k] = LEARNED.feat[tk.id][k];
    return F;
  }
  function weightOf(id, v, only) {
    if (only) return only.indexOf(id) >= 0 ? 1 : 0;
    if (v && v.learned) return LEARNED.w[id] == null ? 1 : LEARNED.w[id];
    return 1;
  }

  // scores for all companies on day t. Returns {score[], comp: {id: []}}
  function scoreDay(M, preps, t, v, only) {
    var N = M.firms.length, comp = {}, score = new Array(N).fill(null), wsum = new Array(N).fill(0);
    TRACKERS.forEach(function (tk) {
      var w = weightOf(tk.id, v, only); if (!w) return;
      var F = featCfg(tk, v), xs = new Array(N);
      for (var i = 0; i < N; i++) xs[i] = feature(tk, preps[i][tk.id], t, F, v.naive);
      var vals = xs.filter(function (x) { return x != null; });
      if (v.demean && vals.length >= 5) {
        var m = vals.reduce(function (a, b) { return a + b; }, 0) / vals.length, sdv = 1;
        if (v.demean === "z") { sdv = Math.sqrt(vals.reduce(function (a, b) { return a + (b - m) * (b - m); }, 0) / vals.length) || 1; }
        for (i = 0; i < N; i++) if (xs[i] != null) xs[i] = (xs[i] - m) / sdv;
      }
      comp[tk.id] = xs;
      for (i = 0; i < N; i++) if (xs[i] != null) { score[i] = (score[i] || 0) + w * xs[i]; wsum[i] += w * w; }
    });
    // divide by a constant, so a company covered by more trackers can earn a stronger score
    var wall = 0; TRACKERS.forEach(function (tk) { wall += weightOf(tk.id, v, only); });
    for (var i = 0; i < N; i++) if (score[i] != null) score[i] /= (COMBINE === "z" ? Math.sqrt(Math.max(wsum[i], 1e-9)) : Math.sqrt(Math.max(wall, 1e-9)));
    return { score: score, comp: comp };
  }

  function prepAll(M) {
    return M.firms.map(function (f) { var o = {}; TRACKERS.forEach(function (tk) { o[tk.id] = prep(tk, f.tr[tk.id], M.T); }); return o; });
  }

  /* ---------- backtest ---------- */
  function backtest(M, v, opt) {
    opt = opt || {};
    var T = M.T, N = M.firms.length, start = opt.start || 250, reb = 5, cost = 0.001, preps = opt.preps || prepAll(M);
    var nextE = M.firms.map(function (f) { return f.earnings.map(function (e) { return e.t; }); });
    var w = new Float64Array(N), eq = [1], daily = [], ics = [], turnover = 0, scoreAt = [], hedge = 0, tcH = 0;
    for (var t = start; t < T - 1; t++) {
      if ((t - start) % reb === 0) {
        var sc = scoreDay(M, preps, t, v, opt.only).score;
        if (opt.types) for (var z0 = 0; z0 < N; z0++) if (opt.types.indexOf(M.firms[z0].type) < 0) sc[z0] = null;
        scoreAt.push({ t: t, sc: sc });
        var nw = v.port === "earnings" ? weightsEarnings(sc, nextE, t, M) : weightsQuintile(sc);
        if (nw.hedge != null) { tcH = Math.abs(nw.hedge - hedge) * 0.0002; hedge = nw.hedge; } else { hedge = 0; tcH = 0; }
        var tc = 0, band = v.port === "earnings" ? 0.4 : 0; // skip small re-sizings of a bet we already hold (saves trading costs)
        for (var i = 0; i < N; i++) {
          // earnings bets are held until the report unless the reading flips, which cuts trading costs
          if (band && w[i] && nw[i] && (w[i] > 0) === (nw[i] > 0)) continue;
          var dlt = Math.abs(nw[i] - w[i]); turnover += dlt; tc += dlt * cost; w[i] = nw[i];
        }
        tc += tcH; daily.push(-tc); eq[eq.length - 1] *= (1 - tc);
        if (t + 22 < T) {
          var xs = [], ys = [];
          for (i = 0; i < N; i++) if (sc[i] != null) { var fr = 0; for (var d = t + 1; d <= t + 21; d++) fr += M.ret[i][d] - M.firms[i].beta * M.mkt[d]; xs.push(sc[i]); ys.push(fr); }
          if (xs.length > 8) ics.push(spearman(xs, ys));
        }
      }
      var pr = hedge * M.mkt[t + 1]; for (var j = 0; j < N; j++) if (w[j]) pr += w[j] * M.ret[j][t + 1];
      daily.push(pr); eq.push(eq[eq.length - 1] * (1 + pr));
    }
    var hits = 0, tries = 0;
    M.firms.forEach(function (f, i) {
      f.earnings.forEach(function (e) {
        if (e.t <= start + 1) return; var s = null;
        for (var q = scoreAt.length - 1; q >= 0; q--) if (scoreAt[q].t < e.t) { s = scoreAt[q].sc[i]; break; }
        if (s == null || Math.abs(s) < 1e-9) return; tries++; if ((s > 0) === (e.S > 0)) hits++;
      });
    });
    return { equity: eq, stats: stats(daily, eq, hits, tries, ics, turnover / ((T - start) / 252)) };
  }
  function weightsQuintile(sc) {
    var N = sc.length, idx = [], w = new Float64Array(N); for (var i = 0; i < N; i++) if (sc[i] != null) idx.push(i);
    if (idx.length < 10) return w;
    idx.sort(function (a, b) { return sc[a] - sc[b]; });
    var q = Math.max(1, Math.floor(idx.length / 5));
    for (i = 0; i < q; i++) { w[idx[i]] = -0.5 / q; w[idx[idx.length - 1 - i]] = 0.5 / q; }
    return w;
  }
  function weightsEarnings(sc, nextE, t, M) {
    // bet on companies reporting within 30 trading days, sized by conviction; gross book = 1.
    // Whatever market exposure is left is hedged with the index (w.hedge), so this also works
    // when a tracker covers only a handful of companies and all its readings point one way.
    var N = sc.length, w = new Float64Array(N), gross = 0, b = 0;
    for (var i = 0; i < N; i++) {
      if (sc[i] == null) continue;
      if (!nextE[i].some(function (et) { return et > t && et - t <= 30; })) continue;
      var x = clip(sc[i], 2.5); if (Math.abs(x) < 0.25) continue;
      w[i] = x; gross += Math.abs(x);
    }
    var cap = Math.max(gross, 4); // with few bets, don't put the whole book in one or two names
    for (i = 0; i < N; i++) { w[i] /= cap; b += w[i] * M.firms[i].beta; }
    w.hedge = -b;
    return w;
  }
  function spearman(x, y) {
    var rk = function (a) { // tied values share their average rank (many readings are exactly 0)
      var o = a.map(function (v, i) { return [v, i]; }).sort(function (p, q) { return p[0] - q[0]; }), r = new Array(a.length);
      for (var i = 0; i < o.length;) { var j = i; while (j + 1 < o.length && o[j + 1][0] === o[i][0]) j++; for (var k = i; k <= j; k++) r[o[k][1]] = (i + j) / 2; i = j + 1; }
      return r;
    };
    var a = rk(x), b = rk(y), n = x.length, ma = 0, mb = 0, sab = 0, saa = 0, sbb = 0, i;
    for (i = 0; i < n; i++) { ma += a[i]; mb += b[i]; } ma /= n; mb /= n;
    for (i = 0; i < n; i++) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) * (a[i] - ma); sbb += (b[i] - mb) * (b[i] - mb); }
    return saa && sbb ? sab / Math.sqrt(saa * sbb) : 0;
  }
  function stats(daily, eq, hits, tries, ics, turn) {
    var n = daily.length, m = 0, v = 0; daily.forEach(function (x) { m += x; }); m /= n; daily.forEach(function (x) { v += (x - m) * (x - m); }); v /= n;
    var peak = 1, dd = 0; eq.forEach(function (x) { peak = Math.max(peak, x); dd = Math.min(dd, x / peak - 1); });
    var years = (eq.length - 1) / 252;
    return { cagr: Math.pow(Math.max(eq[eq.length - 1], 1e-9), 1 / years) - 1, vol: Math.sqrt(v * 252), sharpe: v ? m / Math.sqrt(v) * Math.sqrt(252) : 0, maxdd: dd, hit: tries ? hits / tries : 0, bets: tries, ic: ics.length ? ics.reduce(function (a, b) { return a + b; }, 0) / ics.length : 0, turnover: turn };
  }
  function marketCurve(M, start) {
    var eq = [1]; for (var t = (start || 250); t < M.T - 1; t++) { var s = 0; for (var i = 0; i < M.firms.length; i++) s += M.ret[i][t + 1]; eq.push(eq[eq.length - 1] * (1 + s / M.firms.length)); }
    return eq;
  }

  /* ---------- real data ----------
     data.json: { start, updated, companies: { TICKER: { name, tr: { trackerId: shape } , px: {start, v[]} } } }
     shapes use day offsets from data.start: level {start, v[]}, ratio {start, n[], k[]}, events {since, events:[{d, type}]} */
  function dayIndex(d0, d) { return Math.round((Date.parse(d) - Date.parse(d0)) / 864e5); }
  function realFirms(data) {
    var d0 = data.start, T = dayIndex(d0, data.updated.slice(0, 10)) + 1;
    var firms = Object.keys(data.companies).map(function (tk) {
      var C = data.companies[tk], f = { ticker: tk, name: C.name, tr: {}, px: null };
      TRACKERS.forEach(function (t) {
        var d = C.tr && C.tr[t.id]; if (!d) return;
        if (t.kind === "events") f.tr[t.id] = { since: dayIndex(d0, d.since || d0), events: (d.events || []).map(function (e) { return { t: dayIndex(d0, e.d), type: e.type }; }) };
        else {
          var o = dayIndex(d0, d.start), shaped = t.kind === "level" ? { v: new Array(T).fill(null) } : { n: new Array(T).fill(0), k: new Array(T).fill(0) };
          var len = (d.v || d.n).length;
          for (var j = 0; j < len; j++) { var ti = o + j; if (ti < 0 || ti >= T) continue; if (t.kind === "level") shaped.v[ti] = d.v[j]; else { shaped.n[ti] = d.n[j] || 0; shaped.k[ti] = d.k[j] || 0; } }
          f.tr[t.id] = shaped;
        }
      });
      if (C.px) { var o2 = dayIndex(d0, C.px.start), px = new Array(T).fill(null); C.px.v.forEach(function (x, j) { if (o2 + j >= 0 && o2 + j < T) px[o2 + j] = x; }); f.px = px; }
      return f;
    });
    return { T: T, firms: firms };
  }
  // latest scores for the live table
  function scoreReal(data, v) {
    v = v || VERSIONS[3];
    var M = realFirms(data), preps = M.firms.map(function (f) { var o = {}; TRACKERS.forEach(function (tk) { o[tk.id] = prep(tk, f.tr[tk.id], M.T); }); return o; });
    var sd = scoreDay(M, preps, M.T - 1, v);
    var rows = M.firms.map(function (f, i) { var c = {}; Object.keys(sd.comp).forEach(function (k) { c[k] = sd.comp[k][i]; }); return { ticker: f.ticker, name: f.name, score: sd.score[i], comp: c }; });
    rows.sort(function (a, b) { return (b.score == null ? -99 : b.score) - (a.score == null ? -99 : a.score); });
    return { days: M.T, rows: rows };
  }
  // real check: for each tracker, how its reading lined up with the next 21 days of real returns
  function realCheck(data, opt) {
    opt = opt || {};
    var M = realFirms(data), T = M.T, H = 21, spy = data.market && data.market.v ? (function () { var o = dayIndex(data.start, data.market.start), a = new Array(T).fill(null); data.market.v.forEach(function (x, j) { if (o + j >= 0 && o + j < T) a[o + j] = x; }); return a; })() : null;
    var pxF = M.firms.map(function (f) { if (!f.px) return null; var a = f.px.slice(), last = null; for (var t = 0; t < T; t++) { if (a[t] == null) a[t] = last; else last = a[t]; } return a; });
    if (spy) { var last = null; for (var t = 0; t < T; t++) { if (spy[t] == null) spy[t] = last; else last = spy[t]; } }
    var preps = M.firms.map(function (f) { var o = {}; TRACKERS.forEach(function (tk) { o[tk.id] = prep(tk, f.tr[tk.id], T); }); return o; });
    var fwd = function (i, t) { var p = pxF[i]; if (!p || p[t] == null || p[t + H] == null || t + H >= T) return null; var r = p[t + H] / p[t] - 1; if (spy && spy[t] && spy[t + H]) r -= spy[t + H] / spy[t] - 1; return r; };
    var out = {};
    TRACKERS.forEach(function (tk) {
      var F = featCfg(tk, VERSIONS[2]), ics = [], ls = [], names = 0;
      for (var t = 60; t + H < T; t += 7) {
        var xs = [], ys = [];
        for (var i = 0; i < M.firms.length; i++) { var x = feature(tk, preps[i][tk.id], t, F, false), y = fwd(i, t); if (x != null && y != null) { xs.push(x); ys.push(y); } }
        if (xs.length < 6) continue;
        var m = xs.reduce(function (a, b) { return a + b; }, 0) / xs.length; xs = xs.map(function (x) { return x - m; });
        names = Math.max(names, xs.length); ics.push(spearman(xs, ys));
        var idx = xs.map(function (_, k) { return k; }).sort(function (a, b) { return xs[a] - xs[b]; }), q = Math.max(1, Math.floor(xs.length / 5)), lsr = 0;
        for (var k = 0; k < q; k++) lsr += (ys[idx[idx.length - 1 - k]] - ys[idx[k]]) / q;
        ls.push(lsr / 2);
      }
      if (!ics.length) { out[tk.id] = null; return; }
      var mIC = ics.reduce(function (a, b) { return a + b; }, 0) / ics.length, sdIC = Math.sqrt(ics.reduce(function (a, b) { return a + (b - mIC) * (b - mIC); }, 0) / ics.length) || 1;
      var eff = Math.max(1, ics.length / 3); // weekly samples of 21-day returns overlap, so count them as a third
      out[tk.id] = { ic: mIC, t: mIC / sdIC * Math.sqrt(eff), weeks: ics.length, names: names, ls21: ls.reduce(function (a, b) { return a + b; }, 0) / ls.length, hit: ics.filter(function (x) { return x > 0; }).length / ics.length };
    });
    return out;
  }

  var api = { rng: rng, simulate: simulate, TRACKERS: TRACKERS, TR: TR, prep: prep, prepAll: prepAll, feature: feature, featCfg: featCfg, scoreDay: scoreDay, backtest: backtest, marketCurve: marketCurve, VERSIONS: VERSIONS, scoreReal: scoreReal, realCheck: realCheck, realFirms: realFirms, eventSign: eventSign, spearman: spearman,
    setLearned: function (L) { LEARNED = L; }, setCombine: function (c) { COMBINE = c; }, getLearned: function () { return LEARNED; } };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.WzSignals = api;
})(this);
