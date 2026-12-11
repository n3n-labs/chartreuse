// The phone label (docs/mobile.md): every chart carries a valid meta.mobile, and phone-minded searches favour charts that work on mobile.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { checkMobile, loadAll } from "../scripts/catalog.ts";
import { search } from "../src/lib/search.ts";

const good = { mobile: "adapts", mobileNote: "Draws its own phone layout", mobileChecked: "2026-12-02", ratios: ["9:16", "4:5"], bestRatio: "9:16" };
test("checkMobile accepts a full verdict and names each problem", () => {
  assert.deepEqual(checkMobile(good), []);
  assert.deepEqual(checkMobile({ ...good, ratios: [] }), []);
  assert.equal(checkMobile({}).length, 5);
  assert.equal(checkMobile({ ...good, mobile: "yes", bestRatio: "3:2" }).length, 2);
  assert.ok(checkMobile({ ...good, mobileNote: "x".repeat(141) })[0].includes("mobileNote"));
  assert.ok(checkMobile({ ...good, ratios: ["21:9"] })[0].includes("ratios"));
});

test("every chart's meta.json has a valid phone and format verdict, and the catalogue carries it", () => {
  const { out, problems } = loadAll();
  assert.ok(out.length >= 200);
  assert.deepEqual(problems.filter((p) => /mobile|ratio/i.test(p.problem)), []);
  const cat = JSON.parse(readFileSync(new URL("../public/catalog.json", import.meta.url), "utf8"));
  for (const c of cat.charts) assert.ok(["works", "adapts", "desktop"].includes(c.mobile) && Array.isArray(c.ratios) && c.bestRatio, `${c.id} has no mobile/ratios in catalog.json`);
  assert.ok(cat.charts.some((c: any) => c.mobile !== "desktop") && cat.charts.some((c: any) => c.mobile === "desktop"));
});

const PUB = new URL("../public/charts/", import.meta.url);
const all = readdirSync(PUB).filter((f) => f.endsWith(".json") && !f.endsWith(".data.json")).map((f) => JSON.parse(readFileSync(new URL(f, PUB), "utf8")));
const share = (hits: ReturnType<typeof search>, n = 6) => hits.slice(0, n).filter((h) => h.meta.mobile === "works" || h.meta.mobile === "adapts").length / n;

test("a query about phones, reels or 9:16 lifts charts that work on mobile", () => {
  for (const q of ["revenue per product for a phone reel", "each country's population in a vertical 9:16 video", "share of votes, mobile post"]) {
    const plain = search(q.replace(/for a phone reel|in a vertical 9:16 video|, mobile post/, ""), all), phone = search(q, all);
    assert.ok(share(phone) >= share(plain), `${q}: ${share(phone)} < ${share(plain)}`);
    assert.ok(share(phone, 3) > 0, `${q}: top 3 ${phone.slice(0, 3).map((h) => h.meta.id)} has no chart that works on mobile`);
  }
});
