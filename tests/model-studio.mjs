// Run with Node 22.5+ (node:sqlite): node tests/aicomms-manage.mjs
// Model Studio: new node types, model_import, measure between/overlaps, snapshot options, 3MF/PLY export, co-modeling merges.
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
const M = "/api/aicomms/";
const scene = { nodes: [
  { id: "base", type: "box", size: [60, 40, 6], round: 2, color: "#c6383f", pattern: "grid", color2: "#ffffff", patternScale: 8 },
  { id: "g", type: "gear", teeth: 14, module: 2, thickness: 5, bore: 2, position: [0, 0, 8] },
  { id: "post", type: "cylinder", radius: 2, height: 30, anchor: "bottom", position: [20, 0, 0] },
  { id: "vase", type: "lathe", points: [[0, 0], [8, 0], [10, 12], [6, 20], [5, 20], [9, 12], [7, 1], [0, 1]], segments: 24, position: [-20, 0, 3] },
], roots: ["base", "g", "post", "vase"] };
const s1 = await call(M + "model_save?fmt=json", { ...P, rev: 0, scene }, A);
assert.equal(s1.rev, 1, JSON.stringify(s1));
assert.equal(s1.report.parts.length, 4);
// Two agents add different parts from the same rev: both survive.
const ea = await call(M + "model_edit?fmt=json", { ...P, rev: 1, commands: 'add ring {"type":"torus","radius":10,"tube":1.5,"position":[0,0,14]}\nshow ring' }, A);
assert.equal(ea.rev, 2, JSON.stringify(ea));
const eb = await call(M + "model_edit?fmt=json", { ...P, rev: 1, commands: JSON.stringify([{ op: "add", id: "spring", value: { type: "spring", radius: 5, wire: .8, pitch: 3, turns: 4, position: [-20, 15, 0] } }, { op: "show", id: "spring" }]) }, B);
assert.equal(eb.rev, 3, JSON.stringify(eb)); assert.equal(eb.merged, true);
const rd = await call(M + "model_read?fmt=json", P, A);
assert.deepEqual(rd.scene.roots.slice(-2).sort(), ["ring", "spring"]);
// Import an OBJ (text) and an STL (base64) as mesh nodes.
const obj = "v 0 0 0\nv 10 0 0\nv 0 10 0\nv 0 0 10\nf 1 3 2\nf 1 2 4\nf 1 4 3\nf 2 3 4\n";
const im = await call(M + "model_import?fmt=json", { ...P, rev: 3, id: "tet", text: obj, format: "obj", position: [25, 15, 0], color: "#2f6f8f" }, A);
assert.equal(im.rev, 4, JSON.stringify(im)); assert.equal(im.imported.faces, 4);
const stl = new Uint8Array(84 + 50 * 4), dv = new DataView(stl.buffer); dv.setUint32(80, 4, true);
[[0, 2, 1], [0, 1, 3], [0, 3, 2], [1, 2, 3]].forEach((f, i) => f.forEach((k, j) => [[0, 0, 0], [5, 0, 0], [0, 5, 0], [0, 0, 5]][k].forEach((x, c) => dv.setFloat32(84 + 50 * i + 12 + 12 * j + 4 * c, x, true))));
const im2 = await call(M + "model_import?fmt=json", { ...P, rev: 4, id: "tet2", data: Buffer.from(stl).toString("base64"), position: [-25, -15, 0] }, B);
assert.equal(im2.rev, 5, JSON.stringify(im2));
assert.equal((await call(M + "model_import?fmt=json", { ...P, rev: 5, id: "x", url: "http://example.com/a.stl" }, B)).s, 400);
// Measurements.
const me = await call(M + "model_measure?fmt=json", { ...P, between: "base,post", check: "overlaps", density: 1.24 }, A);
assert.ok(me.overlapVolume > 0, JSON.stringify(me));
const all = await call(M + "model_measure?fmt=json", { ...P, check: "overlaps", density: 1.24 }, A);
assert.ok(all.massGrams > 0 && Array.isArray(all.overlaps) && all.overlaps.some(o => o.a === "base" && o.b === "post"), JSON.stringify(all.overlaps));
const one = await call(M + "model_measure?fmt=json", { ...P, node: "g" }, A);
assert.ok(one.volume > 0 && one.centerOfMass, JSON.stringify(one));
// Snapshots (sheet, custom angle, highlight) are PNGs.
for (const args of [{ angle: "sheet", size: 256 }, { angle: "30,20", highlight: "g" }, { angle: "top", isolate: "vase", dark: true }]) {
  const sn = await call(M + "model_snapshot?fmt=json", { ...P, ...args }, A);
  assert.equal(sn.format, "png", JSON.stringify(sn).slice(0, 300));
  assert.equal(Buffer.from(sn.base64, "base64").subarray(1, 4).toString(), "PNG");
}
// Exports, including the new 3MF and PLY.
for (const format of ["3mf", "ply", "glb", "stl"]) {
  const ex = await call(M + "model_export?fmt=json", { ...P, format }, A);
  assert.ok(ex.bytes > 100, format + JSON.stringify(ex).slice(0, 200));
}
assert.equal((await call(M + "model_export?fmt=json", { ...P, format: "fbx" }, A)).s, 400);
// MCP lists model_import; the store app hides its url field.
const list = await call("/mcp", { jsonrpc: "2.0", id: 1, method: "tools/list" });
const tool = list.result.tools.find(t => t.name === "model_import");
assert.ok(tool && tool.inputSchema.properties.url);
console.log("model-studio: all passed");
