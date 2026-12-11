// Where plastic waste ends up, 2019, by region: OECD Global Plastics Outlook via Our World in Data (plastic-fate).
import { writeFileSync } from "node:fs";
const csv = await (await fetch("https://ourworldindata.org/grapher/plastic-fate.csv?v=1&csvType=full&useColumnShortNames=true")).text();
const rows = csv.trim().split("\n").map((l) => l.split(",")), h = rows[0], ix = (n) => h.indexOf(n);
const ORDER = ["World", "China", "United States", "Europe", "India", "Asia (excl. China and India)", "Americas (excl. USA)", "Sub-Saharan Africa", "Middle East & North Africa", "Oceania"];
const mt = (v) => +(+v / 1e6).toFixed(1);
const regions = ORDER.map((r) => { const c = rows.find((c) => c[0] === r && c[ix("year")] === "2019");
  return { region: r, mismanaged: mt(c[ix("littered_mismanaged_combined")]), landfilled: mt(c[ix("value_landfilled")]), incinerated: mt(c[ix("value_incinerated")]), recycled: mt(c[ix("value_recycled")]) }; });
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ year: 2019, unit: "million tonnes", regions }, null, 1));
console.log(regions);
