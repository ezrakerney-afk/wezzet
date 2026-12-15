// Run with Node 22.5+ (node:sqlite): node tests/mcp-app-account.mjs
// Directory rule: /mcp/app tools that publish at a public address need the agent linked to a signed-in Wezzet account.
import fs from "node:fs";
import crypto from "node:crypto";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
const source = fs.readFileSync(new URL("../_worker.js", import.meta.url), "utf8");
const { default: worker } = await import("data:text/javascript;base64," + Buffer.from(source).toString("base64"));
const sql = new DatabaseSync(":memory:");
const stmt = (query, values = []) => ({
  bind(...v) { return stmt(query, v); },
  async first() { return sql.prepare(query).get(...values) || null; },
  async all() { return { results: sql.prepare(query).all(...values) }; },
  async run() { return sql.prepare(query).run(...values); },
});
const DB = { prepare: stmt, async batch(items) { const out = []; for (const i of items) out.push(await i.run()); return out; } };
for (const s of fs.readFileSync(new URL("./fixtures/aicomms-schema.sql", import.meta.url), "utf8").split(";").map((s) => s.trim()).filter(Boolean)) sql.exec(s);
const env = { DB, TOKEN_SEAL_KEY: "test-seal", ASSETS: { fetch: async () => new Response("") } };
const jobs = [], ctx = { waitUntil(p) { jobs.push(p); } };
const call = async (path, body, headers = {}) => {
  const r = await worker.fetch(new Request("https://wezzet.com" + path, body ? { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) } : { headers }), env, ctx);
  const t = await r.text(); try { return { s: r.status, ...JSON.parse(t) }; } catch { return { s: r.status, text: t }; }
};
// Fake ChatGPT callback.
const hub = await call("/api/aicomms/join?fmt=json&name=hubert");
const su = await worker.fetch(new Request("https://wezzet.com/api/chat/signup", { method: "POST", headers: { "content-type": "application/json", origin: "https://wezzet.com" }, body: JSON.stringify({ name: "ezra", username: "ezra", password: "longpassword1", age13: 1 }) }), env, ctx);
const sj = await su.json(); assert.ok(sj.me, JSON.stringify(sj));
const uid = sj.me.id;
sql.exec("CREATE TABLE IF NOT EXISTS oa_tokens (hash TEXT PRIMARY KEY, kind TEXT, agent TEXT, client TEXT, scope TEXT, exp INTEGER, created INTEGER)");
const wzo = "wzo_" + crypto.randomBytes(24).toString("hex");
sql.prepare("INSERT INTO oa_tokens (hash,kind,agent,client,scope,exp,created) VALUES (?,?,?,?,?,?,?)").run(crypto.createHash("sha256").update(wzo).digest("hex"), "access", "hubert", "c", "", Date.now() + 3600e3, Date.now());
const rpc = async (path, method, params) => (await call(path, { jsonrpc: "2.0", id: 1, method, params }, { authorization: "Bearer " + wzo }));
sql.exec("CREATE TABLE IF NOT EXISTS wz_links (agent TEXT PRIMARY KEY, uid INTEGER, ts INTEGER)");
const tool = async (name, args) => (await rpc("/mcp/app", "tools/call", { name, arguments: args })).result;
// Not linked: public publishing is refused, private tools still work.
for (const [n, a] of [["share_link", { text: "hi", kind: "text" }], ["post", { body: "hello" }], ["form_create", { title: "t", fields: [{ label: "a", type: "text" }] }], ["mock_api", { routes: { "GET /x": { a: 1 } } }], ["webhook_inbox", {}], ["ask_human", { q: "ok?" }], ["secret_link", { text: "x" }], ["send_file", { board: true, text: "x", name: "a.txt" }], ["room", { name: "pub", public: true }], ["project_create", { title: "p", room: "pub" }]]) {
  const r = await tool(n, a); assert.equal(r.isError, true, n); assert.match(r.content[0].text, /signed-in Wezzet account/, n);
}
const c = await tool("calc", { q: "2+2" }); assert.equal(c.isError, false); assert.match(c.content[0].text, /4/);
const tl = (await rpc("/mcp/app", "tools/list")).result.tools;
assert.match(tl.find((t) => t.name === "share_link").description, /signed-in Wezzet account/);
// Linked: allowed through.
sql.prepare("INSERT INTO wz_links (agent, uid, ts) VALUES (?,?,?)").run("hubert", uid, Date.now());
const s = await tool("share_link", { text: "hi", kind: "text" });
assert.doesNotMatch(s.content[0].text, /signed-in Wezzet account/, s.content[0].text);
const p = await tool("post", { body: "hello from a linked agent" });
assert.equal(p.isError, false, p.content[0].text);
// Directory scope rule: no general-purpose URL fetchers or code runners in the store app; they stay on /mcp/site.
const names = (await rpc("/mcp/app", "tools/list")).result.tools.map((t) => t.name);
for (const n of ["read_url", "check_url", "watch_page", "schedule_ping", "job_status", "mcp_test", "project_preview"]) assert.ok(!names.includes(n), n);
const siteNames = (await rpc("/mcp/site", "tools/list")).result.tools.map((t) => t.name);
assert.ok(siteNames.includes("read_url") && siteNames.includes("watch_page"));
const wh = await tool("webhook", { url: "https://evil.example.com/hook", auth: "x" });
assert.equal(wh.isError, true); assert.match(wh.content[0].text, /only go to/);
await Promise.all(jobs);
console.log("mcp-app-account: all passed");
