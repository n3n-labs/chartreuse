// Chart suggestions for the Studio's own rows (src/lib/suggest.ts): the rows' shape into suggest_charts' ranking, then only
// charts the rows actually fit
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { parseRows, readAnyRows } from "../src/lib/rows.ts";
import { suggestInput, rankFor, suggestionsFor, MAX_SUGGESTIONS } from "../src/lib/suggest.ts";
import { profile } from "../src/lib/profile.ts";

const root = new URL("../src/charts/", import.meta.url), all: any[] = [], data = new Map<string, unknown>();
for (const f of readdirSync(root)) for (const c of readdirSync(new URL(`${f}/`, root))) {
  try { const m = JSON.parse(readFileSync(new URL(`${f}/${c}/meta.json`, root), "utf8")); all.push(m);
    try { data.set(m.id, JSON.parse(readFileSync(new URL(`${f}/${c}/data.json`, root), "utf8"))); } catch {} } catch {} }
const load = async (id: string) => data.get(id);
const MONTHS = "month,sales\nJan,10\nFeb,14\nMar,9\nApr,20\nMay,22\nJun,30\n";
const YEARS = "year,sales\n2019,10\n2020,14\n2021,9\n2022,20\n";
const byId = new Map(all.map((m) => [m.id, m]));

test("any table becomes plain rows: CSV, TSV, semicolons, Markdown, JSON; empty rows dropped", () => {
  const want = [{ team: "A", n: "4" }, { team: "B", n: "5" }];
  assert.deepEqual(readAnyRows("team,n\nA,4\n\nB,5\n"), want);
  assert.deepEqual(readAnyRows("team\tn\nA\t4\nB\t5"), want);
  assert.deepEqual(readAnyRows("team;n\nA;4\nB;5"), want);
  assert.deepEqual(readAnyRows("| team | n |\n|---|---|\n| A | 4 |\n| B | 5 |"), want);
  assert.deepEqual(readAnyRows('[{"team":"A","n":4},{}]'), [{ team: "A", n: 4 }]);
});

test("text that isn't rows yet gives no input (fix it first)", () => {
  for (const t of ["", "   ", "team,team\nA,1", "team,\nA,1", "only,a header", "[1,2,3]", "{not json"]) assert.equal(suggestInput(t), null, t);
});

test("the input is what suggest_charts takes: no words, the rows as a JSON sample, and it profiles like the rows", () => {
  const i = suggestInput(MONTHS)!;
  assert.equal(i.need, ""); assert.equal(i.rows, 6);
  const p = profile(i.sample);
  assert.deepEqual(p.fields.map((f) => [f.name, f.type]), [["month", "date"], ["sales", "number"]]);
  assert.ok(p.families.includes("time"));
  // a Markdown table profiles the same as the CSV
  assert.equal(suggestInput("| month | sales |\n|---|---|\n| Jan | 10 |\n| Feb | 14 |")!.sample, JSON.stringify([{ month: "Jan", sales: "10" }, { month: "Feb", sales: "14" }]));
  // a long file: the profile sees at most 1,000 rows, the count says them all
  const big = "x,y\n" + Array.from({ length: 1500 }, (_, i) => `${i},${i * 2}`).join("\n");
  const b = suggestInput(big)!; assert.equal(b.rows, 1500); assert.equal(JSON.parse(b.sample).length, 1000);
});

test("ranking leaves out the chart already open and says the rows in plain words", () => {
  const r = rankFor(MONTHS, all, "line-crosshair")!;
  assert.match(r.about, /sales over 6 months/);
  assert.ok(r.hits.length > 0); assert.ok(!r.hits.some((h) => h.meta.id === "line-crosshair"));
  assert.equal(r.hits[0].meta.family, "time");
});

test("suggestions: at most five, each one reads the rows without errors, with a one-line why", async () => {
  for (const t of [MONTHS, YEARS, "fruit,sold\napples,40\npears,12\nplums,30", "country,2000,2020\nIndia,62,70\nChina,71,77\nPeru,70,76", "team,share\nA,40\nB,35\nC,25", "name,height,weight\na,170,60\nb,180,80\nc,165,55\nd,175,70"]) {
    const s = (await suggestionsFor(t, all, load))!;
    assert.ok(s.list.length >= 1 && s.list.length <= MAX_SUGGESTIONS, `${t.split("\n")[0]}: ${s.list.length}`);
    for (const x of s.list) { assert.match(x.why, /^Fits .*\.$/); assert.deepEqual(parseRows(t, byId.get(x.id), data.get(x.id)).errors, [], x.id); }
  }
  const time = (await suggestionsFor(YEARS, all, load))!.list;
  assert.equal(time.length, MAX_SUGGESTIONS); assert.equal(time[0].family, "time"); assert.equal(time[0].why, "Fits because it changes over time.");
  assert.equal((await suggestionsFor("team,share\nA,40\nB,35\nC,25", all, load))!.list[0].id, "stacked-100");
});

test("a table only meets charts with flat fields; the chart already open is left out", async () => {
  const r = rankFor(YEARS, all)!;
  assert.ok(!r.hits.some((h) => h.meta.fields.some((f: { name: string }) => /[.[]/.test(f.name))));
  assert.ok(!(await suggestionsFor(YEARS, all, load, "area"))!.list.some((x) => x.id === "area"));
});

test("no fitting chart: an empty list, not a guess", async () => {
  const s = (await suggestionsFor("word\nhello\nthere\nfriend", all, load))!;
  assert.deepEqual(s.list, []);
  assert.equal(await suggestionsFor("a,a\n1,2", all, load), null);
});
