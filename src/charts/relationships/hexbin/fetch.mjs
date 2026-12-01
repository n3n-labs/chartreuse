// Every magnitude 4.5+ earthquake, 1 Dec 2025 to 30 Nov 2026. USGS ANSS Comprehensive Catalog (public domain).
import { writeFileSync } from "node:fs";
const out = (d) => writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d));
const j = await (await fetch("https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=2025-12-01&endtime=2026-11-30&minmagnitude=4.5&orderby=magnitude&limit=20000")).json();
const d = { from: "2025-12-01", to: "2026-11-30", quakes: j.features.map((f) => [+f.geometry.coordinates[0].toFixed(1), +f.geometry.coordinates[1].toFixed(1), +f.properties.mag.toFixed(1), ((t) => (t.getUTCFullYear() - 2025) * 12 + t.getUTCMonth() - 11)(new Date(f.properties.time))]), biggest: j.features.slice(0, 5).map((f) => ({ place: f.properties.place, mag: f.properties.mag, time: new Date(f.properties.time).toISOString().slice(0, 10), lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] })) };
out(d); console.log(d.quakes.length, d.biggest);
