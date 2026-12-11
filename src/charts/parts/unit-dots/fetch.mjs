// node src/charts/parts/unit-dots/fetch.mjs: every magnitude 6+ earthquake in 2024 (USGS ComCat).
import { writeFileSync } from "node:fs";
const j = await (await fetch("https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=2024-01-01&endtime=2025-01-01&minmagnitude=6&orderby=time-asc")).json();
const out = j.features.filter((f) => f.properties.type === "earthquake").map((f) => ({
  place: f.properties.place, mag: f.properties.mag, depth: Math.round(f.geometry.coordinates[2] * 10) / 10,
  date: new Date(f.properties.time).toISOString().slice(0, 10), tsunami: f.properties.tsunami,
}));
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(out));
console.log(out.length, out.slice(0, 3), Math.max(...out.map((q) => q.mag)));
