// Refresh data.json: monthly rainfall (mm) in 2024 for six cities (Open-Meteo historical weather API, ERA5 reanalysis).
import { writeFileSync } from "node:fs";
const save = (o) => { writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(o, null, 1)); console.log(JSON.stringify(o).slice(0, 2500)); };
const C = [["Mumbai", 19.08, 72.88], ["Singapore", 1.35, 103.82], ["London", 51.51, -0.13], ["Los Angeles", 34.05, -118.24], ["Cape Town", -33.92, 18.42], ["Cairo", 30.04, 31.24]];
const out = [];
for (const [city, lat, lon] of C) {
  const j = await (await fetch(`https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lon}&start_date=2024-01-01&end_date=2024-12-31&daily=precipitation_sum&timezone=auto`)).json();
  const m = Array(12).fill(0); j.daily.time.forEach((t, i) => (m[+t.slice(5, 7) - 1] += j.daily.precipitation_sum[i] || 0));
  out.push({ city, months: m.map((v) => +v.toFixed(1)) });
  await new Promise((r) => setTimeout(r, 400)); }
save(out);
