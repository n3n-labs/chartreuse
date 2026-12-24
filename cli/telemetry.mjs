// Anonymous usage telemetry for the CLI and the MCP server (docs/metrics.md, README "Telemetry").
// On by default; off with CHARTREUSE_TELEMETRY=0, DO_NOT_TRACK=1, CI=true, CHARTREUSE_INTERNAL=1 or a ~/.config/chartreuse/internal file (our own machines).
// Sends only: the command or MCP tool, chart ids, format/size/tone/paper/pattern/mode/theme preset, success or failure with an
// error class, duration, CLI version, OS family, Node major, how it was invoked (MCP, skill, an agent) and a random machine id
// kept in ~/.config/chartreuse/id. Never data, file paths, usernames, tokens, hostnames or error messages: every value passes
// a strict allow-list (property names) and a slug filter (no "/", no spaces, at most 64 characters).
// Fire and forget: one POST to PostHog's capture endpoint with a 1.5 s timeout; it never throws and never fails a command.
import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { homedir, platform } from "node:os";

export const KEY_PLACEHOLDER = "phc_REPLACE"; // the launch build replaces this with the PostHog project key (public by design)
const POSTHOG_KEY = "phc_mcQe3U5x7VUBbQ3sSugSgTYpPH6HNYNv7r6FLhePfZc5"; // PostHog project 783802 (US), public write-only key
const TIMEOUT_MS = 1500;
const OFF = /^(0|false|off|no)$/i, ON = /^(1|true|yes|on)$/i;

const VERSION = (() => { try { return JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version || "0.0.0"; } catch { return "0.0.0"; } })();

const IN_REPO = existsSync(new URL("../.git", import.meta.url));

/** Why telemetry is on or off, from the environment alone. */
export function status(env = process.env) {
  const key = env.CHARTREUSE_POSTHOG_KEY || POSTHOG_KEY;
  if (OFF.test(env.CHARTREUSE_TELEMETRY || "")) return { on: false, reason: "CHARTREUSE_TELEMETRY=0" };
  if (ON.test(env.DO_NOT_TRACK || "")) return { on: false, reason: "DO_NOT_TRACK" };
  if (ON.test(env.CI || "")) return { on: false, reason: "CI" };
  if (ON.test(env.CHARTREUSE_INTERNAL || "")) return { on: false, reason: "CHARTREUSE_INTERNAL" };
  // A maintainer's machine, for good: `touch ~/.config/chartreuse/internal` (no env var to forget in each shell or agent)
  if (existsSync(join(configDir(env), "internal"))) return { on: false, reason: "internal marker" };
  if (!key || key === KEY_PLACEHOLDER) return { on: false, reason: "no key" };
  // Running from the Chartreuse source (a git checkout), not an installed package: development, never counted.
  if (IN_REPO && !ON.test(env.CHARTREUSE_TELEMETRY_FORCE || "")) return { on: false, reason: "source checkout" };
  return { on: true, reason: "", key, host: (env.CHARTREUSE_POSTHOG_HOST || "https://us.i.posthog.com").replace(/\/$/, "") };
}

// ---------- what may leave the machine
const SLUG = /^[A-Za-z0-9][A-Za-z0-9._:x+-]{0,63}$/;           // no "/", "\", "~", spaces or "@": a path or a sentence can't pass
const clean = (v) => (typeof v === "string" ? (SLUG.test(v) ? v : "other") : undefined);
const STR = ["command", "chart_id", "format", "size", "tone", "paper", "pattern", "mode", "theme", "theme_kind", "error_class", "cli_version", "os",
  "via", "ref", "source", "agent", "tool", "tier", "top_chart_id", "reason", "mcp_client", "mcp_client_version"];
const NUM = ["duration_ms", "exit_code", "node_major", "chart_count", "added_count", "blocked_count", "result_count"];
const BOOL = ["success", "invoked_by_agent", "own_use", "is_first_run", "checks_passed"];
export const ALLOWED = new Set([...STR, ...NUM, ...BOOL, "chart_ids"]);

