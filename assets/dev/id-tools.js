/* Nano ID / UUID v7 / ULID generator and random string generator (data-tool picks one). All randomness from crypto.getRandomValues. */
(() => {
  const { $ } = DV;
  const tool = $("#app").dataset.tool;
  const pick = (alpha, n) => { let s = ""; for (let i = 0; i < n; i++) s += alpha[DV.randInt(alpha.length)]; return s; };
  const bits = (alphaLen, n) => Math.floor(n * Math.log2(alphaLen));
  if (tool === "ids") {
    const NANO = "useandom-26T198340PX75pxJACKVERYMINDBUSHWOLF_GQZbfghjklqvwyzrict";
    const ALPH = { nanoid: NANO, alnum: "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz", lower: "0123456789abcdefghijklmnopqrstuvwxyz", hex: "0123456789abcdef", numbers: "0123456789", nolook: "23456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz" };
    const CROCK = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
    const uuid7 = () => {
      const b = new Uint8Array(16); crypto.getRandomValues(b);
      let ts = Date.now();
      for (let i = 5; i >= 0; i--) { b[i] = ts % 256; ts = Math.floor(ts / 256); }
      b[6] = (b[6] & 0x0f) | 0x70; b[8] = (b[8] & 0x3f) | 0x80;
      const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
      return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
    };
    const ulid = () => { let t = Date.now(), ts = ""; for (let i = 0; i < 10; i++) { ts = CROCK[t % 32] + ts; t = Math.floor(t / 32); } return ts + pick(CROCK, 16); };
    const run = () => {
      const kind = DV.radio("mode"), n = Math.min(1000, Math.max(1, +$("#count").value || 1)), len = Math.min(256, Math.max(2, +$("#len").value || 21));
      const alpha = $("#alpha").value === "custom" ? [...new Set($("#custom").value)].join("") : ALPH[$("#alpha").value];
      $("#nanoopts").hidden = kind !== "nanoid";
      $("#customwrap").hidden = $("#alpha").value !== "custom";
      if (kind === "nanoid" && alpha.length < 2) { DV.status("The alphabet needs at least 2 different characters.", "bad"); return; }
      const make = { nanoid: () => pick(alpha, len), uuid4: () => crypto.randomUUID(), uuid7, ulid }[kind];
      const prefix = $("#prefix").value;
      $("#out").value = Array.from({ length: n }, () => prefix + make()).join("\n");
      const b = kind === "nanoid" ? bits(alpha.length, len) : kind === "uuid4" ? 122 : kind === "uuid7" ? 74 : 80;
      // IDs needed for a 1% chance of one collision: sqrt(2 * 2^b * ln(1/0.99))
      const safe = Math.sqrt(2 * Math.pow(2, b) * 0.01005);
      const fmt = (x) => (x > 1e15 ? x.toExponential(1) : Math.round(x).toLocaleString());
      DV.status(`${b} random bits each${kind === "uuid7" || kind === "ulid" ? " plus a millisecond timestamp, so they sort by creation time" : ""}. About ${fmt(safe)} IDs before a 1% chance of a duplicate.`);
    };
    $("#app").addEventListener("input", DV.debounce(run, 80)); $("#app").addEventListener("change", run);
    $("#again").onclick = run;
    $("#copy").onclick = () => DV.copy($("#out").value, $("#copy"));
    $("#dl").onclick = () => DV.download($("#out").value, "ids.txt");
    run();
  } else {
    const SETS = { lower: "abcdefghijklmnopqrstuvwxyz", upper: "ABCDEFGHIJKLMNOPQRSTUVWXYZ", digits: "0123456789", symbols: "!@#$%^&*()-_=+[]{};:,.<>/?~" };
    const run = () => {
      let chars = Object.keys(SETS).filter((k) => $("#" + k).checked).map((k) => SETS[k]).join("") + $("#extra").value;
      if ($("#similar").checked) chars = chars.replace(/[Il1O0o|`'"]/g, "");
      chars = [...new Set(chars)].join("");
      const len = Math.min(4096, Math.max(1, +$("#len").value || 16)), n = Math.min(1000, Math.max(1, +$("#count").value || 1));
      if (chars.length < 2) { $("#out").value = ""; DV.status("Pick at least two characters to choose from.", "bad"); return; }
      const fmt = DV.radio("mode");
      const one = () => {
        if (fmt === "hex" || fmt === "base64" || fmt === "base64url") { const b = new Uint8Array(len); crypto.getRandomValues(b); if (fmt === "hex") return [...b].map((x) => x.toString(16).padStart(2, "0")).join(""); const s = btoa(String.fromCharCode(...b)); return fmt === "base64" ? s : s.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
        return pick(chars, len);
      };
      $("#charopts").hidden = fmt !== "chars";
      $("#lenlabel").textContent = fmt === "chars" ? "Length (characters)" : "Length (random bytes)";
      $("#out").value = Array.from({ length: n }, one).join("\n");
      const b = fmt === "chars" ? bits(chars.length, len) : len * 8;
      DV.status(`${b} bits of randomness each${b >= 128 ? " (strong)" : b >= 80 ? " (good)" : " (weak for secrets)"}`, b >= 80 ? "good" : "");
    };
    $("#app").addEventListener("input", DV.debounce(run, 80)); $("#app").addEventListener("change", run);
    $("#again").onclick = run;
    $("#copy").onclick = () => DV.copy($("#out").value, $("#copy"));
    run();
  }
})();
