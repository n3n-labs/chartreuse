// node src/charts/parts/stacked-100/fetch.mjs: world plastic waste by fate, latest year, from Our World in Data.
import { writeFileSync } from "node:fs";
const url = "https://ourworldindata.org/grapher/global-plastic-fate.csv?v=1&csvType=full&useColumnShortNames=true";
const rows = (await (await fetch(url)).text()).trim().split("\n").map((l) => l.split(","));
const head = rows[0], world = rows.filter((r) => r[0] === "World").sort((a, b) => +b[2] - +a[2])[0];
const col = (k) => +world[head.indexOf(k)];
const out = [
  { fate: "Landfilled", tonnes: col("value_landfilled") },
  { fate: "Mismanaged", tonnes: col("littered_mismanaged_combined") },
  { fate: "Incinerated", tonnes: col("value_incinerated") },
  { fate: "Recycled", tonnes: col("value_recycled") },
].map((r) => ({ ...r, year: +world[2] }));
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(out, null, 1));
console.log(out);
