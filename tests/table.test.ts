import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { toTables, tableHtml, shortPublisher } from "../src/lib/table.ts";
import { fmt } from "../src/lib/fmt.ts";
import { dataTable } from "../scripts/pages.ts";

const CH = new URL("../src/charts/", import.meta.url).pathname;
const load = (path: string) => ({ data: JSON.parse(readFileSync(`${CH}${path}/data.json`, "utf8")), meta: JSON.parse(readFileSync(`${CH}${path}/meta.json`, "utf8")) });
const labels = (t: ReturnType<typeof toTables>, i = 0) => t.tables[i].cols.map((c) => c.label);

test("dumbbell: one row per region, the two years as numeric columns", () => {
  const { data, meta } = load("compare/dumbbell"), t = toTables(data, meta);
  assert.equal(t.tables.length, 1);
  assert.deepEqual(labels(t), ["Region", "1950", "2023"]);
  assert.equal(t.tables[0].total, data.length);
  assert.deepEqual(t.tables[0].rows[0], [data[0].region, data[0].y1950, data[0].y2023]);
  assert.ok(t.tables[0].cols[1].num && !t.tables[0].cols[0].num);
});

test("bar race: a number list per country is laid against the top-level years, one row per year", () => {
  const { data, meta } = load("time/bar-race"), t = toTables(data, meta);
  assert.deepEqual(labels(t), ["Name", "Year", "Mt"]);
  assert.equal(t.tables[0].total, data.countries.length * data.years.length);
  const c = data.countries[0];
  assert.deepEqual(t.tables[0].rows[1], [c.name, data.years[1], c.mt[1]]);
  assert.ok(t.tables[0].cols[1].year, "years are not formatted as 1,950");
  assert.ok(!t.context.some((x) => x.label === "Years"), "the years list is used, not repeated as context");
});

test("waffle: flat rows keep their fields, and the year column reads as a year", () => {
  const { data, meta } = load("parts/waffle"), t = toTables(data, meta), html = tableHtml(t, meta.title, fmt);
  assert.deepEqual(labels(t), ["Continent", "People", "Year"]);
  assert.match(html, /<td class="n">4\.8 billion<\/td><td class="n">2023<\/td>/);
});

test("a map: ids and names stay text, each year of the slider becomes a column", () => {
  const { data, meta } = load("maps/map-year-slider"), t = toTables(data, meta);
  assert.deepEqual(labels(t), ["Name", ...data.years.map(String), "Id"], "codes go last so names and values lead");
  assert.equal(t.tables[0].rows[0][0], data.rows[0].name);
  assert.equal(t.tables[0].rows[0][1], data.rows[0].v[0]);
  const w = load("maps/world-choropleth"), wt = toTables(w.data, w.meta);
  assert.equal(wt.tables[0].total, w.data.length);
});

test("a hierarchy: one row per node with its group path; root values become context", () => {
  const { data, meta } = load("hierarchy/icicle"), t = toTables(data, meta);
  assert.deepEqual(labels(t).slice(0, 2), ["Group", "Name"]);
  const asia = data.continents[0], first = asia.children[0];
  const row = t.tables[0].rows.find((r) => r[1] === first.name)!;
  assert.equal(row[0], asia.name);
  assert.deepEqual(t.context.map((c) => [c.label, c.value]), [["Year", data.year]]);
  const tree = load("hierarchy/collapsible-tree"), tt = toTables(tree.data, tree.meta);
  assert.ok(tt.tables[0].rows.some((r) => String(r[0]).includes(" › ")), "deep nodes carry their path");
});

test("nested records spread out with the parent's values repeated", () => {
  const { data, meta } = load("parts/share-or-count"), t = toTables(data, meta);
  assert.deepEqual(labels(t), ["Year", "Country", "Objects"]);
  assert.equal(t.tables[0].total, data.reduce((n: number, d: { parts: unknown[] }) => n + d.parts.length, 0));
});

test("table HTML: caption, column headers, row headers, numbers right-aligned, escaped, capped", () => {
  const { data, meta } = load("time/bar-race"), t = toTables(data, meta, 50);
  const html = tableHtml(t, `${meta.title} <b>`, fmt, { more: "/charts/bar-race.data.json" });
  assert.match(html, /<caption>[^<]+&lt;b&gt;<\/caption>/);
  assert.match(html, /<th scope="col">Name<\/th><th scope="col" class="n">Year<\/th>/);
  assert.match(html, /<tr><th scope="row">United States<\/th>/);
  assert.equal((html.match(/<tr>/g) || []).length, 51);
  assert.match(html, /The first 50 of 1,368 rows\. <a href="\/charts\/bar-race\.data\.json">All the data<\/a>/);
});

test("every chart's data makes at least one table or a context line, without throwing", () => {
  for (const fam of readdirSync(CH)) for (const id of readdirSync(`${CH}${fam}`)) {
    const { data, meta } = load(`${fam}/${id}`), t = toTables(data, meta);
    assert.ok(t.tables.length || t.context.length, `${id} has no table`);
    for (const tb of t.tables) assert.ok(tb.cols.length && tb.rows.every((r) => r.length === tb.cols.length), `${id}: ragged table ${tb.name}`);
  }
});

test("static chart pages carry the data table; short publisher names", () => {
  const { data, meta } = load("compare/dumbbell");
  const html = dataTable({ ...meta, __data: data });
  assert.match(html, /<table><caption>/);
  assert.match(html, /role="region" tabindex="0"/);
  assert.equal(shortPublisher("Our World in Data (Global Carbon Budget)"), "Our World in Data");
  assert.equal(shortPublisher("Wikipedia, citing the European Broadcasting Union"), "Wikipedia");
});
