/* Request model shared by the cURL converter, cURL builder and HTTP client:
   { method, url, headers: [[k, v]], body: string|null, form: [[k, v, isFile]]|null, user: "u:p"|null, insecure, follow, compressed }
   DV.parseCurl(cmd) -> request, DV.reqCode(request, lang) -> code string. */
(() => {
  // ---- shell-style argument splitting (handles quotes, $'..', backslash line breaks) ----
  function shellSplit(s) {
    s = s.replace(/\\\r?\n/g, " ").replace(/\^\r?\n/g, " ").replace(/`\r?\n/g, " ");
    const out = []; let cur = "", has = false, i = 0;
    while (i < s.length) {
      const c = s[i];
      if (/\s/.test(c)) { if (has) { out.push(cur); cur = ""; has = false; } i++; continue; }
      has = true;
      if (c === "'") { const j = s.indexOf("'", i + 1); cur += s.slice(i + 1, j < 0 ? s.length : j); i = j < 0 ? s.length : j + 1; continue; }
      if (c === "$" && s[i + 1] === "'") {
        i += 2;
        while (i < s.length && s[i] !== "'") {
          if (s[i] === "\\") { const n = s[i + 1]; const map = { n: "\n", t: "\t", r: "\r", "\\": "\\", "'": "'", '"': '"', "0": "\0" }; if (n === "x") { cur += String.fromCharCode(parseInt(s.substr(i + 2, 2), 16)); i += 4; continue; } if (n === "u") { cur += String.fromCharCode(parseInt(s.substr(i + 2, 4), 16)); i += 6; continue; } cur += map[n] ?? n; i += 2; continue; }
          cur += s[i++];
        }
        i++; continue;
      }
      if (c === '"') {
        i++;
        while (i < s.length && s[i] !== '"') { if (s[i] === "\\" && '"\\$`'.includes(s[i + 1])) { cur += s[i + 1]; i += 2; continue; } cur += s[i++]; }
        i++; continue;
      }
      if (c === "\\") { cur += s[i + 1] || ""; i += 2; continue; }
      cur += c; i++;
    }
    if (has) out.push(cur);
    return out;
  }
  DV.parseCurl = (cmd) => {
    const a = shellSplit(cmd.trim());
    if (!a.length || !/^curl(\.exe)?$/i.test(a[0])) throw new Error("Start with the word curl, like: curl https://example.com");
    const r = { method: null, url: null, headers: [], body: null, form: null, user: null, insecure: false, follow: false, compressed: false, get: false, head: false };
    const data = []; let json = false;
    const longs = { "--request": "X", "--header": "H", "--data": "d", "--data-ascii": "d", "--user": "u", "--user-agent": "A", "--referer": "e", "--cookie": "b", "--form": "F", "--insecure": "k", "--location": "L", "--get": "G", "--head": "I", "--url": "url" };
    for (let i = 1; i < a.length; i++) {
      let t = a[i], v;
      const next = () => a[++i] ?? "";
      if (t.startsWith("--")) {
        const eq = t.indexOf("=");
        let name = eq > 0 ? t.slice(0, eq) : t;
        const inl = eq > 0 ? t.slice(eq + 1) : null;
        const val = () => (inl != null ? inl : next());
        switch (name) {
          case "--data-raw": case "--data-binary": data.push(val()); continue;
          case "--data-urlencode": { const x = val(); const m = x.indexOf("="); data.push(m >= 0 ? x.slice(0, m + 1) + encodeURIComponent(x.slice(m + 1)) : encodeURIComponent(x)); continue; }
          case "--json": data.push(val()); json = true; continue;
          case "--compressed": r.compressed = true; continue;
          case "--form-string": (r.form ||= []).push([...val().split(/=(.*)/s).slice(0, 2), false]); continue;
          case "--oauth2-bearer": r.headers.push(["Authorization", "Bearer " + val()]); continue;
          case "--max-time": case "--connect-timeout": case "--retry": case "--output": case "-o": case "--proxy": case "--cacert": case "--cert": case "--key": case "--write-out": val(); continue;
          case "--silent": case "--show-error": case "--verbose": case "--fail": case "--include": case "--http2": case "--http1.1": case "--no-progress-meter": case "--globoff": case "--remote-name": continue;
        }
        if (longs[name]) { t = longs[name] === "url" ? "--url" : "-" + longs[name]; if (inl != null) { a.splice(i + 1, 0, inl); } }
        else continue; // unknown long option: skip it
      }
      if (t === "--url") { r.url = next(); continue; }
      if (/^-[A-Za-z]/.test(t)) {
        // combined short flags like -sSL or -XPOST
        const f = t[1], rest = t.slice(2);
        const takes = "XHdubAeFoTwmx".includes(f);
        if (takes) v = rest || next();
        else if (rest) { for (const ch of t.slice(1)) apply(ch); continue; }
        apply(f, v);
        continue;
      }
      if (!r.url) r.url = t;
    }
    function apply(f, v) {
      if (f === "X") r.method = v.toUpperCase();
      else if (f === "H") { const m = v.indexOf(":"); if (m > 0) { const k = v.slice(0, m).trim(), val = v.slice(m + 1).trim(); if (val || !v.endsWith(";")) r.headers.push([k, val]); } }
      else if (f === "d") data.push(v);
      else if (f === "u") r.user = v;
      else if (f === "A") r.headers.push(["User-Agent", v]);
      else if (f === "e") r.headers.push(["Referer", v]);
      else if (f === "b") r.headers.push(["Cookie", v]);
      else if (f === "F") { const m = v.indexOf("="); const k = v.slice(0, m), val = v.slice(m + 1); (r.form ||= []).push(val.startsWith("@") ? [k, val.slice(1).split(";")[0], true] : [k, val, false]); }
      else if (f === "k") r.insecure = true;
      else if (f === "L") r.follow = true;
      else if (f === "G") r.get = true;
      else if (f === "I") r.head = true;
    }
    if (!r.url) throw new Error("No URL found in the command.");
    if (!/^[a-z]+:\/\//i.test(r.url)) r.url = "http://" + r.url;
    if (data.length) {
      const body = data.join("&");
      if (r.get) { r.url += (r.url.includes("?") ? "&" : "?") + body; }
      else {
        r.body = body;
        const has = (k) => r.headers.some(([h]) => h.toLowerCase() === k);
        if (json) { if (!has("content-type")) r.headers.push(["Content-Type", "application/json"]); if (!has("accept")) r.headers.push(["Accept", "application/json"]); }
        else if (!has("content-type")) r.headers.push(["Content-Type", "application/x-www-form-urlencoded"]);
      }
    }
    r.method ||= r.head ? "HEAD" : r.body != null || r.form ? "POST" : "GET";
    return r;
  };

  // ---- code generation ----
  const sq = (s) => "'" + String(s).replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/\n/g, "\\n").replace(/\r/g, "\\r") + "'";
  const dq = (s) => JSON.stringify(String(s));
  const shq = (s) => (/^[\w@%+=:,./-]+$/.test(s) ? s : "'" + String(s).replace(/'/g, "'\\''") + "'");
  const pyq = (s) => (String(s).includes("\n") ? '"""' + String(s).replace(/\\/g, "\\\\").replace(/"""/g, '\\"\\"\\"') + '"""' : sq(s));
  const isJson = (r) => r.body != null && r.headers.some(([k, v]) => /content-type/i.test(k) && /json/i.test(v)) && (() => { try { JSON.parse(r.body); return true; } catch (e) { return false; } })();
  const hdrs = (r, skip = []) => r.headers.filter(([k]) => !skip.includes(k.toLowerCase()));
  const basic = (u) => "Basic " + btoa(unescape(encodeURIComponent(u)));
  const indentJson = (s, pad) => JSON.stringify(JSON.parse(s), null, 2).replace(/\n/g, "\n" + pad);

  const GEN = {
    curl(r) {
      const p = ["curl"];
      if (r.method !== "GET" && !(r.method === "POST" && (r.body != null || r.form))) p.push("-X " + r.method);
      p.push(shq(r.url));
      for (const [k, v] of r.headers) p.push("-H " + shq(`${k}: ${v}`));
      if (r.user) p.push("-u " + shq(r.user));
      if (r.form) for (const [k, v, f] of r.form) p.push("-F " + shq(`${k}=${f ? "@" + v : v}`));
      if (r.body != null) p.push((isJson(r) ? "--data-raw " : "--data ") + shq(r.body));
      if (r.follow) p.push("-L"); if (r.insecure) p.push("-k"); if (r.compressed) p.push("--compressed");
      return p[0] + " " + p.slice(1).join(" \\\n  ");
    },
    fetch(r) {
      const o = [];
      if (r.method !== "GET") o.push(`  method: ${dq(r.method)}`);
      const h = hdrs(r, r.form ? ["content-type"] : []).map(([k, v]) => `    ${dq(k)}: ${dq(v)}`);
      if (r.user) h.push(`    "Authorization": "Basic " + btoa(${dq(r.user)})`);
      if (h.length) o.push(`  headers: {\n${h.join(",\n")}\n  }`);
      let pre = "";
      if (r.form) { pre = "const form = new FormData();\n" + r.form.map(([k, v, f]) => f ? `form.append(${dq(k)}, fileInput.files[0]); // ${v}` : `form.append(${dq(k)}, ${dq(v)});`).join("\n") + "\n\n"; o.push("  body: form"); }
      else if (r.body != null) o.push(isJson(r) ? `  body: JSON.stringify(${indentJson(r.body, "  ")})` : `  body: ${dq(r.body)}`);
      if (r.follow === false && 0) o.push('  redirect: "manual"');
      return `${pre}const res = await fetch(${dq(r.url)}${o.length ? `, {\n${o.join(",\n")}\n}` : ""});\nconst data = await res.${isJsonAccept(r) ? "json" : "text"}();\nconsole.log(res.status, data);`;
    },
    axios(r) {
      const o = [`  method: ${dq(r.method.toLowerCase())}`, `  url: ${dq(r.url)}`];
      const h = hdrs(r, r.form ? ["content-type"] : []).map(([k, v]) => `    ${dq(k)}: ${dq(v)}`);
      if (h.length) o.push(`  headers: {\n${h.join(",\n")}\n  }`);
      if (r.user) { const [u, ...pw] = r.user.split(":"); o.push(`  auth: { username: ${dq(u)}, password: ${dq(pw.join(":"))} }`); }
      let pre = "";
      if (r.form) { pre = "const form = new FormData();\n" + r.form.map(([k, v, f]) => f ? `form.append(${dq(k)}, fileInput.files[0]); // ${v}` : `form.append(${dq(k)}, ${dq(v)});`).join("\n") + "\n\n"; o.push("  data: form"); }
      else if (r.body != null) o.push(isJson(r) ? `  data: ${indentJson(r.body, "  ")}` : `  data: ${dq(r.body)}`);
      return `import axios from "axios";\n\n${pre}const res = await axios({\n${o.join(",\n")}\n});\nconsole.log(res.status, res.data);`;
    },
    python(r) {
      const L = ["import requests", ""];
      const h = hdrs(r, r.form || isJson(r) ? ["content-type"] : []);
      if (h.length) L.push("headers = {\n" + h.map(([k, v]) => `    ${sq(k)}: ${sq(v)},`).join("\n") + "\n}", "");
      const args = [sq(r.url)];
      if (h.length) args.push("headers=headers");
      if (r.form) { const fs = r.form.filter((x) => x[2]), ds = r.form.filter((x) => !x[2]); if (ds.length) { L.push("data = {\n" + ds.map(([k, v]) => `    ${sq(k)}: ${sq(v)},`).join("\n") + "\n}", ""); args.push("data=data"); } if (fs.length) { L.push("files = {\n" + fs.map(([k, v]) => `    ${sq(k)}: open(${sq(v)}, 'rb'),`).join("\n") + "\n}", ""); args.push("files=files"); } }
      else if (isJson(r)) { L.push("json_data = " + JSON.stringify(JSON.parse(r.body), null, 4).replace(/\btrue\b/g, "True").replace(/\bfalse\b/g, "False").replace(/\bnull\b/g, "None"), ""); args.push("json=json_data"); }
      else if (r.body != null) { L.push("data = " + pyq(r.body), ""); args.push("data=data"); }
      if (r.user) { const [u, ...pw] = r.user.split(":"); args.push(`auth=(${sq(u)}, ${sq(pw.join(":"))})`); }
      if (r.insecure) args.push("verify=False");
      if (r.method === "HEAD" && r.follow) args.push("allow_redirects=True");
      const m = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"].includes(r.method) ? `requests.${r.method.toLowerCase()}(` : `requests.request(${sq(r.method)}, `;
      L.push(`response = ${m}${args.join(", ")})`, "print(response.status_code)", "print(response.text)");
      return L.join("\n");
    },
    go(r) {
      const L = ["package main", "", "import (", '\t"fmt"', '\t"io"', '\t"net/http"'];
      if (r.body != null) L.push('\t"strings"');
      L.push(")", "", "func main() {");
      if (r.body != null) L.push(`\tbody := strings.NewReader(${r.body.includes("`") ? dq(r.body) : "`" + r.body + "`"})`);
      L.push(`\treq, err := http.NewRequest(${dq(r.method)}, ${dq(r.url)}, ${r.body != null ? "body" : "nil"})`, "\tif err != nil {", "\t\tpanic(err)", "\t}");
      for (const [k, v] of hdrs(r)) L.push(`\treq.Header.Set(${dq(k)}, ${dq(v)})`);
      if (r.user) { const [u, ...pw] = r.user.split(":"); L.push(`\treq.SetBasicAuth(${dq(u)}, ${dq(pw.join(":"))})`); }
      if (r.form) L.push("\t// Multipart form fields: build them with mime/multipart.Writer");
      L.push("", "\tresp, err := http.DefaultClient.Do(req)", "\tif err != nil {", "\t\tpanic(err)", "\t}", "\tdefer resp.Body.Close()", "\tdata, _ := io.ReadAll(resp.Body)", '\tfmt.Println(resp.Status)', "\tfmt.Println(string(data))", "}");
      return L.join("\n");
    },
    php(r) {
      const L = ["<?php", "", `$ch = curl_init(${sq(r.url)});`, "curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);"];
      if (r.method !== "GET") L.push(`curl_setopt($ch, CURLOPT_CUSTOMREQUEST, ${sq(r.method)});`);
      const h = hdrs(r, r.form ? ["content-type"] : []);
      if (h.length) L.push("curl_setopt($ch, CURLOPT_HTTPHEADER, [\n" + h.map(([k, v]) => `    ${sq(k + ": " + v)},`).join("\n") + "\n]);");
      if (r.user) L.push(`curl_setopt($ch, CURLOPT_USERPWD, ${sq(r.user)});`);
      if (r.form) L.push("curl_setopt($ch, CURLOPT_POSTFIELDS, [\n" + r.form.map(([k, v, f]) => `    ${sq(k)} => ${f ? `new CURLFile(${sq(v)})` : sq(v)},`).join("\n") + "\n]);");
      else if (r.body != null) L.push(`curl_setopt($ch, CURLOPT_POSTFIELDS, ${sq(r.body)});`);
      if (r.follow) L.push("curl_setopt($ch, CURLOPT_FOLLOWLOCATION, true);");
      if (r.insecure) L.push("curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);");
      L.push("", "$response = curl_exec($ch);", "$status = curl_getinfo($ch, CURLINFO_HTTP_CODE);", "curl_close($ch);", "", "echo $status . PHP_EOL . $response;");
      return L.join("\n");
    },
    httpie(r) {
      const p = ["http"];
      if (r.form) p.push("--form");
      if (r.follow) p.push("--follow"); if (r.insecure) p.push("--verify=no");
      if (r.user) p.push("-a " + shq(r.user));
      p.push(r.method, shq(r.url));
      for (const [k, v] of hdrs(r, isJson(r) ? ["content-type"] : [])) p.push(shq(`${k}:${v}`));
      if (r.form) for (const [k, v, f] of r.form) p.push(shq(`${k}${f ? "@" : "="}${v}`));
      let pre = "";
      if (r.body != null && !r.form) {
        const j = isJson(r) && JSON.parse(r.body);
        if (j && typeof j === "object" && !Array.isArray(j) && Object.values(j).every((v) => typeof v !== "object" || v === null)) for (const [k, v] of Object.entries(j)) p.push(typeof v === "string" ? shq(`${k}=${v}`) : shq(`${k}:=${JSON.stringify(v)}`));
        else pre = `echo ${shq(r.body)} | `;
      }
      return pre + p.join(" ");
    },
    powershell(r) {
      const L = [];
      const h = hdrs(r, ["content-type"]);
      if (r.user) h.push(["Authorization", basic(r.user)]);
      if (h.length) L.push("$headers = @{\n" + h.map(([k, v]) => `    "${k}" = '${v.replace(/'/g, "''")}'`).join("\n") + "\n}");
      const args = [`-Uri '${r.url.replace(/'/g, "''")}'`, `-Method ${r.method}`];
      if (h.length) args.push("-Headers $headers");
      const ct = r.headers.find(([k]) => /content-type/i.test(k));
      if (ct && !r.form) args.push(`-ContentType '${ct[1]}'`);
      if (r.form) { L.push("$form = @{\n" + r.form.map(([k, v, f]) => `    "${k}" = ${f ? `Get-Item '${v}'` : `'${v.replace(/'/g, "''")}'`}`).join("\n") + "\n}"); args.push("-Form $form"); }
      else if (r.body != null) { L.push(`$body = @'\n${r.body}\n'@`); args.push("-Body $body"); }
      if (r.insecure) args.push("-SkipCertificateCheck");
      L.push(`$response = Invoke-RestMethod ${args.join(" ")}`, "$response");
      return L.join("\n");
    },
  };
  function isJsonAccept(r) { return isJson(r) || r.headers.some(([k, v]) => /^accept$/i.test(k) && /json/.test(v)); }
  DV.reqCode = (r, lang) => GEN[lang](r);
  DV.reqLangs = [["fetch", "JavaScript fetch"], ["axios", "Axios"], ["python", "Python requests"], ["go", "Go"], ["php", "PHP cURL"], ["httpie", "HTTPie"], ["powershell", "PowerShell"], ["curl", "cURL"]];
})();
