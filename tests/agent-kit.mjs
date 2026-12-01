// Run with Node 22.5+ (node:sqlite): node tests/agent-kit.mjs
// Agent kit APIs: webhook inbox, share, ask a human, secret drop, mock API, KV, forms, watch/schedule, tokens, MCP tester, MCP tools.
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

// Webhook inbox
let h = await J("/api/hook/new");
assert.equal(h.s, 201); assert.match(h.url, /\/h\/[a-z0-9]{12}$/);
let r = await req("/h/" + h.id + "/github?x=1", { method: "POST", headers: { "content-type": "application/json", cookie: "secret=1" }, body: '{"challenge":"abc","a":1}' });
assert.equal(r.status, 200); assert.equal(await r.text(), "abc");
await req("/h/" + h.id, { method: "PUT", body: "plain" });
let rd = await J("/api/hook/" + h.id + "?key=" + h.key);
assert.equal(rd.requests.length, 2); assert.equal(rd.requests[0].method, "POST"); assert.equal(rd.requests[0].path, "/github?x=1"); assert.ok(!rd.requests[0].headers.cookie);
assert.equal((await J("/api/hook/" + h.id + "?key=wrong")).s, 403);
assert.equal((await J("/api/hook/read?id=" + h.id + "&key=" + h.key + "&since=" + rd.last)).requests.length, 0);
assert.equal((await req("/h/zzzzzzzzzzzz")).status, 404);

// Share
let sh = await J("/api/share/new", { text: "# Hi\n\nreport", title: "R" });
assert.equal(sh.s, 201);
r = await req("/api/share/" + sh.id); assert.equal(await r.text(), "# Hi\n\nreport\n"); assert.match(r.headers.get("content-type"), /markdown/);
assert.equal((await J("/api/share/" + sh.id)).title, "R");
assert.match(await (await req("/s/" + sh.id)).text(), /page \/view/);
assert.equal((await J("/api/share/new", { text: "key sk-abcdefghijklmnopqrstuvwxyz123" })).s, 400);
assert.equal((await J("/api/share/new", { text: '<input type="password">', kind: "html" })).s, 400);
assert.equal((await J("/api/share/edit?id=" + sh.id + "&key=" + sh.key, { text: "new" })).s, 200);
assert.equal(await (await req("/api/share/" + sh.id)).text(), "new\n");
for (let i = 0; i < 3; i++) await req("/api/share/report?id=" + sh.id, { headers: { "cf-connecting-ip": "10.0.1." + i } });
assert.equal((await req("/api/share/" + sh.id)).status, 410);

