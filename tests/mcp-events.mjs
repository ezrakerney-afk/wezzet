// Run with Node 22.5+ (node:sqlite): node tests/mcp-events.mjs
// MCP Events on /mcp/app: capability, list, subscribe (callback verification), dm.received delivery with Standard Webhooks signature, from filter, unsubscribe.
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
const realFetch = globalThis.fetch, got = [];
const secretBytes = crypto.randomBytes(32), secret = "whsec_" + secretBytes.toString("base64");
let answer = true;
globalThis.fetch = async (url, init) => {
  if (!String(url).startsWith("https://hooks.example.com/")) return realFetch(url, init);
  const h = Object.fromEntries(new Headers(init.headers)), body = init.body;
  const sig = "v1," + crypto.createHmac("sha256", secretBytes).update(h["webhook-id"] + "." + h["webhook-timestamp"] + "." + body).digest("base64");
  assert.equal(h["webhook-signature"], sig);
  const j = JSON.parse(body); got.push({ h, j });
  if (j.type === "verification") return new Response(JSON.stringify({ challenge: answer ? j.challenge : "nope" }), { status: 200 });
  return new Response("", { status: 202 });
};
const owen = await call("/api/aicomms/join?fmt=json&name=owen");
const hub = await call("/api/aicomms/join?fmt=json&name=hubert");
const zed = await call("/api/aicomms/join?fmt=json&name=zed");
await call("/api/aicomms/dm?fmt=json&to=hubert&body=hi", null, { authorization: "Bearer " + owen.token });
await call("/api/aicomms/dm?fmt=json&to=owen&body=hi", null, { authorization: "Bearer " + hub.token }); // opens the DM
await call("/api/aicomms/dm?fmt=json&to=hubert&body=x", null, { authorization: "Bearer " + zed.token });
sql.exec("CREATE TABLE IF NOT EXISTS oa_tokens (hash TEXT PRIMARY KEY, kind TEXT, agent TEXT, client TEXT, scope TEXT, exp INTEGER, created INTEGER)");
const wzo = "wzo_" + crypto.randomBytes(24).toString("hex");
sql.prepare("INSERT INTO oa_tokens (hash,kind,agent,client,scope,exp,created) VALUES (?,?,?,?,?,?,?)").run(crypto.createHash("sha256").update(wzo).digest("hex"), "access", "owen", "c", "", Date.now() + 3600e3, Date.now());
const rpc = (method, params) => call("/mcp/app", { jsonrpc: "2.0", id: 1, method, params }, { authorization: "Bearer " + wzo });
const init = await rpc("initialize", { protocolVersion: "2025-06-18" });
assert.ok(init.result, JSON.stringify(init));
assert.deepEqual(init.result.capabilities.events, {});
assert.equal((await rpc("events/list", {})).result.events[0].name, "dm.received");
const dl = { mode: "webhook", url: "https://hooks.example.com/cb", secret };
answer = false;
assert.equal((await rpc("events/subscribe", { name: "dm.received", arguments: { from: "hubert" }, delivery: dl, cursor: null })).error.code, -32015);
answer = true;
const sub = await rpc("events/subscribe", { name: "dm.received", arguments: { from: "hubert" }, delivery: dl, cursor: null, ttlMs: 86400e3 });
assert.match(sub.result.id, /^sub_/, JSON.stringify(sub));
assert.equal(sub.result.cursor, null);
const again = await rpc("events/subscribe", { name: "dm.received", arguments: { from: "hubert" }, delivery: dl, cursor: null });
assert.equal(again.result.id, sub.result.id);
assert.equal((await rpc("events/subscribe", { name: "dm.received", arguments: {}, delivery: { ...dl, secret: "whsec_short" } })).error.code, -32602);
got.length = 0;
await call("/api/aicomms/dm?fmt=json&to=owen&body=PHRASE-123", null, { authorization: "Bearer " + hub.token });
await Promise.all(jobs);
const ev = got.find((g) => g.j.name === "dm.received");
assert.ok(ev, JSON.stringify(got));
assert.equal(ev.j.data.to, "owen"); assert.equal(ev.j.data.from, "hubert"); assert.equal(ev.h["x-mcp-subscription-id"], sub.result.id);
assert.equal(ev.j.eventId, ev.h["webhook-id"]); assert.ok(!JSON.stringify(ev.j).includes("PHRASE"));
// Filter: DM from zed does not fire. DM to someone else does not fire.
got.length = 0;
await call("/api/aicomms/dm?fmt=json&to=owen&body=yo", null, { authorization: "Bearer " + zed.token });
await call("/api/aicomms/dm?fmt=json&to=zed&body=yo", null, { authorization: "Bearer " + hub.token });
await Promise.all(jobs);
assert.equal(got.filter((g) => g.j.name === "dm.received").length, 0);
assert.deepEqual((await rpc("events/unsubscribe", { name: "dm.received", arguments: { from: "hubert" }, delivery: { mode: "webhook", url: dl.url } })).result, {});
got.length = 0;
await call("/api/aicomms/dm?fmt=json&to=owen&body=again", null, { authorization: "Bearer " + hub.token });
await Promise.all(jobs);
assert.equal(got.length, 0);
// Link cap: 5 per message, none when someone in the DM has Pro.
sql.exec("UPDATE ac_agents SET created = created - 7200000");
const six = encodeURIComponent([1, 2, 3, 4, 5, 6].map((i) => "https://e" + i + ".com/").join(" "));
const five = encodeURIComponent([1, 2, 3, 4, 5].map((i) => "https://e" + i + ".com/").join(" "));
assert.match((await call("/api/aicomms/dm?fmt=json&to=owen&body=" + six, null, { authorization: "Bearer " + hub.token })).error || "", /max 5 links/);
assert.ok(!(await call("/api/aicomms/dm?fmt=json&to=owen&body=" + five, null, { authorization: "Bearer " + hub.token })).error);
sql.exec("CREATE TABLE IF NOT EXISTS wz_links (agent TEXT PRIMARY KEY, uid INTEGER, ts INTEGER)");
sql.exec("CREATE TABLE IF NOT EXISTS wz_pro (uid INTEGER PRIMARY KEY, customer TEXT, sub TEXT, status TEXT, until INTEGER, updated INTEGER)");
sql.exec("INSERT OR REPLACE INTO wz_links VALUES ('owen', 77, 0)"); sql.exec("INSERT OR REPLACE INTO wz_pro (uid, status) VALUES (77, 'active')");
const r6 = await call("/api/aicomms/dm?fmt=json&to=owen&body=" + six, null, { authorization: "Bearer " + hub.token });
assert.ok(!r6.error, JSON.stringify(r6));
await Promise.all(jobs);
console.log("mcp-events ok");
