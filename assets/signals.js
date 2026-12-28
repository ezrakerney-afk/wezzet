/* /signals page */
(function () {
  "use strict";
  var W = window.WzSignals, $ = function (s) { return document.querySelector(s); };
  var RES = null, DATA = null, LIVE = null, CHECK = null;
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var pct = function (x, d) { return x == null ? "–" : (x * 100).toFixed(d == null ? 0 : d) + "%"; };
  var f2 = function (x) { return x == null || isNaN(x) ? "–" : x.toFixed(2); };
  var sgn = function (x) { return x > 0.15 ? "pos" : x < -0.15 ? "neg" : ""; };
  var NICHE = {}; W.TRACKERS.forEach(function (t) { if (t.niche) NICHE[t.id] = 1; });

  /* tabs */
  document.querySelectorAll(".sg-tabs button").forEach(function (b) {
    b.addEventListener("click", function () { show(b.dataset.tab); history.replaceState(null, "", "#" + b.dataset.tab); });
  });
  function show(id) {
    document.querySelectorAll(".sg-tabs button").forEach(function (x) { x.setAttribute("aria-selected", x.dataset.tab === id ? "true" : "false"); });
    document.querySelectorAll(".sg-pane").forEach(function (p) { p.hidden = p.id !== "tab-" + id; });
    if (id === "mock" && !mockRan) runMock();
    if (id === "real") renderReal();
    if (id === "paper") renderPaper();
  }

  /* charts */
  function lineChart(el, series, opt) {
    opt = opt || {};
    var w = 900, h = opt.h || 280, pl = 44, pr = 10, pt = 10, pb = 24, all = [];
    series.forEach(function (s) { s.v.forEach(function (x) { if (x != null) all.push(x); }); });
    if (!all.length) { el.innerHTML = ""; return; }
    var lo = Math.min.apply(null, all), hi = Math.max.apply(null, all); if (hi === lo) { hi += 1; lo -= 1; }
    var n = Math.max.apply(null, series.map(function (s) { return s.v.length; }));
    var X = function (i) { return pl + (w - pl - pr) * i / Math.max(1, n - 1); }, Y = function (v) { return pt + (h - pt - pb) * (1 - (v - lo) / (hi - lo)); };
    var g = "", ticks = 4;
    for (var k = 0; k <= ticks; k++) { var v = lo + (hi - lo) * k / ticks; g += '<line x1="' + pl + '" x2="' + (w - pr) + '" y1="' + Y(v) + '" y2="' + Y(v) + '" stroke="var(--grid,var(--line))" stroke-width="1"/><text x="' + (pl - 6) + '" y="' + (Y(v) + 4) + '" text-anchor="end" font-size="11" fill="var(--ink-soft)">' + (opt.fmt ? opt.fmt(v) : v.toFixed(2)) + "</text>"; }
    if (opt.xl) g += '<text x="' + pl + '" y="' + (h - 6) + '" font-size="11" fill="var(--ink-soft)">' + esc(opt.xl[0]) + '</text><text x="' + (w - pr) + '" y="' + (h - 6) + '" text-anchor="end" font-size="11" fill="var(--ink-soft)">' + esc(opt.xl[1]) + "</text>";
    series.forEach(function (s) {
      var d = "", pen = false;
      s.v.forEach(function (x, i) { if (x == null) { pen = false; return; } d += (pen ? "L" : "M") + X(i).toFixed(1) + " " + Y(x).toFixed(1); pen = true; });
      g += '<path d="' + d + '" fill="none" stroke="' + s.c + '" stroke-width="' + (s.wd || 1.6) + '" stroke-linejoin="round"' + (s.dash ? ' stroke-dasharray="4 4"' : "") + "/>";
    });
    el.innerHTML = '<svg viewBox="0 0 ' + w + " " + h + '" role="img" aria-label="' + esc(opt.label || "chart") + '">' + g + "</svg>" +
      (opt.legend === false ? "" : '<div class="sg-legend">' + series.map(function (s) { return '<span style="--c:' + s.c + '">' + esc(s.name) + "</span>"; }).join("") + "</div>");
  }
  function spark(v) {
    var xs = v.filter(function (x) { return x != null; }); if (xs.length < 2) return "";
    var lo = Math.min.apply(null, xs), hi = Math.max.apply(null, xs); if (hi === lo) hi = lo + 1;
    var d = "", pen = false;
    v.forEach(function (x, i) { if (x == null) { pen = false; return; } d += (pen ? "L" : "M") + (300 * i / (v.length - 1)).toFixed(1) + " " + (56 - 52 * (x - lo) / (hi - lo)).toFixed(1); pen = true; });
    return '<svg class="spark" viewBox="0 0 300 60" preserveAspectRatio="none"><path d="' + d + '" fill="none" stroke="var(--accent)" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg>';
  }
  var COLORS = ["var(--accent)", "var(--ink)", "#2f7d6d", "#b07a1f", "#4a6fa5", "#8a8a8a", "#7a4ea3"];

  /* today's scores */
  function renderLive() {
    if (!DATA) return;
    LIVE = W.scoreReal(DATA, W.VERSIONS[3]);
    $("#upd").textContent = "Updated " + DATA.updated.replace("T", " ").replace("Z", " UTC");
    var days = Object.keys(DATA.companies).length;
    $("#liveNote").textContent = "Tap a row to see the data behind it. Most trackers started collecting on " + firstDay() + ", so many readings stay blank until there is enough history to compare against (a few weeks for most, a few months for job and review data).";
    drawLive();
    void days;
  }
  function firstDay() { var m = "9999"; Object.values(DATA.companies).forEach(function (c) { var j = c.tr.jobCount; if (j && j.start < m) m = j.start; }); return m === "9999" ? "today" : m; }
  function isNiche(tk) { var c = DATA.companies[tk]; return !!(c && c.tr && Object.keys(c.tr).some(function (k) { return NICHE[k]; })); }
  function drawLive() {
    var q = $("#q").value.trim().toLowerCase(), grp = $("#grp").value, rows = LIVE.rows.filter(function (r) {
      if (grp === "niche" && !isNiche(r.ticker)) return false;
      if (grp === "big" && isNiche(r.ticker)) return false;
      if (!q) return true;
      var trs = Object.keys(DATA.companies[r.ticker].tr).map(function (k) { return W.TR[k] ? W.TR[k].name : k; }).join(" ");
      return (r.ticker + " " + r.name + " " + trs).toLowerCase().indexOf(q) >= 0;
    });
    var html = rows.map(function (r, i) {
      var s = r.score, chips = Object.keys(DATA.companies[r.ticker].tr).map(function (k) {
        var t = W.TR[k]; if (!t) return ""; var x = r.comp[k];
        return '<span class="sg-chip ' + (x == null ? "" : sgn(x)) + '" title="' + esc(t.name) + (x == null ? ": collecting history" : ": " + f2(x)) + '">' + esc(t.short) + (x == null ? " …" : x > 0.15 ? " ▲" : x < -0.15 ? " ▼" : " ·") + "</span>";
      }).join("");
      var bar = s == null ? '<span class="hint">collecting</span>' : '<span class="b"><i class="' + (s >= 0 ? "pos" : "neg") + '" style="' + (s >= 0 ? "left:50%;width:" : "right:50%;width:") + Math.min(50, Math.abs(s) * 20) + '%"></i></span><span class="num ' + sgn(s) + '">' + (s > 0 ? "+" : "") + f2(s) + "</span>";
      return '<tr class="click" data-tk="' + esc(r.ticker) + '"><td class="num">' + (i + 1) + '</td><td class="sg-tk">' + esc(r.ticker) + "</td><td>" + esc(r.name) + (isNiche(r.ticker) ? '<span class="sg-tag">niche</span>' : "") + '</td><td><div class="sg-score">' + bar + '</div></td><td><div class="sg-chips">' + chips + "</div></td></tr>";
    }).join("");
    $("#live tbody").innerHTML = html || '<tr><td colspan="5" class="hint">No match.</td></tr>';
  }
  $("#q").addEventListener("input", function () { if (LIVE) drawLive(); });
  $("#grp").addEventListener("change", function () { if (LIVE) drawLive(); });
  $("#live").addEventListener("click", function (e) { var tr = e.target.closest("tr[data-tk]"); if (tr) detail(tr.dataset.tk); });

  function detail(tk) {
    var C = DATA.companies[tk], I = C.info || {}, el = $("#detail"), row = LIVE.rows.filter(function (r) { return r.ticker === tk; })[0];
    var vals = function (d) { return d.v ? d.v.map(function (x) { return x; }) : d.n.map(function (n, i) { return n ? d.k[i] / n : null; }); };
    var cards = Object.keys(C.tr).map(function (k) {
      var t = W.TR[k]; if (!t) return ""; var d = C.tr[k], x = row && row.comp[k], body = "";
      if (t.kind !== "events") body += spark(vals(d).slice(-400));
      var inf = I[k === "jobAge" || k === "jobCount" || k === "quota" ? "jobs" : k === "churn" || k === "stars" ? "reviews" : k];
      if (k === "pricing" && inf) body += "<p>Prices on page: " + esc((inf.prices || []).map(function (p) { return "$" + p; }).join(", ") || "none read") + "</p><p>Free plan: " + (inf.free ? "yes" : "no") + (inf.trial ? " · Trial: " + inf.trial + " days" : "") + (inf.promo ? " · Promo wording: yes" : "") + "</p>" + ((inf.events || []).length ? "<p>Changes: " + inf.events.map(function (e) { return esc(e.d + " " + e.type.replace("_", " ")); }).join(", ") + "</p>" : "<p>No changes logged yet.</p>") + (inf.error ? '<p class="neg">Last read failed: ' + esc(inf.error) + "</p>" : "");
      if (k === "jobAge" && inf) body += "<p>" + inf.sales + " open sales and support roles, median " + (inf.age == null ? "–" : inf.age) + " days old" + (inf.fill != null ? ", closed ones took " + inf.fill + " days" : "") + ".</p>" + (inf.oldest || []).slice(0, 3).map(function (j) { return "<p>Oldest: " + esc(j.t) + " (" + esc(j.p) + ")</p>"; }).join("");
      if (k === "jobCount" && inf) body += "<p>" + inf.open + " open roles in total.</p>";
      if (k === "quota" && inf) body += "<p>" + inf.newSales + " new sales roles and " + inf.reposts + " reposts on the last run.</p>";
      if (k === "churn" && inf) body += "<p>" + inf.churn30 + " of " + inf.n30 + " reviews in the last 30 days talk about cancelling, price or switching.</p>" + (inf.quotes || []).map(function (q) { return "<blockquote>" + esc(q) + "</blockquote>"; }).join("");
      if (k === "stars" && inf) body += "<p>" + inf.low30 + " of " + inf.n30 + " reviews in the last 30 days gave 1 or 2 stars.</p>";
      if (k === "appRank") body += "<p>" + (I.appRank ? "Rank " + I.appRank + " in US top grossing today." : "Not in the top 100 today.") + "</p>";
      if (k === "incidents" && inf) body += inf.map(function (i) { return "<p>" + esc(i[0] + " · " + i[2]) + "</p>"; }).join("");
      if (k === "trials" && inf) body += "<p>" + inf.active + " active trials at " + inf.sites + " sites.</p>" + (inf.changes || []).map(function (c) { return "<p>" + esc(c[0] + " " + c[1] + ": " + c[2] + " → " + c[3]) + "</p>"; }).join("");
      if (k === "faers" && inf) body += "<p>" + esc(inf.drugs.join(", ")) + ": " + inf.last30 + " reports in the 30 days to " + esc(inf.through) + ".</p>";
      if (k === "gov" && inf) body += "<p>" + Object.keys(inf.months).map(function (m) { return esc(m) + ": $" + (inf.months[m] / 1e6).toFixed(1) + "M"; }).join(" · ") + "</p>";
      if (k === "steam" && inf) body += "<p>" + inf.now.toLocaleString() + " players online at the last reading.</p>";
      if (k === "discount" && inf) body += "<p>" + inf.sale + " of " + inf.n + " items on sale, " + inf.oos + " sold out at " + esc(inf.store) + ".</p>";
      if (k === "snow" && inf) body += "<p>Season snowfall is " + (inf.vsNormal >= 0 ? "+" : "") + Math.round(inf.vsNormal * 100) + "% vs the last 10 years at " + esc(inf.resorts.join(", ")) + ".</p>";
      if (k === "stores" && inf) body += "<p>" + inf.count + " location pages.</p>";
      return "<div><h3>" + esc(t.name) + ' <span class="' + (x == null ? "hint" : sgn(x)) + '">' + (x == null ? "collecting" : (x > 0 ? "+" : "") + f2(x)) + "</span></h3>" + body + "</div>";
    }).join("");
    var px = C.px ? '<div><h3>Share price</h3>' + spark(C.px.v.slice(-400)) + "<p>Last: " + (C.px.v.filter(function (x) { return x != null; }).slice(-1)[0] || "–") + "</p></div>" : "";
    el.innerHTML = "<h2>" + esc(tk) + " · " + esc(C.name) + "</h2><p class=\"hint\">Score " + (row && row.score != null ? f2(row.score) : "not ready yet") + '. Readings are in standard deviations from the company\'s own normal. <button class="sg-link" type="button" id="closeD">Close</button></p><div class="sg-grid">' + cards + px + "</div>";
    el.hidden = false; el.scrollIntoView({ behavior: "smooth", block: "start" });
    $("#closeD").onclick = function () { el.hidden = true; };
  }

  /* scoreboard */
  function renderBoard() {
    if (!RES) return;
    var ids = W.TRACKERS.map(function (t) { return t.id; }).sort(function (a, b) { return RES.trackers[b].sharpe - RES.trackers[a].sharpe; });
    var mx = Math.max.apply(null, ids.map(function (i) { return RES.trackers[i].sharpe; }));
    var v5 = RES.versions.v5;
    $("#boardLead").innerHTML = "Each tracker traded alone in 10 test markets (100 companies, 3 years each), sorted best first. All 18 combined: <strong>Sharpe " + f2(v5.sharpe) + "</strong>, right on " + pct(v5.hit) + " of earnings surprises, " + pct(v5.cagr) + " a year. On niche small caps alone it called " + pct(RES.byType.niche.hit) + " of surprises, against " + pct(RES.byType.big.hit) + " on widely followed companies.";
    $("#board tbody").innerHTML = ids.map(function (id) {
      var t = W.TR[id], r = RES.trackers[id], n = RES.nullTrackers[id], c = CHECK && CHECK[id];
      return '<tr><td><strong>' + esc(t.name) + "</strong>" + (t.niche ? '<span class="sg-tag">niche</span>' : "") + '<br><span class="hint">' + esc(t.about) + '</span></td><td class="num">' + pct(r.coverage) + '</td><td class="num">' + pct(r.hit) + '</td><td class="num">' + f2(r.sharpe) + ' <span class="hint">±' + f2(r.sharpe_sd) + '</span><span class="sg-sharpebar' + (r.sharpe < 0 ? " neg" : "") + '" style="width:' + Math.max(2, 60 * Math.abs(r.sharpe) / mx) + 'px"></span></td><td class="num">' + f2(n.sharpe) + '</td><td class="num">' + (c ? f2(c.ic) + ' <span class="hint">(' + c.weeks + " wk)</span>" : '<span class="hint">collecting</span>') + '</td><td class="num">' + f2(RES.learned.w[id]) + "</td></tr>";
    }).join("");
    $("#ladder tbody").innerHTML = W.VERSIONS.map(function (v) {
      var r = RES.versions[v.id], n = RES.nullVersions[v.id];
      return "<tr" + (v.id === "v5" ? ' class="best"' : "") + "><td>" + esc(v.id + " " + v.name) + "</td><td>" + esc(v.note) + '</td><td class="num">' + pct(r.hit) + '</td><td class="num">' + pct(r.cagr) + '</td><td class="num">' + f2(r.sharpe) + '</td><td class="num">' + f2(n.sharpe) + "</td></tr>";
    }).join("") + '<tr><td>Market</td><td>Buy every company equally</td><td class="num">–</td><td class="num">' + pct(RES.market.cagr) + '</td><td class="num">' + f2(RES.market.sharpe) + '</td><td class="num">–</td></tr>';
    $("#ladderNote").textContent = "No-info Sharpe is the same strategy in markets where trackers are pure noise. It sits a little below zero because trading costs (0.1% per trade) still apply, which is what an honest method should show. Chart: growth of $1 in one test market. The strategy holds as much short as long, so it doesn\u2019t ride market rallies; its edge is the steadier line.";
    var cv = RES.curves;
    lineChart($("#ladderChart"), [{ name: "v5 all trackers", v: cv.versions.v5, c: COLORS[0], wd: 2.2 }, { name: "v3", v: cv.versions.v3, c: COLORS[2] }, { name: "v1 raw levels", v: cv.versions.v1, c: COLORS[5] }, { name: "Market", v: cv.market, c: COLORS[1], dash: true }], { label: "Growth of one dollar in a test market", fmt: function (v) { return "$" + v.toFixed(2); }, xl: ["year 1", "year 3"] });
    var src = {}; W.TRACKERS.forEach(function (t) { src[t.source] = (src[t.source] || []).concat(t.short); });
    $("#sources").innerHTML = Object.keys(src).map(function (s) { return "<li>" + esc(s) + ": " + esc(src[s].join(", ")) + "</li>"; }).join("") + "<li>Share prices: Yahoo Finance daily closes</li>";
  }

  /* mock market in the browser */
  var mockRan = false;
  $("#phi").addEventListener("input", function () { $("#phiV").textContent = Math.round(this.value * 100) + "%"; });
  $("#run").addEventListener("click", runMock);
  function runMock() {
    if (!RES) return;
    mockRan = true;
    var seed = +$("#seed").value || 1, phi = +$("#phi").value, nul = $("#nullw").checked;
    $("#mockStatus").textContent = "Building the market…"; $("#run").disabled = true;
    setTimeout(function () {
      var M = W.simulate({ seed: seed, phi: phi, strength: nul ? 0 : 1 }), preps = W.prepAll(M), out = [], jobs = [];
      W.VERSIONS.forEach(function (v) { jobs.push({ name: v.id + " " + v.name, v: v }); });
      W.TRACKERS.forEach(function (t) { jobs.push({ name: t.name + " alone", v: W.VERSIONS[4], only: [t.id], tid: t.id }); });
      var i = 0;
      (function step() {
        var tEnd = Date.now() + 40;
        while (i < jobs.length && Date.now() < tEnd) { var j = jobs[i++]; var r = W.backtest(M, j.v, { preps: preps, only: j.only, start: 250 }); out.push({ j: j, r: r }); }
        $("#mockStatus").textContent = "Trading… " + i + " of " + jobs.length;
        if (i < jobs.length) return setTimeout(step, 0);
        $("#run").disabled = false;
        var mk = W.marketCurve(M, 250), single = out.filter(function (o) { return o.j.only; }).sort(function (a, b) { return b.r.stats.sharpe - a.r.stats.sharpe; });
        var comb = out.filter(function (o) { return o.j.v.id === "v5" && !o.j.only; })[0];
        $("#mockStatus").textContent = "Market " + seed + (nul ? " (no information)" : "") + ": all trackers combined Sharpe " + f2(comb.r.stats.sharpe) + ", best single tracker " + single[0].j.name.replace(" alone", "") + " " + f2(single[0].r.stats.sharpe) + ".";
        var ds = function (e) { return e.filter(function (_, k) { return k % 5 === 0; }); };
        lineChart($("#mockChart"), [{ name: "All trackers (v5)", v: ds(comb.r.equity), c: COLORS[0], wd: 2.2 }, { name: single[0].j.name, v: ds(single[0].r.equity), c: COLORS[2] }, { name: single[1].j.name, v: ds(single[1].r.equity), c: COLORS[3] }, { name: "Market", v: ds(mk), c: COLORS[1], dash: true }], { label: "Growth of one dollar", fmt: function (v) { return "$" + v.toFixed(2); }, xl: ["year 1", "year 3"] });
        var rows = out.filter(function (o) { return !o.j.only; }).concat(single);
        $("#mockTable tbody").innerHTML = rows.map(function (o) { var s = o.r.stats; return "<tr" + (o === comb ? ' class="best"' : "") + "><td>" + esc(o.j.name) + (o.j.tid && W.TR[o.j.tid].niche ? '<span class="sg-tag">niche</span>' : "") + '</td><td class="num">' + (s.bets ? pct(s.hit) : "–") + '</td><td class="num">' + pct(s.cagr, 1) + '</td><td class="num">' + f2(s.sharpe) + '</td><td class="num">' + pct(s.maxdd) + "</td></tr>"; }).join("");
      })();
    }, 30);
  }

  /* real check */
  function renderReal() {
    if (!DATA) return;
    if (!CHECK) CHECK = W.realCheck(DATA);
    var ids = W.TRACKERS.map(function (t) { return t.id; }).sort(function (a, b) { return (CHECK[b] ? CHECK[b].t : -99) - (CHECK[a] ? CHECK[a].t : -99); });
    $("#realTable tbody").innerHTML = ids.map(function (id) {
      var t = W.TR[id], c = CHECK[id];
      if (!c) return "<tr><td>" + esc(t.name) + (t.niche ? '<span class="sg-tag">niche</span>' : "") + '</td><td colspan="5" class="hint">Collecting. Needs a few months of daily readings.</td></tr>';
      return "<tr><td>" + esc(t.name) + (t.niche ? '<span class="sg-tag">niche</span>' : "") + '</td><td class="num ' + sgn(c.ic * 5) + '">' + f2(c.ic) + '</td><td class="num">' + f2(c.t) + '</td><td class="num">' + c.weeks + '</td><td class="num">' + c.names + '</td><td class="num">' + pct(c.ls21, 2) + "</td></tr>";
    }).join("");
    $("#realNote").textContent = "Trackers with past data (Wikipedia views, SDK downloads, outages, FDA reports, federal contracts, Steam players, snowfall, app reviews) are checked from January 2025. A tracker covering few companies needs a bigger correlation to mean much. Correlations of 0.02 to 0.05 are normal for real signals that work.";
    if (RES) renderBoard();
  }


  /* paper trading */
  var paperDone = false;
  function renderPaper() {
    if (paperDone) return; paperDone = true;
    fetch("/api/paper").then(function (r) { return r.json(); }).then(function (P) {
      if (!P || P.error) { $("#paperSum").textContent = (P && P.error) || "Paper account not available right now."; return; }
      var h = P.history || { t: [], equity: [] }, base = null, i;
      for (i = 0; i < h.equity.length; i++) if (h.equity[i]) { base = h.equity[i]; break; }
      var acc = base ? h.equity.map(function (e) { return e ? e / base * 100 : null; }) : [];
      var spy = [];
      if (P.spy && P.spy.c.length) {
        var m = {}; P.spy.t.forEach(function (t, k) { m[t] = P.spy.c[k]; });
        var s0 = null, last = null;
        spy = h.t.map(function (t) { if (m[t] != null) last = m[t]; if (last != null && s0 == null) s0 = last; return last == null ? null : last / s0 * 100; });
      }
      var ret = base ? P.equity / base - 1 : 0, sret = spy.length && spy[spy.length - 1] != null ? spy[spy.length - 1] / 100 - 1 : null;
      $("#paperSum").innerHTML = "Since " + esc(P.start || "today") + ": signals portfolio <b>" + (ret >= 0 ? "+" : "") + pct(ret, 2) + "</b>" +
        (sret == null ? "" : ", S&amp;P 500 (SPY) <b>" + (sret >= 0 ? "+" : "") + pct(sret, 2) + "</b>") + ". $1 put in at the start would now be $" + (1 + ret).toFixed(3) + ".";
      if (acc.length > 1) lineChart($("#paperChart"), [{ name: "Signals portfolio", v: acc, c: "var(--accent)", wd: 2 }, { name: "S&P 500 (SPY)", v: spy, c: "var(--ink)", dash: true }], { label: "Paper portfolio vs S&P 500", xl: [h.t[0], h.t[h.t.length - 1]], fmt: function (v) { return v.toFixed(1); } });
      else $("#paperChart").innerHTML = '<p class="hint">The chart starts after the first full trading day.</p>';
      $("#paperPos tbody").innerHTML = (P.positions || []).length ? P.positions.map(function (p) { return "<tr><td>" + esc(p.symbol) + "</td><td>$" + p.value.toFixed(2) + '</td><td class="' + (p.plpc > 0 ? "pos" : p.plpc < 0 ? "neg" : "") + '">' + (p.plpc >= 0 ? "+" : "") + pct(p.plpc, 2) + "</td></tr>"; }).join("") : '<tr><td colspan="3">No holdings yet. The first trades happen on the next trading day after the daily update.</td></tr>';
      $("#paperLog").innerHTML = (P.log || []).length ? P.log.map(function (l) { return "<p><b>" + esc(l.d) + "</b>: " + esc(l.done.join(", ") || "no changes") + (l.queued ? " (queued for the " + esc(l.queued.slice(0, 10)) + " open)" : "") + (l.errors && l.errors.length ? " (skipped: " + esc(l.errors.join("; ")) + ")" : "") + "</p>"; }).join("") : "No trades yet.";
    }).catch(function () { $("#paperSum").textContent = "Paper account not available right now."; });
  }

  /* load */
  Promise.all([
    fetch("/assets/signals-results.json?v=1").then(function (r) { return r.json(); }),
    fetch("/assets/signals/data.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
  ]).then(function (a) {
    RES = a[0]; DATA = a[1];
    W.setLearned(RES.learned);
    if (DATA) { try { CHECK = W.realCheck(DATA); } catch (e) { CHECK = null; } }
    renderBoard();
    if (DATA) renderLive(); else $("#liveNote").textContent = "Live data is not available right now.";
    var h = location.hash.slice(1); if (h && document.getElementById("tab-" + h)) show(h);
  });
})();
