// Every magnitude 6.5+ earthquake of 2025 (USGS Earthquake Hazards Program, ComCat FDSN event service).
import { writeFileSync } from "node:fs";
const j = await (await fetch("https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=2025-01-01&endtime=2026-01-01&minmagnitude=6.5&orderby=magnitude")).json();
const d = j.features.map((f) => ({ place: f.properties.place, mag: f.properties.mag, date: new Date(f.properties.time).toISOString().slice(0, 10), lon: +f.geometry.coordinates[0].toFixed(2), lat: +f.geometry.coordinates[1].toFixed(2), depth: Math.round(f.geometry.coordinates[2]) }));
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d, null, 1));
const E = (m) => 10 ** (1.5 * m + 4.8); console.log(d.length, d.slice(0, 3), E(d[0].mag) / d.slice(1).reduce((s, x) => s + E(x.mag), 0));
