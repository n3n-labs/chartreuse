// USGS: magnitude 4.5+ earthquakes in the past 30 days -> hours between one and the next.
import { writeFileSync } from "node:fs";
const t = await (await fetch("https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_month.csv")).text();
const rows = t.trim().split("\n").slice(1).map((l) => l.split(","));
const times = rows.map((r) => Date.parse(r[0])).sort((a, b) => a - b);
const gaps = times.slice(1).map((t, i) => +((t - times[i]) / 3.6e6).toFixed(2));
writeFileSync(new URL("data.json", import.meta.url), JSON.stringify({ from: new Date(times[0]).toISOString().slice(0, 10), to: new Date(times.at(-1)).toISOString().slice(0, 10), quakes: times.length, gapsHours: gaps }));
console.log(times.length, gaps.slice(0, 10));
