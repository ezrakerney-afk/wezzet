/* JWT signer and SSH / key pair generator (data-tool picks one). Web Crypto only; keys never leave the page. */
(() => {
  const { $ } = DV;
  const tool = $("#app").dataset.tool;
  const enc = new TextEncoder();
  const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const b64url = (buf) => b64(buf).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const unb64url = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
  const pem = (buf, label) => `-----BEGIN ${label}-----\n${b64(buf).match(/.{1,64}/g).join("\n")}\n-----END ${label}-----\n`;
  const unpem = (s) => Uint8Array.from(atob(s.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "")), (c) => c.charCodeAt(0));
  const ALG = {
    HS256: { name: "HMAC", hash: "SHA-256" }, HS384: { name: "HMAC", hash: "SHA-384" }, HS512: { name: "HMAC", hash: "SHA-512" },
    RS256: { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, RS384: { name: "RSASSA-PKCS1-v1_5", hash: "SHA-384" }, RS512: { name: "RSASSA-PKCS1-v1_5", hash: "SHA-512" },
    PS256: { name: "RSA-PSS", hash: "SHA-256", saltLength: 32 }, PS384: { name: "RSA-PSS", hash: "SHA-384", saltLength: 48 },
    ES256: { name: "ECDSA", namedCurve: "P-256", hash: "SHA-256" }, ES384: { name: "ECDSA", namedCurve: "P-384", hash: "SHA-384" },
    EdDSA: { name: "Ed25519" },
  };
  const genParams = (a) => { const p = ALG[a]; if (p.name === "HMAC") return null; if (p.name === "ECDSA") return { name: "ECDSA", namedCurve: p.namedCurve }; if (p.name === "Ed25519") return { name: "Ed25519" }; return { name: p.name, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: p.hash }; };

  if (tool === "jwt") {
    const now = () => Math.floor(Date.now() / 1000);
    async function sign() {
      const a = $("#alg").value, p = ALG[a];
      $("#hmacwrap").hidden = p.name !== "HMAC"; $("#pkwrap").hidden = p.name === "HMAC";
      let payload;
      try { payload = JSON.parse($("#payload").value); } catch (e) { DV.status("The payload isn't valid JSON: " + e.message, "bad"); $("#out").value = ""; return; }
      let extra = {};
      try { extra = $("#hdr").value.trim() ? JSON.parse($("#hdr").value) : {}; } catch (e) { DV.status("Extra header isn't valid JSON.", "bad"); return; }
      const header = { alg: a, typ: "JWT", ...extra };
      const data = b64url(enc.encode(JSON.stringify(header))) + "." + b64url(enc.encode(JSON.stringify(payload)));
      try {
        let key;
        if (p.name === "HMAC") {
          const sec = $("#secret").value;
          if (!sec) throw new Error("Enter a secret.");
          const raw = $("#b64sec").checked ? unb64url(sec.trim()) : enc.encode(sec);
          key = await crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: p.hash }, false, ["sign"]);
          const bitsNeeded = +a.slice(2);
          DV.status(raw.length * 8 < bitsNeeded ? `Signed. Your secret is ${raw.length * 8} bits; ${a} should use at least ${bitsNeeded}.` : "Signed.", raw.length * 8 < bitsNeeded ? "" : "good");
        } else {
          const txt = $("#pk").value.trim();
          if (!txt) throw new Error("Paste a private key (PKCS#8 PEM or JWK), or press Generate key pair.");
          const ip = p.name === "ECDSA" ? { name: "ECDSA", namedCurve: p.namedCurve } : p.name === "Ed25519" ? { name: "Ed25519" } : { name: p.name, hash: p.hash };
          key = txt.startsWith("{") ? await crypto.subtle.importKey("jwk", JSON.parse(txt), ip, false, ["sign"]) : await crypto.subtle.importKey("pkcs8", unpem(txt), ip, false, ["sign"]);
          DV.status("Signed.", "good");
        }
        const sp = p.name === "ECDSA" ? { name: "ECDSA", hash: p.hash } : p.name === "RSA-PSS" ? { name: "RSA-PSS", saltLength: p.saltLength } : p.name;
        const sig = await crypto.subtle.sign(sp, key, enc.encode(data));
        $("#out").value = data + "." + b64url(sig);
        $("#parts").innerHTML = `<span style="color:var(--bad)">${DV.esc(data.split(".")[0])}</span>.<span style="color:var(--accent)">${DV.esc(data.split(".")[1])}</span>.<span style="color:var(--good)">${DV.esc(b64url(sig))}</span>`;
      } catch (e) { $("#out").value = ""; $("#parts").textContent = ""; DV.status(e.name === "NotSupportedError" ? `${a} isn't supported by this browser.` : e.name === "DataError" ? "That key doesn't fit this algorithm. Check the key type and format." : e.message, "bad"); }
    }
    $("#gen").onclick = async () => {
      const a = $("#alg").value;
      try {
        const kp = await crypto.subtle.generateKey(genParams(a), true, ["sign", "verify"]);
        $("#pk").value = pem(await crypto.subtle.exportKey("pkcs8", kp.privateKey), "PRIVATE KEY");
        $("#pub").value = pem(await crypto.subtle.exportKey("spki", kp.publicKey), "PUBLIC KEY");
        $("#pubwrap").hidden = false; sign();
      } catch (e) { DV.status(`This browser can't generate ${a} keys.`, "bad"); }
    };
    $("#gensec").onclick = () => { const b = new Uint8Array(+($("#alg").value.slice(2)) / 8 || 32); crypto.getRandomValues(b); $("#secret").value = b64url(b); $("#b64sec").checked = true; sign(); };
    document.querySelectorAll("[data-claim]").forEach((b) => b.addEventListener("click", () => {
      let p; try { p = JSON.parse($("#payload").value); } catch (e) { p = {}; }
      const c = b.dataset.claim;
      if (c === "iat") p.iat = now(); else if (c === "exp1h") p.exp = now() + 3600; else if (c === "exp1d") p.exp = now() + 86400; else if (c === "nbf") p.nbf = now(); else if (c === "jti") p.jti = crypto.randomUUID();
      $("#payload").value = JSON.stringify(p, null, 2); sign();
    }));
    $("#alg").addEventListener("change", () => { $("#pk").value = ""; $("#pub").value = ""; $("#pubwrap").hidden = true; sign(); });
    $("#app").addEventListener("input", DV.debounce(sign, 200));
    $("#copy").onclick = () => DV.copy($("#out").value, $("#copy"));
    $("#payload").value = JSON.stringify({ sub: "user_123", name: "Ada Lovelace", role: "admin", iat: now(), exp: now() + 3600 }, null, 2);
    $("#gensec").click();
    return;
  }

  // ---- SSH / key pairs ----
  const u32 = (n) => new Uint8Array([(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);
  const cat = (...a) => { const out = new Uint8Array(a.reduce((s, x) => s + x.length, 0)); let o = 0; for (const x of a) { out.set(x, o); o += x.length; } return out; };
  const sstr = (b) => { if (typeof b === "string") b = enc.encode(b); return cat(u32(b.length), b); };
  const mpint = (b) => { let i = 0; while (i < b.length - 1 && b[i] === 0) i++; b = b.slice(i); if (b[0] & 0x80) b = cat(new Uint8Array([0]), b); return sstr(b); };
  async function makeKeys(type, comment) {
    let kp, pubBlob, privBlob, name;
    if (type === "ed25519") {
      kp = await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]);
      const pub = new Uint8Array(await crypto.subtle.exportKey("raw", kp.publicKey));
      const jwk = await crypto.subtle.exportKey("jwk", kp.privateKey);
      const seed = unb64url(jwk.d);
      name = "ssh-ed25519";
      pubBlob = cat(sstr(name), sstr(pub));
      privBlob = cat(sstr(name), sstr(pub), sstr(cat(seed, pub)));
    } else if (type.startsWith("rsa")) {
      kp = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: +type.slice(3), publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
      const j = await crypto.subtle.exportKey("jwk", kp.privateKey);
      const [n, e, d, p, q, qi] = [j.n, j.e, j.d, j.p, j.q, j.qi].map(unb64url);
      name = "ssh-rsa";
      pubBlob = cat(sstr(name), mpint(e), mpint(n));
      privBlob = cat(sstr(name), mpint(n), mpint(e), mpint(d), mpint(qi), mpint(p), mpint(q));
    } else {
      const curve = type === "ecdsa384" ? "P-384" : "P-256", nist = curve === "P-384" ? "nistp384" : "nistp256";
      kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: curve }, true, ["sign", "verify"]);
      const pub = new Uint8Array(await crypto.subtle.exportKey("raw", kp.publicKey));
      const j = await crypto.subtle.exportKey("jwk", kp.privateKey);
      name = "ecdsa-sha2-" + nist;
      pubBlob = cat(sstr(name), sstr(nist), sstr(pub));
      privBlob = cat(sstr(name), sstr(nist), sstr(pub), mpint(unb64url(j.d)));
    }
    // OpenSSH private key format, unencrypted
    const check = crypto.getRandomValues(new Uint8Array(4));
    let inner = cat(check, check, privBlob, sstr(comment));
    const padLen = (8 - (inner.length % 8)) % 8;
    inner = cat(inner, Uint8Array.from({ length: padLen }, (_, i) => i + 1));
    const file = cat(enc.encode("openssh-key-v1\0"), sstr("none"), sstr("none"), sstr(new Uint8Array(0)), u32(1), sstr(pubBlob), sstr(inner));
    const opensshPriv = `-----BEGIN OPENSSH PRIVATE KEY-----\n${b64(file).match(/.{1,70}/g).join("\n")}\n-----END OPENSSH PRIVATE KEY-----\n`;
    const fp = "SHA256:" + b64(await crypto.subtle.digest("SHA-256", pubBlob)).replace(/=+$/, "");
    return {
      pub: `${name} ${b64(pubBlob)}${comment ? " " + comment : ""}\n`, opensshPriv, fp,
      pkcs8: pem(await crypto.subtle.exportKey("pkcs8", kp.privateKey), "PRIVATE KEY"),
      spki: pem(await crypto.subtle.exportKey("spki", kp.publicKey), "PUBLIC KEY"),
      jwk: JSON.stringify(await crypto.subtle.exportKey("jwk", kp.privateKey), null, 2),
      file: type === "ed25519" ? "id_ed25519" : type.startsWith("rsa") ? "id_rsa" : "id_ecdsa",
    };
  }
  let last;
  async function gen() {
    const type = $("#type").value, comment = $("#comment").value.trim();
    const btn = $("#gen"); btn.disabled = true; btn.textContent = "Generating\u2026";
    try {
      last = await makeKeys(type, comment);
      $("#pub").value = last.pub; $("#priv").value = last.opensshPriv; $("#pkcs8").value = last.pkcs8; $("#spki").value = last.spki; $("#jwk").value = last.jwk;
      $("#fp").textContent = last.fp; $("#res").hidden = false;
      $("#fname").textContent = `~/.ssh/${last.file}`; $("#fnamepub").textContent = `~/.ssh/${last.file}.pub`;
      DV.status("New key pair made in this browser. Save the private key now; it can't be shown again after you leave.", "good");
    } catch (e) { DV.status(type === "ed25519" ? "This browser can't make Ed25519 keys yet. Try RSA or ECDSA, or update your browser." : "Couldn't generate the key: " + e.message, "bad"); }
    finally { btn.disabled = false; btn.textContent = "Generate new key pair"; }
  }
  $("#gen").onclick = gen;
  document.querySelectorAll("[data-copyfrom]").forEach((b) => b.addEventListener("click", () => DV.copy($("#" + b.dataset.copyfrom).value, b)));
  $("#dlpriv").onclick = () => last && DV.download(last.opensshPriv, last.file);
  $("#dlpub").onclick = () => last && DV.download(last.pub, last.file + ".pub");
  gen();
})();
