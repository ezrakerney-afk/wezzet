#!/usr/bin/env python3
"""Daily collector for wezzet.com/signals. Standard library only.

Reads scripts/signals-config.json, fetches every free source, keeps raw state in
signals-state/*.json and writes the compact file the page reads: assets/signals/data.json.
Safe to run more than once a day: each run recomputes today's numbers from state.
Run: python3 scripts/signals-collect.py [--only jobs,reviews,...]
"""
import csv, datetime as dt, gzip, hashlib, html, io, json, os, re, statistics, sys, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CFG = json.load(open(os.path.join(ROOT, "scripts/signals-config.json")))["companies"]
STATE = os.path.join(ROOT, "signals-state")
OUT = os.path.join(ROOT, "assets/signals/data.json")
TODAY = dt.datetime.utcnow().date()
START = dt.date(2025, 1, 1)  # day 0 of every series in data.json
UA_BROWSER = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"
UA_BOT = "WezzetSignals/1.0 (https://wezzet.com/signals)"
ONLY = set(sys.argv[sys.argv.index("--only") + 1].split(",")) if "--only" in sys.argv else None
LOG = []


def log(*a):
    s = " ".join(str(x) for x in a)
    LOG.append(s)
    print(s, flush=True)


def want(k):
    return ONLY is None or k in ONLY


def get(url, ua=UA_BOT, timeout=30, raw=False, tries=3):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": ua, "Accept-Language": "en-US,en;q=0.9", "Accept-Encoding": "gzip"})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                b = r.read()
                if r.headers.get("Content-Encoding") == "gzip":
                    b = gzip.decompress(b)
                return b if raw else b.decode("utf-8", "ignore")
        except urllib.error.HTTPError as e:
            if e.code in (404, 403, 401, 410):
                raise
            time.sleep(2 + 4 * i)
        except Exception:
            time.sleep(2 + 4 * i)
    raise RuntimeError("failed " + url)


def jget(url, **kw):
    return json.loads(get(url, **kw))


def load(name, default):
    p = os.path.join(STATE, name + ".json")
    try:
        return json.load(open(p))
    except Exception:
        return default


def save(name, obj):
    os.makedirs(STATE, exist_ok=True)
    with open(os.path.join(STATE, name + ".json"), "w") as f:
        json.dump(obj, f, separators=(",", ":"), sort_keys=True)


def iso(d):
    return d.isoformat()


def day(s):
    return dt.date.fromisoformat(s[:10])


def pmap(fn, items, n=12):
    with ThreadPoolExecutor(n) as ex:
        return list(ex.map(fn, items))


# ---------------------------------------------------------------- pricing pages
PRICE_RE = re.compile(r"(?:US)?\$\s?(\d{1,4}(?:,\d{3})*(?:\.\d{1,2})?)")
TRIAL_RE = re.compile(r"(\d{1,3})[- ]day(?:s)?(?: free)? trial", re.I)
FREE_RE = re.compile(r"free (?:plan|tier|forever|version)|forever free|\$0(?![\d.,])", re.I)
PROMO_RE = re.compile(r"\d{1,2}% off|save (?:up to )?\d{1,2}%|limited[- ]time|special offer|promo(?:tion)? code|black friday|cyber monday|first (?:month|year|3 months) (?:free|for \$)", re.I)


def page_text(b):
    b = re.sub(r"(?is)<(script|style|noscript|svg)[^>]*>.*?</\1>", " ", b)
    t = html.unescape(re.sub(r"(?s)<[^>]+>", " ", b))
    return re.sub(r"\s+", " ", t)


def pricing_features(text):
    prices = sorted({float(p.replace(",", "")) for p in PRICE_RE.findall(text) if 0 < float(p.replace(",", "")) < 20000})
    trials = [int(x) for x in TRIAL_RE.findall(text) if 0 < int(x) <= 365]
    return {
        "prices": prices[:60],
        "free": bool(FREE_RE.search(text)),
        "trial": max(trials) if trials else 0,
        "promo": len(PROMO_RE.findall(text)),
        "hash": hashlib.sha1(" ".join(str(p) for p in prices).encode()).hexdigest()[:12],
    }


