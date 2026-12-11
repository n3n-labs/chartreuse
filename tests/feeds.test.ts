// Every feed in the pool, run on a saved real response (tests/fixtures/feeds, from scripts/feed-samples.ts): it must turn it
// into rows of the right shape with a headline and a source link; and a feed given a broken response must throw, so the
// fallback chain moves on. Plus the rotation: same date, same feed for everyone; no repeats for two weeks; Tue 15 Dec 2026.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { FEEDS } from "../src/lib/feeds.ts";
import { feedIndex, feedOrder, MIN_GAP } from "../src/lib/rotation.ts";

const sample = (id: string) => JSON.parse(readFileSync(new URL(`./fixtures/feeds/${id}.json`, import.meta.url), "utf8")) as { day: string; res: any[] };

test("the pool has 15 to 20 feeds with unique ids", () => {
  assert.ok(FEEDS.length >= 15 && FEEDS.length <= 20, `${FEEDS.length} feeds`);
  assert.equal(new Set(FEEDS.map((f) => f.id)).size, FEEDS.length);
});

for (const f of FEEDS) {
  test(`feed ${f.id}: saved sample becomes rows, a headline and a source`, () => {
    assert.ok(existsSync(new URL(`./fixtures/feeds/${f.id}.json`, import.meta.url)), "run scripts/feed-samples.ts");
    const { day, res } = sample(f.id), d = new Date(day), got = f.parse(res, d);
    assert.equal(got.shape, f.shape);
    assert.ok(got.title.length > 20 && got.title.length < 200, got.title);
    assert.ok(!/NaN|undefined|Infinity|null/.test(got.title + got.subtitle), got.title);
    assert.match(got.source.url, /^https:\/\//);
    assert.ok(got.source.publisher && got.source.license && got.source.retrieved === day.slice(0, 10));
    if (f.shape === "ranked-items") { const rows = got.rows as { country: string; share: number }[]; assert.ok(rows.length >= 3 && rows.length <= 12); assert.ok(rows.every((r) => r.country && isFinite(r.share) && r.share >= 0)); assert.deepEqual(rows.map((r) => r.share), rows.map((r) => r.share).sort((a, b) => b - a)); }
    if (f.shape === "series-over-time") { const r = got.rows as { years: number[]; series: { name: string; values: number[] }[] }; assert.ok(r.series.length >= 4 && r.series.length <= 8); assert.ok(r.series.every((s) => s.values.length === r.years.length && s.values.every(isFinite))); assert.ok(got.hints?.focus && r.series.some((s) => s.name === got.hints!.focus)); }
    if (f.shape === "places-with-size") { const rows = got.rows as any[]; assert.ok(rows.length >= 6); assert.ok(rows.every((r) => r.place && isFinite(r.mag) && Math.abs(r.lat) <= 90 && Math.abs(r.lon) <= 180)); }
  });
  test(`feed ${f.id}: a broken response throws, so the next feed gets its turn`, () => {
    const d = new Date(sample(f.id).day);
    assert.throws(() => f.parse(f.urls(d).map(() => ({})), d));
    assert.throws(() => f.parse(f.urls(d).map(() => []), d));
  });
  test(`feed ${f.id}: no key in the URL, https only`, () => {
    for (const u of f.urls(new Date("2026-12-15T10:00:00Z"))) { assert.match(u, /^https:\/\//); assert.ok(!/key|token|secret/i.test(u), u); }
  });
}

const n = FEEDS.length, start = Date.UTC(2026, 11, 1), at = (i: number) => new Date(start + i * 864e5);

test("same date, same feed: any time of day, any order of asking", () => {
  for (let i = 0; i < 60; i++) { const a = feedIndex(new Date(start + i * 864e5), n), b = feedIndex(new Date(start + i * 864e5 + 86399e3), n); assert.equal(a, b); }
  const first = feedIndex(at(40), n); feedIndex(at(900), n); assert.equal(feedIndex(at(40), n), first);
});

test("a feed doesn't come back within two weeks, for five years", () => {
  const last = new Map<number, number>(); let min = Infinity;
  for (let i = 0; i < 365 * 5; i++) { const f = feedIndex(at(i), n); if (last.has(f)) min = Math.min(min, i - last.get(f)!); last.set(f, i); }
  assert.ok(min >= MIN_GAP, `closest repeat ${min} days`);
});

test("every feed gets its turn in each cycle, and the fallback order covers the whole pool", () => {
  const from = at(0).getTime() / 864e5, a = from - (from % n); // a whole cycle: day numbers a .. a+n-1
  assert.equal(new Set(Array.from({ length: n }, (_, i) => feedIndex(new Date((a + i) * 864e5), n))).size, n);
  const o = feedOrder(at(5), n); assert.equal(new Set(o).size, n); assert.equal(o[0], feedIndex(at(5), n)); assert.equal(o[1], feedIndex(at(6), n));
});

test("Tue 15 Dec 2026 (Show HN day) lands on the earthquake bubble map", () => {
  const d = new Date("2026-12-15T00:00:00Z"); assert.equal(d.getUTCDay(), 2);
  assert.equal(FEEDS[feedIndex(d, n)].id, "usgs-quakes");
  assert.equal(FEEDS[feedIndex(new Date("2026-12-15T23:59:59Z"), n)].id, "usgs-quakes");
});

test("air quality: a missing hour is carried forward, not drawn as clean air", () => {
  const f = FEEDS.find((x) => x.id === "air-quality-day")!, { day, res } = sample(f.id), d = new Date(day);
  const broken = JSON.parse(JSON.stringify(res)); broken[0][0].hourly.pm2_5[5] = null; broken[0][0].hourly.pm2_5[23] = null;
  const rows = f.parse(broken, d).rows as { series: { name: string; values: number[] }[] }, v = rows.series[0].values;
  assert.equal(v[5], v[4]); assert.equal(v[23], v[22]);
});