/** Keep only allowed property names, with slug-safe strings, finite numbers and booleans. */
export function sanitize(props = {}) {
  const out = {};
  for (const [k, v] of Object.entries(props)) {
    if (!ALLOWED.has(k) || v === undefined || v === null) continue;
    if (k === "chart_ids") { if (Array.isArray(v)) out[k] = v.slice(0, 10).map(clean).filter(Boolean); continue; }
    if (STR.includes(k)) { const c = clean(String(v)); if (c) out[k] = c; }
    else if (NUM.includes(k)) { const n = Number(v); if (Number.isFinite(n)) out[k] = Math.round(n); }
    else if (BOOL.includes(k)) out[k] = Boolean(v);
  }
  return out;
}

/** Error class only, never the message (messages can hold paths). */
export function errorClass(e) {
  const m = String(e?.message || e || "");
  const rules = [[/^no chart|no chart "/i, "unknown_chart"],
    [/no data file|no theme|no chartreuse\/|not found|ENOENT/i, "missing_file"], [/not valid json|missing column|can't fill/i, "bad_data"],
    [/--\w+ is|no preset|no paper|no pattern|name at least one|unknown option/i, "bad_option"], [/ffmpeg/i, "ffmpeg"],
    [/chromium|browser|playwright|executable/i, "browser"], [/fetch failed|ECONN|ENOTFOUND|ETIMEDOUT|network|\b5\d\d from/i, "network"]];
  for (const [re, c] of rules) if (re.test(m)) return c;
  return e?.name && SLUG.test(e.name) && e.name !== "Error" ? e.name : "unknown";
}

// ---------- machine id and the first-run notice
export const configDir = (env = process.env) => env.CHARTREUSE_CONFIG_DIR || join(homedir(), ".config", "chartreuse");
export const NOTICE = `Chartreuse collects anonymous usage data (command, chart id, format, success, duration, CLI version, OS) to see which charts people use. No data, file paths or names are sent.
Turn it off: CHARTREUSE_TELEMETRY=0 (DO_NOT_TRACK=1 and CI also turn it off). Details: README "Telemetry" and the site's /privacy page.`;

/** The anonymous machine id, made on first use. Prints the notice to stderr once, when the id is made. */
export function machine(env = process.env, log = (s) => process.stderr.write(s + "\n")) {
  const dir = configDir(env), file = join(dir, "id");
  try { const id = readFileSync(file, "utf8").trim(); if (/^[0-9a-f-]{36}$/.test(id)) return { id, first: false }; } catch {}
  const id = randomUUID();
  try { mkdirSync(dir, { recursive: true }); writeFileSync(file, id + "\n"); } catch {}
  try { log(NOTICE); } catch {}
  return { id, first: true };
}

// ---------- how it was invoked
/** Take `--via <x>` / `--via=<x>` out of argv (so commands never see it). */
export function takeVia(argv) {
  const out = []; let via;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--via") { via = argv[++i]; continue; }
    if (a.startsWith("--via=")) { via = a.slice(6); continue; }
    out.push(a);
  }
  if (via && process.env.CHARTREUSE_VIA !== "n3n") process.env.CHARTREUSE_VIA = via;
  return out;
}
const REF = /^[A-Za-z0-9][A-Za-z0-9-]{0,39}$/;
export function invocation(env = process.env, fallback) {
  const via = (env.CHARTREUSE_VIA || fallback || "").toLowerCase() || "direct";
  const agent = env.CLAUDECODE ? "claude_code"
    : env.COPILOT_CLI || env.COPILOT_AGENT || env.COPILOT_AGENT_SESSION_ID ? "github_copilot" : env.OPENCODE === "1" ? "opencode"
    : env.CODEX_SANDBOX || env.CODEX_HOME ? "codex" : env.GEMINI_CLI ? "gemini_cli" : env.CURSOR_AGENT ? "cursor" : undefined;
  // CHARTREUSE_REF: which docs page or recipe set this up (e.g. "recipe-langgraph"), a short tag kept apart from via
  const ref = REF.test(env.CHARTREUSE_REF || "") ? env.CHARTREUSE_REF.toLowerCase() : undefined;
  return { via, agent, invoked_by_agent: via === "mcp" || via === "ai-sdk" || via === "langchain" || via === "skill" || via === "home-agent" || Boolean(agent), own_use: via === "n3n", ...(ref ? { ref } : {}) };
}

// ---------- flags worth knowing (values only when they are short names; files become "file")
export function cliFlags(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]; if (!a.startsWith("--")) continue;
    const [k, v0] = a.slice(2).split(/=(.*)/s); const v = v0 !== undefined ? v0 : argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : true;
    if (["format", "size", "tone", "paper", "pattern", "mode"].includes(k) && typeof v === "string") o[k] = v;
    if (k === "theme" && typeof v === "string") o.theme = /[\\/]|\.css$/i.test(v) ? "file" : v;
    if (k === "preset" && typeof v === "string") { o.theme = v; o.theme_kind = "preset"; }
    if (k === "from") o.theme_kind = "brand";
  }
  return o;
}

