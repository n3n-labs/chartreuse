// Units: number formatting and domains follow each field's unit and format, and the data (src/lib/fmt.ts); render's --unit/--format.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fieldFmt, niceDomain, fieldOf } from "../src/lib/fmt.ts";
// @ts-ignore: plain JS module
import { unitFields } from "../cli/render.mjs";
import { pathOf, mapField } from "../qa/units/transform.ts";

const meta = (unit: string, format?: any, extra = {}) => ({ id: "x", fields: [{ name: "rows[].v", type: "number", description: "", unit, format, ...extra }] });

test("formats by unit and format", () => {
  assert.equal(fieldFmt(meta("%", "percent"), "v")(34.4), "34.4%");
  assert.equal(fieldFmt(meta("orders", "count"), "v")(142.3), "142 orders");
  assert.equal(fieldFmt(meta("orders", "count"), "v").short(142.3), "142");
  assert.equal(fieldFmt(meta("USD", "currency"), "v")(1234567), "$1.23M");
  assert.equal(fieldFmt(meta("°C", "decimal"), "v")(1.23), "1.23°C");
  assert.equal(fieldFmt(meta("transistors", "compact"), "v")(2.3e9), "2.3B transistors");
  assert.equal(fieldFmt(meta("orders", "decimal"), "v")(0.0344), "0.034 orders");
  assert.equal(fieldFmt(meta("orders", "count"), "v")(NaN), "–");
});
test("finds fields by their last part", () => { assert.equal(fieldOf(meta("%"), "v")?.name, "rows[].v"); });
test("domains come from the data; 0–100 only for percent values that fit", () => {
  assert.deepEqual(niceDomain([18, 142], { name: "v", format: "count" }, { whole: true }), [0, 160]);
  assert.deepEqual(niceDomain([34, 87], { name: "v", format: "percent" }, { whole: true }), [0, 100]);
  assert.deepEqual(niceDomain([34, 187], { name: "v", format: "percent" }, { whole: true }), [0, 200]);
  assert.deepEqual(niceDomain([0.012, 0.031], undefined, { zero: false }), [0.012, 0.032]);
});
test("render --unit/--format set meta.fields", () => {
  const f = unitFields(meta("%", "percent"), { data: "r.json", unit: ["v=orders"], fieldFormat: ["v=count"] }, []);
  assert.deepEqual([f![0].unit, f![0].format], ["orders", "count"]);
  assert.throws(() => unitFields(meta("%", "percent", { percentOnly: true }), { data: "r.json", unit: ["v=orders"] }, []), /shares of a whole/);
  assert.throws(() => unitFields(meta("%"), { data: "r.json", fieldFormat: ["v=weird"] }, []), /one of/);
  assert.throws(() => unitFields(meta("%"), { unit: ["v=orders"] }, null), /your own data/);
});
test("audit transform rescales nested fields", () => {
  assert.deepEqual(mapField({ rows: [{ v: 2, y: 2020 }] }, pathOf("rows[].v"), (n) => n * 37), { rows: [{ v: 74, y: 2020 }] });
  assert.deepEqual(mapField({ m: [[1, 2]] }, pathOf("m"), (n) => n * 2), { m: [[2, 4]] });
});
