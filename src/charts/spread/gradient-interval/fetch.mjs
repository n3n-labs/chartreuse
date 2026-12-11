// Our World in Data (Met Office Hadley Centre HadCRUT5): global temperature anomaly with its 95% bounds, relative to 1861-1890; whole years only (to 2025).
import { writeFileSync } from "node:fs";
const t = await (await fetch("https://ourworldindata.org/grapher/temperature-anomaly.csv?v=1&csvType=full&useColumnShortNames=true")).text();
const rows = t.trim().split("\n").slice(1).map((l) => l.split(",")).filter((r) => r[0] === "World" && +r[2] <= 2025).map((r) => ({ year: +r[2], anomaly: +(+r[3]).toFixed(3), lower: +(+r[4]).toFixed(3), upper: +(+r[5]).toFixed(3) }));
writeFileSync(new URL("data.json", import.meta.url), JSON.stringify(rows));
console.log(rows.length, rows[0], rows.at(-1));
