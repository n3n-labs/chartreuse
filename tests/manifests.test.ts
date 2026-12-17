import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
// @ts-ignore: plain .mjs script
import { skip } from "../scripts/export-oss.mjs";

const json = (f: string) => JSON.parse(readFileSync(f, "utf8"));
const version = json("package.json").version;

test("every agent manifest states the package version (bump them together)", () => {
  for (const f of ["server.json", ".claude-plugin/plugin.json", "gemini-extension.json", ".antigravity-plugin/plugin.json", ".cursor-plugin/plugin.json"])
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
  const big = execFileSync("git", ["ls-files"], { encoding: "utf8" }).split("\n").filter((f) => f && existsSync(f) && statSync(f).size > 5 * 1024 * 1024);
  assert.deepEqual(big, []);
});

test("the Claude-directory plugin carries the same skill as skill/chartreuse (npm run catalog copies it)", () => {
  for (const f of ["SKILL.md", "tokens.md"])
    assert.equal(readFileSync(`plugins/claude/skills/chartreuse/${f}`, "utf8"), readFileSync(`skill/chartreuse/${f}`, "utf8"), f);
  assert.equal(json("plugins/claude/.claude-plugin/plugin.json").version, version);
});
