/* Network calculators: IPv4 subnets, IP range to CIDR, IPv6, IP converter, chmod (data-tool picks one). BigInt for IPv6. */
(() => {
  const { $, el } = DV;
  const tool = $("#app").dataset.tool;
  const card = (host, k, v) => host.append(el("div", { class: "dv-card" }, el("span", { text: k }), el("b", { text: String(v) })));
  const ip2n = (s) => { const p = s.trim().split("."); if (p.length !== 4 || p.some((x) => !/^\d{1,3}$/.test(x) || +x > 255)) throw new Error(`\u201c${s}\u201d isn't a valid IPv4 address.`); return p.reduce((a, x) => a * 256 + +x, 0); };
  const n2ip = (n) => [24, 16, 8, 0].map((s) => Math.floor(n / 2 ** s) % 256).join(".");
  const maskOf = (bits) => (bits === 0 ? 0 : (2 ** 32 - 2 ** (32 - bits)));
  const bin = (n) => n.toString(2).padStart(32, "0").replace(/(.{8})(?!$)/g, "$1.");
  function classify(n) {
    const a = Math.floor(n / 16777216), b = Math.floor(n / 65536) % 256;
    if (a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)) return "Private (RFC 1918)";
    if (a === 127) return "Loopback"; if (a === 169 && b === 254) return "Link-local"; if (a === 100 && b >= 64 && b <= 127) return "Carrier-grade NAT (100.64/10)";
    if (a >= 224 && a <= 239) return "Multicast"; if (a >= 240) return "Reserved"; if (a === 0) return "This network";
    if ((a === 192 && b === 0 && Math.floor(n / 256) % 256 === 2) || (a === 198 && b === 51) || (a === 203 && b === 0)) return "Documentation (example)";
    return "Public";
  }
  if (tool === "subnet") {
    const run = () => {
      const cards = $("#cards"), list = $("#split"); cards.textContent = ""; list.textContent = "";
      let [ip, bits] = $("#in").value.trim().split("/");
      try {
        const n = ip2n(ip);
        if (bits === undefined) bits = "24";
        if (/^\d+\.\d+\.\d+\.\d+$/.test(bits)) { const m = ip2n(bits); const s = m.toString(2); if (!/^1*0*$/.test(s.padStart(32, "0"))) throw new Error("That mask isn't contiguous."); bits = String((s.match(/1/g) || []).length); }
        const b = +bits; if (!(b >= 0 && b <= 32)) throw new Error("The prefix must be between /0 and /32.");
        const mask = maskOf(b), net = n - (n % 2 ** (32 - b)), size = 2 ** (32 - b), bc = net + size - 1;
        const hosts = b >= 31 ? size : size - 2;
        card(cards, "Network", `${n2ip(net)}/${b}`); card(cards, "Subnet mask", n2ip(mask)); card(cards, "Wildcard", n2ip(2 ** 32 - 1 - mask));
        card(cards, "Broadcast", b >= 31 ? "none" : n2ip(bc)); card(cards, "First host", n2ip(b >= 31 ? net : net + 1)); card(cards, "Last host", n2ip(b >= 31 ? bc : bc - 1));
        card(cards, "Usable hosts", hosts.toLocaleString()); card(cards, "Total addresses", size.toLocaleString()); card(cards, "Type", classify(n));
        card(cards, "Mask in binary", bin(mask)); card(cards, "IP in hex", "0x" + n.toString(16).toUpperCase().padStart(8, "0")); card(cards, "Reverse DNS zone", n2ip(net).split(".").slice(0, Math.max(1, Math.floor(b / 8))).reverse().join(".") + ".in-addr.arpa");
        DV.status(`${n2ip(net)} \u2013 ${n2ip(bc)}`, "good");
        // split
        const nb = +$("#newbits").value;
        if (nb > b && nb <= 32) {
          const count = 2 ** (nb - b), step = 2 ** (32 - nb);
          const show = Math.min(count, 1024);
          for (let i = 0; i < show; i++) { const s = net + i * step; list.append(el("li", {}, el("span", { class: "dv-copy", text: `${n2ip(s)}/${nb}` }), el("span", { class: "soft", text: nb >= 31 ? `${n2ip(s)} \u2013 ${n2ip(s + step - 1)}` : `hosts ${n2ip(s + 1)} \u2013 ${n2ip(s + step - 2)}` }))); }
          $("#splitinfo").textContent = `${count.toLocaleString()} subnets of /${nb} (${(nb >= 31 ? step : step - 2).toLocaleString()} usable hosts each)${count > show ? `, first ${show} shown` : ""}`;
        } else $("#splitinfo").textContent = nb ? "Pick a longer prefix than the network's to split it." : "";
      } catch (e) { DV.status(e.message, "bad"); }
    };
    const sel = $("#newbits"); sel.append(el("option", { value: "", text: "Don't split" })); for (let i = 1; i <= 32; i++) sel.append(el("option", { value: i, text: `/${i}` }));
    $("#app").addEventListener("input", DV.debounce(run, 100)); $("#app").addEventListener("change", run);
    run();
  }
  if (tool === "range") {
    const parseLine = (l) => {
      const c = l.match(/^([\d.]+)\s*\/\s*(\d{1,2})$/);
      if (c) { const bits = +c[2]; if (bits > 32) throw new Error(`/${bits} is not a valid prefix.`); const size = 2 ** (32 - bits), start = Math.floor(ip2n(c[1]) / size) * size; return [start, start + size - 1]; }
      const m = l.split(/\s*(?:-|\u2013|\bto\b|\s)\s*/).filter(Boolean);
      if (m.length === 1) { const n = ip2n(m[0]); return [n, n]; }
      if (m.length !== 2) throw new Error(`Write each range as \u201cfirst - last\u201d, e.g. 10.0.0.0 - 10.0.3.255`);
      const a = ip2n(m[0]), b = ip2n(m[1]); return a <= b ? [a, b] : [b, a];
    };
    const toCidr = ([a, b]) => { const out = []; while (a <= b) { let size = 32; while (size > 0) { const blk = 2 ** (32 - (size - 1)); if (a % blk !== 0 || a + blk - 1 > b) break; size--; } out.push(`${n2ip(a)}/${size}`); a += 2 ** (32 - size); } return out; };
    DV.io((src, mode, o) => {
      let ranges = src.split("\n").map((l) => l.replace(/#.*/, "").trim()).filter(Boolean).map(parseLine);
      if (o.merge) { ranges.sort((x, y) => x[0] - y[0]); const m = []; for (const r of ranges) { const last = m[m.length - 1]; if (last && r[0] <= last[1] + 1) last[1] = Math.max(last[1], r[1]); else m.push([...r]); } ranges = m; }
      if (mode === "torange") {
        const total = ranges.reduce((t, [a, b]) => t + b - a + 1, 0);
        return { text: ranges.map(([a, b]) => `${n2ip(a)} - ${n2ip(b)}  (${(b - a + 1).toLocaleString()} addresses)`).join("\n"), status: `${ranges.length} range${ranges.length === 1 ? "" : "s"}, ${total.toLocaleString()} addresses`, kind: "good" };
      }
      const out = ranges.flatMap(toCidr);
      return { text: out.join("\n"), status: `${out.length} CIDR block${out.length === 1 ? "" : "s"}`, kind: "good" };
    }, { sample: (m) => m === "torange" ? "10.0.0.0/22\n192.168.1.64/26\n172.16.5.0/24" : "192.168.1.10 - 192.168.1.200\n10.0.0.0 - 10.0.3.255", file: "cidr.txt" });
  }
  if (tool === "ipv6") {
    const parse6 = (s) => {
      s = s.trim().replace(/^\[|\]$/g, "").replace(/%.*$/, "");
      let tail4 = null;
      const m4 = s.match(/^(.*:)(\d+\.\d+\.\d+\.\d+)$/); if (m4) { const n = ip2n(m4[2]); s = m4[1] + (Math.floor(n / 65536)).toString(16) + ":" + (n % 65536).toString(16); }
      if ((s.match(/::/g) || []).length > 1) throw new Error("An IPv6 address can only use :: once.");
      let [l, r] = s.includes("::") ? s.split("::") : [s, null];
      const L = l ? l.split(":") : [], R = r ? r.split(":") : [];
      if (r === null && L.length !== 8) throw new Error("A full IPv6 address has 8 groups.");
      const fill = 8 - L.length - R.length; if (fill < 0 || (r !== null && fill < 1)) throw new Error("Too many groups.");
      const groups = [...L, ...Array(r === null ? 0 : fill).fill("0"), ...R];
      if (groups.some((g) => !/^[0-9a-f]{1,4}$/i.test(g))) throw new Error("Each group is 1 to 4 hex digits.");
      return groups.reduce((a, g) => (a << 16n) + BigInt(parseInt(g, 16)), 0n);
    };
    const full = (n) => Array.from({ length: 8 }, (_, i) => ((n >> BigInt(112 - 16 * i)) & 0xffffn).toString(16).padStart(4, "0")).join(":");
    const compress = (n) => {
      const g = full(n).split(":").map((x) => x.replace(/^0+(?=.)/, ""));
      let best = [-1, 0]; for (let i = 0; i < 8;) { if (g[i] === "0") { let j = i; while (j < 8 && g[j] === "0") j++; if (j - i > best[1] && j - i > 1) best = [i, j - i]; i = j; } else i++; }
      if (best[0] < 0) return g.join(":");
      return (g.slice(0, best[0]).join(":") + "::" + g.slice(best[0] + best[1]).join(":"));
    };
    const kind = (n) => { const f = full(n); if (n === 0n) return "Unspecified (::)"; if (n === 1n) return "Loopback (::1)"; if (/^fe[89ab]/.test(f)) return "Link-local (fe80::/10)"; if (/^f[cd]/.test(f)) return "Unique local (fc00::/7), like private IPv4"; if (/^ff/.test(f)) return "Multicast"; if (/^2001:0db8/.test(f)) return "Documentation (2001:db8::/32)"; if (/^0000:0000:0000:0000:0000:ffff/.test(f)) return "IPv4-mapped"; if (/^2002/.test(f)) return "6to4"; if (/^[23]/.test(f)) return "Global unicast (public)"; return "Reserved or special"; };
    const run = () => {
      const cards = $("#cards"); cards.textContent = "";
      const [a, p] = $("#in").value.trim().split("/");
      try {
        const n = parse6(a), b = p === undefined ? 64 : +p;
        if (!(b >= 0 && b <= 128)) throw new Error("The prefix must be /0 to /128.");
        const hostBits = BigInt(128 - b), mask = ((1n << 128n) - 1n) ^ ((1n << hostBits) - 1n), net = n & mask, last = net | ((1n << hostBits) - 1n);
        card(cards, "Compressed", compress(n)); card(cards, "Expanded", full(n)); card(cards, "Type", kind(n));
        card(cards, "Network", `${compress(net)}/${b}`); card(cards, "First address", compress(net)); card(cards, "Last address", compress(last));
        card(cards, "Addresses", (1n << hostBits) > 10n ** 15n ? `2^${128 - b}` : (1n << hostBits).toLocaleString()); card(cards, "/64 subnets inside", b <= 64 ? (b === 64 ? "1" : `2^${64 - b}` + (64 - b <= 20 ? ` (${(2 ** (64 - b)).toLocaleString()})` : "")) : "less than one");
        card(cards, "Reverse DNS (ip6.arpa)", full(n).replace(/:/g, "").split("").reverse().join(".") + ".ip6.arpa");
        if (/^0000:0000:0000:0000:0000:ffff/.test(full(n))) card(cards, "IPv4", n2ip(Number(n & 0xffffffffn)));
        card(cards, "Integer", n.toString());
        DV.status("Valid IPv6 address", "good");
      } catch (e) { DV.status(e.message, "bad"); }
    };
    $("#in").addEventListener("input", DV.debounce(run, 100)); run();
  }
  if (tool === "ipconv") {
    const run = () => {
      const cards = $("#cards"); cards.textContent = "";
      const s = $("#in").value.trim();
      try {
        let n;
        if (/^\d+\.\d+\.\d+\.\d+$/.test(s)) n = ip2n(s);
        else if (/^0x[0-9a-f]{1,8}$/i.test(s)) n = parseInt(s, 16);
        else if (/^[01.]{32,35}$/.test(s) && s.replace(/\./g, "").length === 32) n = parseInt(s.replace(/\./g, ""), 2);
        else if (/^\d+$/.test(s) && +s <= 4294967295) n = +s;
        else if (/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.test(s)) n = ip2n(s.split(":").pop());
        else throw new Error("Enter an IPv4 address, a number up to 4294967295, hex like 0xC0A80101, or 32-bit binary.");
        const ip = n2ip(n), oct = ip.split(".").map(Number);
        card(cards, "Dotted decimal", ip); card(cards, "Integer", n); card(cards, "Hex", "0x" + n.toString(16).toUpperCase().padStart(8, "0")); card(cards, "Dotted hex", oct.map((x) => "0x" + x.toString(16).toUpperCase().padStart(2, "0")).join("."));
        card(cards, "Binary", bin(n)); card(cards, "Octal (dotted)", oct.map((x) => "0" + x.toString(8)).join(".")); card(cards, "IPv4-mapped IPv6", "::ffff:" + ip); card(cards, "IPv6 (hex form)", `::ffff:${(Math.floor(n / 65536)).toString(16)}:${(n % 65536).toString(16)}`);
        card(cards, "Reverse DNS", oct.slice().reverse().join(".") + ".in-addr.arpa"); card(cards, "Type", classify(n)); card(cards, "Class (historic)", oct[0] < 128 ? "A" : oct[0] < 192 ? "B" : oct[0] < 224 ? "C" : oct[0] < 240 ? "D (multicast)" : "E");
        DV.status("", "");
      } catch (e) { DV.status(e.message, "bad"); }
    };
    $("#in").addEventListener("input", DV.debounce(run, 100)); run();
  }
  if (tool === "chmod") {
    const W = ["owner", "group", "others"], P = [["r", 4], ["w", 2], ["x", 1]];
    const boxes = () => W.map((w) => P.reduce((a, [p, v]) => a + ($(`#c-${w}-${p}`).checked ? v : 0), 0));
    const special = () => ($("#c-suid").checked ? 4 : 0) + ($("#c-sgid").checked ? 2 : 0) + ($("#c-sticky").checked ? 1 : 0);
    const setFrom = (oct) => { const d = oct.padStart(4, "0").slice(-4).split("").map(Number); $("#c-suid").checked = !!(d[0] & 4); $("#c-sgid").checked = !!(d[0] & 2); $("#c-sticky").checked = !!(d[0] & 1); W.forEach((w, i) => P.forEach(([p, v]) => ($(`#c-${w}-${p}`).checked = !!(d[i + 1] & v)))); };
    const symbolic = (v, sp) => v.map((x, i) => { let s = (x & 4 ? "r" : "-") + (x & 2 ? "w" : "-"); const ex = x & 1, spc = i === 0 ? sp & 4 : i === 1 ? sp & 2 : sp & 1; s += spc ? (i === 2 ? (ex ? "t" : "T") : ex ? "s" : "S") : ex ? "x" : "-"; return s; }).join("");
    const show = () => {
      const v = boxes(), sp = special();
      const oct = (sp ? String(sp) : "") + v.join("");
      $("#oct").value = oct; $("#sym").textContent = "-" + symbolic(v, sp);
      const part = (i) => symbolic([v[i]], 0).replace(/-/g, "");
      $("#cmd").textContent = `chmod ${oct} file\nchmod u=${part(0)},g=${part(1)},o=${part(2)} file`;
      const um = $("#umask").value.trim();
      if (/^[0-7]{3,4}$/.test(um)) { const m = um.slice(-3).split("").map(Number); $("#umres").textContent = `With umask ${um}, new files get ${[6, 6, 6].map((x, i) => x & ~m[i]).join("")} (${symbolic([6, 6, 6].map((x, i) => x & ~m[i]), 0)}) and new folders ${[7, 7, 7].map((x, i) => x & ~m[i]).join("")} (${symbolic([7, 7, 7].map((x, i) => x & ~m[i]), 0)}).`; } else $("#umres").textContent = "";
      const warn = v[2] & 2 ? "Anyone on the system can change this file. That is rarely what you want." : sp & 4 ? "setuid runs the program as its owner. Use with great care." : "";
      DV.status(warn, warn ? "bad" : "");
    };
    $("#app").addEventListener("change", (e) => { if (e.target.id !== "oct" && e.target.id !== "umask") show(); });
    $("#oct").addEventListener("input", () => { const o = $("#oct").value.trim(); if (/^[0-7]{3,4}$/.test(o)) { setFrom(o); show(); $("#oct").value = o; } });
    $("#symin").addEventListener("input", () => { const s = $("#symin").value.trim().replace(/^[-dl]/, ""); if (/^[rwxsStT-]{9}$/.test(s)) { const v = [0, 1, 2].map((i) => s.slice(i * 3, i * 3 + 3)); let sp = 0; const d = v.map((t, i) => { let n = (t[0] === "r" ? 4 : 0) + (t[1] === "w" ? 2 : 0); if (/[xst]/.test(t[2])) n += 1; if (/[sStT]/.test(t[2])) sp += [4, 2, 1][i]; return n; }); setFrom(String(sp) + d.join("")); show(); } });
    $("#umask").addEventListener("input", show);
    document.querySelectorAll("[data-oct]").forEach((b) => b.addEventListener("click", () => { setFrom(b.dataset.oct); show(); }));
    setFrom("755"); show();
  }
})();