def compare_pricing(a, b):
    """Events going from confirmed snapshot a to new snapshot b."""
    ev = []
    pa, pb = set(a["prices"]), set(b["prices"])
    added, removed = sorted(pb - pa), sorted(pa - pb)
    if added or removed:
        # matched pairs: each removed price against the closest added price within +-60%
        ups = downs = 0
        for r in removed:
            near = [x for x in added if 0.4 * r <= x <= 1.6 * r and x != r]
            if near:
                x = min(near, key=lambda q: abs(q - r))
                ups += x > r
                downs += x < r
        if ups > downs:
            ev.append("price_up")
        elif downs > ups:
            ev.append("price_down")
    if a["free"] and not b["free"]:
        ev.append("free_removed")
    if b["free"] and not a["free"]:
        ev.append("free_added")
    if b["trial"] and a["trial"] and b["trial"] != a["trial"]:
        ev.append("trial_longer" if b["trial"] > a["trial"] else "trial_shorter")
    if (b["promo"] > 0) != (a["promo"] > 0):
        ev.append("promo_added" if b["promo"] > 0 else "promo_removed")
    return ev, added, removed


def run_pricing():
    st = load("pricing", {})
    tickers = [t for t, c in CFG.items() if c.get("pricing")]

    def one(t):
        try:
            return t, pricing_features(page_text(get(CFG[t]["pricing"], ua=UA_BROWSER)))
        except Exception as e:
            return t, {"error": str(e)[:80]}

    ok = 0
    for t, f in pmap(one, tickers):
        s = st.setdefault(t, {"since": iso(TODAY), "events": []})
        s["last_try"] = iso(TODAY)
        if "error" in f or len(f["prices"]) < 2:
            s["error"] = f.get("error", "no prices found")
            continue
        ok += 1
        s.pop("error", None)
        s["seen"] = iso(TODAY)
        if "confirmed" not in s:
            s["confirmed"] = f
            continue
        ev, added, removed = compare_pricing(s["confirmed"], f)
        if not ev and f["hash"] == s["confirmed"]["hash"]:
            s.pop("pending", None)
            s["confirmed"]["promo"] = f["promo"]
            continue
        # a change must show up on two runs on different days before we log it (filters A/B tests and glitches)
        p = s.get("pending")
        if p and p["f"]["hash"] == f["hash"] and p["f"]["free"] == f["free"] and p["f"]["trial"] == f["trial"] and (p["f"]["promo"] > 0) == (f["promo"] > 0):
            if p["d"] != iso(TODAY):
                for e in ev:
                    s["events"].append({"d": iso(TODAY), "type": e, "added": added[:6], "removed": removed[:6]})
                s["confirmed"] = f
                s.pop("pending", None)
                if ev:
                    log("pricing", t, ev)
        else:
            s["pending"] = {"d": iso(TODAY), "f": f}
    save("pricing", st)
    log("pricing pages read:", ok, "/", len(tickers))
    return st


# ---------------------------------------------------------------- job boards
SALES_RE = re.compile(r"account executive|\bAE\b|sales|business development|\bSDR\b|\bBDR\b|account manager|customer success|support|solutions? (?:engineer|consultant|architect)|partner manager|renewals|revenue|go[- ]to[- ]market|\bGTM\b|channel", re.I)
QUOTA_RE = re.compile(r"account executive|\bAE\b|sales (?:director|manager|executive|representative|rep)|enterprise sales|regional (?:vice president|vp|director)|\bRVP\b|commercial sales|new business|territory", re.I)


def fetch_board(kind, slug):
    jobs = []
    if kind == "gh":
        for j in jget(f"https://boards-api.greenhouse.io/v1/boards/{slug}/jobs")["jobs"]:
            jobs.append((str(j["id"]), j["title"], (j.get("location") or {}).get("name", ""), (j.get("first_published") or j.get("updated_at") or "")[:10]))
    elif kind == "lever":
        for j in jget(f"https://api.lever.co/v0/postings/{slug}?mode=json"):
            jobs.append((j["id"], j["text"], (j.get("categories") or {}).get("location", ""), dt.datetime.utcfromtimestamp(j.get("createdAt", 0) / 1000).date().isoformat()))
    elif kind == "ashby":
        for j in jget(f"https://api.ashbyhq.com/posting-api/job-board/{slug}")["jobs"]:
            if j.get("isListed", True):
                jobs.append((j["id"], j["title"], j.get("location", ""), (j.get("publishedAt") or "")[:10]))
    return jobs


def norm_role(title, loc):
    return re.sub(r"[^a-z0-9]+", " ", (title + "|" + loc).lower()).strip()


