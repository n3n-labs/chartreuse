// Refresh data.json: 2024's coldest night, hottest day and mean temperature for twelve cities (Open-Meteo historical weather API, ERA5 reanalysis).
import { writeFileSync } from "node:fs";
const save = (o) => { writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(o, null, 1)); console.log(JSON.stringify(o).slice(0, 2500)); };
const C = [["Yakutsk", 62.03, 129.73], ["Moscow", 55.76, 37.62], ["New York", 40.71, -74.01], ["Reykjavik", 64.15, -21.94], ["London", 51.51, -0.13], ["Tokyo", 35.68, 139.69], ["Delhi", 28.61, 77.21], ["Dubai", 25.2, 55.27], ["Mexico City", 19.43, -99.13], ["Lagos", 6.52, 3.38], ["Singapore", 1.35, 103.82], ["Sydney", -33.87, 151.21]];
const out = [];
for (const [city, lat, lon] of C) {
  const j = await (await fetch(`https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lon}&start_date=2024-01-01&end_date=2024-12-31&daily=temperature_2m_max,temperature_2m_min,temperature_2m_mean&timezone=auto`)).json();
  const D = j.daily; const mean = D.temperature_2m_mean.reduce((a, b) => a + b, 0) / D.temperature_2m_mean.length;
  const iMin = D.temperature_2m_min.indexOf(Math.min(...D.temperature_2m_min)), iMax = D.temperature_2m_max.indexOf(Math.max(...D.temperature_2m_max));
  out.push({ city, min: D.temperature_2m_min[iMin], minDate: D.time[iMin], max: D.temperature_2m_max[iMax], maxDate: D.time[iMax], mean: +mean.toFixed(1) });
  await new Promise((r) => setTimeout(r, 400)); }
save(out);