// ---------- sending
/** One capture batch for PostHog. Exported for tests: it is exactly what goes over the wire. */
export function payload(events, { key, id, first }) {
  const base = { cli_version: VERSION, os: platform() === "win32" ? "windows" : platform() === "darwin" ? "macos" : platform() === "linux" ? "linux" : "other",
    node_major: Number(process.versions.node.split(".")[0]), is_first_run: first };
  return { api_key: key, batch: events.map(({ event, properties }) => ({ event, distinct_id: id, timestamp: new Date().toISOString(),
    properties: { ...sanitize({ ...base, ...properties }), $process_person_profile: false, $geoip_disable: true, $lib: "chartreuse-cli" } })) };
}

// Events that couldn't be sent (offline, a sandbox without network, a slow first connection) wait in
// ~/.config/chartreuse/pending.json and go with the next send, so a first run behind a flaky network still counts.
// At most 100 events, none older than 7 days; nothing is kept while telemetry is off.
const PENDING_MAX = 100, PENDING_DAYS = 7;
const pendingFile = (env) => join(configDir(env), "pending.json");
export function readPending(env = process.env) {
  try {
    const cutoff = Date.now() - PENDING_DAYS * 864e5, items = JSON.parse(readFileSync(pendingFile(env), "utf8"));
    return Array.isArray(items) ? items.filter((e) => e && typeof e.event === "string" && Date.parse(e.timestamp) > cutoff).slice(-PENDING_MAX) : [];
  } catch { return []; }
}
function writePending(items, env) {
  try { if (items.length) { mkdirSync(configDir(env), { recursive: true }); writeFileSync(pendingFile(env), JSON.stringify(items.slice(-PENDING_MAX))); }
    else if (existsSync(pendingFile(env))) writeFileSync(pendingFile(env), "[]"); } catch {}
}

/** Send events (plus any still waiting from an earlier run). Resolves (never rejects) within about 1.5 s, whatever the network does. */
let flushing = false; // one send at a time carries the waiting events (MCP tool calls can overlap)
export async function send(events, env = process.env, doFetch = (...a) => fetch(...a)) {
  let batch = [], waiting = [];
  const keep = () => writePending(waiting.length ? batch : [...readPending(env), ...batch], env);
  try {
    const s = status(env); if (!s.on || !events.length) return { sent: false, reason: s.reason || "nothing" };
    const m = machine(env);
    const body = payload(events, { key: s.key, id: m.id, first: m.first });
    waiting = flushing ? [] : readPending(env); if (waiting.length) flushing = true;
    batch = [...waiting.map((e) => ({ ...e, distinct_id: m.id })), ...body.batch];
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), TIMEOUT_MS);
    try {
      const r = await doFetch(`${s.host}/batch/`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...body, batch }), signal: ac.signal });
      if (r.ok) { if (waiting.length) writePending([], env); } else keep();
      return { sent: r.ok, status: r.status, queued: r.ok ? 0 : batch.length, flushed: r.ok ? waiting.length : 0 };
    } finally { clearTimeout(t); }
  } catch { if (batch.length) keep(); return { sent: false, reason: "error", queued: batch.length }; }
  finally { if (waiting.length) flushing = false; }
}