def run_jobs():
    st = load("jobs", {})
    tickers = [t for t, c in CFG.items() if c.get("jobs")]

    def one(t):
        try:
            return t, fetch_board(*CFG[t]["jobs"])
        except Exception as e:
            return t, str(e)[:80]

    ok = 0
    for t, jobs in pmap(one, tickers):
        s = st.setdefault(t, {"open": {}, "closed": [], "daily": {}, "since": iso(TODAY)})
        if isinstance(jobs, str) or not jobs:
            s["error"] = jobs or "empty board"
            continue
        ok += 1
        s.pop("error", None)
        first_run = not s["open"]
        now = {}
        for jid, title, loc, pub in jobs:
            old = s["open"].get(jid)
            pub = pub or iso(TODAY)
            now[jid] = old or {"t": title[:90], "l": loc[:40], "p": pub, "f": iso(TODAY), "s": int(bool(SALES_RE.search(title))), "q": int(bool(QUOTA_RE.search(title))), "new": 0 if first_run else 1}
        # closed since last run
        recent_closed = {c["k"] for c in s["closed"] if (TODAY - day(c["c"])).days <= 60}
        for jid, j in s["open"].items():
            if jid not in now:
                s["closed"].append({"k": norm_role(j["t"], j["l"]), "p": j["p"], "c": iso(TODAY), "s": j["s"]})
        # reposts: a new sales role whose title + location matches a role pulled in the last 60 days
        new_sales = rep = 0
        for jid, j in now.items():
            if jid not in s["open"] and not first_run and j["s"]:
                new_sales += 1
                if norm_role(j["t"], j["l"]) in recent_closed:
                    rep += 1
                    j["rp"] = 1
        s["closed"] = [c for c in s["closed"] if (TODAY - day(c["c"])).days <= 400]
        s["open"] = now
        sales = [j for j in now.values() if j["s"]]
        ages = [(TODAY - day(j["p"])).days for j in sales]
        closed90 = [(day(c["c"]) - day(c["p"])).days for c in s["closed"] if c["s"] and (TODAY - day(c["c"])).days <= 90]
        s["daily"][iso(TODAY)] = {
            "open": len(now), "sales": len(sales), "age": statistics.median(ages) if ages else None,
            "newSales": new_sales, "reposts": rep, "quota": sum(j["q"] for j in now.values()),
            "fill": statistics.median(closed90) if closed90 else None,
        }
    save("jobs", st)
    log("job boards read:", ok, "/", len(tickers))
    return st


# ---------------------------------------------------------------- App Store reviews and chart rank
CHURN_RE = re.compile(r"cancel|unsubscrib|refund|money back|charged|switch(?:ed|ing)? to|moving to|went back to|uninstall|delet(?:e|ed|ing) (?:the |this )?app|too expensive|overpriced|price (?:increase|hike|went up)|raised (?:the |their )?price|not worth|waste of money|subscription", re.I)


def run_reviews():
    st = load("reviews", {})
    apps = sorted({a for c in CFG.values() for a in c.get("apps", [])})

    def one(app):
        got = {}
        for page in range(1, 11):
            try:
                d = jget(f"https://itunes.apple.com/us/rss/customerreviews/page={page}/id={app}/sortBy=mostRecent/json")
            except Exception:
                break
            ents = d.get("feed", {}).get("entry", [])
            if isinstance(ents, dict):
                ents = [ents]
            ents = [e for e in ents if "im:rating" in e]
            if not ents:
                break
            for e in ents:
                txt = (e.get("title", {}).get("label", "") + " " + e.get("content", {}).get("label", ""))
                stars = int(e["im:rating"]["label"])
                got[e["id"]["label"]] = [e["updated"]["label"][:10], int(bool(CHURN_RE.search(txt))), int(stars <= 2), txt[:160] if CHURN_RE.search(txt) else ""]
        return app, got

    ok = 0
    for app, got in pmap(one, apps, n=6):
        s = st.setdefault(str(app), {})
        if got:
            ok += 1
        s.update(got)
        cutoff = iso(TODAY - dt.timedelta(days=400))
        for k in [k for k, v in s.items() if v[0] < cutoff]:
            del s[k]
    save("reviews", st)
    log("apps with reviews:", ok, "/", len(apps))
    # chart rank
    ranks = load("appranks", {})
    try:
        ents = jget("https://itunes.apple.com/us/rss/topgrossingapplications/limit=200/json")["feed"]["entry"]
        today = {e["id"]["attributes"]["im:id"]: i + 1 for i, e in enumerate(ents)}
        ranks[iso(TODAY)] = {str(a): today.get(str(a)) for a in apps}
        log("top grossing chart rows:", len(ents))
    except Exception as e:
        log("top grossing chart failed", e)
    save("appranks", ranks)
    return st, ranks


