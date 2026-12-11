// Open-Meteo Historical Weather API (ERA5 reanalysis): daily maximum temperature, every July day 2016-2025, three cities.
import { writeFileSync } from "node:fs";
const cities = [["London", 51.5072, -0.1276], ["Paris", 48.8566, 2.3522], ["Rome", 41.9028, 12.4964]];
const out = [];
for (const [city, lat, lon] of cities) {
  const j = await (await fetch(`https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lon}&start_date=2016-07-01&end_date=2025-07-31&daily=temperature_2m_max&timezone=auto`)).json();
  j.daily.time.forEach((t, i) => { if (t.slice(5, 7) === "07" && j.daily.temperature_2m_max[i] != null) out.push({ city, date: t, tmax: j.daily.temperature_2m_max[i] }); });
}
writeFileSync(new URL("data.json", import.meta.url), JSON.stringify(out));
console.log(out.length, out.slice(0, 2));
