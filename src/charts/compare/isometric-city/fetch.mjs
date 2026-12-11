// Annual CO2 emissions, the 16 biggest emitters, latest year. Our World in Data (Global Carbon Budget), CC BY 4.0.
import { writeFileSync } from "node:fs";
const t = await (await fetch("https://ourworldindata.org/grapher/annual-co2-emissions-per-country.csv?v=1&csvType=full&useColumnShortNames=true")).text();
const rows = t.trim().split("\n").slice(1).map((r) => r.split(",")).filter((r) => /^[A-Z]{3}$/.test(r[1]));
const year = Math.max(...rows.map((r) => +r[2]));
const out = rows.filter((r) => +r[2] === year).map((r) => ({ country: r[0], tonnes: Math.round(+r[3]) })).sort((a, b) => b.tonnes - a.tonnes).slice(0, 16);
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ year, countries: out }, null, 1)); console.log(year, out);
