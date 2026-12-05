// USGS-produced data are public domain: https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits
// Run from any directory: node src/charts/spread/normal-qq/fetch.mjs
import { writeFileSync } from "node:fs";
const url = "https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=2024-01-01&endtime=2025-01-01&minmagnitude=7&orderby=time-asc";
const response = await fetch(url);
if (!response.ok) throw new Error(`USGS HTTP ${response.status}`);
const source = await response.json();
// label each quake by where it was, as readers know it: "southern Peru", not "us7000n05d" (USGS place, its "120 km NW of" dropped)
const where = (p) => String(p ?? "").replace(/^[\d.]+\s*km\s+[NSEW]{1,3}\s+of\s+/i, "").replace(/^\d{4}\s+|\s+Earthquake$/gi, "").trim();
const rows = source.features.map((f) => ({ label: where(f.properties.place) || f.id, value: f.geometry.coordinates[2] }));
// two quakes near one place get their dates
const n = rows.reduce((m, r) => m.set(r.label, (m.get(r.label) ?? 0) + 1), new Map());
rows.forEach((r, i) => { if (n.get(r.label) > 1) r.label += `, ${new Date(source.features[i].properties.time).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })}`; });
if (!rows.length || rows.some((r) => !r.label || !Number.isFinite(r.value))) throw new Error("Missing place or depth");
writeFileSync(new URL("data.json", import.meta.url), JSON.stringify(rows, null, 2) + "\n");
console.log(`${rows.length} earthquake depths, copied without rounding`);
