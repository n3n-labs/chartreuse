// Labels (src/lib/types.ts LABELS): every chart carries 1 to 3 judged ones in meta.json, and labelsOf adds mobile, interactive
// and pointers from the fields they come from, so a filter on Browse never disagrees with the chart.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { LABELS, labelsOf } from "../src/lib/types.ts";

const CH = new URL("../src/charts", import.meta.url).pathname;
const metas = readdirSync(CH).flatMap((f) => readdirSync(join(CH, f)).map((id) => join(CH, f, id, "meta.json"))).filter(existsSync).map((p) => JSON.parse(readFileSync(p, "utf8")));
const own = new Set<string>(LABELS.filter((l) => l.own).map((l) => l.id));

test("every chart has 1 to 3 judged labels from the list", () => {
  for (const m of metas) {
    assert.ok(Array.isArray(m.labels) && m.labels.length >= 1 && m.labels.length <= 3, `${m.id}: labels`);
    for (const l of m.labels) assert.ok(own.has(l), `${m.id}: ${l} is not a judged label`);
  }
});

test("labelsOf adds mobile, interactive and pointers from the chart's own fields", () => {
  assert.deepEqual(labelsOf({ mobile: "adapts", interactive: ["drag"], annotations: [{ type: "callout", at: 1, text: "x" }], labels: ["gravity"] }), ["mobile", "interactive", "gravity", "pointers"]);
  assert.deepEqual(labelsOf({ mobile: "desktop", labels: ["classic"] }), ["classic"]);
});

test("charts with physics settings are labelled physics or gravity", () => {
  for (const m of metas) if (m.physics?.length) assert.ok(m.labels.includes("physics") || m.labels.includes("gravity"), m.id);
});

test("labels stay off the home page: its cards never ask for them", () => {
  const src = (p: string) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");
  assert.match(src("components/ChartFrame.tsx"), /labels = false/);
  assert.match(src("components/ChartFrame.tsx"), /\{labels && <CardLabels/);
  const cards = src("pages/Home.tsx").match(/<ChartFrame[^>]*>/g) ?? [];
  assert.ok(cards.length > 0);
  for (const c of cards) assert.doesNotMatch(c, /\blabels\b/);
  assert.doesNotMatch(src("pages/Home.tsx"), /labelsOf|\bLABELS\b|\?label=/);
});
