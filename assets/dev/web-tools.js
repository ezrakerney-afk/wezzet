/* Link tools: query strings, URL cleaner. The page's data-tool picks which one runs. */
(() => {
  const tool = document.getElementById("app").dataset.tool;
  const TRACK = [/^utm_/i, /^(fbclid|gclid|gclsrc|dclid|gbraid|wbraid|msclkid|yclid|twclid|ttclid|li_fat_id|igshid|igsh|mc_cid|mc_eid|_hsenc|_hsmi|__hssc|__hstc|__hsfp|hsctatracking|mkt_tok|vero_id|vero_conv|oly_anon_id|oly_enc_id|rb_clickid|s_kwcid|ef_id|epik|_ga|_gl|_ke|wickedid|srsltid|cvid|ocid|spm|scm|pd_rd_\w+|pf_rd_\w+|ref_|tag_|sc_campaign|sc_channel|sc_content|sc_medium|sc_outcome|sc_geo|sc_country|trk|trkCampaign|ga_source|ga_medium|ga_term|ga_content|ga_campaign|ga_place|campaignid|adgroupid|adid|matchtype|network|device|devicemodel|creative|keyword|placement|feeditemid|targetid|loc_physical_ms|loc_interest_ms)$/i];
  const SITE = { "youtube.com": ["si", "feature", "pp", "ab_channel"], "youtu.be": ["si", "feature"], "open.spotify.com": ["si", "context"], "twitter.com": ["s", "t", "ref_src"], "x.com": ["s", "t"], "instagram.com": ["igsh", "img_index"], "amazon.": ["ref", "psc", "qid", "sr", "keywords", "crid", "sprefix", "dib", "dib_tag", "th", "content-id", "linkCode", "tag", "linkId"], "tiktok.com": ["is_from_webapp", "sender_device", "web_id", "_r", "_t"], "linkedin.com": ["trk", "trackingId", "lipi", "midToken", "midSig", "rcm"], "reddit.com": ["share_id", "utm_name", "rdt"], "facebook.com": ["mibextid", "rdid", "share_url"] };
  function unwrap(u) {
    for (let i = 0; i < 3; i++) {
      const h = u.hostname.replace(/^www\./, "");
      const p = u.searchParams;
      const inner = (h.endsWith("google.com") && u.pathname === "/url" && (p.get("q") || p.get("url"))) || (/^l(m)?\.facebook\.com$/.test(h) && p.get("u")) || (h === "l.instagram.com" && p.get("u")) || (h === "out.reddit.com" && p.get("url")) || (h === "t.co" && null) || (h.endsWith("safelinks.protection.outlook.com") && p.get("url")) || (h === "lnkd.in" && null) || (h === "youtube.com" && u.pathname === "/redirect" && p.get("q"));
      if (!inner) break;
      try { u = new URL(inner); } catch (e) { break; }
    }
    return u;
  }
  const T = {};
  T.clean = (src, mode, o) => {
    let n = 0, removed = 0;
    const lines = src.split("\n").map((line) => line.replace(/https?:\/\/[^\s<>"']+/g, (raw) => {
      let u; try { u = new URL(raw); } catch (e) { return raw; }
      n++;
      if (o.unwrap) u = unwrap(u);
      const host = u.hostname.replace(/^www\./, "");
      const extra = Object.entries(SITE).filter(([d]) => (d.endsWith(".") ? host.includes(d) : host === d || host.endsWith("." + d))).flatMap(([, v]) => v);
      for (const k of [...u.searchParams.keys()]) {
        const kill = mode === "all" || (mode === "utm" ? /^utm_/i.test(k) : TRACK.some((r) => r.test(k)) || extra.includes(k));
        if (kill) { u.searchParams.delete(k); removed++; }
      }
      if (o.hash && u.hash) { u.hash = ""; }
      else if (/^#?:~:text=/.test(u.hash)) u.hash = "";
      if (host.includes("amazon.") && o.amazon) { const m = u.pathname.match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})/); if (m) { u.pathname = "/dp/" + m[1]; u.search = ""; } }
      let s = u.toString();
      if (!u.search && s.endsWith("?")) s = s.slice(0, -1);
      return s;
    }));
    if (!n) throw new Error("No links found. Paste one or more links starting with http:// or https://");
    return { text: lines.join("\n"), status: `${n} link${n === 1 ? "" : "s"} cleaned, ${removed} tracking parameter${removed === 1 ? "" : "s"} removed`, kind: removed ? "good" : "" };
  };
  T.query = (src, mode, o) => {
    if (mode === "build") {
      const s = src.trim(); const p = new URLSearchParams();
      if (/^[{[]/.test(s)) {
        let j; try { j = JSON.parse(s); } catch (e) { throw new Error("Not valid JSON: " + e.message); }
        const add = (k, v) => { if (Array.isArray(v)) v.forEach((x) => add(o.brackets ? k + "[]" : k, x)); else if (v && typeof v === "object") Object.entries(v).forEach(([kk, vv]) => add(`${k}[${kk}]`, vv)); else p.append(k, v == null ? "" : String(v)); };
        Object.entries(j).forEach(([k, v]) => add(k, v));
      } else s.split("\n").map((l) => l.trim()).filter(Boolean).forEach((l) => { const m = l.match(/^([^=:]+?)\s*[=:]\s*(.*)$/); if (m) p.append(m[1], m[2]); else p.append(l, ""); });
      let q = p.toString(); if (o.pct) q = q.replace(/\+/g, "%20");
      return { text: (o.base ? o.base.replace(/[?&]$/, "") + (o.base.includes("?") ? "&" : "?") : "?") + q, status: `${[...p.keys()].length} parameters` };
    }
    let q = src.trim();
    try { const u = new URL(q); q = u.search; } catch (e) { const i = q.indexOf("?"); if (i >= 0) q = q.slice(i); }
    const p = new URLSearchParams(q.replace(/#.*$/, "")), out = {};
    for (const [k, v] of p) { const kk = k.replace(/\[\]$/, ""); if (kk in out) out[kk] = [].concat(out[kk], v); else out[kk] = k.endsWith("[]") ? [v] : v; }
    const keys = [...p.keys()].length;
    if (!keys) throw new Error("No parameters found. Paste a URL or a query like a=1&b=2");
    return { text: JSON.stringify(out, null, 2), status: `${keys} parameter${keys === 1 ? "" : "s"}, decoded`, kind: "good" };
  };
  const samples = {
    clean: "https://www.example.com/blog/post?utm_source=newsletter&utm_medium=email&utm_campaign=spring&id=42&fbclid=IwAR2xyz\nhttps://www.youtube.com/watch?v=dQw4w9WgXcQ&si=AbCdEf123&feature=shared\nhttps://www.google.com/url?q=https://example.org/page%3Fref%3Dabc%26gclid%3D123&sa=D",
    query: (m) => m === "build" ? '{\n  "q": "cats & dogs",\n  "page": 2,\n  "tags": ["a", "b"],\n  "filter": { "color": "red" }\n}' : "https://shop.example.com/search?q=red%20shoes&size=42&color=red&color=blue&sort=price_asc&page=2",
  };
  DV.io(T[tool], { sample: samples[tool], file: tool === "clean" ? "links.txt" : "query.txt" });
})();
