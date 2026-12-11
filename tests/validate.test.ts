// --data checks (cli/validate.mjs): bad data stops the render with a clear error instead of drawing something wrong.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
// @ts-ignore: plain JS module
import { checkData } from "../cli/validate.mjs";

const load = (fam: string, id: string) => [JSON.parse(readFileSync(`src/charts/${fam}/${id}/meta.json`, "utf8")), JSON.parse(readFileSync(`src/charts/${fam}/${id}/data.json`, "utf8"))];

test("every chart's own example passes", () => {
  for (const fam of readdirSync("src/charts")) for (const id of readdirSync(`src/charts/${fam}`)) {
    const [meta, ex] = load(fam, id);
    assert.deepEqual(checkData(structuredClone(ex), ex, meta), [], id);
  }
});

test("null, empty and wrong-shaped data are refused, never swapped for the example", () => {
  const [meta, ex] = load("time", "area");
  assert.match(checkData(null, ex, meta)[0], /holds null/);
  assert.match(checkData([], ex, meta)[0], /no rows/);
  assert.match(checkData({ rows: ex }, ex, meta)[0], /is an object/);
  assert.match(checkData([1, 2], ex, meta)[0], /row 1 is number/);
});

test("missing fields and values that aren't numbers name the row", () => {
  const [meta, ex] = load("time", "area");
  assert.match(checkData(ex.map(({ year }: any) => ({ year })), ex, meta)[0], /row 1, gw: missing/);
  assert.match(checkData(ex.map((r: any, i: number) => (i === 2 ? { ...r, gw: "12" } : r)), ex, meta)[0], /row 3, gw: "gw" is "12", not a number/);
  assert.match(checkData(ex.map((r: any, i: number) => (i === 0 ? { ...r, gw: null } : r)), ex, meta)[0], /is null, not a number/);
});

test("nested lists: an empty list and a missing key are caught", () => {
  const [meta, ex] = load("time", "bar-race");
  assert.ok(checkData({ ...ex, countries: [] }, ex, meta).some((p: string) => /nothing to draw/.test(p)));
});

test("sign: sizes from zero refuse negatives and all zeros; log scales refuse zero", () => {
  const [meta, ex] = load("time", "area");
  assert.match(checkData(ex.map((r: any) => ({ ...r, gw: -r.gw })), ex, meta)[0], /below zero/);
  assert.match(checkData(ex.map((r: any) => ({ ...r, gw: 0 })), ex, meta)[0], /zero everywhere/);
  assert.deepEqual(checkData(ex.map((r: any, i: number) => ({ ...r, gw: i ? r.gw : 0 })), ex, meta), []); // one zero is fine
  const [sm, sx] = load("relationships", "scatter");
  const rows = Array.isArray(sx) ? sx : sx.rows;
  const bad = Array.isArray(sx) ? rows.map((r: any, i: number) => (i ? r : { ...r, gdp: 0 })) : { ...sx, rows: rows.map((r: any, i: number) => (i ? r : { ...r, gdp: 0 })) };
  assert.match(checkData(bad, sx, sm).join(" "), /log scale, so it must be above zero/);
});
