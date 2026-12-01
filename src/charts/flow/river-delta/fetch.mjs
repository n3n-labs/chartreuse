// World greenhouse gas emissions by sector, latest year, tonnes CO2e. Our World in Data (Climate Watch), CC BY 4.0.
import { writeFileSync } from "node:fs";
const t = await (await fetch("https://ourworldindata.org/grapher/ghg-emissions-by-sector.csv?v=1&csvType=full&useColumnShortNames=true")).text();
const [head, ...rows] = t.trim().split("\n"); const h = head.split(",");
const w = rows.map((r) => r.split(",")).filter((r) => r[0] === "World").sort((a, b) => +b[2] - +a[2])[0];
const v = (k) => Math.round(+w[h.indexOf(k + "_ghg_emissions")]);
const out = { year: +w[2], branches: [
  { branch: "Energy", sector: "Electricity and heat", tonnes: v("electricity_and_heat") },
  { branch: "Energy", sector: "Transport", tonnes: v("transport") },
  { branch: "Energy", sector: "Manufacturing and construction", tonnes: v("manufacturing_and_construction") },
  { branch: "Energy", sector: "Buildings", tonnes: v("buildings") },
  { branch: "Energy", sector: "Fugitive emissions", tonnes: v("fugitive") },
  { branch: "Energy", sector: "Other fuel burning", tonnes: v("other_fuel_combustion") },
  { branch: "Energy", sector: "Aviation and shipping", tonnes: v("aviation_and_shipping") },
  { branch: "Farming", sector: "Agriculture", tonnes: v("agriculture") },
  { branch: "Industry", sector: "Industrial processes", tonnes: v("industry") },
  { branch: "Waste", sector: "Waste", tonnes: v("waste") },
  { branch: "Land", sector: "Land use and forestry", tonnes: v("land_use_change_and_forestry") },
] };
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(out, null, 1)); console.log(out);
