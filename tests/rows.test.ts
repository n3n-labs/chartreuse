// The Studio's own data: Markdown tables, TSV, tidy numbers, plain-words issues and their one-click fixes (src/lib/rows.ts)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseRows, applyFix, extractTable, markdownTables, toNumber, plain } from "../src/lib/rows.ts";

const load = (p: string) => JSON.parse(readFileSync(new URL(`../src/charts/${p}`, import.meta.url), "utf8"));
const bar = { meta: load("compare/highlight-bar/meta.json"), ex: load("compare/highlight-bar/data.json") };
const area = { meta: load("time/area/meta.json"), ex: load("time/area/data.json") };
const P = (t: string, c = bar) => parseRows(t, c.meta, c.ex);

test("a Markdown table with an alignment row, pipes at the ends, escaped pipes, bold and links", () => {
  const md = "Some notes first.\n\n| Country | kg |\n|:--------|---:|\n| **Argentina** | 115.1 |\n| [Brazil](https://x.org) | 89.8 |\n| A \\| B | `7` |\n\nAfter.";
  const p = P(md);
  assert.equal(p.format, "markdown"); assert.deepEqual(p.errors, []);
  assert.deepEqual(p.data, [{ country: "Argentina", kg: 115.1 }, { country: "Brazil", kg: 89.8 }, { country: "A | B", kg: 7 }]);
  // no pipes at the ends
  assert.deepEqual(P("country | kg\n--- | ---\nPeru | 3").data, [{ country: "Peru", kg: 3 }]);
});

test("of several Markdown tables, the one whose header matches the chart's fields", () => {
  const md = "| name | age |\n|---|---|\n| a | 1 |\n\n| country | kg |\n|---|---|\n| Chile | 40 |\n";
  assert.equal(markdownTables(md).length, 2);
  assert.deepEqual(P(md).data, [{ country: "Chile", kg: 40 }]);
  const x = extractTable(md, bar.meta)!; assert.equal(x.index, 1); assert.equal(x.count, 2); assert.match(x.text, /^\| country \| kg \|/);
  assert.equal(extractTable("no table here", bar.meta), null);
});

test("numbers with thousands separators and percent signs; TSV, BOM, CRLF and empty rows", () => {
  assert.equal(toNumber("1,234.5"), 1234.5); assert.equal(toNumber("45%"), 45); assert.equal(toNumber("12,34"), null); assert.equal(toNumber("n/a"), null);
  const p = P("country,kg\nA,\"1,200\"\nB,45%\n");
  assert.deepEqual(p.data, [{ country: "A", kg: 1200 }, { country: "B", kg: 45 }]); assert.match(p.warnings.join(), /1,234 and 45%/);
  const tsv = P("\uFEFFyear\tgw\r\n2001\t1.5\r\n2002\t2\r\n", area);
  assert.equal(tsv.format, "tsv"); assert.deepEqual(tsv.data, [{ year: 2001, gw: 1.5 }, { year: 2002, gw: 2 }]);
  const gaps = P("country,kg\nA,1\n,\nB,2\n");
  assert.equal(gaps.data, null); assert.equal(gaps.issues[0].text, "Row 2 is empty."); assert.equal(gaps.issues[0].fix?.kind, "drop-empty");
  const fixed = applyFix("country,kg\nA,1\n,\nB,2\n", gaps.issues[0].fix!, bar.meta);
  assert.equal(fixed, "country,kg\nA,1\nB,2\n"); assert.deepEqual(P(fixed).errors, []);
  const mdGaps = "| country | kg |\n|---|---|\n| A | 1 |\n| | |\n| B | 2 |";
  assert.deepEqual(P(applyFix(mdGaps, P(mdGaps).issues[0].fix!, bar.meta)).data, [{ country: "A", kg: 1 }, { country: "B", kg: 2 }]);
});

test("plain issues by row and column, with your own row numbers", () => {
  const p = P("country,kg\nA,1\n,\nB,n/a\nC,\n");
  assert.deepEqual(p.issues.map((x) => x.text), ["Row 2 is empty.", 'Row 3, "kg": "n/a" is not a number.', 'Row 4, "kg": empty, needs a number.']);
  assert.equal(plain('row 4, kg: "kg" is "n/a", not a number'), 'Row 4, "kg": "n/a" is not a number');
});

test("a missing column names what was found, with a rename when one is close", () => {
  // "kgs" holds text (one "n/a"), so it can't pair with the number field by kind: the name is close, so offer the rename
  const t = "country,kgs\nA,1\nB,n/a\n", p = P(t);
  assert.equal(p.data, null);
  assert.equal(p.issues[0].text, 'Missing column "kg" (found: country, kgs).');
  assert.deepEqual(p.issues[0].fix, { kind: "rename", from: "kgs", to: "kg", label: 'Rename "kgs" to "kg"' });
  const after = P(applyFix(t, p.issues[0].fix!, bar.meta));
  assert.deepEqual(after.issues.map((x) => x.text), ['Row 2, "kg": "n/a" is not a number.']);
  // a far name: no fix offered
  assert.equal(P("country,weight\nA,1\nB,n/a\n").issues[0].fix, undefined);
  // JSON keys are renamed too
  const j = '[{"country":"A","Kg ":"x"}]', pj = P(j);
  assert.equal(pj.issues[0].fix?.kind, "rename"); assert.match(applyFix(j, pj.issues[0].fix!, bar.meta), /"kg": "x"/);
});