# ---------------------------------------------------------------- Wikipedia views, SDK downloads, outages, web rank, prices
def run_wiki():
    st = load("wiki", {})
    a = (TODAY - dt.timedelta(days=60 if st else 800)).strftime("%Y%m%d")
    b = (TODAY - dt.timedelta(days=1)).strftime("%Y%m%d")
    ok = fails = 0
    for t, c in CFG.items():
        if not c.get("wiki"):
            continue
        if fails >= 5 and not ok:
            log("wiki: blocked from this network, skipping")
            break
        title = urllib.parse.quote(c["wiki"].replace(" ", "_"), safe="")
        try:
            items = jget(tries=1 if fails >= 3 else 3, url=f"https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/{title}/daily/{a}/{b}")["items"]
            s = st.setdefault(t, {})
            for it in items:
                s[f"{it['timestamp'][:4]}-{it['timestamp'][4:6]}-{it['timestamp'][6:8]}"] = it["views"]
            ok += 1
        except Exception as e:
            fails += 1
            log("wiki", t, str(e)[:60])
        time.sleep(0.3)  # Wikimedia asks for gentle clients
    save("wiki", st)
    log("wikipedia pages:", ok)
    return st


def run_downloads():
    st = load("downloads", {})
    ok = 0
    for t, c in CFG.items():
        for p in c.get("pkgs", []):
            kind, name = p.split(":", 1)
            s = st.setdefault(p, {})
            try:
                if kind == "npm":
                    a = TODAY - dt.timedelta(days=30 if s else 540)
                    d = jget(f"https://api.npmjs.org/downloads/range/{a}:{TODAY - dt.timedelta(days=1)}/{urllib.parse.quote(name, safe='@')}")
                    for r in d.get("downloads", []):
                        s[r["day"]] = r["downloads"]
                else:
                    d = jget(f"https://pypistats.org/api/packages/{name.lower()}/overall?mirrors=false")
                    for r in d.get("data", []):
                        if r.get("category") == "without_mirrors":
                            s[r["date"]] = r["downloads"]
                ok += 1
            except Exception as e:
                log("downloads", p, str(e)[:60])
            time.sleep(0.5 if kind == "pypi" else 0.1)
    save("downloads", st)
    log("packages:", ok)
    return st


def run_incidents():
    st = load("incidents", {})

    def one(t):
        try:
            return t, jget(f"https://{CFG[t]['status']}/api/v2/incidents.json", ua=UA_BROWSER)["incidents"]
        except Exception as e:
            return t, None

    for t, inc in pmap(one, [t for t, c in CFG.items() if c.get("status")]):
        if inc is None:
            continue
        s = st.setdefault(t, {"since": None, "items": {}})
        for i in inc:
            s["items"][i["id"]] = [i["created_at"][:10], i.get("impact", "none"), i.get("name", "")[:90]]
        dates = sorted(v[0] for v in s["items"].values())
        # the feed holds only the last 50, so our record is complete only from the oldest of them
        s["since"] = min(s["since"] or dates[0], dates[0]) if dates else iso(TODAY)
    save("incidents", st)
    log("status pages:", len(st))
    return st


def run_webrank():
    st = load("webrank", {})
    doms = {c["domain"]: t for t, c in CFG.items() if c.get("domain")}
    try:
        meta = jget("https://tranco-list.eu/api/lists/date/latest")
        raw = get(meta["download"], raw=True, timeout=120).decode("utf-8", "ignore")
        found = {}
        for row in csv.reader(io.StringIO(raw)):
            if len(row) == 2 and row[1] in doms:
                found[doms[row[1]]] = int(row[0])
        st[iso(TODAY)] = found
        log("tranco ranks found:", len(found), "/", len(doms))
    except Exception as e:
        log("tranco failed", e)
    save("webrank", st)
    return st


def run_prices():
    st = load("prices", {})
    tickers = list(CFG) + ["SPY"]

    def one(t):
        rng = "1mo" if st.get(t) else "2y"
        try:
            r = jget(f"https://query1.finance.yahoo.com/v8/finance/chart/{t}?range={rng}&interval=1d", ua=UA_BROWSER)["chart"]["result"][0]
            closes = r["indicators"]["adjclose"][0]["adjclose"] if r["indicators"].get("adjclose") else r["indicators"]["quote"][0]["close"]
            return t, {dt.datetime.utcfromtimestamp(ts).date().isoformat(): round(c, 3) for ts, c in zip(r["timestamp"], closes) if c}
        except Exception as e:
            return t, None

    ok = 0
    for t, px in pmap(one, tickers, n=6):
        if px:
            st.setdefault(t, {}).update(px)
            ok += 1
    save("prices", st)
    log("prices:", ok, "/", len(tickers))
    return st


