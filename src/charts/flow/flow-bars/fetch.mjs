// World births and deaths per decade, 1950s–2090s: UN World Population Prospects estimates to 2023 and the medium projection after, via Our World in Data.
import { writeFileSync } from "node:fs";
const csv = await (await fetch("https://ourworldindata.org/grapher/births-and-deaths-projected-to-2100.csv?v=1&csvType=full&useColumnShortNames=true")).text();
const rows = csv.trim().split("\n").map((l) => l.split(",")), h = rows[0], ix = (n) => h.findIndex((c) => c.startsWith(n));
const iDe = ix("deaths__sex_all__age_all__variant_estimates"), iDp = ix("deaths__sex_all__age_all__variant_medium"), iBe = ix("births__sex_all__age_all__variant_estimates"), iBp = ix("births__sex_all__age_all__variant_medium");
const world = rows.filter((c) => c[0] === "World").map((c) => ({ year: +c[2], births: +(c[iBe] || c[iBp]), deaths: +(c[iDe] || c[iDp]), projected: !c[iBe] }));
const decades = [];
for (let d = 1950; d <= 2090; d += 10) { const ys = world.filter((r) => r.year >= d && r.year < d + 10);
  decades.push({ decade: d, births: ys.reduce((s, r) => s + r.births, 0), deaths: ys.reduce((s, r) => s + r.deaths, 0), projectedYears: ys.filter((r) => r.projected).length }); }
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ unit: "people", lastEstimate: Math.max(...world.filter((r) => !r.projected).map((r) => r.year)), decades }, null, 1));
console.log(decades.map((d) => `${d.decade}s b ${(d.births / 1e9).toFixed(2)} d ${(d.deaths / 1e9).toFixed(2)} p${d.projectedYears}`).join("\n"));
