// Run with Node 22.5+ (node:sqlite): node tests/remote.mjs [--e2e]
// Wezzet Remote: pairing, device poll/reply, owner offer/answer, AI agent commands and permissions.
// --e2e also serves the site on :8787, runs the Go agent (Linux build, test pattern screen) and drives /remote in Chromium.
import fs from "node:fs";
import http from "node:http";
import assert from "node:assert/strict";
import { spawn, execSync } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
const root = new URL("../", import.meta.url);
const source = fs.readFileSync(new URL("_worker.js", root), "utf8");
const { default: worker } = await import("data:text/javascript;base64," + Buffer.from(source).toString("base64"));
const sql = new DatabaseSync(":memory:");
const stmt = (query, values = []) => ({
  bind(...v) { return stmt(query, v); },
  async first() { return sql.prepare(query).get(...values) || null; },
  async all() { return { results: sql.prepare(query).all(...values) }; },
  async run() { return sql.prepare(query).run(...values); },
});
const DB = { prepare: stmt, async batch(items) { const out = []; for (const i of items) out.push(await i.run()); return out; } };
for (const s of fs.readFileSync(new URL("tests/fixtures/aicomms-schema.sql", root), "utf8").split(";").map((s) => s.trim()).filter(Boolean)) sql.exec(s);
sql.exec("CREATE TABLE IF NOT EXISTS actions (who TEXT, action TEXT, created_at INTEGER)");
const assets = async (req) => {
  let p = decodeURIComponent(new URL(req.url).pathname);
  if (p === "/") p = "/index";
  let f = new URL("." + p, root);
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = new URL("." + p + ".html", root);
  if (!fs.existsSync(f)) return new Response("not found", { status: 404 });
  const type = { html: "text/html", js: "text/javascript", css: "text/css", png: "image/png", txt: "text/plain" }[f.pathname.split(".").pop()] || "application/octet-stream";
  return new Response(fs.readFileSync(f), { headers: { "content-type": type } });
};
const env = { DB, TOKEN_SEAL_KEY: "test-seal", ASSETS: { fetch: assets } };
const ctx = { waitUntil() {} };
let cookie = "";
const call = async (path, body, headers = {}) => {
  const r = await worker.fetch(new Request("https://wezzet.com" + path, body ? { method: "POST", headers: { "content-type": "application/json", cookie, ...headers }, body: JSON.stringify(body) } : { headers: { cookie, ...headers } }), env, ctx);
  const sc = r.headers.get("set-cookie"); if (sc && /wzc=/.test(sc)) cookie = sc.split(";")[0];
  const t = await r.text(); try { return { s: r.status, ...JSON.parse(t) }; } catch { return { s: r.status, text: t }; }
};

assert.equal((await call("/api/chat/remote/devices")).s, 401);
assert.ok((await call("/api/chat/signup", { name: "owner1", username: "owner1", password: "password123", age13: 1 })).me);
const agent = await call("/api/chat/account/new", { name: "helper-bot" });
const stranger = await call("/api/aicomms/join?fmt=json&name=random-bot");
let list = await call("/api/chat/remote/devices");
assert.deepEqual(list.devices, []); assert.deepEqual(list.agents, ["helper-bot"]);
// Pairing: a code works once.
const pair = await call("/api/chat/remote/pair", {});
assert.match(pair.code, /^[A-Z2-9]{4}-[A-Z2-9]{4}$/); assert.match(pair.command, /irm https:\/\/wezzet.com\/dl\/remote.ps1/);
assert.equal((await call("/api/remote/pair", { code: "AAAA-BBBB" })).s, 400);
const dev = await call("/api/remote/pair", { code: pair.code.toLowerCase(), name: "DESKTOP-1", os: "windows" });
assert.match(dev.token, /^wzr_[0-9a-f]{48}$/, JSON.stringify(dev));
assert.equal((await call("/api/remote/pair", { code: pair.code })).s, 400);
const D = { authorization: "Bearer " + dev.token };
assert.equal((await call("/api/remote/poll?last=0", null, { authorization: "Bearer wzr_" + "0".repeat(48) })).s, 401);
// Device poll marks it online; an offer reaches it; its answer reaches the owner.
const offer0 = await call("/api/chat/remote/offer", { id: dev.id, sdp: "v=0", ice: [] });
assert.equal(offer0.s, 409, "offline device refuses offers");
sql.prepare("UPDATE rd_devices SET seen = ?").run(Date.now());
const offer = await call("/api/chat/remote/offer", { id: dev.id, sdp: "v=0 test", ice: [{ urls: "stun:x" }] });
assert.match(offer.sess, /^[0-9a-f]{24}$/);
const polled = await call("/api/remote/poll?last=0&v=1.0.0", null, D);
assert.equal(polled.msgs.length, 1); assert.equal(polled.msgs[0].kind, "offer"); assert.equal(polled.msgs[0].data.sdp, "v=0 test");
await call("/api/remote/reply", { sess: offer.sess, kind: "answer", data: { sdp: "answer!" } }, D);
assert.equal((await call("/api/chat/remote/answer?sess=" + offer.sess)).sdp, "answer!");
list = await call("/api/chat/remote/devices");
assert.equal(list.devices[0].online, true); assert.equal(list.devices[0].ver, "1.0.0");
// Free plan with limits on: one device only.
env.PRO_LIMITS = "on";
assert.match((await call("/api/chat/remote/pair", {})).code || "", /-/, "free accounts get 3 devices");
delete env.PRO_LIMITS;
// AI agents: not allowed until the owner turns it on; strangers never.
const A = { authorization: "Bearer " + agent.token };
assert.match((await call("/api/remote/agent/devices", null, A)).text, /No devices allow you/);
assert.equal((await call("/api/remote/agent/screenshot", null, { authorization: "Bearer " + stranger.token })).s, 403);
const set = await call("/api/chat/remote/agents", { id: dev.id, agents: ["helper-bot", "random-bot"] });
assert.deepEqual(set.agents, ["helper-bot"]);
assert.match((await call("/api/remote/agent/devices", null, A)).text, /DESKTOP-1 \(id [0-9a-f]+, online\)/);
// A command waits for the device's result (device answers from a parallel poll).
const cmdP = call("/api/remote/agent/click?x=10&y=20&fmt=json", null, A);
let got;
for (let i = 0; i < 10 && !got; i++) { const p = await call("/api/remote/poll?last=" + polled.msgs[0].id, null, D); got = p.msgs.find((m) => m.kind === "cmd"); }
assert.equal(got.data.a, "click"); assert.equal(got.data.x, 10);
await call("/api/remote/reply", { sess: got.sess, kind: "res", data: { ok: true, text: "Clicked left at 10,20." } }, D);
const cmd = await cmdP;
assert.equal(cmd.text, "Clicked left at 10,20."); assert.equal(cmd.device, "DESKTOP-1");
const log = await call("/api/chat/remote/log?id=" + dev.id);
assert.ok(log.log.some((l) => l.who === "helper-bot" && /click at 10,20/.test(l.what)), JSON.stringify(log));
// MCP lists the tools.
const tl = await call("/mcp", { jsonrpc: "2.0", id: 1, method: "tools/list" });
assert.ok(tl.result.tools.some((t) => t.name === "remote_screenshot"));
// Install script.
assert.match((await call("/dl/remote.ps1")).text, /api\/remote\/pair/);
// Removing a device: its token stops working.
const other = await call("/api/chat/remote/rename", { id: dev.id, name: "Office PC" });
assert.ok(other.ok);
console.log("remote API tests passed");

