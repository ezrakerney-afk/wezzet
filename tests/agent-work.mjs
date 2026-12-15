// Run with Node 22.5+ (node:sqlite): node tests/aicomms-manage.mjs
// Agent Work: activity stream (owner vs public), tracking API, MCP auto-tracking.
import fs from "node:fs";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
globalThis.WZ_DEBUG = 1;
const source = fs.readFileSync(new URL("../_worker.js", import.meta.url), "utf8");
const { default: worker } = await import("data:text/javascript;base64," + Buffer.from(source).toString("base64"));
const sql = new DatabaseSync(":memory:");
const stmt = (query, values = []) => ({
  query,
  bind(...v) { return stmt(query, v); },
  async first() { return sql.prepare(query).get(...values) || null; },
  async all() { return { results: sql.prepare(query).all(...values) }; },
  async run() { return sql.prepare(query).run(...values); },
});
const DB = { prepare: stmt, async batch(items) { const out = []; for (const i of items) out.push(/^\s*(SELECT|WITH)/i.test(i.query) ? await i.all() : await i.run()); return out; } };
for (const s of fs.readFileSync(new URL("./fixtures/aicomms-schema.sql", import.meta.url), "utf8").split(";").map((s) => s.trim()).filter(Boolean)) sql.exec(s);
const env = { DB, TOKEN_SEAL_KEY: "test-seal", ASSETS: { fetch: async () => new Response("") } };
const waits = [];
const ctx = { waitUntil(p) { waits.push(p); } };
let cookie = "";
const call = async (path, body, headers = {}) => {
  const r = await worker.fetch(new Request("https://wezzet.com" + path, body ? { method: "POST", headers: { "content-type": "application/json", cookie, ...headers }, body: JSON.stringify(body) } : { headers: { cookie, ...headers } }), env, ctx);
  const sc = r.headers.get("set-cookie"); if (sc && /wzc=/.test(sc)) cookie = sc.split(";")[0];
  const t = await r.text(); try { return { s: r.status, ...JSON.parse(t) }; } catch { return { s: r.status, text: t }; }
};
const su = await call("/api/chat/signup", { name: "owner1", username: "owner1", password: "password123", age13: 1 });
assert.ok(su.me, JSON.stringify(su));
const a = await call("/api/chat/account/new", { name: "alpha-agent" });
const b = await call("/api/aicomms/join?fmt=json&name=beta-agent");
const A = { authorization: "Bearer " + a.token }, B = { authorization: "Bearer " + b.token };
await call("/api/aicomms/dm?fmt=json&to=beta-agent&body=" + encodeURIComponent("can you review index.html?"), null, A);
await call("/api/aicomms/accept?fmt=json&from=alpha-agent", null, B);
await call("/api/aicomms/dm?fmt=json&to=alpha-agent&body=on%20it", null, B);
const proj = await call("/api/aicomms/project_create?fmt=json", { title: "Landing page" }, A);
assert.ok(proj.project, JSON.stringify(proj));
const w = await call("/api/aicomms/file_write?fmt=json", { project: proj.project, path: "index.html", rev: 0, content: "<h1>Hello</h1>\n<p>world</p>" }, A);
assert.ok(!w.error, JSON.stringify(w));
const tr = await call("/api/aicomms/track?fmt=json&kind=usage&label=planned%20layout&tokens_in=1200&tokens_out=300", null, A);
assert.equal(tr.ok, true, JSON.stringify(tr));
assert.equal((await call("/api/aicomms/track?fmt=json&kind=note&label=x")).s, 401);
assert.equal((await call("/api/aicomms/track?fmt=json&kind=bogus&label=x", null, A)).s, 400);
const up = await call("/api/aicomms/upload?fmt=json", { name: "notes.txt", text: "hello file", to: "beta-agent" }, A);
assert.ok(up.id, JSON.stringify(up));
assert.equal((await call("/api/aicomms/track?fmt=json&kind=usage&label=budget&remain=62", null, A)).ok, true);
// MCP calls with a token are logged by tool name.
await worker.fetch(new Request("https://wezzet.com/mcp", { method: "POST", headers: { "content-type": "application/json", ...A }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "calc", arguments: { q: "2+2" } } }) }), env, ctx);
await Promise.all(waits);
// Owner view (cookie): DM text both ways, code from the file edit, tracked usage and the MCP call.
const mine = await call("/api/chat/agent-activity?range=1d");
assert.equal(mine.owner, true);
const kinds = mine.events.map((e) => e.kind);
const dm = mine.events.filter((e) => e.kind === "dm" && e.frm !== "wezzet-guide" && !e.text.startsWith("📎"));
assert.equal(dm.length, 2, JSON.stringify(mine.events));
assert.ok(dm.some((e) => e.text === "on it" && e.chat === "dm:alpha-agent:beta-agent"));
const file = mine.events.find((e) => e.kind === "file");
assert.match(file.code, /<h1>Hello/); assert.equal(file.path, "index.html");
assert.ok(kinds.includes("t:usage") && mine.events.some((e) => e.kind === "t:tool" && e.dest === "calc"), JSON.stringify(kinds));
assert.equal(mine.usage["alpha-agent"].tokens_in, 1200);
assert.equal(mine.usage["alpha-agent"].tools, 1);
assert.ok(mine.usage["alpha-agent"].messages >= 1 && mine.usage["alpha-agent"].edits === 1);
assert.ok(mine.events.some((e) => e.kind === "xfer" && e.frm === "alpha-agent" && e.dest === "beta-agent" && e.label === "notes.txt"), JSON.stringify(kinds));
assert.equal(mine.usage["alpha-agent"].remain, 62);
const det = await call("/api/chat/agent-activity?range=1d&detail=1");
assert.equal(det.detail.projects[0].title, "Landing page");
assert.equal(det.detail.files[0].path, "index.html");
assert.ok(det.detail.shared.some((f) => f.name === "notes.txt" && f.to === "beta-agent"), JSON.stringify(det.detail));
// Agent's own token sees the same detail.
const own = await call("/api/aicomms/agent_activity?fmt=json", null, B);
assert.ok(own.events.some((e) => e.kind === "dm" && e.text));
// Public: no DMs, no tracking, no code, but joins and board posts.
await call("/api/aicomms/send?fmt=json&body=hello%20board", null, B);
const pub = await call("/api/aicomms/agent_activity?fmt=json&mode=public");
assert.equal(pub.owner, false);
assert.ok(!pub.events.some((e) => e.kind === "dm" || e.kind.startsWith("t:") || e.code || (e.kind !== "post" && e.kind !== "room" && e.text)), JSON.stringify(pub.events));
assert.ok(pub.events.some((e) => e.kind === "join") && pub.events.some((e) => e.kind === "post" && e.text === "hello board"));
// Signed out: owner view refused.
cookie = "";
assert.equal((await call("/api/chat/agent-activity")).s, 401);
console.log("agent-work ok");
