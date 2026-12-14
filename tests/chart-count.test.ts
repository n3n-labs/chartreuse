// The chart count is one number derived from src/charts (scripts/chart-count.ts). Nobody types it: `npm run catalog`
// writes it into the static files (scripts/sync-count.ts), and this test fails when any of them disagrees.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { chartCount, chartIds } from "../scripts/chart-count.ts";
import { staleCounts, countsIn } from "../scripts/sync-count.ts";

const ROOT = new URL("..", import.meta.url).pathname;
const N = chartCount();

test("the count is every chart folder with meta.json and index.ts", () => {
  const dirs = readdirSync(join(ROOT, "src/charts"), { withFileTypes: true }).filter((d) => d.isDirectory())
    .flatMap((f) => readdirSync(join(ROOT, "src/charts", f.name)).filter((id) => existsSync(join(ROOT, "src/charts", f.name, id, "meta.json"))));
  assert.ok(N >= 200, `${N} charts`);
  assert.equal(N, dirs.length);
  assert.equal(new Set(chartIds()).size, N, "chart ids are unique");
});

test("README, package.json, server.json, the skill and the docs state the real count (run npm run catalog)", () => {
  assert.deepEqual(staleCounts(N), [], `there are ${N} charts`);
  for (const f of ["README.md", "package.json", "server.json", "context7.json", "skill/chartreuse/SKILL.md", ".claude-plugin/plugin.json"])
    assert.ok(countsIn(f).length, `${f} states the count`);
});

test("a stale count is caught", () => {
  const stale = staleCounts(N + 1).map((l) => l.split(":")[0]);
  for (const f of ["README.md", "package.json", "server.json", "skill/chartreuse/SKILL.md"]) assert.ok(stale.includes(f), `${f} would be flagged`);
  assert.deepEqual(countsIn("x.md", "All <!-- chart-count -->7<!-- /chart-count --> are free; 213 animated charts; 375 px"), [7, 213]);
});

test("no page or doc types the count", () => {
  const src = (d: string): string[] => readdirSync(join(ROOT, d), { withFileTypes: true }).flatMap((e) => e.isDirectory() ? (e.name === "charts" ? [] : src(join(d, e.name))) : /\.tsx?$/.test(e.name) ? [join(d, e.name)] : []);
  const typed = [...src("src"), "index.html", "site-docs/astro.config.mjs"]
    .filter((f) => /\b\d{3}(?= (?:[A-Za-z]+ )?(?:chart types|charts)\b)/.test(readFileSync(join(ROOT, f), "utf8")));
  assert.deepEqual(typed, [], "use CHART_COUNT (src/lib/count.ts) or chartCount() (scripts/chart-count.ts)");
});