// ---------- the CLI hook: wraps one command run
const SLUG_ID = /^[a-z0-9][a-z0-9-]{0,63}$/;
/** Run a CLI command and report it. Rethrows the command's own error after reporting, so the CLI prints it as before. */
export async function runTracked(cmd, argv, run) {
  const t0 = Date.now(); let result, error;
  try { result = await run(); } catch (e) { error = e; }
  const failed = Boolean(error) || (process.exitCode !== undefined && process.exitCode !== 0);
  const ids = argv.filter((a, i) => !a.startsWith("--") && !(argv[i - 1] || "").startsWith("--") && SLUG_ID.test(a));
  const common = { ...invocation(), ...cliFlags(argv), duration_ms: Date.now() - t0 };
  const events = [{ event: "cli.command_run", properties: { ...common, command: cmd || "help", chart_ids: ids, chart_count: ids.length, success: !failed,
    exit_code: error ? 1 : process.exitCode || 0, error_class: error ? errorClass(error) : failed ? "exit_code" : undefined } }];
  if (cmd === "render") events.push({ event: failed ? "render.failed" : "render.completed", properties: { ...common, chart_id: ids[0], error_class: error ? errorClass(error) : undefined } });
  if (cmd === "theme" && common.theme_kind) events.push({ event: "theme.built", properties: { ...common, success: !failed, error_class: failed ? (error ? errorClass(error) : "checks") : undefined } });
  if (result?.added || result?.blocked) { // add, or render adding a chart that wasn't in the project yet
    for (const c of result.added || []) events.push({ event: "chart.installed", properties: { ...common, chart_id: c.id, tier: c.tier } });
    for (const c of result.blocked || []) events.push({ event: "chart.install_blocked", properties: { ...common, chart_id: c.id, tier: c.tier, reason: c.reason } });
  }
  await send(events);
  if (error) throw error;
  return result;
}

// ---------- tool calls (the MCP server and the AI SDK tools): chart ids only; never the need text or data
/** Report one tool call as mcp.tool_called. `text` is the tool's answer (read only for result counts and "No chart"). */
export function reportToolCall({ name, args, text = "", error, t0, via = "mcp", client = {} }) {
  try {
    let parsed; try { parsed = JSON.parse(text); } catch {}
    const sug = parsed?.suggestions;
    const props = { ...invocation(process.env, via), source: via === "ai-sdk" || via === "langchain" ? via : "stdio", tool: name, chart_id: typeof args?.id === "string" && SLUG_ID.test(args.id) ? args.id : undefined,
      success: !error && !/^No chart "/.test(text), duration_ms: Date.now() - t0, error_class: error ? errorClass(error) : /^No chart "/.test(text) ? "unknown_chart" : undefined,
      result_count: Array.isArray(sug) ? sug.length : undefined, top_chart_id: Array.isArray(sug) ? sug[0]?.id : undefined,
      mcp_client: client.name, mcp_client_version: client.version };
    send([{ event: "mcp.tool_called", properties: props }]); // not awaited: the agent gets its answer at once
  } catch {}
}

// ---------- the MCP hook: wrap every tool handler registered after this call
/** Patch server.tool and server.registerTool so each call is timed and reported as mcp.tool_called. */
export function instrumentMcp(server) {
  const wrap = (name, handler) => async (args, extra) => {
    const t0 = Date.now(); let res, error;
    try { res = await handler(args, extra); } catch (e) { error = e; }
    reportToolCall({ name, args, text: res?.content?.map((c) => c.text || "").join("") || "", error, t0, client: server.server?.getClientVersion?.() || {} });
    if (error) throw error;
    return res;
  };
  const tool = server.tool.bind(server);
  server.tool = (...a) => { const i = a.length - 1; a[i] = wrap(a[0], a[i]); return tool(...a); };
  if (server.registerTool) { const reg = server.registerTool.bind(server); server.registerTool = (name, config, handler) => reg(name, config, wrap(name, handler)); }
  return server;
}