# ---------------------------------------------------------------- niche trackers
def run_trials():
    st = load("trials", {})
    live = {"RECRUITING", "ACTIVE_NOT_RECRUITING", "ENROLLING_BY_INVITATION", "NOT_YET_RECRUITING"}
    for t, c in CFG.items():
        if not c.get("trials"):
            continue
        try:
            studies, tok = [], ""
            for _ in range(10):
                q = urllib.parse.urlencode({"query.spons": c["trials"], "pageSize": 100, "fields": "NCTId,OverallStatus,Phase,LocationFacility,LeadSponsorName", **({"pageToken": tok} if tok else {})})
                d = jget("https://clinicaltrials.gov/api/v2/studies?" + q)
                studies += d.get("studies", [])
                tok = d.get("nextPageToken")
                if not tok:
                    break
            sites = n = 0
            status = {}
            for s in studies:
                ps = s["protocolSection"]
                lead = ps.get("sponsorCollaboratorsModule", {}).get("leadSponsor", {}).get("name", "")
                if c["trials"].split()[0].lower() not in lead.lower():
                    continue
                stt = ps["statusModule"]["overallStatus"]
                status[ps["identificationModule"]["nctId"]] = stt
                if stt in live:
                    n += 1
                    sites += len(ps.get("contactsLocationsModule", {}).get("locations", []))
            s0 = st.setdefault(t, {"daily": {}, "status": {}, "changes": []})
            for k, v in status.items():
                old = s0["status"].get(k)
                if old and old != v:
                    s0["changes"].append([iso(TODAY), k, old, v])
            s0["status"] = status
            s0["daily"][iso(TODAY)] = {"sites": sites, "active": n}
        except Exception as e:
            log("trials", t, str(e)[:60])
    save("trials", st)
    log("trial sponsors:", len(st))
    return st


def run_faers():
    st = load("faers", {})
    for t, c in CFG.items():
        for drug in c.get("drugs", []):
            try:
                q = urllib.parse.quote(f'patient.drug.openfda.brand_name:"{drug}"')
                rows = jget(f"https://api.fda.gov/drug/event.json?search={q}&count=receivedate")["results"]
                st[drug] = {f"{r['time'][:4]}-{r['time'][4:6]}-{r['time'][6:8]}": r["count"] for r in rows if r["time"] >= "20240101"}
            except Exception as e:
                log("faers", drug, str(e)[:60])
            time.sleep(0.3)
    save("faers", st)
    log("fda drugs:", len(st))
    return st


def run_gov():
    st = load("gov", {})
    for t, c in CFG.items():
        if not c.get("gov"):
            continue
        try:
            body = json.dumps({"group": "month", "filters": {"recipient_search_text": [c["gov"]], "award_type_codes": ["A", "B", "C", "D"], "time_period": [{"start_date": "2024-10-01", "end_date": iso(TODAY)}]}}).encode()
            req = urllib.request.Request("https://api.usaspending.gov/api/v2/search/spending_over_time/", data=body, headers={"Content-Type": "application/json", "User-Agent": UA_BOT})
            with urllib.request.urlopen(req, timeout=90) as r:
                res = json.load(r)["results"]
            m = {}
            for x in res:
                fy, fm = int(x["time_period"]["fiscal_year"]), int(x["time_period"]["month"])
                y, mo = (fy - 1, fm + 9) if fm <= 3 else (fy, fm - 3)  # federal fiscal month 1 = October
                m[f"{y}-{mo:02d}"] = round(x.get("Contract_Obligations") or x.get("aggregated_amount") or 0)
            st[t] = m
        except Exception as e:
            log("gov", t, str(e)[:60])
    save("gov", st)
    log("gov recipients:", len(st))
    return st


def run_steam():
    st = load("steam", {})
    for t, c in CFG.items():
        for app in c.get("steam", []):
            s = st.setdefault(str(app), {"daily": {}, "monthly": {}})
            try:
                s["daily"][iso(TODAY)] = jget(f"https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid={app}")["response"]["player_count"]
            except Exception as e:
                log("steam", app, str(e)[:50])
            if not s["monthly"]:
                try:  # one-time backfill of monthly averages
                    for ts, v in jget(f"https://steamcharts.com/app/{app}/chart-data.json", ua=UA_BROWSER):
                        s["monthly"][dt.datetime.utcfromtimestamp(ts / 1000).date().isoformat()] = v
                except Exception as e:
                    log("steamcharts", app, str(e)[:50])
    save("steam", st)
    log("steam games:", len(st))
    return st


