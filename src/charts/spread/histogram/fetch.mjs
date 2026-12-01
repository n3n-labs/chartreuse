// USGS: every magnitude 2.5+ earthquake in the past 30 days -> magnitudes (one decimal).
import { writeFileSync } from "node:fs";
const t = await (await fetch("https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_month.csv")).text();
const rows = t.trim().split("\n").slice(1).map((l) => l.split(","));
const mags = rows.filter((r) => r[14] === "earthquake" || /earthquake/.test(r.join(","))).map((r) => +(+r[4]).toFixed(1)).filter((m) => m >= 2.5);
const times = rows.map((r) => r[0]).sort();
writeFileSync(new URL("data.json", import.meta.url), JSON.stringify({ from: times[0].slice(0, 10), to: times.at(-1).slice(0, 10), magnitudes: mags }));
console.log(mags.length, times[0], times.at(-1));
