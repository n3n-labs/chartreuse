// Every magnitude 5+ earthquake of 2025: latitude, longitude, magnitude (USGS Earthquake Hazards Program, ComCat FDSN event service).
import { writeFileSync } from "node:fs";
const j = await (await fetch("https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=2025-01-01&endtime=2026-01-01&minmagnitude=5")).json();
const d = j.features.map((f) => [+f.geometry.coordinates[0].toFixed(1), +f.geometry.coordinates[1].toFixed(1), f.properties.mag]);
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d));
console.log(d.length);
