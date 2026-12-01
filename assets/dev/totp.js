/* TOTP (RFC 6238) 2FA code generator with Web Crypto HMAC. The secret never leaves the page. */
(() => {
  const { $, el } = DV;
  const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const b32dec = (s) => { s = s.toUpperCase().replace(/[\s=-]/g, ""); let bits = 0, val = 0; const out = []; for (const c of s) { const i = B32.indexOf(c); if (i < 0) throw new Error(`\u201c${c}\u201d isn't a Base32 character (A\u2013Z and 2\u20137).`); val = (val << 5) | i; bits += 5; if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; } } return new Uint8Array(out); };
  const b32enc = (b) => { let bits = 0, val = 0, s = ""; for (const x of b) { val = (val << 8) | x; bits += 8; while (bits >= 5) { s += B32[(val >>> (bits - 5)) & 31]; bits -= 5; } } if (bits) s += B32[(val << (5 - bits)) & 31]; return s; };
  async function code(key, counter, digits, algo) {
    const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: algo }, false, ["sign"]);
    const msg = new Uint8Array(8); let c = counter; for (let i = 7; i >= 0; i--) { msg[i] = c & 255; c = Math.floor(c / 256); }
    const h = new Uint8Array(await crypto.subtle.sign("HMAC", k, msg));
    const o = h[h.length - 1] & 15;
    const n = ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
    return String(n % 10 ** digits).padStart(digits, "0");
  }
  function readInput() {
    const s = $("#secret").value.trim();
    if (s.startsWith("otpauth://")) {
      const u = new URL(s);
      const p = u.searchParams;
      if (p.get("digits")) $("#digits").value = p.get("digits");
      if (p.get("period")) $("#period").value = p.get("period");
      if (p.get("algorithm")) $("#algo").value = "SHA-" + p.get("algorithm").replace(/^SHA-?/i, "");
      $("#label").value = decodeURIComponent(u.pathname.replace(/^\/+totp\//i, "").replace(/^\/+/, ""));
      $("#issuer").value = p.get("issuer") || "";
      $("#secret").value = p.get("secret") || "";
    }
    return b32dec($("#secret").value);
  }
  let timer;
  async function tick() {
    clearTimeout(timer);
    const big = $("#code"), bar = $("#bar");
    let key;
    try { key = readInput(); if (key.length < 10) throw new Error(key.length ? "That secret is very short. Real 2FA secrets are usually 16 or 32 characters." : "Paste a secret or press New secret."); }
    catch (e) { big.textContent = "\u2013\u2013\u2013\u2013\u2013\u2013"; DV.status(e.message, "bad"); timer = setTimeout(tick, 1000); return; }
    const period = Math.max(1, +$("#period").value || 30), digits = +$("#digits").value || 6, algo = $("#algo").value;
    const now = Date.now() / 1000, counter = Math.floor(now / period), left = period - (now % period);
    try {
      const [cur, next, prev] = await Promise.all([code(key, counter, digits, algo), code(key, counter + 1, digits, algo), code(key, counter - 1, digits, algo)]);
      big.textContent = cur.replace(/(\d{3})(\d{3})$/, "$1 $2");
      big.dataset.copy = cur;
      $("#next").textContent = `Previous ${prev} \u00b7 Next ${next}`;
      bar.style.width = (left / period) * 100 + "%";
      DV.status(`Changes in ${Math.ceil(left)} s`, left < 5 ? "bad" : "good");
    } catch (e) { DV.status(e.message, "bad"); }
    // otpauth link + QR
    const label = $("#label").value.trim() || "account", issuer = $("#issuer").value.trim();
    const uri = `otpauth://totp/${encodeURIComponent(issuer ? issuer + ":" + label : label)}?secret=${b32enc(key)}${issuer ? "&issuer=" + encodeURIComponent(issuer) : ""}${algo !== "SHA-1" ? "&algorithm=" + algo.replace("-", "") : ""}${digits !== 6 ? "&digits=" + digits : ""}${period !== 30 ? "&period=" + period : ""}`;
    if ($("#uri").value !== uri) {
      $("#uri").value = uri;
      try { const q = qrcode(0, "M"); q.addData(uri); q.make(); $("#qr").innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); } catch (e) { $("#qr").textContent = ""; }
    }
    timer = setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
  }
  $("#new").onclick = () => { const b = new Uint8Array(20); crypto.getRandomValues(b); $("#secret").value = b32enc(b); tick(); };
  $("#app").addEventListener("input", DV.debounce(tick, 150));
  $("#app").addEventListener("change", tick);
  $("#copyuri").onclick = () => DV.copy($("#uri").value, $("#copyuri"));
  $("#copycode").onclick = () => DV.copy($("#code").dataset.copy || "", $("#copycode"));
  if (!$("#secret").value) $("#new").click(); else tick();
})();
