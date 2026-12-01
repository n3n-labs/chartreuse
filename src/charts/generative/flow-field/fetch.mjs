// Every magnitude 6+ earthquake of one year, from the USGS Earthquake Catalog (public domain). Writes data.json.
import { writeFileSync } from "node:fs";
const YEAR = 2025;
const j = await (await fetch(`https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=${YEAR}-01-01&endtime=${YEAR + 1}-01-01&minmagnitude=6&orderby=magnitude`)).json();
const out = j.features.map((f) => ({ place: f.properties.place, mag: f.properties.mag, lon: +f.geometry.coordinates[0].toFixed(2), lat: +f.geometry.coordinates[1].toFixed(2), depth: Math.round(f.geometry.coordinates[2]), date: new Date(f.properties.time).toISOString().slice(0, 10) }));
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ year: YEAR, quakes: out }));
console.log(out.length, out.slice(0, 5));
