// node src/charts/parts/receipt/fetch.mjs: world greenhouse gas emissions by sector, latest year, from Our World in Data (Climate Watch).
import { writeFileSync } from "node:fs";
const url = "https://ourworldindata.org/grapher/ghg-emissions-by-sector.csv?v=1&csvType=full&useColumnShortNames=true";
const rows = (await (await fetch(url)).text()).trim().split("\n").map((l) => l.split(","));
const head = rows[0], r = rows.filter((x) => x[0] === "World").sort((a, b) => +b[2] - +a[2])[0];
const names = { electricity_and_heat: "Electricity and heat", transport: "Transport", manufacturing_and_construction: "Manufacturing and construction", agriculture: "Agriculture", industry: "Industrial processes", fugitive: "Fugitive emissions (leaks)", buildings: "Buildings", waste: "Waste", aviation_and_shipping: "Intl. aviation and shipping", other_fuel_combustion: "Other fuel burning", land_use_change_and_forestry: "Land use and forestry" };
const out = Object.entries(names).map(([k, name]) => ({ sector: name, tonnes: +r[head.indexOf(k + "_ghg_emissions")], year: +r[2] })).sort((a, b) => b.tonnes - a.tonnes);
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(out, null, 1));
console.log(out);
