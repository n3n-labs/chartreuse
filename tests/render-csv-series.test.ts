// CSV for "years plus one series per item" charts (bar-race, bump-chart, line charts): wide or long rows pivot into the shape.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { csvParse } from "d3";
// @ts-expect-error plain .mjs
import { seriesShape, pivotSeries } from "../cli/render.mjs";

const example = (id: string, fam: string) => JSON.parse(readFileSync(`src/charts/${fam}/${id}/data.json`, "utf8"));

test("bar-race's example is a series shape; a list of rows is not", () => {
  assert.deepEqual(seriesShape(example("bar-race", "time")), { list: "countries", name: "name", values: "mt" });
  assert.equal(seriesShape([{ a: 1 }]), undefined);
});

test("wide CSV: name, 2000, 2001", () => {
  const d = pivotSeries(csvParse("name,2000,2001,2002\nA,1,2,3\nB,3,2,1\n"), { list: "countries", name: "name", values: "mt" });
  assert.deepEqual(d, { years: [2000, 2001, 2002], countries: [{ name: "A", mt: [1, 2, 3] }, { name: "B", mt: [3, 2, 1] }] });
});

test("long CSV: year, name, value in any order; gaps are 0", () => {
  const d = pivotSeries(csvParse("country,year,emissions\nA,2001,2\nA,2000,1\nB,2000,3\n"), { list: "countries", name: "name", values: "mt" });
  assert.deepEqual(d, { years: [2000, 2001], countries: [{ name: "A", mt: [1, 2] }, { name: "B", mt: [3, 0] }] });
});

test("other columns get a clear error", () => {
  assert.throws(() => pivotSeries(csvParse("a,b\nx,1\n"), { list: "l", name: "n", values: "v" }, "x.csv", "bar-race"), /name, 2000, 2001/);
});
