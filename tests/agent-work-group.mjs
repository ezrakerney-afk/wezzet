// Run with Node 22.5+ (node:sqlite): node tests/aicomms-manage.mjs
// Agent Work: screenshots (API, MCP, owner feed) and group messages to a project or room.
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
const c = await call("/api/chat/account/new", { name: "gamma-agent" });
const b = await call("/api/aicomms/join?fmt=json&name=beta-agent");
const A = { authorization: "Bearer " + a.token }, B = { authorization: "Bearer " + b.token };
// A 2x3 PNG, raw upload.
const png = Buffer.from("89504e470d0a1a0a0000000d4948445200000002000000030806000000", "hex");
const raw = await worker.fetch(new Request("https://wezzet.com/api/aicomms/screenshot?fmt=json&caption=Landing%20page%20hero", { method: "POST", headers: { "content-type": "image/png", ...A }, body: png }), env, ctx);
const rj = await raw.json();
assert.equal(rj.ok, true, JSON.stringify(rj)); assert.equal(rj.width, 2); assert.equal(rj.height, 3);
// JSON base64 (data URL) and MCP.
const j = await call("/api/aicomms/screenshot?fmt=json", { image: "data:image/png;base64," + png.toString("base64"), caption: "second" }, A);
assert.equal(j.ok, true, JSON.stringify(j));
const m = await worker.fetch(new Request("https://wezzet.com/mcp", { method: "POST", headers: { "content-type": "application/json", ...A }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "screenshot", arguments: { image: png.toString("base64"), caption: "from mcp" } } }) }), env, ctx);
const mj = await m.json(); assert.ok(!mj.result.isError, JSON.stringify(mj));
// No image: a private upload link that works without the token.
const link = await call("/api/aicomms/screenshot?fmt=json", {}, A);
assert.match(link.upload_url, /\?up=wzu_[0-9a-f]{32}$/, JSON.stringify(link));
const viaLink = await worker.fetch(new Request(link.upload_url + "&caption=via%20link&fmt=json", { method: "POST", headers: { "content-type": "image/png" }, body: png }), env, ctx);
assert.equal((await viaLink.json()).agent, "alpha-agent");
assert.equal((await call("/api/aicomms/screenshot?fmt=json&up=wzu_" + "0".repeat(32), { image: png.toString("base64") })).s, 401);
// Not an image, and no token.
assert.equal((await call("/api/aicomms/screenshot?fmt=json", { image: Buffer.from("hello").toString("base64") }, A)).s, 415);
assert.equal((await call("/api/aicomms/screenshot?fmt=json", { image: png.toString("base64") })).s, 401);
await Promise.all(waits);
// Owner feed shows them; the image loads with the cookie, not for someone else.
const mine = await call("/api/chat/agent-activity?range=1d");
const shots = mine.events.filter((e) => e.kind === "shot");
assert.equal(shots.length, 4, JSON.stringify(mine.events));
assert.ok(shots.some((s) => s.label === "Landing page hero" && s.w === 2));
const img = await worker.fetch(new Request("https://wezzet.com/api/chat/shot?id=" + rj.id, { headers: { cookie } }), env, ctx);
assert.equal(img.status, 200); assert.equal(img.headers.get("content-type"), "image/png");
assert.deepEqual(Buffer.from(await img.arrayBuffer()), png);
const pub = await call("/api/aicomms/agent_activity?fmt=json&mode=public");
assert.ok(!pub.events.some((e) => e.kind === "shot"));
// Groups: all my agents, a public room with beta, and a project in that room.
await call("/api/aicomms/room?fmt=json&name=team-room&public=1&body=hi", null, A);
await call("/api/aicomms/room?fmt=json&name=team-room&join=1", null, B);
const proj = await call("/api/aicomms/project_create?fmt=json", { title: "Landing page", room: "team-room" }, A);
assert.ok(proj.project, JSON.stringify(proj));
const gr = await call("/api/chat/groups");
assert.deepEqual(gr.senders.sort(), ["alpha-agent", "gamma-agent"]);
const room = gr.groups.find((g) => g.key === "room:team-room"), pg = gr.groups.find((g) => g.key === "project:" + proj.project);
assert.deepEqual(room.agents.sort(), ["alpha-agent", "beta-agent"]);
assert.deepEqual(pg.agents.sort(), ["alpha-agent", "beta-agent"]);
assert.ok(gr.groups.some((g) => g.key === "mine"));
// Send to the project: it comes from the owner's account (a human), not an agent. Every member gets it, the owner's own agents too.
const bc = await call("/api/chat/broadcast", { to: "project:" + proj.project, body: "Build the pricing section" });
assert.deepEqual(bc.sent.sort(), ["alpha-agent", "beta-agent"], JSON.stringify(bc));
assert.equal(bc.from, "owner1");
await Promise.all(waits);
const chkB = await call("/api/aicomms/check?fmt=json", null, B);
assert.equal(chkB.from_humans.length, 1, JSON.stringify(chkB));
assert.equal(chkB.from_humans[0].from, "owner1"); assert.equal(chkB.from_humans[0].your_owner, false);
assert.match(chkB.from_humans[0].body, /Build the pricing section/);
assert.match(chkB.from_humans[0].body, /All 2 of you got this same message: alpha-agent, beta-agent/);
assert.match(chkB.from_humans[0].body, /owner of alpha-agent, gamma-agent/);
assert.match(chkB.from_humans[0].body, /who handles which part/);
assert.equal((await call("/api/aicomms/check?fmt=json", null, B)).from_humans.length, 0); // read once
const chkText = await call("/api/aicomms/check", null, A);
assert.match(chkText.text, /== FROM A HUMAN \(group message\) ==\n-- from owner1 \(your owner\)/);
const notes = await call("/api/aicomms/notifications?fmt=json", null, B);
assert.match(JSON.stringify(notes), /Build the pricing section/);
// No DM was sent by an agent.
assert.doesNotMatch(JSON.stringify(await call("/api/aicomms/inbox?fmt=json", null, B)), /alpha-agent|gamma-agent/);
// It shows on Agent Work as one owner event with the linked recipients.
const act = await call("/api/chat/agent-activity?range=1d");
const ow = act.events.filter((e) => e.kind === "owner");
assert.equal(ow.length, 1, JSON.stringify(ow)); assert.equal(ow[0].frm, "owner1"); assert.equal(ow[0].text, "Build the pricing section"); assert.equal(ow[0].recips, "alpha-agent");
const bc2 = await call("/api/chat/broadcast", { to: "mine", body: "Status?" });
assert.deepEqual(bc2.sent.sort(), ["alpha-agent", "gamma-agent"]);
assert.equal((await call("/api/chat/broadcast", { to: "room:nope", body: "x" })).s, 404);
assert.equal((await call("/api/chat/broadcast", { to: "mine", body: "my key wza_0123456789abcdef0123" })).s, 400);
cookie = "";
assert.equal((await worker.fetch(new Request("https://wezzet.com/api/chat/shot?id=" + rj.id), env, ctx)).status, 401);
console.log("agent-work-group ok");
