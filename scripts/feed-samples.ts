// Saves one real response per feed (every URL it asks for) to tests/fixtures/feeds/<id>.json, for tests/feeds.test.ts.
// Run: node --experimental-strip-types --no-warnings scripts/feed-samples.ts [YYYY-MM-DD]   (the day the samples are for; default today, UTC)
import { writeFileSync } from "node:fs";
import { FEEDS } from "../src/lib/feeds.ts";

// Keep only what each parser reads, so the fixtures stay small.
const slim: Record<string, (r: any[]) => any[]> = { "wikipedia-most-read": (r) => [{ mostread: r[0].mostread }], "wikipedia-on-this-day": (r) => [{ selected: r[0].selected }], "eonet-events": (r) => [{ events: r[0].events.map((e: any) => ({ categories: e.categories })) }] };
const day = process.argv[2] ? new Date(`${process.argv[2]}T12:00:00Z`) : new Date();
for (const f of FEEDS) {
  try {
    const res = await Promise.all(f.urls(day).map(async (u) => { try { for (let t = 0; t < 4; t++) { const r = await fetch(u, { headers: { Origin: "https://chartreuse.dev" } }); if (r.ok) return r.json(); if (t === 3) throw new Error(`${r.status} ${u}`); await new Promise((ok) => setTimeout(ok, 1500)); } } catch (e) { if (f.urls(day).length === 1) throw e; return null; } })); // a feed with several URLs may lose some (the parser says how many it needs)
    const out = (slim[f.id] || ((r) => r))(res);
    f.parse(out, day); // refuse to save a response the feed can't read
    writeFileSync(new URL(`../tests/fixtures/feeds/${f.id}.json`, import.meta.url), JSON.stringify({ day: day.toISOString(), res: out }) + "\n");
    console.log("saved", f.id);
  } catch (e) { console.log("FAILED", f.id, String(e)); }
}