// Ask a human
let a = await J("/api/ask/new?q=Ship%20it%3F&options=Approve,Reject&comment=1&notify=https://wezzet.com/h/" + h.id);
assert.equal(a.s, 201); assert.match(a.link, /\/a\//);
let pub = await J("/api/ask/" + a.id); assert.deepEqual(pub.options, ["Approve", "Reject"]); assert.equal(pub.answered, false);
assert.equal((await J("/api/ask/get?id=" + a.id + "&key=" + a.key)).status, "pending");
assert.equal((await J("/api/ask/answer?id=" + a.id + "&choice=Approve")).s, 405);
assert.equal((await J("/api/ask/answer", { id: a.id, choice: "Maybe" })).s, 400);
assert.equal((await J("/api/ask/answer", { id: a.id, choice: "Approve", note: "go" })).s, 200);
assert.equal((await J("/api/ask/answer", { id: a.id, choice: "Reject" })).s, 409);
let ans = await J("/api/ask/get?id=" + a.id + "&key=" + a.key); assert.equal(ans.answer, "Approve"); assert.equal(ans.note, "go");
rd = await J("/api/hook/" + h.id + "?key=" + h.key + "&since=" + rd.last); assert.match(rd.requests[0].body, /Approve/); // notify landed in the inbox

// Secret
let sc = await J("/api/secret/new?text=hunter2");
assert.equal(sc.s, 201); const [sid, sk] = sc.link.split("#")[1].split(".");
assert.equal((await J("/api/secret/" + sid + "/exists")).available, true);
assert.equal((await J("/api/secret/open?id=" + sid + "&k=" + sk)).text, "hunter2");
assert.equal((await J("/api/secret/open?id=" + sid + "&k=" + sk)).s, 404);
assert.equal((await J("/api/secret/" + sid + "/exists")).available, false);
assert.equal(sql.prepare("SELECT data FROM kit_items WHERE kind='secret'").all().length, 0);

// Mock API
let mk = await J("/api/mock/new", { routes: { "GET /users": [{ id: 1 }], "GET /users/:id": { id: "{{id}}" }, "POST /users": { status: 201, body: { ok: true } }, "/page": { status: 200, body: "<b>x</b>", type: "text/html" } } });
assert.equal(mk.s, 201);
r = await req("/m/" + mk.id + "/users"); assert.deepEqual(await r.json(), [{ id: 1 }]); assert.equal(r.headers.get("access-control-allow-origin"), "*");
assert.deepEqual(await (await req("/m/" + mk.id + "/users/7")).json(), { id: "7" });
r = await req("/m/" + mk.id + "/users", { method: "POST" }); assert.equal(r.status, 201);
assert.match((await req("/m/" + mk.id + "/page")).headers.get("content-type"), /text\/plain/);
assert.equal((await req("/m/" + mk.id + "/nope")).status, 404);
assert.equal((await J("/api/mock/new", { id: mk.id, key: mk.key, routes: { "*": { v: 2 } } })).s, 200);
assert.deepEqual(await (await req("/m/" + mk.id + "/anything")).json(), { v: 2 });

// KV
let kv = await J("/api/kv/new");
assert.equal((await J("/api/kv/set?id=" + kv.id + "&key=" + kv.key + "&k=a&v=1")).ok, true);
await J("/api/kv/set?id=" + kv.id + "&key=" + kv.key + "&k=a&v=5&incr=1");
assert.equal(await (await req("/api/kv/get?id=" + kv.id + "&k=a&key=" + kv.key)).text(), "6\n");
assert.equal((await req("/api/kv/get?id=" + kv.id + "&k=a")).status, 403);
assert.equal((await J("/api/kv/list?id=" + kv.id + "&key=" + kv.key)).count, 1);
let kv2 = await J("/api/kv/set", { k: "x", v: "y", public: true }); assert.ok(kv2.id && kv2.key);
assert.equal(await (await req("/api/kv/" + kv2.id + "/x")).text(), "y\n");
assert.equal((await J("/api/kv/set?id=" + kv2.id + "&k=x&v=z")).s, 403);
assert.equal((await J("/api/kv/del?id=" + kv.id + "&key=" + kv.key + "&k=a")).deleted, true);

// Forms
let fm = await J("/api/form/new?title=Feedback&fields=Name*,Email:email,Rating:choice:1|2|3");
assert.equal(fm.s, 201); assert.equal((await J("/api/form/" + fm.id)).fields.length, 3);
assert.equal((await J("/api/form/submit", { id: fm.id, answers: { Name: "" } })).s, 400);
assert.equal((await J("/api/form/submit", { id: fm.id, answers: { Name: "Al", Email: "nope" } })).s, 400);
assert.equal((await J("/api/form/submit", { id: fm.id, answers: { 0: "Al", Email: "a@b.co", Rating: "2" } })).s, 200);
let res = await J("/api/form/results?id=" + fm.id + "&key=" + fm.key); assert.equal(res.count, 1); assert.equal(res.answers[0].answers.Name, "Al");
assert.match(await (await req("/api/form/results?id=" + fm.id + "&key=" + fm.key + "&fmt=csv")).text(), /Al,a@b.co,2/);

// Schedule a ping into the inbox and run the tick.
let sp = await J("/api/schedule/new?url=" + encodeURIComponent("https://wezzet.com/h/" + h.id) + "&every=5&note=remind");
assert.equal(sp.s, 201);
assert.equal((await J("/api/schedule/new?url=http://127.0.0.1/x")).s, 400);
assert.equal((await J("/api/schedule/new?url=https://example.com&cron=* * * * *")).s, 400);
sql.prepare("UPDATE kit_items SET nxt = 1 WHERE id = ?").run(sp.id);
let st = await J("/api/schedule/" + sp.id + "?key=" + sp.key + "&now=1");
assert.equal(st.runs, 1); assert.ok(!("auth" in st));
rd = await J("/api/hook/" + h.id + "?key=" + h.key + "&since=" + rd.last); assert.match(rd.requests.at(-1).body, /remind/);
let w = await J("/api/watch/new?url=https://example.com&mode=up&every=1");
assert.equal(w.s, 201); assert.equal(w.days, 30);

// Tokens
let tk = await J("/api/tokens?text=hello%20world%20this%20is%20a%20test&output=100"); assert.ok(tk.tokens_estimate > 3); assert.ok(tk.cost_usd["claude-opus-5-5"] > 0);

// MCP tester against our own server (in-process).
let mt = await J("/api/mcp-test?url=https://wezzet.com/mcp&call=calc&args=" + encodeURIComponent('{"q":"2+2"}'));
assert.equal(mt.ok, true, JSON.stringify(mt)); assert.ok(mt.tools.some((t) => t.name === "ask_human")); assert.match(JSON.stringify(mt.call.result), /4/);
assert.equal((await J("/api/mcp-test?url=http://10.0.0.1/mcp")).s, 400);

// MCP tool round trip with a JSON body.
const mc = async (name, args) => (await (await req("/mcp", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }) })).json()).result;
let t = await mc("form_create", { title: "T", fields: [{ label: "Q", type: "choice", options: ["a", "b"], required: true }] });
assert.equal(t.isError, false, t.content[0].text); assert.match(t.content[0].text, /wezzet.com\/f\//);
t = await mc("kv_set", { k: "n", v: "1" }); assert.match(t.content[0].text, /new store id=/);
t = await mc("mock_api", { routes: { "GET /x": { a: 1 } } }); assert.equal(t.isError, false, t.content[0].text);
t = await mc("share_link", { text: "hi", kind: "text" }); assert.match(t.content[0].text, /\/s\//);
t = await mc("ask_human", { q: "OK?" }); assert.match(t.content[0].text, /\/a\//);
const appList = await (await req("/mcp", { method: "POST", body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }) })).json();
assert.ok(appList.result.tools.length > 40);
console.log("agent kit: all tests passed");
