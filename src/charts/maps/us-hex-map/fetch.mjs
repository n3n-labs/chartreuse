// Net domestic migration by state, April 2020 to July 2024 (US Census Bureau, Vintage 2024 NST-EST2024-ALLDATA).
import { writeFileSync } from "node:fs";
const t = await (await fetch("https://www2.census.gov/programs-surveys/popest/datasets/2020-2024/state/totals/NST-EST2024-ALLDATA.csv")).text();
const [h, ...rows] = t.trim().split(/\r?\n/).map((l) => l.split(",")), k = (n) => h.indexOf(n);
const d = rows.filter((r) => r[0] === "040" && r[k("STATE")] !== "72").map((r) => { const mig = [2020, 2021, 2022, 2023, 2024].reduce((s, y) => s + +r[k("DOMESTICMIG" + y)], 0), base = +r[k("ESTIMATESBASE2020")];
  return { fips: r[k("STATE")], state: r[k("NAME")], mig, per1000: +((mig / base) * 1000).toFixed(1) }; });
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d));
console.log(d.length, d.sort((a, b) => b.mig - a.mig).slice(0, 3), d.slice(-3));