def run_shops():
    st = load("shops", {})
    for t, c in CFG.items():
        if not c.get("shop"):
            continue
        try:
            variants = []
            for page in range(1, 21):
                ps = jget(f"https://{c['shop']}/products.json?limit=250&page={page}", ua=UA_BROWSER)["products"]
                if not ps:
                    break
                for p in ps:
                    for v in p.get("variants", []):
                        cmp = float(v.get("compare_at_price") or 0)
                        variants.append((cmp > float(v.get("price") or 0) > 0, v.get("available") is False))
            st.setdefault(t, {})[iso(TODAY)] = {"n": len(variants), "sale": sum(a for a, _ in variants), "oos": sum(b for _, b in variants)}
        except Exception as e:
            log("shop", t, str(e)[:60])
    save("shops", st)
    log("shops:", len(st))
    return st


def run_snow():
    st = load("snow", {})
    for t, c in CFG.items():
        if not c.get("snow"):
            continue
        s = st.setdefault(t, {})
        a = iso(TODAY - dt.timedelta(days=40)) if s else "2014-07-01"
        for lat, lon, name in c["snow"]:
            try:
                d = jget(f"https://archive-api.open-meteo.com/v1/archive?latitude={lat}&longitude={lon}&start_date={a}&end_date={iso(TODAY - dt.timedelta(days=2))}&daily=snowfall_sum&timezone=UTC", timeout=90)
                r = s.setdefault(name, {})
                for dd, v in zip(d["daily"]["time"], d["daily"]["snowfall_sum"]):
                    if v is not None:
                        r[dd] = v
            except Exception as e:
                log("snow", name, str(e)[:60])
    save("snow", st)
    log("snow resorts:", sum(len(v) for v in st.values()))
    return st


def snow_anomaly(resorts):
    """Daily value = season-to-date snowfall (Jul 1 start) across resorts, as a ratio to the
    average of the same date in earlier seasons, minus 1. 0 = a normal year."""
    tot = {}
    for r in resorts.values():
        for d, v in r.items():
            tot[d] = tot.get(d, 0) + v
    std = {}
    for d in sorted(tot):
        y = int(d[:4]) if d[5:] >= "07-01" else int(d[:4]) - 1
        key = (y, d[5:])
        prev = std.get(("last", y), 0)
        std[key] = prev + tot[d]
        std[("last", y)] = std[key]
    out = {}
    for (y, md), v in std.items():
        if y == "last" or isinstance(y, str):
            continue
        past = [std[(yy, md)] for yy in range(y - 10, y) if (yy, md) in std]
        if len(past) >= 5 and iso(START) <= (f"{y}-{md}" if md >= "07-01" else f"{y + 1}-{md}"):
            base = sum(past) / len(past)
            out[f"{y}-{md}" if md >= "07-01" else f"{y + 1}-{md}"] = round(v / base - 1, 3) if base > 5 else 0
    return out


def run_stores():
    st = load("stores", {})
    for t, c in CFG.items():
        if not c.get("stores"):
            continue
        url, pat = c["stores"]
        rx = re.compile(pat)
        try:
            seen, ids, queue = set(), set(), [url]
            while queue and len(seen) < 40:
                u = queue.pop(0)
                if u in seen:
                    continue
                seen.add(u)
                b = get(u, ua=UA_BROWSER, timeout=60)
                if "<sitemapindex" in b[:600]:
                    queue += re.findall(r"<loc>\s*([^<\s]+)\s*</loc>", b)
                    continue
                for m in rx.finditer(b.replace("</loc>", "<")):
                    ids.add(m.group(1))
            st.setdefault(t, {})[iso(TODAY)] = len(ids)
            log("stores", t, len(ids))
        except Exception as e:
            log("stores", t, str(e)[:60])
    save("stores", st)
    return st


# ---------------------------------------------------------------- build data.json
def series(daymap, fn=lambda v: v):
    """{date: value} -> {start, v[]} with null gaps, from max(START, first) to TODAY."""
    ds = sorted(k for k in daymap if k >= iso(START))
    if not ds:
        return None
    s = day(ds[0])
    out = []
    d = s
    while d <= TODAY:
        v = daymap.get(iso(d))
        out.append(None if v is None else fn(v))
        d += dt.timedelta(days=1)
    while out and out[-1] is None:
        out.pop()
    return {"start": iso(s), "v": out} if out else None


def ratio_series(rows):
    """rows of (date, bad) -> {start, n[], k[]}"""
    n, k = {}, {}
    for d, bad in rows:
        n[d] = n.get(d, 0) + 1
        k[d] = k.get(d, 0) + bad
    sn = series(n)
    if not sn:
        return None
    sk = series(k)
    kk = [0] * len(sn["v"])
    off = (day(sk["start"]) - day(sn["start"])).days if sk else 0
    for i, x in enumerate(sk["v"] if sk else []):
        if 0 <= i + off < len(kk) and x:
            kk[i + off] = x
    return {"start": sn["start"], "n": [x or 0 for x in sn["v"]], "k": kk}


