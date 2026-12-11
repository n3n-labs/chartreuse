// NASA GISTEMP v4: global land-ocean monthly anomalies (vs 1951-1980) -> grouped by decade.
import { writeFileSync } from "node:fs";
const t = await (await fetch("https://data.giss.nasa.gov/gistemp/tabledata_v4/GLB.Ts+dSST.csv", { headers: { "User-Agent": "Mozilla/5.0 (chart data fetch)" } })).text();
const rows = [];
for (const l of t.split("\n").slice(2)) { const c = l.split(","); const y = +c[0]; if (!y) continue;
  for (let m = 1; m <= 12; m++) if (c[m] && c[m] !== "***") rows.push({ year: y, month: m, anomaly: +c[m] }); }
writeFileSync(new URL("data.json", import.meta.url), JSON.stringify(rows));
console.log(rows.length, rows[0], rows.at(-1));
