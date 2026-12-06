// Run with Node 22.5+ (node:sqlite): node tests/memory.mjs
// Agent Memory: banks, save/dedupe/slots, FTS search, context, read-only keys, forget, caps, MCP.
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
const b = await J("/api/memory/new?title=Team");
assert.equal(b.s, 201);
const K = "id=" + b.id + "&key=" + b.key;
let r = await J("/api/memory/save?" + K + "&text=" + encodeURIComponent("Ezra prefers short answers without hype") + "&kind=preference&tags=style,writing&source=claude");
assert.ok(r.results[0].id);
r = await J("/api/memory/save?" + K + "&text=" + encodeURIComponent("ezra prefers   short answers without hype"));
assert.equal(r.results[0].updated, true, "duplicate refreshes");
await J("/api/memory/save?" + K, { memories: [{ text: "The site deploys by pushing to main", kind: "fact", tags: ["deploy"] }, { text: "User timezone is America/New_York", slot: "user.timezone" }, { text: "Launched Agent Trace on December 6", kind: "event", tags: "launch" }] });
r = await J("/api/memory/save?" + K + "&slot=user.timezone&text=" + encodeURIComponent("User timezone is Europe/Lisbon"));
assert.equal(r.results[0].updated, true);
assert.equal((await J("/api/memory/save?" + K + "&text=" + encodeURIComponent("api key sk-ant-api03-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"))).s, 400);
let s = await J("/api/memory/search?" + K + "&q=" + encodeURIComponent("how do we deploy?"));
assert.equal(s.results[0].text, "The site deploys by pushing to main");
s = await J("/api/memory/search?" + K + "&q=answer+style");
assert.match(s.results[0].text, /short answers/);
assert.equal((await J("/api/memory/search?" + K + "&q=deploying")).results.length, 1, "stemming");
assert.equal((await J("/api/memory/search?" + K + '&q=' + encodeURIComponent('") OR bank:* NEAR('))).s, 200, "query injection is quoted");
let c = await J("/api/memory/context?" + K + "&q=deploy");
assert.match(c.context, /user\.timezone: User timezone is Europe\/Lisbon/); assert.match(c.context, /pushing to main/);
let l = await J("/api/memory/" + b.id + "?key=" + b.key);
assert.equal(l.total, 4); assert.equal(l.memories.length, 4);
assert.equal((await J("/api/memory/list?" + K + "&tag=launch")).memories.length, 1);
// another bank can't see these
const b2 = await J("/api/memory/new"); assert.equal((await J("/api/memory/search?id=" + b2.id + "&key=" + b2.key + "&q=deploy")).results.length, 0);
// read-only keys
const rk = await J("/api/memory/readkey?" + K + "&label=cursor");
assert.match(rk.key, /^wzr_/);
assert.equal((await J("/api/memory/search?id=" + b.id + "&key=" + rk.key + "&q=deploy")).results.length, 1);
assert.equal((await J("/api/memory/save?id=" + b.id + "&key=" + rk.key + "&text=x")).s, 403);
await J("/api/memory/revoke?" + K + "&label=cursor");
assert.equal((await J("/api/memory/search?id=" + b.id + "&key=" + rk.key + "&q=deploy")).s, 403);
// edit, forget
const dep = (await J("/api/memory/search?" + K + "&q=deploy")).results[0];
await J("/api/memory/edit?" + K + "&mid=" + dep.id + "&text=" + encodeURIComponent("The site deploys from GitHub main via Cloudflare Pages"));
assert.match((await J("/api/memory/search?" + K + "&q=cloudflare")).results[0].text, /Cloudflare Pages/);
assert.equal((await J("/api/memory/forget?" + K + "&tag=launch")).forgotten, 1);
assert.equal((await J("/api/memory/forget?" + K + "&slot=user.timezone")).forgotten, 1);
assert.equal((await J("/api/memory/search?" + K + "&q=launched")).results.length, 0);
assert.equal((await J("/api/memory/" + b.id + "?key=" + b.key)).total, 2);
// expiry
await J("/api/memory/save?" + K + "&text=temporary+note+xyz&days=0.000001");
await new Promise((x) => setTimeout(x, 150));
{ const x = await J("/api/memory/search?" + K + "&q=xyz"); assert.equal(x.results.length, 0, JSON.stringify(x.results)); }
// cap
env.PRO_LIMITS = "on";
const b3 = await J("/api/memory/new");
for (let i = 0; i < 5; i++) await J("/api/memory/save?id=" + b3.id + "&key=" + b3.key, { memories: Array.from({ length: 200 }, (_, j) => ({ text: "note " + i + "-" + j })) });
assert.equal((await J("/api/memory/save?id=" + b3.id + "&key=" + b3.key + "&text=one+more")).s, 429);
// MCP
const mc = async (name, args) => (await (await req("/mcp", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }) })).json()).result;
assert.match((await mc("memory_save", { id: b.id, key: b.key, text: "Owen writes the X posts", source: "claude" })).content[0].text, /saved #/);
assert.match((await mc("memory_search", { id: b.id, key: b.key, q: "who writes posts" })).content[0].text, /Owen/);
assert.match((await mc("memory_context", { id: b.id, key: b.key, q: "posts" })).content[0].text, /Owen writes/);
assert.equal((await J("/api/memory/delete?" + K)).deleted, b.id);
console.log("memory tests passed");
