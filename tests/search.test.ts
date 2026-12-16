// The agent test's needs (Kurzweil storyboard, 2026-12-01) and the home page's examples: the right chart must be in the top 3.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { search } from "../src/lib/search.ts";

const PUB = new URL("../public/charts/", import.meta.url);
const all = readdirSync(PUB).filter((f) => f.endsWith(".json") && !f.endsWith(".data.json")).map((f) => JSON.parse(readFileSync(new URL(f, PUB), "utf8")));
const top = (q: string) => search(q, all).slice(0, 3).map((h) => h.meta.id);

const CASES: [string, string[]][] = [
  // two points in time: a slope or a dumbbell, not a map or a line (AEO check, 2026-12-15)
  ["compare each region between 1950 and 2023", ["slope-chart", "dumbbell"]],
  ["life expectancy by country in 1990 and 2020", ["slope-chart", "dumbbell"]],
  ["GDP in 2000 vs 2020", ["slope-chart", "dumbbell"]],
  ["before/after the policy change", ["dumbbell", "slope-chart"]],
  ["then and now for each team", ["slope-chart", "dumbbell"]],
  ["compare scores at two points in time", ["slope-chart", "dumbbell"]],
  ["Of his 138 dated calls, 46 were right, 53 are in progress or late, 39 were wrong.", ["stacked-100", "waffle", "unit-dots", "physics-drop"]],
  ["Each call placed by how bold it was against how it turned out.", ["scatter", "quadrant", "labelled-scatter", "legend-filter-scatter"]],
  ["For late calls, the year he predicted against the year it actually happened.", ["dumbbell", "slope-chart", "change-arrows"]],
  ["How fast eight technology curves double, in months, against his 12-month claim.", ["bullet-chart", "deviation-dots", "highlight-bar"]],
  ["The price of RAM per gigabyte falling from 1980 to 2025, on a log scale.", ["log-line"]],
  ["how big is a trillion", ["how-many-fit", "zoom-ladder", "unit-cubes", "magnitude-dots"]],
  ["what share each group makes up", ["share-or-count", "stacked-100", "waffle", "unit-dots", "icon-array"]],
  ["how people flow through a funnel", ["funnel", "sankey", "flow-bars", "particle-flow", "plumbing"]],
  ["a fantasy map of my data", ["kingdom-map", "archipelago"]],
  // agent data (Neha 2026-12-10): plans, runs, token budgets, event logs and embeddings
  ["the critical path of my orchestrator's task dependencies", ["task-graph"]],
  ["tokens in the context window per call, with compaction", ["context-budget"]],
  ["compare 200 agent trajectories side by side", ["run-strips"]],
  ["a process map of hand-offs from an event log", ["signal-flow"]],
  ["topic clusters from embeddings", ["cluster-map"]],
  // Neha, 2026-12-10: "graph" and "neuron" found nothing on the home page
  ["graph", ["message-network", "force-network", "edge-bundling"]],
  ["neuron", ["message-network", "force-network", "edge-bundling"]],
  ["multiple agents talking to each other", ["message-network"]],
  ["one orchestrator agent controlling the others", ["message-network"]],
  // swarms (2026-12-10): structure goes to the delegation tree, parallel time to activity lanes
  ["agent swarm diagram", ["delegation-tree"]],
  ["orchestrator workers diagram", ["delegation-tree"]],
  ["parallel subagents timeline", ["activity-lanes"]],
  ["how many agents ran at once", ["activity-lanes"]],
  ["concurrency of my workers", ["activity-lanes"]],
  ["swimlane chart", ["activity-lanes"]],
  ["a network of nodes and links", ["force-network", "message-network", "edge-bundling", "arc-diagram"]],
  // onboarding audit 2026-12-11: "two years" is time, not two values; plain charts before novelty ones
  ["monthly sales over two years", ["line-crosshair", "area", "small-multiple-lines"]],
  ["share of budget by department", ["stacked-100", "treemap", "waffle", "share-or-count"]],
  ["population by country", ["world-choropleth", "sorted-bars", "bubble-map"]],
];
test("time data never leads with two-value charts", () => {
  for (const q of ["monthly sales over two years", "monthly sales for two years", "daily visits over the last year"]) {
    const got = top(q); assert.ok(!got.some((id) => ["dumbbell", "slope-chart", "change-arrows", "compare-toggle"].includes(id)), `${q}: ${JSON.stringify(got)}`);
  }
});
for (const [q, want] of CASES) test(q, () => { const got = top(q); assert.ok(got.some((id) => want.includes(id)), `top 3 ${JSON.stringify(got)} has none of ${JSON.stringify(want)}`); });

// Pasted data on /charts: profiled in the page, described in plain words, and matched to the data types that fit.
import { suggest } from "../src/lib/search.ts";
import { describe as say, looksLikeData } from "../src/lib/profile.ts";
const PASTES: [string, string, string, string][] = [
  ["monthly sales CSV", "month,sales\nJan,120\nFeb,135\nMar,150\nApr,142\nMay,160\nJun,175\nJul,190\nAug,185\nSep,170\nOct,165\nNov,180\nDec,210", "time", "sales over 12 months"],
  ["percentages adding to 100", "40%, 25%, 20%, 10%, 5%", "parts", "5 shares that add up to a whole"],
  ["country,value table", "country,value\nIndia,1428\nChina,1425\nUnited States,340\nIndonesia,277\nPakistan,240", "maps", "amounts for 5 places"],
];
for (const [name, sample, fam, words] of PASTES) test(`paste: ${name}`, () => {
  assert.ok(looksLikeData(sample)); const { hits, profile } = suggest("", sample, all);
  assert.equal(profile!.families[0], fam); assert.equal(say(profile!), words); assert.equal(hits.find((h) => profile!.families.includes(h.meta.family))?.meta.family, fam);
});
test("plain words are not data", () => { for (const s of ["sales by month", "how my time splits", "a fantasy map of my data"]) assert.ok(!looksLikeData(s), s); });

test("a run of years or a span still leads with a line, not a two-point chart", () => {
  for (const q of ["sales across years from 2010 to 2023", "monthly sales over two years"]) assert.equal(top(q)[0], "line-crosshair", q);
});
