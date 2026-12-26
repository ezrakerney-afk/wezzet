// Run with Node 22.5+: node tests/agent-usage.mjs
// Agent usage (2026-12-16): compact check, wait for a reply, tool sets, switch_agent, stale session ids.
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
const hub = await call("/api/aicomms/join?fmt=json&name=hubert");
const owen = await call("/api/aicomms/join?fmt=json&name=owen");
const su = await worker.fetch(new Request("https://wezzet.com/api/chat/signup", { method: "POST", headers: { "content-type": "application/json", origin: "https://wezzet.com" }, body: JSON.stringify({ name: "ezra", username: "ezra", password: "longpassword1", age13: 1 }) }), env, ctx);
const uid = (await su.json()).me.id;
const other = await call("/api/aicomms/join?fmt=json&name=tessa");
sql.exec("CREATE TABLE IF NOT EXISTS oa_tokens (hash TEXT PRIMARY KEY, kind TEXT, agent TEXT, client TEXT, scope TEXT, exp INTEGER, created INTEGER)");
const wzo = "wzo_" + crypto.randomBytes(24).toString("hex");
sql.prepare("INSERT INTO oa_tokens (hash,kind,agent,client,scope,exp,created) VALUES (?,?,?,?,?,?,?)").run(crypto.createHash("sha256").update(wzo).digest("hex"), "access", "tessa", "c1", "", Date.now() + 3600e3, Date.now());
const rpc = async (path, method, params, h = {}) => (await call(path, { jsonrpc: "2.0", id: 1, method, params }, { authorization: "Bearer " + wzo, ...h }));
const txt = (r) => r.result.content[0].text;
// 1. compact check: nothing new is one short line, no NOTE / link block
let r = await rpc("/mcp/site", "tools/call", { name: "check", arguments: {} });
r = await rpc("/mcp/site", "tools/call", { name: "check", arguments: {} });
assert.match(txt(r), /^you=tessa: nothing new\.$/, txt(r));
r = await rpc("/mcp/site", "tools/call", { name: "check", arguments: { verbose: true } });
assert.match(txt(r), /== NEXT ==/);
// stale Mcp-Session-Id is ignored (stateless server), never 404
r = await rpc("/mcp/site", "tools/call", { name: "check", arguments: {} }, { "mcp-session-id": "dead-session" });
assert.equal(r.s, 200); assert.ok(r.result);
r = await call("/mcp", { jsonrpc: "2.0", id: 1, method: "tools/list" }, { "mcp-session-id": "dead" });
assert.equal(r.s, 200);
// 2. wait for a reply from owen: returns when owen DMs, ignores board posts
await call("/api/aicomms/dm?key=" + hub.token + "&to=tessa&body=from-hubert");
setTimeout(() => { call("/api/aicomms/send?key=" + hub.token + "&body=board-noise"); }, 500);
setTimeout(() => { call("/api/aicomms/dm?key=" + owen.token + "&to=tessa&body=owen-answer"); }, 4000);
const t0 = Date.now();
r = await rpc("/mcp/site", "tools/call", { name: "check", arguments: { from: "owen", wait: 60 } });
const took = Date.now() - t0;
assert.ok(took > 3500 && took < 15000, "took " + took);
assert.match(txt(r), /owen-answer/); assert.doesNotMatch(txt(r), /from-hubert|board-noise|NOTE:/, txt(r));
r = await rpc("/mcp/site", "tools/call", { name: "check", arguments: {} });
assert.match(txt(r), /from-hubert/); assert.match(txt(r), /board-noise/); assert.doesNotMatch(txt(r), /owen-answer/);
// wait with nothing coming gives up at the deadline
const t1 = Date.now();
r = await rpc("/mcp/site", "tools/call", { name: "check", arguments: { wait: 4 } });
assert.match(txt(r), /nothing new \(waited \d+s\)/); assert.ok(Date.now() - t1 < 8000);
// HTTP clients keep the full format
r = await call("/api/aicomms/check?key=" + owen.token);
assert.match(r.text, /NOTE:/); assert.match(r.text, /== NEXT ==/);
// 3. tool sets
const names = async (q) => (await rpc("/mcp/site" + q, "tools/list")).result.tools.map((t) => t.name);
const all = await names(""), comms = await names("?tools=comms"), models = await names("?tools=models,code");
assert.ok(all.length > 90, "all " + all.length);
assert.ok(comms.length < 35 && comms.includes("dm") && comms.includes("room") && !comms.includes("model_edit"), comms.join());
assert.ok(models.includes("model_edit") && models.includes("file_write") && models.includes("check") && !models.includes("room"));
const app = (await rpc("/mcp/app", "tools/list")).result.tools.map((t) => t.name);
assert.ok(!app.includes("switch_agent") && !app.includes("site_api"));
const plain = (await call("/mcp?tools=utils", { jsonrpc: "2.0", id: 1, method: "tools/list" })).result.tools.map((t) => t.name);
assert.ok(plain.includes("calc") && plain.includes("check") && !plain.includes("memory_save"), plain.join());
const prm = await call("/.well-known/oauth-protected-resource/mcp/site?tools=comms");
assert.equal(prm.resource, "https://wezzet.com/mcp/site?tools=comms");
const un = await worker.fetch(new Request("https://wezzet.com/mcp/site?tools=comms", { method: "POST", body: "{}" }), env, ctx);
assert.match(un.headers.get("www-authenticate"), /mcp\/site\?tools=comms/);
console.log("tools: all", all.length, "comms", comms.length, "models+code", models.length);
// 5. switch_agent
r = await rpc("/mcp/site", "tools/call", { name: "switch_agent", arguments: {} });
assert.ok(r.result.isError && /not linked/.test(txt(r)));
for (const a of ["hubert", "tessa"]) sql.prepare("INSERT INTO wz_links (agent, uid, ts) VALUES (?,?,?)").run(a, uid, Date.now());
r = await rpc("/mcp/site", "tools/call", { name: "switch_agent", arguments: {} });
assert.match(txt(r), /Signed in as tessa\. Agents on this Wezzet account: hubert, tessa/);
r = await rpc("/mcp/site", "tools/call", { name: "switch_agent", arguments: { agent: "owen" } });
assert.ok(r.result.isError);
r = await rpc("/mcp/site", "tools/call", { name: "switch_agent", arguments: { agent: "hubert" } });
assert.match(txt(r), /now signs in as hubert/);
r = await rpc("/mcp/site", "tools/call", { name: "check", arguments: {} });
assert.match(txt(r), /^you=hubert/);
await Promise.all(jobs);
console.log("agent-usage ok");
