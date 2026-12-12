// Your rows get your words in the Studio (src/lib/ownlabels.ts): the title, units and axis words from your column names,
// never the example's title, how-to-read line, subtitle, note, eyebrow, underline or callouts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { parseRows, toCsv } from "../src/lib/rows.ts";
import { ownLabels, withOwnLabels, titleFor, unitOf, COPY_KEYS } from "../src/lib/ownlabels.ts";
import { fieldFmt } from "../src/lib/fmt.ts";

const root = new URL("../src/charts/", import.meta.url), all: any[] = [], data = new Map<string, unknown>();
for (const f of readdirSync(root)) for (const c of readdirSync(new URL(`${f}/`, root))) {
  try { const m = JSON.parse(readFileSync(new URL(`${f}/${c}/meta.json`, root), "utf8")); all.push(m);
    data.set(m.id, JSON.parse(readFileSync(new URL(`${f}/${c}/data.json`, root), "utf8"))); } catch {} }
const byId = new Map(all.map((m) => [m.id, m]));
const FRUIT = "fruit,sold\napples,40\npears,12\nplums,30\n";
const isFlatRow = (r: unknown) => !!r && typeof r === "object" && !Array.isArray(r) && Object.values(r).every((v) => v === null || typeof v !== "object");

test("a unit only when the header names one", () => {
  for (const [h, u] of [["sold", ""], ["Share (%)", "%"], ["share %", "%"], ["Share, percent", "%"], ["Weight (kg)", "kg"], ["Price [$]", "$"], ["Revenue (USD)", "USD"], ["growth pct", "%"], ["orders (count) by day", ""]] as const)
    assert.equal(unitOf(h), u, h);
});

test("fruit counts in sorted bars: title and axis words from the columns, no %", () => {
  const meta = byId.get("sorted-bars"), p = parseRows(FRUIT, meta, data.get("sorted-bars"));
  assert.deepEqual(p.errors, []); assert.deepEqual(p.columns, { country: "fruit", share: "sold" });
  const m = withOwnLabels(meta, p.data, p.columns);
  assert.equal(m.title, "Sold by fruit");
  assert.equal(m.howToRead, ""); assert.equal(m.subtitle, ""); assert.deepEqual(m.annotations, []); assert.deepEqual(m.hints, {});
  const share = m.fields.find((f) => f.name === "share")!;
  assert.equal(share.description, "sold"); assert.equal(share.unit, ""); assert.equal(share.format, undefined);
  assert.equal(fieldFmt(m, "share")(40), "40", "no % on fruit counts");
  assert.equal(m.fields.find((f) => f.name === "country")!.description, "fruit");
  // a header that says percent reads as one
  const q = parseRows("fruit,share of sales (%)\napples,40\npears,60\n", meta, data.get("sorted-bars"));
  const m2 = withOwnLabels(meta, q.data, q.columns);
  assert.equal(m2.title, "Share of sales (%) by fruit"); assert.equal(fieldFmt(m2, "share")(40), "40%");
});

test("titles: several numbers, no label, nothing", () => {
  const meta = { fields: [{ name: "year", type: "year" }, { name: "a", type: "number" }, { name: "b", type: "number" }] } as any;
  assert.equal(titleFor(meta, { year: "Year", a: "exports", b: "imports" }, [{ year: 2020, a: 1, b: 2 }]), "Exports and imports by Year");
  assert.equal(titleFor(meta, { a: "exports" }, [{ a: 1 }]), "Exports");
  assert.equal(titleFor(meta, { x: "w", y: "x", z: "y", q: "z" }, [{ x: 1, y: 2, z: 3, q: 4 }]), "W, x and 2 more");
  assert.equal(titleFor(meta, {}, []), "Your data");
  // JSON in the chart's own nested shape: no columns, so only cleared copy and a plain title
  const tree = byId.get("sankey"), o = ownLabels(tree, data.get("sankey"));
  assert.equal(o.title, "Your data"); assert.equal(o.fields, undefined);
});

test("every chart that takes rows: your columns give the words, none of the example's stay, and the rows still check", () => {
  let n = 0;
  for (const meta of all) {
    const ex = data.get(meta.id); if (!Array.isArray(ex) || !ex.length || !ex.every(isFlatRow)) continue;
    // the example's own rows under your column names (the chart's, in capitals: still matched by name)
    const cols = [...new Set(ex.flatMap((r: any) => Object.keys(r)))];
    let csv = toCsv(ex as Record<string, unknown>[]).replace(/^[^\n]*/, cols.map((c) => `My ${c}`).join(","));
    let p = parseRows(csv, meta, ex);
    if (p.errors.length) { csv = toCsv(ex as Record<string, unknown>[]); p = parseRows(csv, meta, ex); } // renamed columns can be ambiguous: the chart's own names
    assert.deepEqual(p.errors, [], `${meta.id}: example rows read`);
    assert.ok(p.columns, `${meta.id}: columns`);
    const m = withOwnLabels(meta, p.data, p.columns);
    assert.notEqual(m.title, meta.title, meta.id); assert.ok(m.title.length > 0, meta.id);
    for (const k of COPY_KEYS) if (k !== "title" && meta[k]) assert.ok(!m[k], `${meta.id}: ${k} cleared`);
    assert.deepEqual(m.annotations, [], meta.id); assert.deepEqual(m.hints, {}, meta.id);
    const shown = JSON.stringify([m.title, m.howToRead, m.subtitle, m.fields.map((f: any) => f.description)]);
    assert.ok(!shown.includes(meta.title), `${meta.id}: example title left`);
    for (const f of m.fields) if (p.columns![f.name]) assert.equal(f.description, p.columns![f.name], `${meta.id}.${f.name}: axis words`);
    // the relabelled meta still takes the rows (percent-only fields stay percent)
    assert.deepEqual(parseRows(csv, m, ex).errors, [], `${meta.id}: rows still check`);
    n++;
  }
  assert.ok(n >= 90, `${n} flat charts`);
});
