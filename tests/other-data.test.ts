// Every chart that used to take only its example's data has a fixture in qa/other-data/<id>.json: different names, counts,
// groups and periods in the same shape (or a second shape, meta.shapes). Each must get through key matching
// (cli/fields.mjs) and the --data checks (cli/validate.mjs) as is. The renders themselves: node qa/other-data.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
// @ts-ignore: plain JS modules
import { adaptKeys, parseFieldFlags } from "../cli/fields.mjs";
// @ts-ignore
import { checkData } from "../cli/validate.mjs";
// @ts-ignore: plain JS module
import { FIELDS } from "../qa/other-data.mjs";

const dirOf = (id: string) => readdirSync("src/charts").map((f) => `src/charts/${f}/${id}`).find((d) => existsSync(`${d}/meta.json`));

test("every other-data fixture fits its chart", () => {
  const ids = readdirSync("qa/other-data").filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5));
  assert.ok(ids.length >= 90, `${ids.length} fixtures`);
  for (const id of ids) {
    const d = dirOf(id); assert.ok(d, `no chart ${id}`);
    const meta = JSON.parse(readFileSync(`${d}/meta.json`, "utf8")), ex = JSON.parse(readFileSync(`${d}/data.json`, "utf8"));
    const data = JSON.parse(readFileSync(`qa/other-data/${id}.json`, "utf8"));
    const a = adaptKeys(data, ex, meta, parseFieldFlags(FIELDS[id] ?? []));
    assert.deepEqual(a.problems, [], id);
    assert.deepEqual(checkData(a.data, ex, meta), [], id);
  }
});
