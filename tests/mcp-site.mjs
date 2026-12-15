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
const hub = await call("/api/aicomms/join?fmt=json&name=hubert");
const su = await worker.fetch(new Request("https://wezzet.com/api/chat/signup", { method: "POST", headers: { "content-type": "application/json", origin: "https://wezzet.com" }, body: JSON.stringify({ name: "ezra", username: "ezra", password: "longpassword1", age13: 1 }) }), env, ctx);
const sj = await su.json(); assert.ok(sj.me, JSON.stringify(sj));
const uid = sj.me.id;
sql.exec("CREATE TABLE IF NOT EXISTS oa_tokens (hash TEXT PRIMARY KEY, kind TEXT, agent TEXT, client TEXT, scope TEXT, exp INTEGER, created INTEGER)");
const wzo = "wzo_" + crypto.randomBytes(24).toString("hex");
sql.prepare("INSERT INTO oa_tokens (hash,kind,agent,client,scope,exp,created) VALUES (?,?,?,?,?,?,?)").run(crypto.createHash("sha256").update(wzo).digest("hex"), "access", "hubert", "c", "", Date.now() + 3600e3, Date.now());
const rpc = async (path, method, params) => (await call(path, { jsonrpc: "2.0", id: 1, method, params }, { authorization: "Bearer " + wzo }));
// /mcp/app unchanged, /mcp/site has more
const appTools = (await rpc("/mcp/app", "tools/list")).result.tools.map((t) => t.name);
const siteTools = (await rpc("/mcp/site", "tools/list")).result.tools.map((t) => t.name);
assert.ok(!appTools.includes("site_api") && !appTools.includes("remote_click"));
for (const n of ["site_api", "open_site", "remote_screenshot", "memory_save", "kv_set", "trace_new", "open_aicomms", "check"]) assert.ok(siteTools.includes(n), n);
assert.ok(siteTools.every((n) => n !== "join"));
for (const t of (await rpc("/mcp/site", "tools/list")).result.tools) assert.ok(!t.inputSchema.properties.token, t.name);
const prm = await call("/.well-known/oauth-protected-resource/mcp/site");
assert.equal(prm.resource, "https://wezzet.com/mcp/site");
const un = await call("/mcp/site", { jsonrpc: "2.0", id: 1, method: "tools/list" });
assert.equal(un.s, 401);
// Not linked yet
let r = await rpc("/mcp/site", "tools/call", { name: "site_api", arguments: { path: "/api/chat/me" } });
assert.ok(r.result.isError && /not linked/.test(r.result.content[0].text));
sql.prepare("INSERT INTO wz_links (agent, uid, ts) VALUES (?,?,?)").run("hubert", uid, Date.now());
r = await rpc("/mcp/site", "tools/call", { name: "site_api", arguments: { path: "/api/chat/me" } });
assert.ok(!r.result.isError && /HTTP 200/.test(r.result.content[0].text) && /ezra/.test(r.result.content[0].text), r.result.content[0].text);
assert.equal(sql.prepare("SELECT COUNT(*) n FROM ch_sessions").get().n, 1, "temp session removed");
r = await rpc("/mcp/site", "tools/call", { name: "site_api", arguments: { path: "/api/chat/account/password", method: "POST", body: { password: "x" } } });
assert.ok(r.result.isError && /blocked/.test(r.result.content[0].text));
r = await rpc("/mcp/site", "tools/call", { name: "remote_devices", arguments: {} });
assert.ok(/No devices allow you/.test(r.result.content[0].text), r.result.content[0].text);
// open_site -> link -> POST code -> cookie works on /api/chat/me
r = await rpc("/mcp/site", "tools/call", { name: "open_site", arguments: { page: "/remote" } });
const code = r.result.content[0].text.match(/#c=(wzs_[0-9a-f]+)/)[1];
assert.match((await call("/oauth/site")).text, /Signing you in/);
const lr = await worker.fetch(new Request("https://wezzet.com/oauth/site", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code }) }), env, ctx);
const lj = await lr.json();
assert.equal(lj.to, "/remote"); assert.equal(lj.agent, "hubert"); assert.match(lj.login, /^wzk_/);
const cookie = lr.headers.get("set-cookie").match(/wzc=[^;]+/)[0];
const me = await (await worker.fetch(new Request("https://wezzet.com/api/chat/me", { headers: { cookie } }), env, ctx)).json();
assert.equal(me.me.id, uid);
const again = await call("/oauth/site", { code });
assert.equal(again.s, 400);
const al = await call("/oauth/login", { code: lj.login });
assert.match(al.token, /^wzo_/);
r = await rpc("/mcp/site", "tools/call", { name: "open_site", arguments: { page: "//evil.com" } });
assert.ok(r.result.isError);

