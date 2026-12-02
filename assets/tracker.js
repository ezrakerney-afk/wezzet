/* Chain Watch (/tracker): private owner page. Read-only: it manages a watchlist and drafts tips; it never sends anything. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const api = (path, data) => fetch("/api/chat/tracker/" + path, data === undefined ? { credentials: "same-origin" } : { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify(data) })
    .then(async (r) => ({ status: r.status, ...(await r.json().catch(() => ({ error: "Server error (" + r.status + ")" }))) }))
    .catch(() => ({ error: "Network error." }));
  const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (k === "dataset") Object.assign(e.dataset, v); else if (k in e) e[k] = v; else e.setAttribute(k, v); } e.append(...kids.filter((k) => k != null && k !== false && k !== "")); return e; };
  const when = (t) => (t ? new Date(t).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "");
  const ago = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? "just now" : m < 90 ? m + " min ago" : m < 2880 ? Math.round(m / 60) + " h ago" : Math.round(m / 1440) + " days ago"; };
  const short = (a) => (a && a.length > 20 ? a.slice(0, 10) + "…" + a.slice(-8) : a || "");
  const TAGS = { dispersal: "Dispersal", dex_swap: "DEX swap", bridge: "Bridge", mixer: "Mixer", exchange: "Exchange", dormant_wake: "Dormant wake", transfer: "Transfer", inflow: "Money in" };
  const status = (t, kind) => { const s = $("#tr-status"); s.textContent = t || ""; s.className = "tr-note" + (kind === true ? " err" : kind ? " " + kind : ""); };
  const show = (r, okText) => { if (r.error) status(r.error, true); else status(okText || "", okText ? "good" : ""); return !r.error; };
  const picked = (body) => $$("input[data-id]:checked", body).map((i) => Number(i.dataset.id));
  const form = (f) => Object.fromEntries(new FormData(f));
  const chain = (c) => el("span", { className: "tr-chip chain", textContent: c });
  const tagChip = (t) => (t ? el("span", { className: "tr-chip t-" + t, textContent: TAGS[t] || t }) : "");
  const txLink = (a) => (S.explorer[a.chain] ? el("a", { className: "mono", href: S.explorer[a.chain] + a.tx, target: "_blank", rel: "noopener noreferrer", textContent: short(a.tx), title: "Open in explorer" }) : el("span", { className: "mono", textContent: short(a.tx) }));
  const copyText = async (t, ok) => { try { await navigator.clipboard.writeText(t); status(ok, "good"); } catch { status("Couldn't copy. Select the text instead.", true); } };
  const empty = (cols, text) => el("tr", {}, el("td", { colSpan: cols, className: "tr-empty", textContent: text }));
  let S = { holdings: [], mView: "", watch: [], alerts: [], explorer: {}, leads: [], wView: "seeds", aView: "new", fView: "ends", flow: null };


  // ---- automatic analysis: is it worth reporting, where, and how ----
  const DEST = {
    bounty: { name: "Lazarus Bounty (Bitget)", url: "https://www.lazarusbounty.com/en/", how: "Bitget's recovery bounty: 5% of funds frozen and 5% of funds recovered because of your report. Only for money from the Bitget hack. They review within 48 hours.",
      steps: ["On lazarusbounty.com press Submit Report (sign in first if it asks).", "Fund Destination: fill Destination Address, Token Amount Involved, Token Name Involved and Related Tx Hash with the values listed under this box (press each one to copy it).", "Your Alias: any name. Your Contact Info: your email, so they can pay you.", "Description: paste the whole report. You can attach a screenshot of the transaction if you like.", "Submit and keep the confirmation. Payouts go to the first verified report."] },
    fbi: { name: "FBI IC3", url: "https://complaint.ic3.gov/", how: "The FBI's own tip form sends crypto and other cyber crime here. It's how funds get frozen: the FBI can ask the exchange or Tether/Circle to act.",
      steps: ["Press File a Complaint and accept the terms.", "Step 1, Who is filing: \"Were you the one affected in this incident?\" No. Then your name, phone and email (business name: leave empty).", "Step 2, Complainant information: this is about whoever was affected. For a known hack, put the hacked company (for example Bybit) as the name; for anything else, or if you don't know their address, enter your own details again. The report already says you're a third party.", "Step 3, Financial transactions: \"Did you send or lose money?\" No. Then fill one transaction with the values listed under this box (press each one to copy it).", "Step 4, Subjects: leave it empty, the people behind the wallet aren't known by name.", "Step 5, Description of incident: paste the report (it's already under their 3,500 character limit).", "Step 6, Other information: if there's a button below for the full transaction list, paste it into the technical details box. \"Is this an update to a previous complaint?\" No.", "Step 7: type your full name as the digital signature and press Submit Complaint once. Save the complaint ID it shows."] },
    rfj: { name: "Rewards for Justice", url: "https://t.me/RFJ_English", how: "The State Department's reward program. Pays for information on North Korea's money networks. Tips go by Telegram, Signal or Tor, and someone replies.",
      steps: ["The button opens their official Telegram channel (RFJ_English). If you'd rather use Signal, message +1 202 702 7843 (both are listed under Submit a tip on rewardsforjustice.net).", "Paste the report as your first message and send it. It already includes your name, country and preferred language, which they ask for.", "Say you'd like it considered for the North Korea reward.", "Be patient: they read every tip and reply in the same chat."] },
  };
  const WHY = {
    exchange: "The money just landed at an exchange. Exchanges can freeze the account and know who owns it, but money there gets cashed out fast, so report today.",
    bridge: "The money was sent through a bridge to another blockchain. Bridges and the chain on the other side can sometimes stop it, and it shows where the trail goes next.",
    mixer: "The money went into a mixer to hide its trail. Reporting the exact transaction helps investigators follow it out.",
    dormant_wake: "A wallet that sat still for months just moved. That usually means cash-out is starting.",
    inflow: "New money arrived at a named wallet. It can be a fresh theft or funds gathered before a move.",
    dispersal: "The money was split across many new wallets, a common step before cashing out.",
    dex_swap: "The money was swapped into another coin, often to make it easier to move.",
    transfer: "The money moved to another wallet. The watcher now follows that wallet too.",
  };
  const VWORD = { now: "Report now", look: "Worth a look", skip: "No action" };
  // The final verdicts come from triage() below, which looks at everything together.
  const analyze = (x, kind) => (S.tri && S.tri.get((kind === "alert" ? "a" : "w") + x.id)) || analyze0(x, kind);
  // Wallets the watcher found by itself (not named in a notice) must pass the automatic checks before "Report now".
  function vetted(v, x, kind) {
    let d = x.vet; if (typeof d === "string") { try { d = JSON.parse(d); } catch { d = null; } }
    if (!d || !d.hop || (v.level !== "now" && v.level !== "look")) return v;
    const down = v.level === "now" ? "look" : "skip";
    const pct = Math.round((d.share || 0) * 100), facts = d.at ? "About " + pct + "% of the stablecoins this wallet received traces to the sanctioned address (directly, or through wallets that passed these checks)" + (d.link ? ", most recently " + ago(d.link) : "") + ". " + d.peers + " different wallet" + (d.peers === 1 ? "" : "s") + " sent it money." : "";
    if (!d.at) return v.level === "look" ? v : { ...v, level: "look", word: "Checking", why: v.why + " This wallet was found by following the money, so it's being checked automatically first (who else sends it money, and how much came from the sanctioned source). That takes a few minutes." };
    if (d.svc) return { ...v, level: "skip", word: "Service", why: facts + " That many senders means it's probably an exchange or payment service, so the money isn't all the sanctioned party's. Only worth reporting to that service, not as the bad actor." };
    if (d.share < 0.5) return { ...v, level: "skip", word: "Weak link", why: facts + " Most of its money came from elsewhere, so it may belong to an ordinary customer. Not worth reporting on its own." };
    if (!d.link || Date.now() - d.link > 60 * 864e5) return { ...v, level: down, word: "Old link", why: facts + " The link to the sanctioned source is more than 60 days old, so it's weak evidence now." };
    return { ...v, why: v.why + " Checks passed: " + facts + " So it isn't a busy service, and most of its money traces to the sanctioned source." };
  }
  function analyze0(x, kind) { return vetted(analyze1(x, kind), x, kind); }
  function analyze1(x, kind) {
    const txt = kind === "alert" ? (x.summary || "") + " " + (x.wsrc || "") : (x.source || "") + " " + (x.label || "");
    const bitget = /Bitget/i.test(txt), dprk = bitget || /Bybit|PSA250226|TraderTraitor|DPRK|Lazarus|North Korea/i.test(txt);
    const dests = bitget ? ["bounty", "fbi", "rfj"] : dprk ? ["fbi", "rfj"] : ["fbi"];
    // Report now is rare on purpose: a tip line that gets noise starts ignoring the sender. Only fresh, big, actionable moves,
    // and the label expires once acting on it would no longer help.
    const H = 3600e3, age = Date.now() - (kind === "alert" ? x.ts : x.bal_at || 0);
    if (kind === "alert") {
      const u = x.usd || 0, sc = x.score || 0;
      let level = "skip", word = "", note = " On its own this isn't worth a report yet; the watcher keeps following it.";
      if (x.reported) { word = "Reported"; note = " You already reported this."; }
      else if (x.cp_reported) { word = "Reported"; note = " That destination is already in a report you sent."; }
      else if (x.tag === "mixer") { note = " Money going into a mixer is hard for anyone to act on, so it's only worth reporting as part of a bigger trail."; }
      else if ((x.tag === "exchange" && u >= 250000 && age < 24 * H) || (x.tag === "bridge" && u >= 2e6 && age < 12 * H)) { level = "now"; note = " Fresh and big enough to be worth an investigator's time."; }
      else if (u >= 100000 && sc >= 55 && age < 72 * H) { level = "look"; note = " Check it on the explorer first; report only if it leads to an exchange or a big freezable balance."; }
      else if (u >= 100000 && sc >= 55) { word = "Expired"; note = " This happened " + ago(x.ts) + ", so the money has most likely moved on. Too old to report on its own."; }
      return { level, word, raw: x, usd: x.usd || 0, dests, title: (x.usd >= 1 ? usd(x.usd) + " " : (x.amount || "") + " " + (x.asset || "") + " ") + (TAGS[x.tag] || "movement").toLowerCase() + " on " + x.chain, why: (WHY[x.tag] || WHY.transfer) + note, ts: x.ts, key: "a" + x.id, ref: { alert_id: x.id } };
    }
    const f = x.freeze_usd || 0, fresh = age < 12 * H;
    let vd = x.vet; if (typeof vd === "string") { try { vd = JSON.parse(vd); } catch { vd = null; } }
    let level = "skip", word = "", extra = "";
    if (x.reported) word = "Reported";
    else if (x.frozen === 1) word = "Frozen";
    else if (f >= 500000 && x.frozen === 0 && fresh) level = "now";
    // Backtest of 2,190 Tether freezes: two thirds of the big ones were "parking" wallets with 5 or fewer senders, and money
    // that left a just-frozen wallet is part of an open case. Both qualify at smaller sizes, still only after the checks pass.
    else if (x.hop > 0 && x.frozen === 0 && fresh && ((f >= 250000 && vd && vd.peers > 0 && vd.peers <= 5) || (f >= 50000 && x.hop === 1 && /Tether freeze/.test(x.source || "")))) { level = "now"; /* $50k Tether rule: hop 1 only, see trHoldFlag (review 2026-11-21) */ extra = /Tether freeze/.test(x.source || "") ? " This money left a wallet Tether froze, so it belongs to an open case and wasn't frozen with it." : " Only " + vd.peers + " wallet" + (vd.peers === 1 ? "" : "s") + " ever paid it: a parking wallet, the most common kind Tether freezes."; }
    else if (f >= 100000) level = "look";
    else if (f >= 1000 || x.bal_usd >= 100000) level = "skip";
    const why = x.reported ? "You already reported this address." : x.frozen === 1 ? "Already frozen by the issuer, so the money can't move. Nothing to report." : f >= 1000 ? usd(f) + " in USDT or USDC is sitting here" + (x.frozen === 0 ? " and is confirmed not frozen" : "") + ". Tether and Circle freeze these when the FBI asks, so a report can lock it in place." + (level === "now" ? "" : f >= 500000 && !fresh ? " The balance was last checked " + ago(x.bal_at) + ", so wait for a fresh check before reporting." : " Under $500k of confirmed unfrozen stablecoins it's usually not worth a report on its own.") : "A large balance is sitting at a named wallet. Coins like BTC, ETH and TRX can't be frozen by an issuer, so it's only worth reporting if it moves to an exchange. The watcher will tell you.";
    return { level, word, usd: x.freeze_usd || x.bal_usd || 0, dests, title: usd(x.bal_usd) + " sitting at " + x.chain + " " + short(x.address), why: why + extra, ts: x.bal_at, key: "w" + x.id, ref: { watch_id: x.id } };
  }
  const verdict = (v) => el("span", { className: "tr-verdict " + v.level, textContent: v.word || VWORD[v.level] });
  const repBtn = (v, label) => el("button", { type: "button", className: "btn tr-rep" + (v.level === "now" ? "" : " btn-quiet"), textContent: label || "Report", onclick: (e) => { e.preventDefault(); e.stopPropagation(); openReport(v); } });

  // IC3's step 3 has one box per detail: list them so each is one press to copy.
  const fieldList = (title, rows) => el("details", { className: "tr-steps tr-fields" }, el("summary", { textContent: title }), el("dl", {}, ...rows.filter((r) => r[1]).flatMap(([kk, val]) => [el("dt", { textContent: kk }), el("dd", {}, el("button", { type: "button", className: "tr-copyval mono", textContent: val, title: "Copy", onclick: () => navigator.clipboard.writeText(val).then(() => { $("#rp-status").textContent = "Copied " + kk + "."; $("#rp-status").className = "tr-note good"; }).catch(() => {}) }))])));
  function bountyFields(v) {
    const a = v.raw || {};
    return fieldList("Values for the Fund Destination boxes (press to copy)", [["Destination Address", a.counterparty || a.address], ["Token Amount Involved", a.amount || ""], ["Token Name Involved", a.asset || ""], ["Related Tx Hash", a.tx || ""]]);
  }
  function ic3Fields(v) {
    const a = v.raw; if (!a || !a.tx) return "";
    const d = new Date(a.ts), date = String(d.getUTCMonth() + 1).padStart(2, "0") + "/" + String(d.getUTCDate()).padStart(2, "0") + "/" + d.getUTCFullYear();
    const rows = [["Transaction Type", "Cryptocurrency"], ["Was the money sent or lost?", "No"], ["Transaction Amount", a.usd >= 1 ? String(Math.round(a.usd)) : ""], ["Transaction Date", date], ["Type of Cryptocurrency", a.asset || ""], ["Transaction ID/Hash", a.tx], ["Originating Wallet Address", a.address], ["Recipient Wallet Address", a.counterparty || ""]].filter((r) => r[1]);
    return fieldList("Values for step 3 (press to copy)", rows);
  }
  async function openReport(v) {
    const d = $("#tr-report"); S.rep = null; $("#tr-bellpanel").hidden = true;
    $("#rp-verdict").replaceChildren(verdict(v)); $("#rp-title").textContent = v.title; $("#rp-why").textContent = v.why;
    $("#rp-status").textContent = "Building the report…"; $("#rp-status").className = "tr-note"; $("#rp-text").value = "";
    $("#rp-dests").replaceChildren(...v.dests.map((k, i) => el("li", { className: i ? "" : "first" },
      el("div", {}, el("b", { textContent: (i ? "" : "Best: ") + DEST[k].name }), el("p", { textContent: DEST[k].how }), el("details", { className: "tr-steps", open: !i }, el("summary", { textContent: "What to do on the site" }), el("ol", {}, ...DEST[k].steps.map((t) => el("li", { textContent: t })))), k === "fbi" ? ic3Fields(v) : k === "bounty" ? bountyFields(v) : ""),
      el("button", { type: "button", className: "btn" + (i ? " btn-quiet" : ""), textContent: "Copy report and open", onclick: () => send(k) }))));
    if (!d.open) d.showModal();
    const r = await api("report", v.ref);
    if (r.error) { $("#rp-status").textContent = r.error; $("#rp-status").className = "tr-note err"; return; }
    S.rep = r; $("#rp-text").value = (r.drafts && r.drafts[v.dests[0]]) || r.draft;
    const ic3 = [...$$("#rp-dests li")].find((li) => li.textContent.includes("FBI IC3"));
    if (r.extra && ic3) ic3.firstChild.append(el("button", { type: "button", className: "btn btn-quiet tr-rep", textContent: "Copy the full transaction list for step 6", onclick: () => navigator.clipboard.writeText(r.extra).then(() => { $("#rp-status").textContent = "Copied the transaction list. Paste it into Other Information, technical details."; $("#rp-status").className = "tr-note good"; }).catch(() => {}) })); $("#rp-status").textContent = "";
    const noProfile = !/Thank you,\n\S/.test(r.draft);
    $("#rp-profile").replaceChildren(noProfile ? el("span", {}, "Your contact details aren't in it yet. ", el("button", { type: "button", className: "tr-link", textContent: "Add them once in Settings", onclick: () => { d.close(); tab("settings"); } })) : "Your contact details are included.");
  }
  function send(k) {
    if (!S.rep) return;
    const t = $("#rp-text"); let ok = true;
    const text = (S.rep.drafts && S.rep.drafts[k]) || S.rep.draft; t.value = text;
    navigator.clipboard.writeText(text).catch(() => { ok = false; t.closest("details").open = true; t.select(); });
    window.open(DEST[k].url, "_blank", "noopener");
    api("report/sent", { lead_id: S.rep.lead_id, dest: DEST[k].name, text }).then((r) => {
      summary(); loadBell();
      if (r && r.hash) $("#rp-status").textContent += r.proof ? " Its exact text is now timestamped in Bitcoin, so you can prove you reported first." + (r.watching ? " Chain Watch will tell you if the money gets frozen." : "") : " The timestamp servers didn't answer, so this one has no Bitcoin proof.";
    });
    $("#rp-status").textContent = "Copied. The " + DEST[k].name + " form opened in a new tab: paste the report there and send. It's saved under Leads as sent.";
    $("#rp-status").className = "tr-note good";
  }

  // ---- notification bell: only things worth acting on ----
  const bellSeen = () => { try { return Number(localStorage.getItem("tr-bell-seen")) || 0; } catch { return 0; } };
  // Looks at everything together, like an investigator would:
  // 1) one report per trail: moves that start from the same named wallet go into one report;
  // 2) nothing already reported, nothing stale (handled per item);
  async function triage() {
    const [a, h] = await Promise.all([api("alerts?sort=top&limit=200"), api("holdings")]);
    const alerts = (a.alerts || []).filter((x) => x.status !== "dismissed"), tri = new Map();
    for (const x of alerts) tri.set("a" + x.id, analyze0(x, "alert"));
    for (const x of h.holdings || []) tri.set("w" + x.id, analyze0(x, "holding"));
    const byRoot = new Map();
    for (const x of alerts) { const v = tri.get("a" + x.id); if (v.level === "skip" || !x.root) continue; if (!byRoot.has(x.root)) byRoot.set(x.root, []); byRoot.get(x.root).push(x); }
    for (const list of byRoot.values()) {
      if (list.length < 2) continue;
      list.sort((p, q) => (tri.get("a" + q.id).level === "now") - (tri.get("a" + p.id).level === "now") || (q.tag === "exchange") - (p.tag === "exchange") || (q.usd || 0) - (p.usd || 0));
      const lead = list[0], v = tri.get("a" + lead.id), recent = alerts.filter((x) => x.root === lead.root && !x.reported && Date.now() - x.ts < 72 * 3600e3);
      v.ref = { alert_ids: recent.map((x) => x.id) }; v.title += " (" + recent.length + " moves on one trail)"; v.why += " The report covers every recent move on this trail, so it's one tip, not several.";
      for (const x of list.slice(1)) tri.set("a" + x.id, { ...tri.get("a" + x.id), level: "skip", word: "Same trail", why: "Part of a bigger trail. It's included in that trail's report." });
    }
    S.tri = tri;
    return [...tri.values()];
  }
  async function loadBell() {
    const want = S.notify || "now";
    const items = (await triage()).filter((v) => want === "all" ? v.level !== "skip" || !v.word : want === "look" ? v.level !== "skip" : v.level === "now").sort((x, y) => (x.level === y.level ? (y.ts || 0) - (x.ts || 0) : x.level === "now" ? -1 : 1)).slice(0, 40);
    const seen = bellSeen(), unread = items.filter((v) => (v.ts || 0) > seen).length;
    $("#tr-bell-n").hidden = !unread; $("#tr-bell-n").textContent = unread > 99 ? "99+" : unread;
    $("#tr-bell-empty").hidden = !!items.length;
    $("#tr-bell-list").replaceChildren(...items.map((v) => el("li", { className: (v.ts || 0) > seen ? "unread" : "" },
      el("div", { className: "row" }, verdict(v), el("b", { textContent: v.title }), v.ts ? el("span", { className: "tr-sm", textContent: ago(v.ts) }) : ""),
      el("p", { textContent: v.why }), el("div", { className: "row" }, repBtn(v, v.level === "now" ? "Report it" : "See where to report"), el("span", { className: "tr-sm", textContent: "Best place: " + DEST[v.dests[0]].name })))));
    $("#tr-bellwrap").hidden = false;
  }
  $("#tr-bell").onclick = (e) => { e.stopPropagation(); const p = $("#tr-bellpanel"), open = p.hidden; p.hidden = !open; $("#tr-bell").setAttribute("aria-expanded", open); if (open) { try { localStorage.setItem("tr-bell-seen", Date.now()); } catch {} $("#tr-bell-n").hidden = true; } else loadBell(); };
  document.addEventListener("click", (e) => { if (!e.target.closest("#tr-bellwrap") && !$("#tr-bellpanel").hidden) { $("#tr-bellpanel").hidden = true; $("#tr-bell").setAttribute("aria-expanded", "false"); loadBell(); } });

  // ---- gate ----
  // Visitors without Pro see the Pro popup (Chain Watch opens to Pro members after the private beta).
  async function proOffer() {
    const st = await fetch("/api/chat/pro/status", { credentials: "same-origin" }).then((x) => x.json()).catch(() => null);
    if (!st || (st.me && st.me.plan === "pro")) return;
    import("/assets/limits.js?v=2").then((m) => m.wzProPopup({
      title: "Chain Watch is coming to Pro",
      text: "Chain Watch is in private beta. When it opens, it will be part of Wezzet Pro.",
      price: st.stripe ? "Pro is $5 a month and includes unlimited use of every tool. Cancel any time." : "Wezzet Pro is coming soon.",
      cta: st.stripe ? "Get Pro" : "See Pro",
    })).catch(() => {});
  }
  async function start() {
    const me = window.wzAccount ? await window.wzAccount.ready : null;
    const r = me ? await api("me") : { status: 401 };
    if (r.status === 401 || !r.ok) proOffer();
    if (r.status === 401) { $("#tr-msg").textContent = "Chain Watch is in private beta. Sign in with an invited Wezzet account to open it."; $("#wz-account").hidden = false; return; }
    if (!r.ok) { $("#tr-msg").textContent = "Chain Watch is in private beta, so it's only open to invited accounts for now. It watches wallets named in FBI and Treasury notices and follows where stolen crypto moves."; $("#wz-account").hidden = true; return; }
    $("#tr-gate").hidden = true; $("#tr-app").hidden = false; $("#tr-run").hidden = false;
    S.notify = ((await api("settings")).settings || {}).notify || "now"; $("#tr-notify").value = S.notify;
    $("#tr-notify").onchange = async (e) => { S.notify = e.target.value; await api("settings", { notify: S.notify }); const f = $("#s-form"); if (f.elements.notify) f.elements.notify.value = S.notify; loadBell(); };
    await loadBell().catch(() => {});
    tab(location.hash.slice(1) || "overview");
    // Every 30 minutes while the tab is visible: each refresh reads several thousand database rows (D1 free plan: 5M a day).
    summary(true); setInterval(() => { if (!document.hidden) { summary(true); loadBell(); } }, 1800000);
  }
  document.addEventListener("wz-account", () => location.reload());

  // ---- overview cards + setup checklist ----
  async function summary(cached) {
    const r = await api(cached ? "summary" : "summary?fresh=1"); if (r.error) return;
    const w = r.watch, a = r.alerts, l = r.leads, last = r.last;
    const set = (id, v, s, cls) => { $("#st-" + id).textContent = v; $("#st-" + id + "-s").textContent = s; $("#st-" + id).parentElement.className = "tr-stat" + (cls ? " " + cls : ""); };
    set("watch", w.total || 0, (w.seeds || 0) + " seeds, " + ((w.total || 0) - (w.seeds || 0)) + " children" + (w.paused ? ", " + w.paused + " paused" : "") + (w.frz_seeds ? ", " + w.frz_seeds + " Tether freezes" : "") + (w.caught ? ". Tether later froze " + w.caught + " wallet" + (w.caught === 1 ? "" : "s") + " the watcher had found" : ""));
    const pct = w.total ? Math.round((100 * (w.checked || 0)) / w.total) : 0;
    $("#st-sweep").style.width = pct + "%"; $("#st-sweep").parentElement.title = pct < 100 ? "First full check: " + pct + "% done" : "Every address checked";
    if (pct < 100 && w.total) $("#st-watch-s").textContent = "First check " + pct + "% done (" + (w.checked || 0) + " of " + w.total + ")";
    set("money", w.usd ? usd(w.usd) : "–", w.freeze ? usd(w.freeze) + " freezable at " + (w.freeze_n || 0) + " addresses" : w.checked ? "Balances fill in as addresses are checked" : "Waiting for the first check", w.freeze ? "hot" : "");
    opps();
    set("alerts", a.new || 0, a.new_usd >= 1 ? usd(a.new_usd) + " moved, " + (a.day || 0) + " in 24 h" : (a.day || 0) + " in the last 24 h", a.new ? "hot" : "");
    set("leads", l.open || 0, (l.ready || 0) + " ready, " + (l.submitted || 0) + " submitted" + (r.reports && r.reports.frozen ? ", " + r.reports.frozen + " frozen after your report" : ""));
    const t = last && (last.finished || last.started), stale = t && Date.now() - t > 2 * r.interval * 60000;
    const state = r.paused ? "off" : !last ? "" : stale || last.errors ? "warn" : "ok";
    const word = r.paused ? "Paused" : !last ? "Starting" : stale ? "Late" : last.errors ? "Errors" : "Running";
    const line = r.paused ? "Turn it back on in Settings" : !last ? "Waiting for the first run" : "Last run " + ago(t) + (stale ? ", expected every " + r.interval + " min" : "");
    set("run", word, line, state === "warn" ? "warn" : "");
    $("#tr-health").hidden = false; $("#tr-health").className = "tr-pill " + state; $("#tr-last").textContent = r.paused ? "Paused" : last ? "Last run " + ago(t) : "Watcher not run yet";
    $("#r-dot").className = "dot " + state;
    $("#r-sum").textContent = r.paused ? "Paused. The watcher is stopped." : !last ? "The watcher hasn't run yet." : "Last run " + ago(t) + (stale ? ". That's more than twice the " + r.interval + " minute interval, so check the watcher." : ". Checks every " + r.interval + " minutes.");
    $("#r-sum").className = "tr-big" + (stale ? " tr-warn" : "");
    const n = $("#tab-alerts-n"); n.hidden = !a.new; n.textContent = a.new || "";
    const wn = $("#tab-watch-n"); wn.hidden = !w.total; wn.textContent = w.total >= 1000 ? (w.total / 1000).toFixed(1) + "k" : w.total || "";
    const ln = $("#tab-leads-n"); ln.hidden = !l.open; ln.textContent = l.open || "";
    // Setup steps, shown until the watcher has run once.
    const auto = r.engine !== "external";
    $("#tr-run").hidden = !auto;
    const steps = auto ? [["Official addresses imported" + (r.seeds_updated ? " (list from " + r.seeds_updated + ")" : ""), !!r.seeds_at, "watch"], ["First automatic check", !!last, "runs"], ["Choose how you want to hear about alerts", false, "settings"]]
      : [["Add seed addresses to the watchlist", !!w.total, "watch"], ["Generate the watcher token", r.token, "settings"], ["Run your watcher script", !!last, "runs"]];
    const box = $("#tr-setup");
    if (last && w.total) { box.hidden = true; return; }
    box.hidden = false;
    box.replaceChildren(el("b", { textContent: auto ? "Setting itself up. This takes a minute or two." : "Getting started" }), el("ol", {}, ...steps.map(([text, done, go]) => el("li", { className: done ? "done" : "" }, done ? text : el("button", { type: "button", textContent: text, onclick: () => tab(go) })))),
      !r.seal ? el("p", { className: "tr-warn tr-help", textContent: "Keys can't be saved yet: the site has no sealing secret set in Cloudflare." }) : "");
  }

  const usd = (n) => "$" + (n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + "M" : n >= 1e4 ? Math.round(n / 1e3) + "k" : Math.round(n || 0).toLocaleString("en-US"));
  // Which list an address came from, in plain words.
  const GROUPS = ["North Korea", "Iran", "Russia", "Terror financing", "Drugs and crime groups", "Ransomware and cyber", "Weapons", "Other sanctioned", "Other", "Frozen by Tether"];
  const groupOf = (src) => { const s = src || ""; return /Tether freeze/.test(s) ? GROUPS[9] : /DPRK|FBI PSA/.test(s) ? GROUPS[0] : /IRAN|IRGC|IFSR|HRIT/.test(s) ? GROUPS[1] : /RUSSIA|CAATSA|UKRAINE/.test(s) ? GROUPS[2] : /SDGT|FTO/.test(s) ? GROUPS[3] : /DRUGS|SDNTK|TCO/.test(s) ? GROUPS[4] : /CYBER/.test(s) ? GROUPS[5] : /NPWMD/.test(s) ? GROUPS[6] : /OFAC/.test(s) ? GROUPS[7] : GROUPS[8]; };
  const fillGroups = (sel) => { const s = $(sel); if (s.options.length < 2) s.append(...GROUPS.map((g) => el("option", { value: g, textContent: g }))); };
  const oppRow = (h) => el("li", {},
      el("div", { className: "amt" }, el("b", { textContent: usd(h.bal_usd) }), h.freeze_usd >= 1000 ? el("span", { className: "tr-chip t-exchange", textContent: usd(h.freeze_usd) + " freezable" + (h.frozen === 0 ? ", not frozen yet" : "") }) : h.frozen === 1 ? el("span", { className: "tr-chip", textContent: "Already frozen" }) : ""),
      el("div", { className: "who" }, chain(h.chain), el("span", { className: "mono", textContent: short(h.address), title: h.address }), el("span", { className: "tr-sm", textContent: (h.label || "") + (h.source ? " · " + h.source : "") + (h.hop ? " · hop " + h.hop : "") + " · " + (h.balance || "") + (h.last_activity ? " · last moved " + ago(h.last_activity) : "") })),
      el("div", { className: "tr-actrow" }, verdict(analyze(h, "holding")), repBtn(analyze(h, "holding"))));
  async function opps() {
    const r = await api("holdings"); if (r.error) return;
    S.holdings = r.holdings;
    const list = r.holdings.filter((h) => h.bal_usd >= 1000).slice(0, 5);
    $("#tr-opps-empty").hidden = !!list.length;
    $("#tr-opps-list").replaceChildren(...list.map(oppRow));
    const n = $("#tab-money-n"); n.hidden = !r.holdings.length; n.textContent = r.holdings.length;
    drawMoney();
  }
  function drawMoney() {
    fillGroups("#m-group");
    const v = S.mView, g = $("#m-group").value;
    const list = (S.holdings || []).filter((h) => (!v || (v === "freeze" && h.freeze_usd >= 1) || (v === "open" && h.freeze_usd >= 1 && h.frozen === 0)) && (!g || groupOf(h.source) === g));
    $("#m-empty").hidden = !!list.length; $("#m-empty").textContent = (S.holdings || []).length ? "Nothing matches." : "Nothing found yet. Balances fill in as addresses are checked.";
    $("#m-list").replaceChildren(...list.map(oppRow));
  }
  async function loadSources() {
    const r = await api("watch"); if (!show(r)) return; S.watch = r.watch;
    const by = new Map(GROUPS.map((g) => [g, { n: 0, c: 0, usd: 0, fr: 0 }]));
    for (const w of S.watch) { if (w.parent_id) continue; const x = by.get(groupOf(w.source)); x.n++; if (w.checked) x.c++; x.usd += w.bal_usd || 0; x.fr += w.frozen === 1 ? 0 : w.freeze_usd || 0; }
    const rows = [...by].filter(([, x]) => x.n);
    $("#g-rows").replaceChildren(...(rows.length ? rows.map(([g, x]) => el("tr", {}, el("td", {}, el("b", { textContent: g })), el("td", { className: "r", textContent: x.n }), el("td", { className: "r", textContent: Math.round((100 * x.c) / x.n) + "%" }), el("td", { className: "r", textContent: x.usd >= 1 ? usd(x.usd) : "–" }), el("td", { className: "r", textContent: x.fr >= 1 ? usd(x.fr) : "–" }),
      el("td", {}, el("button", { type: "button", className: "tr-link", textContent: "Show", onclick: () => { S.wGroup = g; S.wView = "seeds"; tab("watch"); } })))) : [empty(6, "No addresses yet.")]));
    const kids = S.watch.filter((w) => w.parent_id).length;
    $("#g-note").textContent = (kids ? kids + " more addresses were added by the watcher itself while following money. " : "") + "The official lists refresh every week.";
  }

  const scoreChip = (a) => (a.score ? el("span", { className: "tr-score" + (a.score >= 80 ? " hi" : a.score >= 55 ? " mid" : ""), textContent: a.score, title: "Priority score, 0 to 100" }) : "");
  async function loadOverview() {
    const r = await api("alerts?status=new&sort=top&limit=6"); if (r.error) return;
    S.explorer = r.explorer;
    $("#ov-alerts-empty").hidden = !!r.alerts.length;
    $("#ov-alerts").replaceChildren(...r.alerts.map((a) => { const v = analyze(a, "alert"); return el("li", {}, scoreChip(a), el("div", {}, el("div", { className: "top" }, verdict(v), tagChip(a.tag), el("b", { textContent: a.usd >= 1 ? usd(a.usd) : [a.amount, a.asset].filter(Boolean).join(" ") }), el("span", { className: "tr-sm", textContent: when(a.ts) })), el("p", { textContent: a.ai || a.summary || "" }), v.level !== "skip" ? el("div", { className: "tr-actrow" }, repBtn(v), el("span", { className: "tr-sm", textContent: "Best place: " + DEST[v.dests[0]].name })) : "")); }));
  }

  function tab(name) {
    if (!$(`[data-pane="${name}"]`)) name = "overview";
    $$(".tr-tabs button").forEach((b) => { b.classList.toggle("on", b.dataset.tab === name); b.setAttribute("aria-selected", b.dataset.tab === name); });
    $$("[data-pane]").forEach((p) => (p.hidden = p.dataset.pane !== name));
    document.body.classList.toggle("tr-away", name !== "overview");
    history.replaceState(null, "", "#" + name); status("");
    ({ overview: loadOverview, watch: loadWatch, flow: loadFlow, alerts: loadAlerts, leads: loadLeads, settings: loadSettings, runs: loadRuns, money: opps, sources: loadSources, report: () => {} })[name]();
    if (innerWidth <= 860) $(".tr-tabs button.on")?.scrollIntoView({ block: "nearest", inline: "center" });
  }
  $(".tr-tabs").onclick = (e) => { const b = e.target.closest("button[data-tab]"); if (b) tab(b.dataset.tab); };
  $("#tr-app").addEventListener("click", (e) => { const b = e.target.closest("[data-go]"); if (b) tab(b.dataset.go); });
  const seg = (id, key, fn) => ($(id).onclick = (e) => { const b = e.target.closest("button"); if (!b) return; $$("button", $(id)).forEach((x) => x.classList.toggle("on", x === b)); S[key] = b.dataset.v; fn(); });
  const selBar = (bar, body) => { const n = picked(body).length; $(bar).hidden = !n; $(bar + "-n").textContent = n + " selected"; };

  // ---- watchlist ----
  async function loadWatch() { const r = await api("watch"); if (show(r)) { S.watch = r.watch; drawWatch(); } }
  function drawWatch() {
    fillGroups("#w-group");
    if (S.wGroup != null) { $("#w-group").value = S.wGroup; S.wGroup = null; $$("#w-view button").forEach((x) => x.classList.toggle("on", x.dataset.v === S.wView)); }
    const f = $("#w-filter").value.trim().toLowerCase(), v = S.wView, g = $("#w-group").value;
    const rows = S.watch.slice().sort((a, b) => (b.bal_usd || 0) - (a.bal_usd || 0)).filter((w) => (v === "all" || (v === "seeds" && !w.parent_id) || (v === "kids" && w.parent_id) || (v === "paused" && w.paused)) && (!g || groupOf(w.source) === g) && (!f || [w.address, w.label, w.chain, w.source].join(" ").toLowerCase().includes(f)));
    $("#w-rows").replaceChildren(...(rows.length ? rows.slice(0, S.wMax || 50).map((w) => el("tr", { className: w.paused ? "paused" : "" },
      el("td", { className: "c" }, el("input", { type: "checkbox", dataset: { id: w.id }, ariaLabel: "Select" })),
      el("td", {}, chain(w.chain), el("span", { className: "mono", textContent: w.address }), w.paused ? el("span", { className: "tr-sm", textContent: "Paused" }) : ""),
      el("td", {}, w.label || "", w.parent_id ? "" : el("span", { className: "tr-sm", textContent: groupOf(w.source) }), el("span", { className: "tr-sm" }, w.source_url ? el("a", { href: w.source_url, target: "_blank", rel: "noopener noreferrer", textContent: w.source || "Source" }) : w.source || "")),
      el("td", {}, w.parent_id ? "Hop " + w.hop : "Seed", w.parent_id ? el("span", { className: "tr-sm mono", textContent: "from " + short(w.parent_address), title: w.parent_address }) : el("span", { className: "tr-sm", textContent: "added " + when(w.added) })),
      el("td", { className: "r" }, w.bal_at ? el("b", { textContent: w.bal_usd >= 1 ? usd(w.bal_usd) : "$0" }) : el("span", { className: "tr-sm", textContent: "Not checked yet" }), w.bal_at && w.balance !== "Empty" ? el("span", { className: "tr-sm", textContent: w.balance }) : "", w.freeze_usd >= 1000 ? el("span", { className: "tr-chip t-exchange", textContent: "Freezable" }) : w.frozen === 1 ? el("span", { className: "tr-chip", textContent: "Frozen" }) : ""),
      el("td", {}, w.last_activity ? ago(w.last_activity) : el("span", { className: "tr-sm", textContent: w.checked ? "Never" : "–" })),
      el("td", {}, el("button", { type: "button", className: "tr-link", textContent: "Edit", onclick: () => editWatch(w) })))) : [empty(7, S.watch.length ? "Nothing matches." : "No addresses yet. Add one, or bulk paste a list from a notice.")]));
    $('[data-all="w"]').checked = false; selBar("#w-sel", $("#w-rows"));
    if (rows.length > (S.wMax || 50)) $("#w-rows").append(el("tr", {}, el("td", { colSpan: 7, className: "tr-empty" }, el("button", { type: "button", className: "btn btn-quiet", textContent: "Show more (" + (rows.length - (S.wMax || 50)) + " left)", onclick: () => { S.wMax = (S.wMax || 50) + 100; drawWatch(); } }))));
  }
  const openBox = (id, on) => { $$("[data-box]").forEach((b) => (b.hidden = b.dataset.box !== id || !on)); };
  function editWatch(w) {
    const f = $("#w-add"); openBox("w-add-box", true); $("#w-add-title").textContent = "Edit address";
    for (const k of ["id", "chain", "address", "label", "source", "source_url"]) f.elements[k].value = w[k] || "";
    f.scrollIntoView({ block: "nearest" }); f.elements.label.focus();
  }
  $("#w-filter").oninput = drawWatch; seg("#w-view", "wView", drawWatch); $("#w-group").onchange = drawWatch; seg("#m-view", "mView", drawMoney); $("#m-group").onchange = drawMoney;
  $("#w-rows").onchange = () => selBar("#w-sel", $("#w-rows"));
  $("#w-add").onsubmit = async (e) => { e.preventDefault(); const d = form(e.target); const w = S.watch.find((x) => x.id == d.id); d.paused = w ? !!w.paused : false; if (show(await api("watch", d), "Saved.")) { e.target.reset(); e.target.elements.id.value = ""; openBox("", false); await loadWatch(); status("Saved.", "good"); summary(); } };
  $("#w-import").onsubmit = async (e) => {
    e.preventDefault(); const r = await api("watch/import", form(e.target)); if (!show(r)) return;
    const msg = "Added " + r.added + ". Already on the list: " + r.skipped + "." + (r.badCount ? " Couldn't read " + r.badCount + " line(s): " + r.bad.slice(0, 3).join(" | ") : "");
    e.target.elements.text.value = ""; if (!r.badCount) openBox("", false); await loadWatch(); status(msg, r.badCount ? true : "good"); summary();
  };

  // ---- alerts ----
  // ---- flow map: seed -> hops -> where the money landed ----
  async function loadFlow() {
    const r = await api("flow"); if (!show(r)) return;
    S.flow = r; S.explorer = r.explorer; drawFlow();
  }
  function drawFlow() {
    const { nodes, ends } = S.flow, want = $("#f-tag").value;
    const kids = new Map(), endsOf = new Map();
    for (const n of nodes) if (n.parent_id) (kids.get(n.parent_id) || kids.set(n.parent_id, []).get(n.parent_id)).push(n);
    for (const e of ends) if (e.tag !== "dispersal") (endsOf.get(e.watch_id) || endsOf.set(e.watch_id, []).get(e.watch_id)).push(e);
    const split = new Set(ends.filter((e) => e.tag === "dispersal").map((e) => e.watch_id));
    // How many endpoints of the wanted type sit at or below each node.
    const reach = new Map();
    const count = (n, seen) => { if (reach.has(n.id)) return reach.get(n.id); if (seen.has(n.id)) return 0; seen.add(n.id);
      let c = (endsOf.get(n.id) || []).filter((e) => !want || e.tag === want).length; for (const k of kids.get(n.id) || []) c += count(k, seen); reach.set(n.id, c); return c; };
    const size = (n) => 1 + (kids.get(n.id) || []).reduce((s, k) => s + size(k), 0);
    const totals = { exchange: 0, mixer: 0, bridge: 0, dex_swap: 0 }; for (const e of ends) if (e.tag in totals) totals[e.tag]++;
    $("#f-sum").replaceChildren(...Object.entries(totals).map(([t, n]) => el("div", { className: "tr-flowstat" + (n && (t === "exchange" || t === "mixer") ? " hot" : "") }, el("b", { textContent: n }), el("span", { textContent: TAGS[t] + (n === 1 ? " endpoint" : " endpoints") }))));
    const node = (n, open) => {
      const mine = (endsOf.get(n.id) || []).filter((e) => !want || e.tag === want), below = (kids.get(n.id) || []).filter((k) => S.fView === "moved" || count(k, new Set()) > 0);
      const head = el("div", { className: "tr-fnode" }, chain(n.chain), el("span", { className: "mono", textContent: short(n.address), title: n.address }),
        n.hop ? el("span", { className: "tr-fhop", textContent: "hop " + n.hop }) : el("span", { className: "tr-chip s-new", textContent: "seed" }),
        split.has(n.id) ? tagChip("dispersal") : "", n.label ? el("span", { className: "tr-flabel", textContent: n.label }) : "",
        n.last_activity ? el("span", { className: "tr-fwhen", textContent: "moved " + ago(n.last_activity) }) : "",
        el("button", { type: "button", className: "tr-link", textContent: "Copy", onclick: (ev) => { ev.preventDefault(); copyText(n.address, "Address copied."); } }));
      const list = el("ul", { className: "tr-flow" },
        ...mine.map((e) => el("li", { className: "tr-fend t-" + e.tag }, tagChip(e.tag), el("b", { textContent: e.name || short(e.counterparty) }), e.amount ? el("span", { textContent: e.amount + " " + e.asset }) : "", el("span", { className: "tr-fwhen", textContent: when(e.ts) }), txLink(e))),
        ...below.map((k) => el("li", {}, node(k, below.length + mine.length <= 3))));
      if (!mine.length && !below.length) return head;
      const d = el("details", { open }, el("summary", {}, head), list); return d;
    };
    const seeds = nodes.filter((n) => !n.parent_id).filter((n) => (S.fView === "moved" ? (kids.get(n.id) || []).length || (endsOf.get(n.id) || []).length : count(n, new Set()) > 0))
      .sort((a, b) => count(b, new Set()) - count(a, new Set()) || size(b) - size(a));
    $("#f-list").replaceChildren(...(seeds.length ? seeds.slice(0, 200).map((n, i) => el("div", { className: "tr-card tr-trail" },
      el("p", { className: "tr-fmeta", textContent: (size(n) > 1 ? size(n) - 1 + (size(n) === 2 ? " address followed, " : " addresses followed, ") : "Straight from the seed, ") + count(n, new Set()) + (want ? " " + TAGS[want].toLowerCase() : "") + " endpoint" + (count(n, new Set()) === 1 ? "" : "s") }), node(n, i < 3)))
      : [el("div", { className: "tr-card tr-empty", textContent: S.fView === "ends" ? "No trail has reached an exchange, mixer, bridge or swap yet. Try \"All trails that moved\"." : "Nothing has moved yet. Trails appear here once a watched address sends funds." })]));
  }
  $("#f-view").onclick = (e) => { const b = e.target.closest("button[data-v]"); if (!b || !S.flow) return; S.fView = b.dataset.v; $$("#f-view button").forEach((x) => x.classList.toggle("on", x === b)); drawFlow(); };
  $("#f-tag").onchange = () => S.flow && drawFlow();

  $("#a-list").addEventListener("click", async (e) => {
    const b = e.target.closest("button[data-explain]"); if (!b) return;
    e.preventDefault(); b.disabled = true; b.textContent = "Thinking…";
    const r = await api("alerts/explain", { id: Number(b.dataset.explain) });
    if (!show(r)) { b.disabled = false; b.textContent = "Explain with AI"; return; }
    const a = S.alerts.find((x) => x.id == b.dataset.explain); if (a) a.ai = r.ai;
    const body = b.closest(".body"), old = $(".ai", body), p = el("p", { className: "ai" }, el("b", { textContent: "AI summary " }), r.ai);
    if (old) old.replaceWith(p); else $(".meta", body).before(p);
    b.disabled = false; b.textContent = "Redo AI summary";
  });

  async function loadAlerts() {
    const q = new URLSearchParams(); if ($("#a-tag").value) q.set("tag", $("#a-tag").value); if (S.aView) q.set("status", S.aView); if (S.aSort) q.set("sort", S.aSort);
    const [r, l] = await Promise.all([api("alerts?" + q), api("leads")]);
    if (!show(r)) return;
    S.alerts = r.alerts; S.explorer = r.explorer;
    if (l.leads) { S.leads = l.leads; $("#a-lead").replaceChildren(el("option", { value: "", textContent: "as a new lead" }), ...l.leads.filter((x) => x.status !== "dropped").map((x) => el("option", { value: x.id, textContent: "into: " + x.title }))); }
    $("#a-list").replaceChildren(...(S.alerts.length ? S.alerts.map((a) => el("label", { className: "tr-alert" + (a.status === "new" ? " is-new" : "") },
      el("input", { type: "checkbox", dataset: { id: a.id }, ariaLabel: "Select alert" }),
      el("div", { className: "body" },
        el("div", { className: "top" }, verdict(analyze(a, "alert")), scoreChip(a), tagChip(a.tag), el("span", { className: "amt", textContent: [a.amount, a.asset].filter(Boolean).join(" ") }), a.usd >= 1 ? el("span", { className: "tr-sm", textContent: "about " + usd(a.usd) }) : "", a.status !== "new" ? el("span", { className: "tr-chip", textContent: a.status }) : "", el("span", { className: "time", textContent: when(a.ts), title: new Date(a.ts).toISOString() })),
        a.summary ? el("p", { className: "sum", textContent: a.summary }) : "",
        a.ai ? el("p", { className: "ai" }, el("b", { textContent: "AI summary " }), a.ai) : "",
        el("div", { className: "meta" }, el("span", {}, chain(a.chain), el("span", { className: "mono", textContent: short(a.address), title: a.address }), a.counterparty ? el("span", { className: "mono", textContent: " → " + short(a.counterparty), title: a.counterparty }) : ""), el("span", {}, "tx ", txLink(a)), el("button", { type: "button", className: "tr-link", dataset: { explain: a.id }, textContent: a.ai ? "Redo AI summary" : "Explain with AI" })), el("div", { className: "tr-actrow" }, repBtn(analyze(a, "alert")), el("span", { className: "tr-sm", textContent: analyze(a, "alert").why }))))) : [el("div", { className: "tr-card tr-empty", textContent: S.aView === "new" ? "No new alerts. You're caught up." : "No alerts here." })]));
    selBar("#a-sel", $("#a-list"));
  }
  $("#a-tag").onchange = loadAlerts; seg("#a-view", "aView", loadAlerts); seg("#a-sort", "aSort", loadAlerts);
  $("#a-list").onchange = () => selBar("#a-sel", $("#a-list"));
  const alertStatus = async (st) => { const ids = picked($("#a-list")); if (ids.length && show(await api("alerts/status", { ids, status: st }), ids.length + " marked " + st + ".")) { const m = $("#tr-status").textContent; await loadAlerts(); status(m, "good"); summary(); } };

  // ---- leads ----
  async function loadLeads() {
    const r = await api("leads"); if (!show(r)) return;
    S.leads = r.leads; S.explorer = r.explorer; S.reports = r.reports || []; S.sig = r.sig || [];
    const byId = new Map(r.alerts.map((a) => [a.id, a]));
    $("#l-list").replaceChildren(...(S.leads.length ? S.leads.map((l) => leadBox(l, byId)) : [el("div", { className: "tr-card tr-empty", textContent: "No leads yet. Promote alerts from the Alerts tab." })]));
  }
  function leadBox(l, byId) {
    const ids = JSON.parse(l.alert_ids || "[]");
    const title = el("input", { type: "text", value: l.title });
    const st = el("select", {}, ...["investigating", "ready", "submitted", "dropped"].map((s) => el("option", { value: s, textContent: s[0].toUpperCase() + s.slice(1), selected: s === l.status })));
    const notes = el("textarea", { rows: 3, value: l.notes || "", placeholder: "What you found, what to check next…" });
    notes.style.fontFamily = "inherit";
    const pre = el("pre", { hidden: !l.draft, textContent: l.draft || "" });
    const copy = el("button", { type: "button", className: "btn", textContent: "Copy draft", hidden: !l.draft, onclick: () => copyText(pre.textContent, "Copied. Review it, then submit it yourself.") });
    const draft = async (ai) => { status(ai ? "Asking Claude…" : "Building draft…"); const r = await api("leads/draft", { id: l.id, ai }); if (r.error) return status(r.error, true); pre.textContent = r.draft; pre.hidden = false; copy.hidden = false; status(r.note || "Draft ready. Nothing was sent.", r.note ? true : "good"); };
    return el("div", { className: "tr-lead" },
      el("div", { className: "tr-grid" }, el("label", { className: "wide" }, "Title", title), el("label", {}, "Status", st), el("label", { className: "tr-full" }, "Notes", notes)),
      el("h3", { textContent: ids.length + " linked alert" + (ids.length === 1 ? "" : "s") }),
      el("ul", {}, ...ids.map((id) => { const a = byId.get(id); return a ? el("li", {}, tagChip(a.tag), el("b", { textContent: [a.amount, a.asset].filter(Boolean).join(" ") }), chain(a.chain), txLink(a), el("span", { className: "tr-sm", textContent: when(a.ts) })) : el("li", { textContent: "Alert #" + id + " (removed)" }); })),
      el("div", { className: "btn-row" },
        el("button", { type: "button", className: "btn", textContent: "Save", onclick: async () => { if (show(await api("leads", { id: l.id, title: title.value, notes: notes.value, status: st.value }), "Lead saved.")) summary(); } }),
        el("button", { type: "button", className: "btn btn-quiet", textContent: l.draft ? "Rebuild tip draft" : "Draft tip", onclick: () => draft(false) }),
        el("button", { type: "button", className: "btn btn-quiet", textContent: "Add Claude summary", onclick: () => draft(true) }),
        copy,
        el("button", { type: "button", className: "btn btn-quiet tr-danger", textContent: "Delete", onclick: async () => { if (confirm("Delete this lead? Its alerts stay.") && show(await api("leads/delete", { ids: [l.id] }))) { loadLeads(); summary(); } } })),
      pre, ...(S.reports || []).filter((x) => x.lead_id === l.id).map((x) => repRow(x, l)));
  }
  // A sent report: its proof files, and whether the money was frozen afterwards (that's when a bounty can be claimed).
  function repRow(x, l) {
    const fz = x.outcome && x.outcome.startsWith("frozen:") ? x.outcome.split(":") : null, utc = (t) => new Date(t).toISOString().slice(0, 16).replace("T", " ") + " UTC";
    const dl = (kind) => async () => {
      const r = await fetch("/api/chat/tracker/reports/file?id=" + x.id + "&kind=" + kind, { credentials: "same-origin" });
      if (!r.ok) return status("Couldn't download that file.", true);
      const a = el("a", { href: URL.createObjectURL(await r.blob()), download: "wezzet-report-" + x.id + (kind === "ots" ? ".txt.ots" : ".txt") }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    };
    const claim = () => ["Hello,", "", `On ${utc(x.at)} I sent a report to ${x.dest} about funds at ${fz[2]} on ${fz[1] === "tron" ? "Tron" : "Ethereum"} (${l.title}).`,
      "", `Since then that address has been frozen by the stablecoin issuer (I saw the freeze on ${utc(x.outcome_at)}). I believe my report may have helped, and I'd like it considered under your bounty program.`,
      "", `I've attached the exact report I sent and its OpenTimestamps proof (SHA-256 ${x.hash}), which anchors the report in the Bitcoin blockchain. Anyone can check at https://opentimestamps.org that it existed before the freeze.`,
      "", "Thank you,", ...(S.sig || [])].join("\n");
    return el("div", { className: "tr-rep-row" + (fz ? " win" : "") },
      el("p", {}, el("b", { textContent: "Sent to " + x.dest }), " · " + when(x.at) + " · ",
        fz ? el("strong", { textContent: "Frozen " + Math.max(1, Math.round((x.outcome_at - x.at) / 36e5)) + " h after your report. Claim the bounty." }) : el("span", { textContent: x.watching ? "Checking " + x.watching + " address" + (x.watching > 1 ? "es" : "") + " for a freeze every 30 minutes" : "No freezable address to watch" })),
      el("p", { className: "tr-sm", textContent: x.proof ? "Bitcoin timestamp of this exact text (SHA-256 " + x.hash.slice(0, 12) + "…). Keep both files: together they prove when you reported." : "No Bitcoin timestamp: the timestamp servers didn't answer. The send time is still recorded." }),
      el("div", { className: "btn-row" },
        el("button", { type: "button", className: "btn btn-quiet", textContent: "Report text", onclick: dl("txt") }),
        x.proof ? el("button", { type: "button", className: "btn btn-quiet", textContent: "Proof file (.ots)", onclick: dl("ots") }) : "",
        fz ? el("button", { type: "button", className: "btn", textContent: "Copy bounty claim", onclick: () => copyText(claim(), "Claim copied. Attach the report text and the proof file when you send it.") }) : ""));
  }

  // ---- settings ----
  async function loadSettings() {
    const r = await api("settings"); if (!show(r)) return;
    const f = $("#s-form");
    for (const [k, v] of Object.entries(r.settings)) { const i = f.elements[k]; if (!i) continue; if (i.type === "checkbox") i.checked = v === "1"; else i.value = v; }
    $$("[data-k]", f).forEach((s) => { const v = r.keys[s.dataset.k]; s.textContent = v ? "✓ " + v[0].toUpperCase() + v.slice(1) : "Not set"; s.className = v ? "set" : ""; });
    $$("input[type=password]", f).forEach((i) => (i.value = ""));
    for (const k of ["name", "email", "phone", "country"]) f.elements["p_" + k].value = (r.profile || {})[k] || "";
    S.keysSet = Object.values(r.keys).some(Boolean);
    f.elements.auto_seed.checked = r.settings.auto_seed !== "0"; f.elements.ai_alerts.checked = r.settings.ai_alerts !== "0";
    $("#t-state").textContent = r.token ? "✓ A token is " + r.token + "." : "No token yet.";
  }
  $("#s-form").onsubmit = async (e) => {
    e.preventDefault(); const f = e.target, d = { keys: {} };
    for (const k of ["interval", "channel", "notify", "child_pct", "max_hops", "dormant_days", "keys_mode", "engine", "lookback_days"]) d[k] = f.elements[k].value;
    d.profile = {}; for (const k of ["name", "email", "phone", "country"]) d.profile[k] = f.elements["p_" + k].value.trim();
    d.paused = f.elements.paused.checked; d.auto_seed = f.elements.auto_seed.checked; d.ai_alerts = f.elements.ai_alerts.checked;
    $$("input[type=password]", f).forEach((i) => { if (i.value.trim()) d.keys[i.name.slice(2)] = i.value.trim(); });
    if (show(await api("settings", d))) { S.notify = d.notify; $("#tr-notify").value = d.notify; loadBell(); await loadSettings(); status("Settings saved.", "good"); summary(); }
  };
  $("#s-form").elements.paused.onchange = (e) => api("settings", { paused: e.target.checked }).then((r) => { if (show(r, e.target.checked ? "Paused. The watcher stops at its next check." : "Unpaused.")) summary(); });

  // ---- run log ----
  async function loadRuns() {
    const r = await api("runs"); if (!show(r)) return;
    $("#r-rows").replaceChildren(...(r.runs.length ? r.runs.map((x) => el("tr", {},
      el("td", {}, when(x.started)), el("td", {}, x.finished && x.started ? Math.max(0, Math.round((x.finished - x.started) / 1000)) + " s" : ""),
      el("td", { className: "r" }, x.checked), el("td", { className: "r" }, x.calls), el("td", { className: "r" }, x.alerts), el("td", { className: "mono" + (x.errors ? " tr-warn" : "") }, x.errors || "None"))) : [empty(6, "No runs yet. They show up here once the watcher starts.")]));
    summary();
  }

  // ---- buttons ----
  $$("[data-all]").forEach((c) => (c.onchange = () => { $$("input[data-id]", c.closest("table")).forEach((i) => (i.checked = c.checked)); selBar("#w-sel", $("#w-rows")); }));
  document.addEventListener("click", async (e) => {
    const o = e.target.closest("[data-open]"); if (o) { const box = $(`[data-box="${o.dataset.open}"]`), on = box.hidden; if (o.dataset.open === "w-add-box") { $("#w-add").reset(); $("#w-add").elements.id.value = ""; $("#w-add-title").textContent = "Add an address"; } openBox(o.dataset.open, on); if (on) box.querySelector("input:not([type=hidden]),textarea").focus(); return; }
    if (e.target.closest("[data-close]")) return openBox("", false);
    const b = e.target.closest("[data-act]"); if (!b) return;
    const act = b.dataset.act;
    if (act === "w-pause" || act === "w-resume" || act === "w-delete") {
      const ids = picked($("#w-rows")); if (!ids.length) return;
      if (act === "w-delete" && !confirm("Delete " + ids.length + " address(es) from the watchlist?")) return;
      if (show(await api(act === "w-delete" ? "watch/delete" : "watch/pause", { ids, paused: act === "w-pause" }))) { await loadWatch(); summary(); }
    }
    if (act === "w-csv") {
      const cols = ["chain", "address", "label", "source", "source_url", "added", "parent_address", "hop", "paused", "last_seen_tx", "last_activity"];
      const q = (v) => { v = v == null ? "" : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
      const csv = [cols.join(",")].concat(S.watch.map((w) => cols.map((c) => q(c === "added" || c === "last_activity" ? (w[c] ? new Date(w[c]).toISOString() : "") : w[c])).join(","))).join("\n");
      const a = el("a", { href: URL.createObjectURL(new Blob([csv], { type: "text/csv" })), download: "watchlist.csv" }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    }
    if (act === "a-seen") alertStatus("seen");
    if (act === "a-dismiss") alertStatus("dismissed");
    if (act === "a-promote") {
      const ids = picked($("#a-list")); if (!ids.length) return;
      if (show(await api("alerts/promote", { ids, lead_id: $("#a-lead").value || undefined }))) { await loadAlerts(); status("Promoted. Find it in the Leads tab.", "good"); summary(); }
    }
    if (act === "run") {
      b.disabled = true; status("Checking the next few addresses…");
      const r = await api("run", {}); b.disabled = false;
      if (r.error) return status(r.error, true);
      const x = r.result || {};
      status(x.skipped === "busy" ? "A check ran a few seconds ago. Try again in a moment." : x.skipped ? "The watcher is " + (x.skipped === "paused" ? "paused" : "set to an external script") + ". Change that in Settings." : "Checked " + (x.checked || 0) + " addresses, " + (x.alerts || 0) + " new alert" + (x.alerts === 1 ? "" : "s") + (x.errors && x.errors.length ? ". " + x.errors.length + " had errors (see Run log)." : "."), x.skipped || (x.errors && x.errors.length) ? true : "good");
      const m = $("#tr-status").textContent, c = $("#tr-status").className; const cur = $(".tr-tabs button.on"); if (cur) await ({ watch: loadWatch, flow: loadFlow, alerts: loadAlerts, runs: loadRuns })[cur.dataset.tab]?.(); $("#tr-status").textContent = m; $("#tr-status").className = c; summary();
    }
    if (act === "seeds") {
      b.disabled = true; const r = await api("seeds", {}); b.disabled = false;
      if (r.error) return status(r.error, true);
      await loadWatch(); status("Official lists (" + r.updated + "): " + r.total + " addresses, " + r.added + " new.", "good"); summary();
    }
    if (act === "t-new") {
      if (!confirm("Make a new watcher token? The old one stops working.")) return;
      const r = await api("settings/token", {});
      if (show(r, "Copy this token now. It won't be shown again.")) { $("#t-out").textContent = r.token; $("#t-box").hidden = false; $("#t-state").textContent = "✓ New token made just now."; summary(); }
    }
    if (act === "t-copy") copyText($("#t-out").textContent, "Token copied. Paste it into the WEZZET_TOKEN secret.");
  });

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