test("a time series from Markdown and CSV; the existing JSON path is unchanged", () => {
  assert.deepEqual(P("| Year | GW |\n| ---: | ---: |\n| 2,000 | 1.2 |\n| 2001 | 1.3 |", area).data, [{ year: 2000, gw: 1.2 }, { year: 2001, gw: 1.3 }]);
  assert.deepEqual(P('[{"year":2000,"gw":1}]', area).errors, []);
  assert.match(P("year,gw\n2000,-1\n", area).issues[0].text, /below zero/);
});

// ---------- every chart, odd input and big input (review of 8d4a6fb5) ----------
import { readdirSync } from "node:fs";
import { toCsv, decodeText } from "../src/lib/rows.ts";
const CHARTS = readdirSync(new URL("../src/charts/", import.meta.url), { withFileTypes: true }).filter((d) => d.isDirectory())
  .flatMap((f) => readdirSync(new URL(`../src/charts/${f.name}/`, import.meta.url)).map((id) => `${f.name}/${id}`))
  .flatMap((p) => { try { return [{ p, meta: load(`${p}/meta.json`), ex: load(`${p}/data.json`) }]; } catch { return []; } });

test("every chart's own data.json, pasted as JSON, has no errors or issues", () => {
  assert.ok(CHARTS.length > 200);
  for (const c of CHARTS) { const r = parseRows(JSON.stringify(c.ex), c.meta, c.ex); assert.deepEqual([r.errors, r.issues], [[], []], c.p); }
});

test("Load a sample: every flat chart's example as CSV reads back to its data.json", () => {
  const trim = (d: unknown) => JSON.parse(JSON.stringify(d), (_, v) => (typeof v === "string" ? v.trim() : v));
  let n = 0;
  for (const c of CHARTS) {
    const flat = Array.isArray(c.ex) && c.ex.length && c.ex.every((r: unknown) => r && typeof r === "object" && !Array.isArray(r) && Object.values(r as object).every((v) => v === null || typeof v !== "object"));
    if (!flat) continue; n++;
    const r = parseRows(toCsv(c.ex), c.meta, c.ex); assert.deepEqual(r.errors, [], c.p); assert.deepEqual(r.data, trim(c.ex), c.p);
  }
  assert.ok(n > 80, `${n} flat charts`);
});

test("JSON with null or list rows says so, never throws", () => {
  assert.match(P('[{"country":"A","kg":1}, null]').errors[0], /row 2 is null/);
  assert.match(P('[["A", 1]]').errors[0], /row 1 is a list/);
  assert.match(P("[".repeat(20000) + "]".repeat(20000)).errors[0], /nested too deeply|row 1/);
});

test("quoted CSV, semicolons, a Unicode minus, Markdown after a [ and tags left alone", () => {
  assert.deepEqual(P('country,kg\n"Korea, South",5\n"Line\nbreak",6\n').data, [{ country: "Korea, South", kg: 5 }, { country: "Line\nbreak", kg: 6 }]);
  assert.deepEqual(P("country;kg\nA;1\nB;2").data, [{ country: "A", kg: 1 }, { country: "B", kg: 2 }]);
  assert.deepEqual(P("year,gw\n2000,−1.5\n", area).issues.map((x) => x.text), [P("year,gw\n2000,-1.5\n", area).issues[0].text]);
  const md = "[draft] meat table\n\n| country | kg |\n|---|---|\n| A<b and c>d | 1 |\n| <b>B</b> | 2 |";
  assert.equal(P(md).format, "markdown"); assert.deepEqual(P(md).data, [{ country: "A<b and c>d", kg: 1 }, { country: "B", kg: 2 }]);
  // a separator line with a different number of cells is not a table
  assert.equal(markdownTables("| a | b |\n|---|\n| 1 | 2 |").length, 0);
  // 45% is tidied only in columns the chart reads as numbers
  const lol = { meta: { id: "x", fields: [{ name: "name", type: "category" }, { name: "v", type: "number" }] }, ex: [{ name: "a", v: 1, note: "x" }] };
  assert.deepEqual(parseRows("name,v,note\nb,45%,12%\n", lol.meta as never, lol.ex).data, [{ name: "b", v: 45, note: "12%" }]);
  // ids like "01" stay text when the chart's are text
  const ids = { meta: { id: "y", fields: [{ name: "id", type: "id" }, { name: "v", type: "number" }] }, ex: [{ id: "01", v: 1 }] };
  assert.deepEqual(parseRows("id,v\n01,2\n", ids.meta as never, ids.ex).data, [{ id: "01", v: 2 }]);
  // no rows: no "Missing column"
  assert.ok(!P("country,weight\n").issues.some((x) => /Missing column/.test(x.text)));
  // UTF-16 files decode; binary doesn't
  const u16 = new Uint8Array([0xff, 0xfe, ...[..."a,b"].flatMap((c) => [c.charCodeAt(0), 0])]);
  assert.equal(decodeText(u16.buffer), "a,b"); assert.equal(decodeText(new Uint8Array([0x89, 0x50, 0, 0]).buffer), null);
});

test("big input finishes quickly: 150,000 bad rows, 40,000 '<' and '[' cells", () => {
  let t = Date.now();
  const bad = P("country,kg\n" + "A,n/a\n".repeat(150000));
  assert.ok(Date.now() - t < 4000, `150k rows took ${Date.now() - t} ms`);
  assert.ok(bad.issues.length <= 52); assert.match(bad.issues.at(-1)!.text, /149950 more cells/);
  t = Date.now();
  P("| country | kg |\n|---|---|\n" + `| ${"<".repeat(40000)} | 1 |\n| ${"[".repeat(40000)} | 2 |\n| ${"[a](".repeat(1500)} | 3 |\n| ${"<b ".repeat(600)} | 4 |\n`);
  assert.ok(Date.now() - t < 2000, `odd cells took ${Date.now() - t} ms`);
});
