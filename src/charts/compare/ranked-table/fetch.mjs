// Refresh data.json: every magnitude 7 or larger earthquake in 2025 (USGS Earthquake Hazards Program, ComCat).
import { writeFileSync } from "node:fs";
const save = (o) => { writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(o, null, 1)); console.log(JSON.stringify(o).slice(0, 2500)); };
const j = await (await fetch("https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=2025-01-01&endtime=2026-01-01&minmagnitude=7&orderby=magnitude")).json();
save(j.features.map((f) => ({ place: f.properties.place, mag: f.properties.mag, depth: +f.geometry.coordinates[2].toFixed(1), date: new Date(f.properties.time).toISOString().slice(0, 10), tsunami: f.properties.tsunami, url: f.properties.url })));
