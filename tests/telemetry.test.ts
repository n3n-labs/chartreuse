// CLI and MCP telemetry: the off switches, what a payload may hold, and that sending never throws or waits long.
import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtempSync, readFileSync, existsSync, writeFileSync } from "node:fs";
import { tmpdir, homedir, userInfo, hostname } from "node:os";
import { join } from "node:path";
import { status, sanitize, payload, send, readPending, errorClass, cliFlags, takeVia, machine, invocation, NOTICE } from "../cli/telemetry.mjs";

const KEY = "phc_test_key";
const dir = () => mkdtempSync(join(tmpdir(), "cr-tel-"));
const env = (o: Record<string, string> = {}) => ({ CHARTREUSE_POSTHOG_KEY: KEY, CHARTREUSE_CONFIG_DIR: dir(), CHARTREUSE_TELEMETRY_FORCE: "1", ...o });

test("off switches", () => {
  assert.equal(status(env()).on, true);
  for (const [k, v] of [["CHARTREUSE_TELEMETRY", "0"], ["CHARTREUSE_TELEMETRY", "false"], ["DO_NOT_TRACK", "1"], ["DO_NOT_TRACK", "true"], ["CI", "true"], ["CI", "1"], ["CHARTREUSE_INTERNAL", "1"]])
    assert.equal(status(env({ [k]: v })).on, false, `${k}=${v} turns it off`);
  assert.equal(status({ CHARTREUSE_CONFIG_DIR: dir(), CHARTREUSE_POSTHOG_KEY: "phc_REPLACE", CHARTREUSE_TELEMETRY_FORCE: "1" }).on, false, "the placeholder key is off");
  assert.equal(status({ CHARTREUSE_CONFIG_DIR: dir() }).reason, "source checkout", "runs from the repo are never counted");
  assert.equal(status(env({ CHARTREUSE_POSTHOG_KEY: "phc_REPLACE" })).on, false);
  assert.equal(status(env({ DO_NOT_TRACK: "0" })).on, true, "DO_NOT_TRACK=0 is not a request to stop");
});

test("an off switch sends nothing and writes no id", async () => {
  const e = env({ CHARTREUSE_TELEMETRY: "0", CHARTREUSE_POSTHOG_HOST: "http://127.0.0.1:9" });
  const r = await send([{ event: "cli.command_run", properties: { command: "list" } }], e);
  assert.equal(r.sent, false); assert.equal(existsSync(join(e.CHARTREUSE_CONFIG_DIR, "id")), false);
});

test("payload holds no paths, data, user or host names", () => {
  const home = homedir(), user = userInfo().username, host = hostname();
  const dirty = { command: "render", chart_id: "dumbbell", chart_ids: ["dumbbell", "/Users/x/secret.csv", "../up"], theme: "/Users/x/brand.css", format: "mp4",
    size: "1080x1920", data: [{ a: 1 }], path: home, query: "my private sentence", error_class: "Error: ENOENT /Users/x/rows.csv", tone: "soft bold", user, host,
    token: "ghp_abcdef", duration_ms: 1234.6, success: 1 };
  const p = payload([{ event: "cli.command_run", properties: dirty }], { key: KEY, id: "00000000-0000-4000-8000-000000000000", first: true });
  const json = JSON.stringify(p), props = p.batch[0].properties;
  for (const bad of [home, "/Users", "secret", "rows.csv", "private", "ghp_", "data"]) assert.ok(!json.includes(bad), `no "${bad}" in ${json}`);
  if (user.length > 3) assert.ok(!json.includes(`"${user}"`)); if (host.length > 3) assert.ok(!json.includes(host));
  assert.deepEqual(props.chart_ids, ["dumbbell", "other", "other"]);
  assert.equal(props.theme, "other"); assert.equal(props.tone, "other"); assert.equal(props.error_class, "other");
  assert.equal(props.duration_ms, 1235); assert.equal(props.success, true); assert.equal(props.$process_person_profile, false);
  assert.ok(["macos", "linux", "windows", "other"].includes(props.os as string)); assert.equal(typeof props.node_major, "number");
  assert.equal(p.batch[0].distinct_id, "00000000-0000-4000-8000-000000000000");
});

test("sanitize drops unknown names and keeps slugs", () => {
  assert.deepEqual(sanitize({ command: "add", nope: "x", chart_id: "bar-race", size: "1080x1920" }), { command: "add", chart_id: "bar-race", size: "1080x1920" });
});

test("flags: files become 'file', values never include paths", () => {
  assert.deepEqual(cliFlags(["dumbbell", "--theme", "./brand.css", "--format=png", "--size", "1080x1080", "--data", "/tmp/rows.csv", "--paper", "warm"]), { theme: "file", format: "png", size: "1080x1080", paper: "warm" });
  assert.deepEqual(cliFlags(["--preset", "newsprint"]), { theme: "newsprint", theme_kind: "preset" });
  assert.equal(cliFlags(["--from", "#fff,#000"]).theme_kind, "brand");
});

test("error classes never carry the message", () => {
  assert.equal(errorClass(new Error("No data file at /Users/x/rows.csv")), "missing_file");
  assert.equal(errorClass(new Error("fetch failed")), "network");
  assert.equal(errorClass(new Error("something odd at /Users/x")), "unknown");
});

