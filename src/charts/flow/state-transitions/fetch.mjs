// Day-to-day weather transitions at Seattle–Tacoma airport, 2016–2025, from NOAA's Global Historical Climatology Network daily (station USW00024233).
// A day is Snowy if any snow fell, otherwise Dry (no measurable rain, trace counts as dry), Showery (0.1–4.9 mm) or Rainy (5 mm or more).
import { writeFileSync } from "node:fs";
const csv = await (await fetch("https://www.ncei.noaa.gov/data/global-historical-climatology-network-daily/access/USW00024233.csv")).text();
const rows = csv.trim().split("\n"), parse = (l) => l.match(/("([^"]*)"|[^,]*)(,|$)/g).map((c) => c.replace(/,$/, "").replace(/^"|"$/g, "").trim());
const h = parse(rows[0]), iD = h.indexOf("DATE"), iP = h.indexOf("PRCP"), iS = h.indexOf("SNOW");
const S = ["Dry", "Showery", "Rainy", "Snowy"];
const days = [];
for (const l of rows.slice(1)) { const c = parse(l), d = c[iD]; if (d < "2016-01-01" || d > "2025-12-31") continue;
  const p = c[iP] === "" ? null : +c[iP], s = c[iS] === "" ? 0 : +c[iS]; if (p == null) { days.push(null); continue; }
  days.push(s > 0 ? 3 : p === 0 ? 0 : p < 50 ? 1 : 2); }
const counts = S.map(() => S.map(() => 0)), total = S.map(() => 0);
for (let i = 1; i < days.length; i++) { const a = days[i - 1], b = days[i]; if (a == null || b == null) continue; counts[a][b]++; }
days.forEach((d) => d != null && total[d]++);
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ place: "Seattle–Tacoma International Airport", years: [2016, 2025], states: S, definitions: ["no measurable rain or snow", "0.1 to 4.9 mm of rain", "5 mm of rain or more", "any snowfall"], days: total, counts }, null, 1));
console.log(days.length, days.filter((d) => d == null).length, total, counts.map((r) => r.map((v) => (v / r.reduce((a, b) => a + b, 0)).toFixed(2)).join(" ")));
