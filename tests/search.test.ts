// The agent test's needs (Kurzweil storyboard, 2026-12-01) and the home page's examples: the right chart must be in the top 3.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { search } from "../src/lib/search.ts";

const PUB = new URL("../public/charts/", import.meta.url);
const all = readdirSync(PUB).filter((f) => f.endsWith(".json") && !f.endsWith(".data.json")).map((f) => JSON.parse(readFileSync(new URL(f, PUB), "utf8")));
const top = (q: string) => search(q, all).slice(0, 3).map((h) => h.meta.id);

const CASES: [string, string[]][] = [
  ["Of his 138 dated calls, 46 were right, 53 are in progress or late, 39 were wrong.", ["stacked-100", "waffle", "unit-dots", "physics-drop"]],
  ["Each call placed by how bold it was against how it turned out.", ["scatter", "quadrant", "labelled-scatter", "legend-filter-scatter"]],
  ["For late calls, the year he predicted against the year it actually happened.", ["dumbbell", "slope-chart", "change-arrows"]],
  ["How fast eight technology curves double, in months, against his 12-month claim.", ["bullet-chart", "deviation-dots", "highlight-bar"]],
  ["The price of RAM per gigabyte falling from 1980 to 2025, on a log scale.", ["log-line"]],
  ["how big is a trillion", ["how-many-fit", "zoom-ladder", "unit-cubes", "magnitude-dots"]],
  ["what share each group makes up", ["share-or-count", "stacked-100", "waffle", "unit-dots", "icon-array"]],
  ["how people flow through a funnel", ["funnel", "sankey", "flow-bars", "particle-flow", "plumbing"]],
  ["a fantasy map of my data", ["kingdom-map", "archipelago"]],
];
for (const [q, want] of CASES) test(q, () => { const got = top(q); assert.ok(got.some((id) => want.includes(id)), `top 3 ${JSON.stringify(got)} has none of ${JSON.stringify(want)}`); });
