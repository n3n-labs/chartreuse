// UN World Population Prospects 2024: world population, estimates 1950-2023 and the probabilistic projection to 2100 (median, 80% and 95% intervals).
import { writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
const buf = Buffer.from(await (await fetch("https://population.un.org/wpp/assets/Excel%20Files/1_Indicator%20(Standard)/CSV_FILES/WPP2024_TotalPopulationBySex.csv.gz")).arrayBuffer());
const lines = gunzipSync(buf).toString("utf8").split("\n").filter((l) => l.includes(",World,"));
const byYear = new Map();
for (const l of lines) { const c = l.split(","); const v = c[11], y = +c[12], pop = +(+c[16] / 1e6).toFixed(3); // thousands -> billions
  const k = { Medium: "median", "Lower 80 PI": "lo80", "Upper 80 PI": "hi80", "Lower 95 PI": "lo95", "Upper 95 PI": "hi95" }[v]; if (!k) continue;
  const r = byYear.get(y) || { year: y }; if (k === "median" && y > 2023 && r.median != null) continue; r[k] = pop; byYear.set(y, r); }
const rows = [...byYear.values()].sort((a, b) => a.year - b.year).filter((r) => r.year <= 2023 || r.year % 1 === 0);
writeFileSync(new URL("data.json", import.meta.url), JSON.stringify(rows));
console.log(rows.length, rows[0], rows.find((r) => r.year === 2024), rows.at(-1));
