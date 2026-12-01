// Refresh data.json: every earthquake of magnitude 2.5 or more worldwide in the past seven days (USGS Earthquake Hazards Program feed).
import { writeFileSync } from "node:fs";
const j = await (await fetch("https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_week.geojson")).json();
const d = { generated: new Date(j.metadata.generated).toISOString(), quakes: j.features.map((f) => ({ time: new Date(f.properties.time).toISOString(), mag: f.properties.mag, depth: +f.geometry.coordinates[2].toFixed(1), place: f.properties.place, lat: +f.geometry.coordinates[1].toFixed(2), lon: +f.geometry.coordinates[0].toFixed(2) })).sort((a, b) => a.time.localeCompare(b.time)) };
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d)); console.log(d.quakes.length, d.quakes.at(-1));