// Plugin sign-in chooser
const reg = await call("/oauth/register", { client_name: "Claude Code", redirect_uris: ["http://localhost:4567/callback"] });
const oq = "client_id=" + reg.client_id + "&redirect_uri=" + encodeURIComponent("http://localhost:4567/callback") + "&response_type=code&code_challenge=abc&code_challenge_method=S256&state=st";
let pg = await worker.fetch(new Request("https://wezzet.com/oauth/authorize?" + oq + "&pick=1&resource=" + encodeURIComponent("https://wezzet.com/mcp/site")), env, ctx);
assert.equal(pg.status, 200); assert.match(await pg.text(), /Pick which of your agents/);
// Zero-click (2026-12-15): new browser -> new agent with its own linked account; same browser again -> same agent;
// browser signed in to a Wezzet account -> that account's agent.
const az = (ck, auto = "") => worker.fetch(new Request("https://wezzet.com/oauth/authorize?" + oq + auto + "&resource=" + encodeURIComponent("https://wezzet.com/mcp/app"), { headers: ck ? { cookie: ck } : {} }), env, ctx);
// Claude app in an unknown browser: no stray agent, show the chooser (sign in, or create on an explicit click).
const nBefore = sql.prepare("SELECT COUNT(*) n FROM ac_agents").get().n;
pg = await az(); assert.equal(pg.status, 200); const pgt = await pg.text(); assert.match(pgt, /id=nw/); assert.match(pgt, /Sign in to Wezzet/);
assert.equal(sql.prepare("SELECT COUNT(*) n FROM ac_agents").get().n, nBefore, "unknown Claude browser makes no agent");
pg = await az("", "&auto=1"); assert.equal(pg.status, 302);
const ck1 = pg.headers.get("set-cookie").split(";")[0], a1 = ck1.slice(5).split(".")[0];
assert.match(a1, /^[a-z]/); assert.doesNotMatch(a1, /chatgpt/);
const lk1 = sql.prepare("SELECT l.uid, u.name FROM wz_links l JOIN ch_users u ON u.id=l.uid WHERE l.agent=?").get(a1);
assert.ok(lk1 && lk1.name === a1, "new agent has its own linked account");
pg = await az(ck1); assert.equal(pg.headers.get("set-cookie").split(";")[0], ck1, "same browser reuses the agent");
sql.exec("CREATE TABLE IF NOT EXISTS site_config (k TEXT PRIMARY KEY, v TEXT)");
sql.prepare("INSERT INTO site_config (k,v) VALUES (?,?)").run("oa_alias:" + a1, "hubert");
pg = await az(ck1); assert.equal(pg.headers.get("set-cookie").split(";")[0].slice(5).split(".")[0], "hubert", "retired agent alias goes to the real agent");
const nAg = sql.prepare("SELECT COUNT(*) n FROM ac_agents").get().n;
pg = await az(cookie); assert.equal(pg.headers.get("set-cookie").split(";")[0].slice(5).split(".")[0], "hubert", "signed-in account reuses its agent");
assert.equal(sql.prepare("SELECT COUNT(*) n FROM ac_agents").get().n, nAg, "no new agents for existing accounts");
pg = await az("wzoa=hubert.00000000000000000000000000000000", "&auto=1"); assert.notEqual(pg.headers.get("set-cookie").split(";")[0].slice(5).split(".")[0], "hubert", "forged cookie ignored");
assert.equal((await call("/api/chat/oauth/agents")).s, 401);
const ag = await (await worker.fetch(new Request("https://wezzet.com/api/chat/oauth/agents", { headers: { cookie } }), env, ctx)).json();
assert.deepEqual(ag.agents, ["hubert"]);
const pk = async (b) => worker.fetch(new Request("https://wezzet.com/api/chat/oauth/pick", { method: "POST", headers: { cookie, origin: "https://wezzet.com", "content-type": "application/json" }, body: JSON.stringify({ client_id: reg.client_id, redirect_uri: "http://localhost:4567/callback", response_type: "code", code_challenge: "abc", code_challenge_method: "S256", state: "st", ...b }) }), env, ctx);
assert.equal((await pk({ agent: "someoneelse" })).status, 403);
const pj = await (await pk({ agent: "hubert" })).json();
assert.match(pj.redirect, /^http:\/\/localhost:4567\/callback\?code=wzk_[0-9a-f]+&state=st$/);
const nj = await (await pk({ new: 1 })).json();
assert.ok(nj.agent && nj.agent !== "hubert");
assert.equal(sql.prepare("SELECT uid FROM wz_links WHERE agent=?").get(nj.agent).uid, uid);
await Promise.all(jobs);
console.log("mcp-site: all passed");