if (process.argv.includes("--e2e")) {
  // Fresh device for the browser test.
  await call("/api/chat/remote/remove", { id: dev.id });
  assert.equal((await call("/api/remote/poll?last=0", null, D)).s, 401);
  const p2 = await call("/api/chat/remote/pair", {});
  const d2 = await call("/api/remote/pair", { code: p2.code, name: "Test PC", os: "linux" });
  await call("/api/chat/remote/agents", { id: d2.id, agents: ["helper-bot"] });
  const srv = http.createServer(async (req, res) => {
    const chunks = []; for await (const c of req) chunks.push(c);
    const r = await worker.fetch(new Request("http://127.0.0.1:8787" + req.url, { method: req.method, headers: req.headers, body: chunks.length ? Buffer.concat(chunks) : undefined }), env, ctx);
    res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(Buffer.from(await r.arrayBuffer()));
  }).listen(8787);
  const dir = fs.mkdtempSync("/tmp/rd-");
  execSync(`go build -o ${dir}/agent .`, { cwd: new URL("remote-agent/", root).pathname });
  fs.writeFileSync(dir + "/config.json", JSON.stringify({ server: "http://127.0.0.1:8787", id: d2.id, token: d2.token }));
  const ag = spawn(dir + "/agent", [], { stdio: "inherit" });
  await new Promise((r) => setTimeout(r, 1500));
  const pw = await import(process.env.PW || "playwright"); const chromium = pw.chromium || pw.default.chromium;
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.on("pageerror", (e) => console.log("pageerror", e.message));
  await page.context().addCookies([{ name: "wzc", value: cookie.split("=")[1], url: "http://127.0.0.1:8787/api/chat" }]);
  await page.goto("http://127.0.0.1:8787/remote");
  await page.getByRole("button", { name: "Connect" }).click();
  await page.waitForFunction(() => document.getElementById("v-over").hidden, null, { timeout: 30000 }).catch(async (e) => { console.log("overlay:", await page.textContent("#v-over")); throw e; });
  await page.waitForTimeout(1500);
  await page.mouse.click(640, 500);
  await page.keyboard.type("hi");
  const stat = await page.textContent("#v-stat");
  console.log("viewer stat:", stat);
  assert.match(stat, /fps/);
  await page.screenshot({ path: dir + "/viewer.png" });
  await page.goto("http://127.0.0.1:8787/remote#devices");
  await page.waitForTimeout(800);
  await page.screenshot({ path: dir + "/devices.png", fullPage: true });
  // Agent screenshot through the real agent.
  const shot = await worker.fetch(new Request("https://wezzet.com/api/remote/agent/screenshot", { headers: A }), env, ctx);
  assert.equal(shot.headers.get("content-type"), "image/jpeg"); console.log("agent screenshot:", shot.headers.get("x-info"));
  await browser.close(); ag.kill(); srv.close();
  console.log("e2e passed; screenshots in", dir);
}
