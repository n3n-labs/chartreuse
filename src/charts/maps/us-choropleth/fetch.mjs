// State population, April 2020 base and July 2024 estimate (US Census Bureau, Vintage 2024 NST-EST2024-ALLDATA).
import { writeFileSync } from "node:fs";
const t = await (await fetch("https://www2.census.gov/programs-surveys/popest/datasets/2020-2024/state/totals/NST-EST2024-ALLDATA.csv")).text();
const [h, ...rows] = t.trim().split(/\r?\n/).map((l) => l.split(",")), k = (n) => h.indexOf(n);
const d = rows.filter((r) => r[0] === "040" && r[k("STATE")] !== "72").map((r) => ({ fips: r[k("STATE")], state: r[k("NAME")], p2020: +r[k("ESTIMATESBASE2020")], p2024: +r[k("POPESTIMATE2024")] }));
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d.map((x) => ({ ...x, pct: +((x.p2024 / x.p2020 - 1) * 100).toFixed(2) }))));
console.log(d.length);