def build():
    pr, jb, rv, ar = load("pricing", {}), load("jobs", {}), load("reviews", {}), load("appranks", {})
    wk, dl, inc, wr, px = load("wiki", {}), load("downloads", {}), load("incidents", {}), load("webrank", {}), load("prices", {})
    tri, fa, gv, sm, sh, sn, so = load("trials", {}), load("faers", {}), load("gov", {}), load("steam", {}), load("shops", {}), load("snow", {}), load("stores", {})
    comp = {}
    for t, c in CFG.items():
        C = {"name": c["name"], "tr": {}, "info": {}}
        if t in pr and "since" in pr[t] and (pr[t].get("confirmed") or pr[t]["events"]):
            p = pr[t]
            C["tr"]["pricing"] = {"since": p["since"], "events": [{"d": e["d"], "type": e["type"]} for e in p["events"]]}
            cf = p.get("confirmed") or {}
            C["info"]["pricing"] = {"url": c["pricing"], "prices": cf.get("prices", [])[:12], "free": cf.get("free"), "trial": cf.get("trial"), "promo": cf.get("promo"), "seen": p.get("seen"), "error": p.get("error"), "events": p["events"][-8:], "pending": bool(p.get("pending"))}
        if t in jb and jb[t]["daily"]:
            dd = jb[t]["daily"]
            C["tr"]["jobAge"] = series({d: v["age"] for d, v in dd.items() if v["age"] is not None})
            C["tr"]["jobCount"] = series({d: v["open"] for d, v in dd.items()})
            q = ratio_series([(d, 1) for d, v in dd.items() for _ in range(v["reposts"])] + [(d, 0) for d, v in dd.items() for _ in range(v["newSales"] - v["reposts"])])
            if q:
                C["tr"]["quota"] = q
            last = dd[max(dd)]
            oldest = sorted((j for j in jb[t]["open"].values() if j["s"]), key=lambda j: j["p"])[:5]
            C["info"]["jobs"] = {"board": c["jobs"], **last, "oldest": [{"t": j["t"], "l": j["l"], "p": j["p"]} for j in oldest], "error": jb[t].get("error")}
        apps = [str(a) for a in c.get("apps", [])]
        if apps:
            rows = [(v[0], v[1], v[2]) for a in apps for v in rv.get(a, {}).values()]
            ch = ratio_series([(d, x) for d, x, _ in rows])
            stv = ratio_series([(d, y) for d, _, y in rows])
            if ch:
                C["tr"]["churn"] = ch
                C["tr"]["stars"] = stv
                recent = sorted(((v[0], v[3]) for a in apps for v in rv.get(a, {}).values() if v[3]), reverse=True)[:3]
                last30 = [r for r in rows if (TODAY - day(r[0])).days <= 30]
                C["info"]["reviews"] = {"apps": apps, "n30": len(last30), "churn30": sum(r[1] for r in last30), "low30": sum(r[2] for r in last30), "quotes": [q for _, q in recent]}
            rk = {d: min([v[a] for a in apps if v.get(a)] or [None]) if any(v.get(a) for a in apps) else None for d, v in ar.items()}
            rk = {d: x for d, x in rk.items() if x}
            if rk:
                C["tr"]["appRank"] = series(rk)
                C["info"]["appRank"] = rk[max(rk)] if max(rk) == max(ar) else None
        if t in wk and wk[t]:
            C["tr"]["wiki"] = series(wk[t])
        pk = [dl[p] for p in c.get("pkgs", []) if dl.get(p)]
        if pk:
            tot = {}
            for m in pk:
                for d, v in m.items():
                    tot[d] = tot.get(d, 0) + v
            # PyPI only keeps 180 days; only sum days where every package has data
            ok_days = {d for d in tot if all(d in m for m in pk)}
            C["tr"]["devDownloads"] = series({d: v for d, v in tot.items() if d in ok_days})
        if t in inc and inc[t]["items"]:
            it = inc[t]["items"]
            C["tr"]["incidents"] = {"since": inc[t]["since"], "events": [{"d": v[0], "type": "incident"} for v in it.values() if v[1] != "none" or True]}
            C["info"]["incidents"] = sorted(([v[0], v[1], v[2]] for v in it.values()), reverse=True)[:4]
        w = {d: v[t] for d, v in wr.items() if v.get(t)}
        if w:
            C["tr"]["webRank"] = series(w)
        # niche trackers
        if t in tri and tri[t]["daily"]:
            C["tr"]["trials"] = series({d: v["sites"] for d, v in tri[t]["daily"].items()})
            last = tri[t]["daily"][max(tri[t]["daily"])]
            C["info"]["trials"] = {**last, "changes": tri[t]["changes"][-5:]}
        dr = [fa[x] for x in c.get("drugs", []) if fa.get(x)]
        if dr:
            tot = {}
            for m in dr:
                for d, v in m.items():
                    tot[d] = tot.get(d, 0) + v
            # 30 day rolling sum, so weekends and bulk uploads don't swamp it; stop where FDA data ends
            ds = sorted(tot)
            roll, d = {}, day(ds[0])
            last_d = day(ds[-1])
            while d <= last_d:
                roll[iso(d)] = sum(tot.get(iso(d - dt.timedelta(days=k)), 0) for k in range(30))
                d += dt.timedelta(days=1)
            C["tr"]["faers"] = series(roll)
            C["info"]["faers"] = {"drugs": c["drugs"], "through": ds[-1], "last30": roll[ds[-1]]}
        if gv.get(t):
            months = sorted(gv[t])
            daily = {}
            for mo in months[:-1]:  # the current month is still filling in
                y, m = int(mo[:4]), int(mo[5:])
                d = dt.date(y, m, 1)
                while d.month == m:
                    # trailing 3 month total, as a daily level
                    k = [f"{(y * 12 + m - 1 - j) // 12}-{(y * 12 + m - 1 - j) % 12 + 1:02d}" for j in range(3)]
                    daily[iso(d)] = sum(gv[t].get(x, 0) for x in k)
                    d += dt.timedelta(days=1)
            C["tr"]["gov"] = series(daily)
            C["info"]["gov"] = {"months": {m: gv[t][m] for m in months[-6:]}, "query": c["gov"]}
        if c.get("steam"):
            tot = {}
            for a in c["steam"]:
                s = sm.get(str(a), {})
                for d, v in s.get("monthly", {}).items():
                    # monthly averages fill each day of that month until daily readings exist
                    dd = day(d)
                    for k in range(31):
                        x = dd + dt.timedelta(days=k)
                        if x.month != dd.month:
                            break
                        tot.setdefault(iso(x), {})[a] = v
                for d, v in s.get("daily", {}).items():
                    tot.setdefault(d, {})[a] = v
            full = {d: sum(v.values()) for d, v in tot.items() if len(v) == len(c["steam"])}
            if full:
                C["tr"]["steam"] = series(full)
                C["info"]["steam"] = {"apps": c["steam"], "now": full[max(full)]}
        if t in sh and sh[t]:
            C["tr"]["discount"] = (lambda dd: {"start": min(dd), "n": [sh[t].get(iso(day(min(dd)) + dt.timedelta(days=i)), {}).get("n", 0) for i in range((TODAY - day(min(dd))).days + 1)], "k": [sh[t].get(iso(day(min(dd)) + dt.timedelta(days=i)), {}).get("sale", 0) for i in range((TODAY - day(min(dd))).days + 1)]})(sorted(sh[t]))
            C["info"]["discount"] = {"store": c["shop"], **sh[t][max(sh[t])]}
        if t in sn and sn[t]:
            an = snow_anomaly(sn[t])
            if an:
                C["tr"]["snow"] = series(an)
                C["info"]["snow"] = {"resorts": [r[2] for r in c["snow"]], "vsNormal": an[max(an)]}
        if t in so and so[t]:
            C["tr"]["stores"] = series(so[t])
            C["info"]["stores"] = {"count": so[t][max(so[t])]}
        if px.get(t):
            C["px"] = series(px[t])
        C["tr"] = {k: v for k, v in C["tr"].items() if v}
        if C["tr"]:
            comp[t] = C
    data = {"start": iso(START), "updated": dt.datetime.utcnow().strftime("%Y-%m-%dT%H:%MZ"), "companies": comp, "market": series(px.get("SPY", {})), "log": LOG[-40:]}
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w") as f:
        json.dump(data, f, separators=(",", ":"))
    log("wrote", OUT, os.path.getsize(OUT) // 1024, "KB,", len(comp), "companies")


if __name__ == "__main__":
    steps = [("pricing", run_pricing), ("jobs", run_jobs), ("reviews", run_reviews), ("wiki", run_wiki), ("downloads", run_downloads), ("incidents", run_incidents), ("webrank", run_webrank), ("trials", run_trials), ("faers", run_faers), ("gov", run_gov), ("steam", run_steam), ("shops", run_shops), ("snow", run_snow), ("stores", run_stores), ("prices", run_prices)]
    for k, fn in steps:
        if want(k):
            try:
                fn()
            except Exception as e:
                log(k, "step failed:", e)
    build()
