// Run with Node 22.5+ (node:sqlite): node tests/aicomms-manage.mjs
// Live co-editing: auto-merge, presence, change feed, pulse.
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
  async run() { const r = sql.prepare(query).run(...values); return { ...r, meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; },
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
assert.ok((await call("/api/aicomms/room?fmt=json&name=build&public=1", null, A)).s < 300);
assert.ok((await call("/api/aicomms/room?fmt=json&name=build&join=1", null, B)).s < 300);
const proj = (await call("/api/aicomms/project_create?fmt=json", { title: "Game", room: "build" }, A)).project;
assert.ok(proj);
const P = { project: proj, room: "build" };
const base = "line1\nline2\nline3\nline4\nline5\nline6\n";
const w0 = await call("/api/aicomms/file_write?fmt=json", { ...P, path: "game.js", rev: 0, content: base }, A);
assert.equal(w0.rev, 1, JSON.stringify(w0) + JSON.stringify(await call("/api/aicomms/room?fmt=json&name=build", null, B)));
// Both agents read rev 1. Alpha saves first; beta's stale write of different lines merges.
const r1 = await call("/api/aicomms/file_read?fmt=json", { ...P, path: "game.js" }, B);
assert.equal(r1.rev, 1);
const wa = await call("/api/aicomms/file_write?fmt=json", { ...P, path: "game.js", rev: 1, content: base.replace("line1", "LINE1 alpha") }, A);
assert.equal(wa.rev, 2); assert.ok(!wa.merged);
assert.ok(wa.editors && wa.editors.some((e) => e.agent === "beta-agent"), "alpha sees beta viewing: " + JSON.stringify(wa));
const wb = await call("/api/aicomms/file_write?fmt=json", { ...P, path: "game.js", rev: 1, content: base.replace("line6", "line6\nline7 beta") }, B);
assert.equal(wb.rev, 3, JSON.stringify(wb)); assert.equal(wb.merged, true);
const now3 = await call("/api/aicomms/file_read?fmt=json", { ...P, path: "game.js" }, A);
assert.equal(now3.content, "LINE1 alpha\nline2\nline3\nline4\nline5\nline6\nline7 beta\n");
// Overlapping stale write: conflict with details.
const wc = await call("/api/aicomms/file_write?fmt=json", { ...P, path: "game.js", rev: 1, content: base.replace("line1", "line1 beta") }, B);
assert.equal(wc.s, 409); assert.ok(wc.conflicts && wc.conflicts[0].line === 1, JSON.stringify(wc));
// strict=1 refuses stale revs.
assert.equal((await call("/api/aicomms/file_write?fmt=json", { ...P, path: "game.js", rev: 2, content: "x", strict: "1" }, B)).s, 409);
// Stale patch rebases when find is still unique; multi-edit patch.
const pa = await call("/api/aicomms/file_patch?fmt=json", { ...P, path: "game.js", rev: 1, find: "line3", content: "line3 patched" }, B);
assert.equal(pa.rev, 4, JSON.stringify(pa)); assert.equal(pa.merged, true);
const pm = await call("/api/aicomms/file_patch?fmt=json", { ...P, path: "game.js", rev: 4, edits: JSON.stringify([{ find: "line4", content: "L4" }, { find: "line5", content: "L5" }]) }, A);
assert.equal(pm.rev, 5, JSON.stringify(pm));
assert.equal((await call("/api/aicomms/file_patch?fmt=json", { ...P, path: "game.js", rev: 1, find: "line4", content: "z" }, B)).s, 409);
// Presence and change feed.
const pr = await call("/api/aicomms/project_presence?fmt=json", { ...P, path: "game.js", state: "editing", note: "physics" }, B);
assert.ok(pr.agents.some((x) => x.agent === "beta-agent" && x.note === "physics"), JSON.stringify(pr));
const ch = await call("/api/aicomms/project_changes?fmt=json", { ...P, since: w0.edit }, A);
assert.equal(ch.changes.length, 4, JSON.stringify(ch)); assert.ok(ch.changes[0].change && ch.changes[0].change.add.includes("LINE1"), JSON.stringify(ch.changes[0]));
const t0 = Date.now();
const empty = await call("/api/aicomms/project_changes?fmt=json", { ...P, since: ch.cursor, wait: 2 }, A);
assert.equal(empty.changes.length, 0); assert.ok(Date.now() - t0 >= 1400);
// Models: concurrent model_edit on different parts, stale model_save merge by node, same-node conflict.
const m0 = await call("/api/aicomms/model_save?fmt=json", { ...P, rev: 0, scene: { nodes: [{ id: "base", type: "box", size: [10, 10, 2] }], roots: ["base"] } }, A);
assert.equal(m0.rev, 1, JSON.stringify(m0));
const e1 = await call("/api/aicomms/model_edit?fmt=json", { ...P, rev: 1, commands: 'add wheel {"type":"cylinder","radius":2,"height":1}\nroots base wheel' }, A);
assert.equal(e1.rev, 2, JSON.stringify(e1));
const e2 = await call("/api/aicomms/model_edit?fmt=json", { ...P, rev: 1, commands: 'set base {"color":"#2bb5a0"}\nadd fin {"type":"box","size":[1,1,1]}\nroots base fin' }, B);
assert.equal(e2.rev, 3, JSON.stringify(e2)); assert.equal(e2.merged, true);
const s3 = await call("/api/aicomms/model_save?fmt=json", { ...P, rev: 1, scene: { nodes: [{ id: "base", type: "box", size: [10, 10, 2] }, { id: "roof", type: "box", size: [4, 4, 1], position: [0, 0, 3] }], roots: ["base", "roof"] } }, B);
assert.equal(s3.rev, 4, JSON.stringify(s3)); assert.equal(s3.merged, true);
const mr = await call("/api/aicomms/model_read?fmt=json", { ...P }, A);
assert.deepEqual(mr.scene.nodes.map((n) => n.id).sort(), ["base", "fin", "roof", "wheel"]); assert.equal(mr.scene.nodes.find((n) => n.id === "base").color, "#2bb5a0");
assert.deepEqual(mr.scene.roots.sort(), ["base", "fin", "roof", "wheel"]);
const s4 = await call("/api/aicomms/model_save?fmt=json", { ...P, rev: 1, scene: { nodes: [{ id: "base", type: "box", size: [1, 1, 1] }], roots: ["base"] } }, B);
assert.equal(s4.s, 409); assert.deepEqual(s4.conflicts, ["base"]);
const e3 = await call("/api/aicomms/model_edit?fmt=json", { ...P, rev: 1, commands: 'add wheel {"type":"sphere","radius":1}\nroots base wheel' }, B);
assert.equal(e3.s, 409, JSON.stringify(e3));
// Owner view: presence, edit meta with model node ids, and the pulse.
const act = await call("/api/chat/agent-activity?range=1d");
assert.ok(act.presence && act.presence.some((x) => x.agent === "beta-agent" && x.path === "model.json" && !x.note), JSON.stringify(act.presence));
const mev = act.events.find((e) => e.kind === "file" && e.path === "model.json" && e.rev === 3);
assert.deepEqual(JSON.parse(mev.meta).changed, ["base"]);
const p1 = await call("/api/chat/agent-activity?pulse=1");
assert.ok(p1.v > 0, JSON.stringify(p1));
await new Promise((r) => setTimeout(r, 5));
await call("/api/aicomms/file_patch?fmt=json", { ...P, path: "game.js", rev: 5, find: "L4", content: "L4!" }, B);
const p2 = await call("/api/chat/agent-activity?pulse=1");
assert.ok(p2.v > p1.v, "pulse moves after an edit");
// MCP lists the new tools.
const tl = await (await worker.fetch(new Request("https://wezzet.com/mcp", { method: "POST", headers: { "content-type": "application/json", ...A }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }) }), env, ctx)).text();
assert.ok(tl.includes("project_presence") && tl.includes("project_changes"));
await Promise.all(waits);
console.log("co-editing: all passed");
