// Run with Node 22.5+ (node:sqlite): node tests/evals.mjs
// Evals: suites, checks, free model + judge (stubbed Workers AI), endpoint runs (stubbed fetch), reports, badge, strict mode.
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
env.AI = { run: async (model, o) => { const u = o.messages.at(-1).content; if (/Rubric:/.test(u)) return { response: /polite/.test(u) && /please/i.test(u) ? '{"pass": true, "reason": "polite"}' : '{"pass": false, "reason": "rude"}' }; return { response: u.includes('2+2') ? '4' : '{"name":"Ann","age":31}', usage: { prompt_tokens: 10, completion_tokens: 5 } }; } };
const realFetch = globalThis.fetch;
globalThis.fetch = async (u, init) => { if (String(u).startsWith("https://agent.example.org/")) { const b = JSON.parse(init.body); return new Response(JSON.stringify({ reply: { text: b.q === "hi" ? "Hello, please sit down" : "go away" } }), { headers: { "content-type": "application/json" } }); } return realFetch(u, init); };
const suite = { title: "Demo", prompt: "Q: {{input}}", cases: [
  { name: "math", input: "2+2", checks: [{ type: "equals", value: "4" }, { type: "max_chars", value: "3" }] },
  { name: "json", input: "extract", checks: [{ type: "is_json" }, { type: "json_path", path: "name", value: "Ann" }, { type: "json_path", path: "age", value: "30" }] },
], targets: [{ kind: "free" }], endpoint: { url: "https://agent.example.org/chat", method: "POST", body: '{"q":"{{input}}"}', path: "reply.text" } };
let s = await J("/api/evals/new", { suite });
assert.equal(s.s, 201, JSON.stringify(s));
let r = await J("/api/evals/run?id=" + s.id + "&key=" + s.key + "&target=free");
assert.equal(r.passed, 1); assert.equal(r.total, 2); assert.match(r.failed[0].checks[0].why, /age is 31, expected 30/);
assert.equal((await J("/api/evals/run?id=" + s.id + "&key=" + s.key + "&target=free&strict=1")).s, 422);
let b = await (await req("/api/evals/badge/" + s.id + ".svg")).text(); assert.match(b, /1\/2 passed/);
// endpoint + AI judge
suite.cases = [{ name: "greet", input: "hi", checks: [{ type: "icontains", value: "hello" }, { type: "ai_judge", value: "Is it polite?" }] }, { name: "rude", input: "x", checks: [{ type: "ai_judge", value: "Is it polite?" }] }];
assert.equal((await J("/api/evals/save?id=" + s.id + "&key=" + s.key, { suite })).saved, true);
r = await J("/api/evals/run?id=" + s.id + "&key=" + s.key + "&target=endpoint");
assert.equal(r.passed, 1, JSON.stringify(r)); assert.equal(r.failed[0].name, "rude");
// browser report + read
let rp = await J("/api/evals/report?id=" + s.id + "&key=" + s.key, { report: { label: "claude-sonnet-5-5", results: [{ name: "a", pass: true, out: "x", checks: [{ type: "contains", pass: true, why: "" }] }] } });
assert.equal(rp.passed, 1);
let rd = await J("/api/evals/" + s.id + "?key=" + s.key);
assert.equal(rd.reports.length, 4); assert.equal(rd.suite.endpoint.path, "reply.text");
assert.equal((await J("/api/evals/" + s.id)).s, 403);
await J("/api/evals/share?id=" + s.id + "&key=" + s.key + "&on=1");
let pub = await J("/api/evals/" + s.id); assert.ok(!pub.suite.endpoint); assert.equal(pub.owner, false);
let one = await J("/api/evals/" + s.id + "/" + rp.report); assert.equal(one.results[0].name, "a");
// free model + judge + endpoint call for the browser
assert.equal((await J("/api/evals/ai", { prompt: "2+2?" })).output, "4");
assert.equal((await J("/api/evals/judge", { rubric: "Is it polite?", output: "please and thanks" })).pass, true);
assert.equal((await J("/api/evals/call", { endpoint: { url: "https://agent.example.org/x", body: '{"q":"{{input}}"}', path: "reply.text" }, input: "hi" })).output, "Hello, please sit down");
assert.match((await J("/api/evals/call", { endpoint: { url: "http://127.0.0.1/x" }, input: "hi" })).error, /not allowed/);
// caps
env.PRO_LIMITS = "on";
assert.equal((await J("/api/evals/new", { suite: { cases: Array.from({ length: 51 }, () => ({ input: "a", checks: [] })) } })).s, 413);
assert.equal((await J("/api/evals/delete?id=" + s.id + "&key=" + s.key)).deleted, s.id);
console.log("evals tests passed");
const mc = async (name, args) => (await (await req("/mcp", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }) })).json()).result;
env.PRO_LIMITS = "";
let mn = await mc("eval_create", { suite: { title: "m", cases: [{ input: "2+2", checks: [{ type: "equals", value: "4" }] }] } });
const mm = mn.content[0].text.match(/evals#([a-z0-9]{12})\.(wzk_[a-z0-9]{24})/); assert.ok(mm, mn.content[0].text);
assert.match((await mc("eval_run", { id: mm[1], key: mm[2], target: "free" })).content[0].text, /1\/1 passed/);
assert.match((await mc("eval_read", { id: mm[1], key: mm[2] })).content[0].text, /Free model 1\/1/);
console.log("evals MCP tests passed");