test("--via is taken out of argv; agents are detected", () => {
  const before = process.env.CHARTREUSE_VIA;
  assert.deepEqual(takeVia(["dumbbell", "--via", "skill", "--dir", "src"]), ["dumbbell", "--dir", "src"]);
  assert.equal(process.env.CHARTREUSE_VIA, "skill");
  if (before === undefined) delete process.env.CHARTREUSE_VIA; else process.env.CHARTREUSE_VIA = before;
  assert.deepEqual(invocation({ CHARTREUSE_VIA: "n3n" }), { via: "n3n", agent: undefined, invoked_by_agent: false, own_use: true });
  assert.equal(invocation({}, "mcp").invoked_by_agent, true);
  assert.equal(invocation({ CLAUDECODE: "1" }).agent, "claude_code");
  assert.equal(invocation({ COPILOT_CLI: "1", CODEX_HOME: "/x" }).agent, "github_copilot");
  assert.equal(invocation({ COPILOT_AGENT: "1" }).agent, "github_copilot"); // VS Code agent mode
  assert.equal(invocation({ COPILOT_MODEL: "x" }).agent, undefined); // a setting, not a running agent
  assert.equal(invocation({ OPENCODE: "1" }).agent, "opencode");
});

test("CHARTREUSE_REF tags where the set-up came from, slug only", () => {
  assert.equal(invocation({ CHARTREUSE_REF: "recipe-langgraph" }, "mcp").ref, "recipe-langgraph");
  assert.equal(invocation({ CHARTREUSE_REF: "recipe-langgraph" }, "mcp").invoked_by_agent, true);
  assert.equal(invocation({ CHARTREUSE_REF: "/Users/me/secret" }).ref, undefined);
  assert.equal(invocation({}).ref, undefined);
  assert.equal(sanitize({ ref: "recipe-claude-code" }).ref, "recipe-claude-code");
});

test("machine id: made once, notice once", () => {
  const e = env(); const logs: string[] = [];
  const a = machine(e, (s) => logs.push(s)), b = machine(e, (s) => logs.push(s));
  assert.equal(a.first, true); assert.equal(b.first, false); assert.equal(a.id, b.id); assert.equal(logs.length, 1); assert.equal(logs[0], NOTICE);
  assert.match(readFileSync(join(e.CHARTREUSE_CONFIG_DIR, "id"), "utf8"), /^[0-9a-f-]{36}\n$/);
});

test("send posts one batch to the capture endpoint", async () => {
  let got: any; const srv = createServer((req, res) => { let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => { got = { url: req.url, body: JSON.parse(b) }; res.end("{}"); }); });
  await new Promise<void>((r) => srv.listen(0, "127.0.0.1", r)); const port = (srv.address() as any).port;
  const r = await send([{ event: "cli.command_run", properties: { command: "list", success: true } }], env({ CHARTREUSE_POSTHOG_HOST: `http://127.0.0.1:${port}` }));
  srv.close();
  assert.equal(r.sent, true); assert.equal(got.url, "/batch/"); assert.equal(got.body.api_key, KEY); assert.equal(got.body.batch[0].event, "cli.command_run");
});

test("a hanging endpoint costs at most about 1.5 s and never throws", async () => {
  const srv = createServer(() => {}); await new Promise<void>((r) => srv.listen(0, "127.0.0.1", r)); const port = (srv.address() as any).port;
  const t0 = Date.now(); const r = await send([{ event: "x", properties: {} }], env({ CHARTREUSE_POSTHOG_HOST: `http://127.0.0.1:${port}` }));
  const ms = Date.now() - t0; srv.closeAllConnections(); srv.close();
  assert.equal(r.sent, false); assert.ok(ms >= 1400 && ms < 2500, `took ${ms} ms`);
});

test("an unreachable or broken host never throws", async () => {
  assert.equal((await send([{ event: "x", properties: {} }], env({ CHARTREUSE_POSTHOG_HOST: "http://127.0.0.1:9" }))).sent, false);
  assert.equal((await send([{ event: "x", properties: {} }], env({ CHARTREUSE_POSTHOG_HOST: "not a url" }))).sent, false);
});

test("a ~/.config/chartreuse/internal file turns telemetry off for good on that machine", () => {
  const e = env(); assert.equal(status(e).on, true);
  writeFileSync(join(e.CHARTREUSE_CONFIG_DIR, "internal"), "");
  assert.deepEqual([status(e).on, status(e).reason], [false, "internal marker"]);
});

test("events that fail to send wait for the next run, then go once", async () => {
  const e = env();
  const fail = async () => { throw new Error("offline"); };
  const r1 = await send([{ event: "cli.command_run", properties: { command: "add" } }], e, fail);
  assert.equal(r1.sent, false); assert.equal(r1.queued, 1);
  assert.equal(readPending(e).length, 1, "the first run's event is kept");
  let body: any;
  const ok = async (_u: string, init: any) => { body = JSON.parse(init.body); return { ok: true, status: 200 }; };
  const r2 = await send([{ event: "cli.command_run", properties: { command: "render" } }], e, ok);
  assert.equal(r2.sent, true); assert.equal(r2.flushed, 1);
  assert.deepEqual(body.batch.map((b: any) => b.properties.command), ["add", "render"], "the waiting event goes first, with its own time");
  assert.equal(readPending(e).length, 0, "sent events are not sent again");
  const off = { ...e, CHARTREUSE_TELEMETRY: "0" };
  await send([{ event: "x", properties: {} }], off, fail);
  assert.equal(readPending(off).length, 0, "nothing is kept while telemetry is off");
});
