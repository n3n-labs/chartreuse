// Monthly mean CO2 at Mauna Loa, NOAA Global Monitoring Laboratory (public domain). Writes data.json: one row of 12 months per full year.
import { writeFileSync } from "node:fs";
const t = await (await fetch("https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_mm_mlo.csv")).text();
const rows = t.split("\n").filter((l) => /^\d{4},/.test(l)).map((l) => l.split(",")).map((r) => ({ y: +r[0], m: +r[1], v: +r[3] }));
const years = [...new Set(rows.map((r) => r.y))].filter((y) => rows.filter((r) => r.y === y && r.v > 0).length === 12);
const out = years.map((y) => ({ year: y, ppm: rows.filter((r) => r.y === y).sort((a, b) => a.m - b.m).map((r) => r.v) }));
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(out));
console.log(out.length, out[0], out.at(-1));
