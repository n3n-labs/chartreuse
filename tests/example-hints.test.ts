// The example's words stay with the example's data (src/lib/example.ts): an installed meta.json is stamped with its example,
// and mount() leaves meta.hints out when the rows are someone else's. Muse's report (2026-12-09): stacked-100 printed the
// plastic-waste sentence ("was recycled … the rest was buried, burned or lost") over a count of news stories.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fingerprint, stampOf, hintsFor } from "../src/lib/example.ts";

const dir = "src/charts/parts/stacked-100";
const meta = JSON.parse(readFileSync(`${dir}/meta.json`, "utf8")), example = JSON.parse(readFileSync(`${dir}/data.json`, "utf8"));
const installed = { ...meta, example: stampOf(example, meta.hints, [meta.title, meta.howToRead]) };
const news = [{ fate: "Research & reports", tonnes: 8, year: 2026 }, { fate: "Project picks", tonnes: 5, year: 2026 }, { fate: "Product updates", tonnes: 4, year: 2026 }];

test("the example's own data keeps its hints", () => {
  assert.deepEqual(hintsFor(installed, example), { hints: meta.hints, dropped: [], words: false });
  assert.equal(fingerprint(JSON.parse(JSON.stringify(example))), installed.example.data, "same rows, parsed again: same stamp");
});

test("other data drops the example's hints and says which", () => {
  const r = hintsFor(installed, news);
  assert.deepEqual(r.hints, {});
  assert.deepEqual(r.dropped.sort(), ["headlineVerb", "restNote"]);
  assert.equal(r.words, true, "still the example's title: mount warns");
  assert.equal(hintsFor({ ...installed, title: "Research led the day" }, news).words, false);
});

test("hints the user gives (mount's hints option, or an edited meta.hints) stay", () => {
  assert.deepEqual(hintsFor(installed, news, { headlineVerb: "were product updates" }), { hints: { headlineVerb: "were product updates" }, dropped: ["restNote"], words: true });
  const edited = { ...installed, hints: { headlineVerb: "were product updates" } };
  assert.deepEqual(hintsFor(edited, news).hints, edited.hints);
});

test("a meta.json without a stamp (the site's own, or an older install) is left as it was", () => {
  assert.deepEqual(hintsFor(meta, news).hints, meta.hints);
});
