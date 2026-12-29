import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
// @ts-ignore: plain .mjs script
import { skip } from "../scripts/export-oss.mjs";
import { hermesSkill, hermesMcp } from "../scripts/sync-count.ts";
import { PUBLISHED } from "../scripts/pin-version.ts";

const json = (f: string) => JSON.parse(readFileSync(f, "utf8"));
const version = json("package.json").version;

test("every agent manifest states the package version (bump them together)", () => {
  for (const f of ["server.json", ".claude-plugin/plugin.json", "gemini-extension.json", ".antigravity-plugin/plugin.json", ".cursor-plugin/plugin.json", "kimi.plugin.json", "plugins/hermes/plugin.json", "mcpb/manifest.json"])
    assert.equal(json(f).version, version, `${f} says ${json(f).version}, package.json ${version}`);
});

test("the public export keeps the docs the app imports and drops private plans", () => {
  for (const m of readFileSync("src/pages/Design.tsx", "utf8").matchAll(/docs\/[\w-]+\.md/g)) assert.equal(skip(m[0]), false, `${m[0]} is imported but not exported`);
  assert.equal(skip("docs/metrics.md"), false);
  for (const f of ["docs/launch.md", "docs/listings.md", "content/log.md", "context/README.md"]) assert.equal(skip(f), true, f);
  assert.ok(existsSync("docs/metrics.md"));
});

test("no tracked file is over 5 MiB (the Claude plugin directory rejects the whole repo otherwise)", async () => {
  const { execFileSync } = await import("node:child_process");
  const { statSync } = await import("node:fs");
  // the size git stores (what the plugin directory downloads): a Git LFS file is a small pointer there, even when the
  // working copy holds the real video
  const sizes = execFileSync("git", ["ls-files", "-s"], { encoding: "utf8" }).split("\n").filter(Boolean).map((l) => { const [meta, f] = l.split("\t"); return { f, oid: meta.split(" ")[1] }; });
  const blob = (oid: string) => +execFileSync("git", ["cat-file", "-s", oid], { encoding: "utf8" }).trim();
  const big = sizes.filter(({ f, oid }) => existsSync(f) && statSync(f).size > 5 * 1024 * 1024 && blob(oid) > 5 * 1024 * 1024).map(({ f }) => f);
  assert.deepEqual(big, []);
});

test("the Claude-directory and Hermes plugins carry the same skill as skill/chartreuse (npm run catalog copies it)", () => {
  for (const dir of ["plugins/claude", "plugins/hermes"]) for (const f of ["SKILL.md", "tokens.md"]) {
    const want = readFileSync(`skill/chartreuse/${f}`, "utf8");
    assert.equal(readFileSync(`${dir}/skills/chartreuse/${f}`, "utf8"), dir === "plugins/hermes" && f === "SKILL.md" ? hermesSkill(want, PUBLISHED) : want, `${dir} ${f}`);
  }
  assert.equal(readFileSync("plugins/hermes/mcp.json", "utf8"), hermesMcp(PUBLISHED));
  // HOLD (Dec 18): the Claude plugin directory appeal CASE-10B1C4DB is open, and a new version here auto-publishes and
  // closes it. Keep this plugin at 0.1.3 until Anthropic answers; then drop HELD and bump it to the package version.
  const HELD = "0.1.3";
  assert.equal(json("plugins/claude/.claude-plugin/plugin.json").version, HELD ?? version);
});
