// Run with Node 22.5+ (node:sqlite): node tests/trace.mjs
// Agent Trace: /api/trace links, OTLP protobuf + JSON traces and logs, share with hidden fields, step cap.
import fs from "node:fs";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
const source = fs.readFileSync(new URL("../_worker.js", import.meta.url), "utf8");
const { default: worker } = await import("data:text/javascript;base64," + Buffer.from(source).toString("base64"));
const sql = new DatabaseSync(":memory:");
const stmt = (query, values = []) => ({
  bind(...v) { return stmt(query, v); },
  async first() { return sql.prepare(query).get(...values.map((x) => x === undefined ? null : x)) || null; },
  async all() { return { results: sql.prepare(query).all(...values) }; },
  async run() { const r = sql.prepare(query).run(...values); return { meta: { last_row_id: Number(r.lastInsertRowid), changes: r.changes } }; },
});
const DB = { prepare: stmt, async batch(items) { const out = []; for (const i of items) out.push(await i.run()); return out; } };
const env = { DB, ASSETS: { fetch: async (r) => new Response("<html>page " + new URL(r.url).pathname + "</html>", { headers: { "content-type": "text/html" } }) } };
const ctx = { waitUntil(p) { p.catch(() => {}); } };
const cache = new Map();
globalThis.caches = { default: { match: async (k) => cache.get(k.url)?.clone(), put: async (k, r) => { cache.set(k.url, r); }, delete: async (k) => cache.delete(k.url) } };
const req = async (path, init = {}) => worker.fetch(new Request("https://wezzet.com" + path, { ...init, headers: { "cf-connecting-ip": "10.0.0.1", ...(init.headers || {}) } }), env, ctx);
const J = async (path, body) => { const r = await req(path + (path.includes("?") ? "&" : "?") + "fmt=json", body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : {}); const t = await r.text(); try { return { s: r.status, ...JSON.parse(t) }; } catch { return { s: r.status, text: t }; } };
const fx = (f) => fs.readFileSync(new URL("./fixtures/" + f, import.meta.url));

let t = await J("/api/trace/new?title=Demo");
assert.equal(t.s, 201); assert.match(t.otlp, /\/otlp\/[a-z0-9]{12}\.wzk_/);
let r = await J("/api/trace/log?id=" + t.id + "&key=" + t.key + "&type=llm&name=plan&model=claude-sonnet-5-5&tokens_in=1000&tokens_out=100&ms=900");
assert.equal(r.saved, 1);
r = await J("/api/trace/log?id=" + t.id + "&key=" + t.key, { events: [{ type: "tool", name: "search", input: { q: "x" }, output: "ok", parent: "p1" }, { name: "boom", error: "bad thing" }] });
assert.equal(r.saved, 2);
assert.equal((await J("/api/trace/log?id=" + t.id + "&key=nope&name=x")).s, 403);
// OTLP protobuf (traces + logs) and JSON, key in the path or a Bearer header
r = await req(t.otlp.replace("https://wezzet.com", "") + "/v1/traces", { method: "POST", headers: { "content-type": "application/x-protobuf" }, body: fx("otlp-traces.pb") });
assert.equal(r.status, 200);
r = await req("/otlp/v1/logs", { method: "POST", headers: { "content-type": "application/x-protobuf", authorization: "Bearer " + t.id + "." + t.key }, body: fx("otlp-logs.pb") });
assert.equal(r.status, 200);
r = await req("/otlp/" + t.id + "." + t.key + "/v1/traces", { method: "POST", headers: { "content-type": "application/json" }, body: fx("otlp-traces.json") });
assert.equal(r.status, 200);
assert.equal((await req("/otlp/" + t.id + ".wzk_aaaaaaaaaaaaaaaaaaaaaaaa/v1/traces", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" })).status, 401);
assert.equal((await req("/otlp/" + t.id + "." + t.key + "/v1/traces", { method: "POST", headers: { "content-type": "application/json" }, body: "{bad" })).status, 400);
let rd = await J("/api/trace/" + t.id + "?key=" + t.key);
assert.match(rd.note, /Could not read/);
assert.equal(rd.events.length, 6);
const llm = rd.events.find((e) => e.k === "llm" && e.n === "plan"); assert.equal(llm.c, 0.003); assert.equal(llm.ti, 1000);
const cc = rd.events.find((e) => e.n === "Bash"); assert.ok(cc && cc.k === "tool" && cc.st === "error" && cc.run === "sess1", "Claude Code log record read");
assert.ok(rd.events.some((e) => e.st === "error" && e.err === "bad thing"));
assert.ok(rd.events.filter((e) => e.sv === "svc-pb" || e.sv === "svc-json").length === 2);
// Sharing: not public until shared; hide=1 strips inputs/outputs
assert.equal((await J("/api/trace/" + t.id)).s, 403);
await J("/api/trace/share?id=" + t.id + "&key=" + t.key + "&on=1&hide=1");
let pub = await J("/api/trace/" + t.id);
assert.equal(pub.events.length, 6); assert.ok(!pub.events.some((e) => e.in || e.out)); assert.equal(pub.owner, false);
assert.equal((await J("/api/trace/" + t.id + "?since=" + pub.last)).events.length, 0);
// Cap: free traces keep 2000 steps when limits are on
env.PRO_LIMITS = "on";
const many = Array.from({ length: 300 }, (_, i) => ({ name: "s" + i }));
for (let i = 0; i < 7; i++) await J("/api/trace/log?id=" + t.id + "&key=" + t.key, { events: many });
r = await J("/api/trace/log?id=" + t.id + "&key=" + t.key, { events: many });
assert.equal(r.s, 429);
await J("/api/trace/clear?id=" + t.id + "&key=" + t.key);
assert.equal((await J("/api/trace/" + t.id + "?key=" + t.key)).events.length, 0);
assert.equal((await J("/api/trace/delete?id=" + t.id + "&key=" + t.key)).deleted, t.id);
console.log("trace tests passed");
// MCP tools
const mc = async (name, args) => (await (await req("/mcp", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }) })).json()).result;
let mn = await mc("trace_new", { title: "mcp" });
const mid = mn.content[0].text.match(/watch: https:\/\/wezzet\.com\/trace#([a-z0-9]{12})\.(wzk_[a-z0-9]{24})/);
assert.ok(mid, mn.content[0].text);
let ml = await mc("trace_log", { id: mid[1], key: mid[2], events: [{ type: "tool", name: "read_file", input: { path: "a" } }] });
assert.match(ml.content[0].text, /logged 1/);
assert.match((await mc("trace_read", { id: mid[1], key: mid[2] })).content[0].text, /read_file/);
console.log("trace MCP tests passed");
let tg = await J("/api/trace/new");
let lg = await J("/api/trace/log?id=" + tg.id + "&key=" + tg.key + "&name=a&step=s1");
assert.deepEqual(lg.ids, ["s1"]);
lg = await J("/api/trace/log?id=" + tg.id + "&key=" + tg.key + "&name=b");
assert.notEqual(lg.ids[0], tg.id);
console.log("trace GET step ids ok");
