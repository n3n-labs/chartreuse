// Launch blocker (gate 2026-12-07): a published build must never point users at a dev server.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { DEFAULT_SITE, siteFrom } from "../cli/site.mjs";

const ROOT = new URL("..", import.meta.url).pathname;
const clean = () => { const e = { ...process.env }; delete e.CHARTREUSE_URL; delete e.CHARTREUSE_SITE; return e; };
const nodeEval = (code: string) => execFileSync(process.execPath, ["--experimental-strip-types", "--no-warnings", "--input-type=module", "-e", code], { cwd: ROOT, env: clean(), encoding: "utf8" }).trim();

test("the default site is the public https domain", () => {
  assert.equal(DEFAULT_SITE, "https://chartreuse.dev");
  assert.equal(siteFrom(undefined), DEFAULT_SITE);
  assert.equal(siteFrom(""), DEFAULT_SITE);
  assert.equal(siteFrom("http://127.0.0.1:5274/"), "http://127.0.0.1:5274");
});

test("the CLI and the MCP server read the public site when no env is set", () => {
  assert.equal(nodeEval(`import { SITE } from "./cli/site.mjs"; console.log(SITE)`), DEFAULT_SITE);
  assert.equal(nodeEval(`import { SITE } from "./mcp/source.ts"; console.log(SITE)`), DEFAULT_SITE);
});

test("no shipped code or build script defaults to a local address", () => {
  const files = ["cli", "mcp", "scripts"].flatMap((d) => readdirSync(join(ROOT, d)).filter((f) => /\.(m?js|ts)$/.test(f)).map((f) => join(d, f)));
  const bad = files.filter((f) => /\|\|\s*["'`]https?:\/\/(127\.0\.0\.1|localhost)/.test(readFileSync(join(ROOT, f), "utf8")));
  assert.deepEqual(bad, []);
});
