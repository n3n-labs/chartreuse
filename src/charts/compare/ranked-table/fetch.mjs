// Refresh data.json: every magnitude 7 or larger earthquake in 2025 (USGS Earthquake Hazards Program, ComCat).
import { writeFileSync } from "node:fs";
const save = (o) => { writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(o, null, 1)); console.log(JSON.stringify(o).slice(0, 2500)); };
// the region each epicentre lies in (from its longitude and latitude): the leaderboard colours rows by it (hints.group)
const region = ([lon, lat]) =>
  lat >= 48 && lat <= 62 && lon >= 150 && lon <= 170 ? "Kamchatka"
  : lat <= -45 ? "Southern Ocean"
  : lat >= 50 && lon >= -180 && lon <= -130 ? "Alaska"
  : lat >= 10 && lat <= 45 && lon >= 60 && lon <= 105 ? "Inland Asia"
  : lat >= 5 && lat <= 30 && lon >= -95 && lon <= -60 ? "Caribbean"
  : (lon >= 110 || lon <= -160) && lat >= -45 && lat <= 48 ? "West Pacific"
  : "Elsewhere";
const j = await (await fetch("https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=2025-01-01&endtime=2026-01-01&minmagnitude=7&orderby=magnitude")).json();
save(j.features.map((f) => ({ place: f.properties.place, mag: f.properties.mag, depth: +f.geometry.coordinates[2].toFixed(1), date: new Date(f.properties.time).toISOString().slice(0, 10), region: region(f.geometry.coordinates), tsunami: f.properties.tsunami, url: f.properties.url })));
