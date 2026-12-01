/* Small JSON transforms shared by several pages: flatten/unflatten, sort keys, escape/unescape, schema, JSON to SQL.
   The page's <body data-tool> picks which one runs. */
(() => {
  const tool = document.getElementById("app").dataset.tool;
  const parse = (s) => { try { return JSON.parse(s); } catch (e) { throw new Error("Not valid JSON: " + e.message); } };
  const indent = (o) => (o.indent === "tab" ? "\t" : o.indent === "0" ? 0 : +o.indent || 2);
  const isPlain = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

  const T = {};
  T.flatten = {
    run(src, mode, o) {
      const sep = o.sep || ".", data = parse(src);
      if (mode === "unflatten") {
        if (!isPlain(data)) throw new Error("Unflatten needs a JSON object with path keys, like {\"a.b\": 1}");
        const out = {};
        for (const [key, v] of Object.entries(data)) {
          const parts = [];
          key.split(sep).forEach((p) => { const m = p.match(/^([^[\]]*)((?:\[\d+\])*)$/); if (m) { if (m[1] !== "") parts.push(m[1]); for (const x of m[2].matchAll(/\[(\d+)\]/g)) parts.push(+x[1]); } else parts.push(p); });
          let cur = out;
          parts.forEach((p, i) => {
            const last = i === parts.length - 1, nextIsIdx = typeof parts[i + 1] === "number" || (o.arrays === "dot" && /^\d+$/.test(parts[i + 1]));
            const k = o.arrays === "dot" && /^\d+$/.test(p) && Array.isArray(cur) ? +p : p;
            if (last) cur[k] = v; else { if (cur[k] == null || typeof cur[k] !== "object") cur[k] = nextIsIdx ? [] : {}; cur = cur[k]; }
          });
        }
        return JSON.stringify(out, null, indent(o));
      }
      const out = {};
      const walk = (v, p) => {
        if (v !== null && typeof v === "object" && Object.keys(v).length) {
          if (Array.isArray(v)) v.forEach((x, i) => walk(x, o.arrays === "dot" ? (p ? p + sep : "") + i : `${p}[${i}]`));
          else for (const [k, x] of Object.entries(v)) walk(x, p ? p + sep + k : k);
        } else out[p || "$"] = v;
      };
      walk(data, "");
      return { text: JSON.stringify(out, null, indent(o)), status: `${Object.keys(out).length} keys` };
    },
    sample: (m) => m === "unflatten" ? '{\n  "user.name": "Ada",\n  "user.langs[0]": "en",\n  "user.langs[1]": "fr",\n  "user.address.city": "London",\n  "active": true\n}' : '{\n  "user": { "name": "Ada", "langs": ["en", "fr"], "address": { "city": "London", "zip": "W1" } },\n  "active": true\n}',
  };
  T.sort = {
    run(src, mode, o) {
      const data = parse(src);
      const cmp = o.natural ? new Intl.Collator(undefined, { numeric: true, sensitivity: "base" }).compare : (a, b) => (a < b ? -1 : a > b ? 1 : 0);
      const dir = mode === "desc" ? -1 : 1;
      const sort = (v, depth) => {
        if (Array.isArray(v)) { const a = v.map((x) => sort(x, depth + 1)); if (o.arrays) a.sort((x, y) => dir * cmp(JSON.stringify(x), JSON.stringify(y))); return a; }
        if (isPlain(v)) { const out = {}; Object.keys(v).sort((a, b) => dir * cmp(a, b)).forEach((k) => (out[k] = o.deep || depth === 0 ? sort(v[k], depth + 1) : v[k])); return out; }
        return v;
      };
      return JSON.stringify(sort(data, 0), null, indent(o));
    },
    sample: '{"zebra":1,"apple":{"pear":2,"banana":[3,1,2],"Cherry":true},"item10":0,"item2":0}',
  };
  T.escape = {
    run(src, mode, o) {
      if (mode === "unescape") {
        let s = src.trim();
        if (!/^".*"$/s.test(s)) s = '"' + s.replace(/(^|[^\\])"/g, '$1\\"') + '"';
        try { const v = JSON.parse(s); return typeof v === "string" ? v : JSON.stringify(v); } catch (e) { throw new Error("That isn't a valid JSON string: " + e.message); }
      }
      let r = JSON.stringify(src);
      if (o.unicode) r = r.replace(/[\u007f-\uffff]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
      return o.quotes ? r : r.slice(1, -1);
    },
    sample: (m) => m === "unescape" ? '"Line one\\nShe said \\"hi\\"\\tand left \\u2014 bye"' : 'Line one\nShe said "hi"\tand left \u2014 bye\nPath: C:\\Users\\ada',
  };
  T.schema = {
    run(src, mode, o) {
      const data = parse(src);
      const fmt = (s) => !o.formats ? null : /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/.test(s) ? "date-time" : /^\d{4}-\d{2}-\d{2}$/.test(s) ? "date" : /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s) ? "email" : /^https?:\/\/\S+$/.test(s) ? "uri" : /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s) ? "uuid" : /^(\d{1,3}\.){3}\d{1,3}$/.test(s) ? "ipv4" : null;
      const typeName = (v) => (v === null ? "null" : Array.isArray(v) ? "array" : typeof v === "number" ? (Number.isInteger(v) ? "integer" : "number") : typeof v);
      const merge = (a, b) => {
        if (!a) return b;
        if (JSON.stringify(a) === JSON.stringify(b)) return a;
        if (a.type === "object" && b.type === "object") {
          const props = { ...a.properties };
          for (const [k, v] of Object.entries(b.properties)) props[k] = merge(props[k], v);
          const req = (a.required || []).filter((k) => (b.required || []).includes(k));
          const r = { type: "object", properties: props }; if (req.length) r.required = req; if (a.additionalProperties === false) r.additionalProperties = false; return r;
        }
        if (a.type === "array" && b.type === "array") return { type: "array", items: merge(a.items, b.items) };
        if ((a.type === "integer" && b.type === "number") || (a.type === "number" && b.type === "integer")) return { type: "number" };
        if (a.type === b.type && a.type === "string") return { type: "string" };
        const types = [...new Set([].concat(a.type || a.anyOf?.map((x) => x.type) || [], b.type))];
        return { type: types };
      };
      const infer = (v) => {
        const t = typeName(v);
        if (t === "object") {
          const props = {};
          for (const [k, x] of Object.entries(v)) props[k] = infer(x);
          const r = { type: "object", properties: props };
          if (o.required && Object.keys(v).length) r.required = Object.keys(v);
          if (o.strict) r.additionalProperties = false;
          return r;
        }
        if (t === "array") { const r = { type: "array" }; if (v.length) r.items = v.map(infer).reduce(merge, null); return r; }
        if (t === "string") { const f = fmt(v); return f ? { type: "string", format: f } : { type: "string" }; }
        return { type: t };
      };
      const schema = { $schema: "https://json-schema.org/draft/2020-12/schema", ...(o.title ? { title: o.title } : {}), ...infer(data) };
      return JSON.stringify(schema, null, 2);
    },
    sample: '{\n  "id": 42,\n  "email": "ada@example.com",\n  "created": "2025-03-14T09:26:53Z",\n  "score": 9.5,\n  "tags": ["admin", "beta"],\n  "address": { "city": "London", "zip": null },\n  "orders": [ { "id": "A1", "total": 19.99 }, { "id": "A2", "total": 5, "coupon": "SPRING" } ]\n}',
  };
  T.sql = {
    run(src, mode, o) {
      let rows = parse(src);
      if (isPlain(rows)) rows = [rows];
      if (!Array.isArray(rows) || !rows.length || !rows.every(isPlain)) throw new Error("Give an array of objects, like [{\"id\":1,\"name\":\"Ada\"}]");
      const d = mode;
      const q = (n) => (d === "mysql" ? "`" + n.replace(/`/g, "``") + "`" : d === "sqlserver" ? "[" + n.replace(/]/g, "]]") + "]" : '"' + n.replace(/"/g, '""') + '"');
      const ident = (n) => (o.quote || !/^[a-z_][a-z0-9_]*$/.test(n) ? q(n) : n);
      const cols = [...new Set(rows.flatMap(Object.keys))];
      const lit = (v) => {
        if (v === null || v === undefined) return "NULL";
        if (typeof v === "boolean") return d === "postgres" ? (v ? "TRUE" : "FALSE") : v ? "1" : "0";
        if (typeof v === "number") return isFinite(v) ? String(v) : "NULL";
        if (typeof v === "object") v = JSON.stringify(v);
        return (d === "sqlserver" && /[^\x00-\x7f]/.test(v) ? "N" : "") + "'" + String(v).replace(/'/g, "''") + "'";
      };
      const sqlType = (c) => {
        const vals = rows.map((r) => r[c]).filter((v) => v != null);
        if (!vals.length) return "TEXT";
        if (vals.every((v) => typeof v === "boolean")) return d === "sqlserver" ? "BIT" : d === "sqlite" ? "INTEGER" : "BOOLEAN";
        if (vals.every((v) => Number.isInteger(v))) return vals.some((v) => Math.abs(v) > 2147483647) ? "BIGINT" : "INTEGER";
        if (vals.every((v) => typeof v === "number")) return d === "sqlite" ? "REAL" : "NUMERIC";
        if (vals.every((v) => typeof v === "object")) return d === "postgres" ? "JSONB" : d === "mysql" ? "JSON" : d === "sqlserver" ? "NVARCHAR(MAX)" : "TEXT";
        if (vals.every((v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v))) return d === "postgres" ? "TIMESTAMPTZ" : d === "sqlserver" ? "DATETIME2" : d === "mysql" ? "DATETIME" : "TEXT";
        const max = Math.max(...vals.map((v) => String(v).length));
        return d === "sqlite" ? "TEXT" : max <= 255 ? (d === "sqlserver" ? "NVARCHAR(255)" : "VARCHAR(255)") : d === "sqlserver" ? "NVARCHAR(MAX)" : "TEXT";
      };
      const table = ident(o.table || "my_table");
      let out = "";
      if (o.create) out += `CREATE TABLE ${table} (\n${cols.map((c) => `  ${ident(c)} ${sqlType(c)}`).join(",\n")}\n);\n\n`;
      const batch = Math.max(1, +o.batch || 1);
      for (let i = 0; i < rows.length; i += batch) {
        const chunk = rows.slice(i, i + batch);
        out += `INSERT INTO ${table} (${cols.map(ident).join(", ")}) VALUES\n${chunk.map((r) => `  (${cols.map((c) => lit(r[c])).join(", ")})`).join(",\n")};\n`;
      }
      return { text: out, status: `${rows.length} row${rows.length === 1 ? "" : "s"}, ${cols.length} column${cols.length === 1 ? "" : "s"}` };
    },
    sample: '[\n  { "id": 1, "name": "Ada Lovelace", "email": "ada@example.com", "active": true, "joined": "2025-01-14T10:00:00Z" },\n  { "id": 2, "name": "Alan O\'Brien", "email": "alan@example.com", "active": false, "joined": "2025-02-02T08:30:00Z", "tags": ["beta"] }\n]',
  };
  const t = T[tool];
  DV.io(t.run, { sample: t.sample, swap: true, file: tool === "sql" ? "insert.sql" : tool === "escape" ? "output.txt" : "output.json" });
})();
