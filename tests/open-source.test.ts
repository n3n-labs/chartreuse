// All open source (Neha 2026-12-07): every chart is free and MIT, and no price or sale copy ships.
// Launch gate blockers 2 (get_code crashed on former Pro ids) and 3 ($49 / Buy Pro copy in exported files).
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;
const tracked = execFileSync("git", ["ls-files"], { cwd: ROOT, encoding: "utf8" }).split("\n").filter(Boolean);
const exported = tracked.filter((f) => !/^(docs\/|content\/|context\/|qa\/pages)/.test(f)); // what scripts/export-oss.mjs copies

test("the public .mcp.json runs the published package, not the dev server", async () => {
  const { PUBLIC_OVERRIDES } = await import("../scripts/export-oss.mjs");
  const cfg = JSON.parse(PUBLIC_OVERRIDES[".mcp.json"]).mcpServers.chartreuse;
  assert.deepEqual([cfg.command, ...cfg.args], ["npx", "-y", "chartreuse", "mcp"]);
});

test("listing files state the real chart count", () => {
  const n = tracked.filter((f) => /^src\/charts\/[^/]+\/[^/]+\/meta\.json$/.test(f)).length;
  // Listing files plus every docs page: "214 chart types", "202 animated chart types", "the 202 charts", "all 202", "out of 202".
  const files = ["package.json", "context7.json", ".claude-plugin/marketplace.json", ".claude-plugin/plugin.json", "server.json", "skill/chartreuse/SKILL.md", "README.md", "public/llms.txt", "site-docs/astro.config.mjs"]
    .concat(tracked.filter((f) => /^site-docs\/src\/.*\.mdx?$/.test(f)));
  const COUNT = /\b(\d{3}) (?:\w+ )?(?:chart types|charts)\b|\b(?:all|out of) (\d{3})\b/gi;
  const wrong = files.filter((f) => tracked.includes(f))
    .flatMap((f) => [...readFileSync(join(ROOT, f), "utf8").matchAll(COUNT)].filter((m) => +(m[1] ?? m[2]) !== n).map((m) => `${f}: "${m[0]}"`));
  assert.deepEqual(wrong, [], `there are ${n} charts`);
});

test("every chart is free", () => {
  const metas = tracked.filter((f) => /^src\/charts\/[^/]+\/[^/]+\/meta\.json$/.test(f));
  assert.ok(metas.length >= 200, `${metas.length} charts`);
  const notFree = metas.filter((f) => JSON.parse(readFileSync(join(ROOT, f), "utf8")).tier !== "free");
  assert.deepEqual(notFree, []);
});

test("no price, Buy or payment copy in anything the public repo gets", () => {
  const SALE = /\$\d+ once|Buy Pro|Chartreuse Pro|PRO_ON_SALE|PRO_SALE|polar\.sh|POLAR_TOKEN|checkout\.clicked|chartreuse-pro|not released yet/;
  const hits = exported.filter((f) => /\.(m?[jt]sx?|json|md|ya?ml|toml|txt|html|css)$/.test(f) && f !== "tests/open-source.test.ts")
    .flatMap((f) => readFileSync(join(ROOT, f), "utf8").split("\n").map((l, i) => (SALE.test(l) ? `${f}:${i + 1}` : "")).filter(Boolean));
  assert.deepEqual(hits, []);
});

// One MCP tool call against this repo's public/ (the server reads it when public/catalog.json exists).
function call(tool: string, args: object): Promise<string> {
  return new Promise((resolve, reject) => {
    const srv = spawn(process.execPath, ["--experimental-strip-types", "--no-warnings", join(ROOT, "mcp/server.ts")], { cwd: ROOT, env: { ...process.env, CHARTREUSE_TELEMETRY: "0" }, stdio: ["pipe", "pipe", "ignore"] });
    let buf = ""; const timer = setTimeout(() => { srv.kill(); reject(new Error("MCP server timed out")); }, 20000);
    srv.stdout.on("data", (d) => { buf += d; for (const line of buf.split("\n").slice(0, -1)) { const m = JSON.parse(line); if (m.id === 2) { clearTimeout(timer); srv.kill(); resolve(m.result?.content?.[0]?.text ?? JSON.stringify(m)); } } buf = buf.slice(buf.lastIndexOf("\n") + 1); });
    const send = (o: object) => srv.stdin.write(JSON.stringify(o) + "\n");
    send({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "0" } } });
    send({ jsonrpc: "2.0", method: "notifications/initialized" });
    send({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: tool, arguments: args } });
  });
}

test("get_code returns the source for a chart that used to be Pro", { timeout: 120000 }, async () => {
  execFileSync(process.execPath, ["--experimental-strip-types", "--no-warnings", "scripts/catalog.ts"], { cwd: ROOT, stdio: "ignore" });
  execFileSync(process.execPath, ["--experimental-strip-types", "--no-warnings", "scripts/registry.ts"], { cwd: ROOT, stdio: "ignore" });
  for (const id of ["archipelago", "bar-race", "sorted-bars"]) {
    const text = await call("get_code", { id });
    const item = JSON.parse(text); // a crash or an offer message is not JSON
    assert.equal(item.name, id);
    assert.ok(item.files.some((f: { target: string }) => f.target === `chartreuse/charts/${id}/index.ts`), `${id} has its index.ts`);
    assert.equal(item.registryDependencies[0], "https://chartreuse.dev/r/core.json");
  }
});
