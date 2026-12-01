// Refresh data.json: population of India and China, 1960 to the latest year (World Bank WDI, SP.POP.TOTL).
import { writeFileSync } from "node:fs";
const save = (o) => { writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(o, null, 1)); console.log(JSON.stringify(o).slice(0, 1500)); };
const j = (await (await fetch("https://api.worldbank.org/v2/country/IND;CHN/indicator/SP.POP.TOTL?format=json&date=1960:2025&per_page=500")).json())[1].filter((r) => r.value != null);
const ys = [...new Set(j.map((r) => +r.date))].sort((a, b) => a - b);
save(ys.map((y) => ({ year: y, india: j.find((r) => r.countryiso3code === "IND" && +r.date === y)?.value, china: j.find((r) => r.countryiso3code === "CHN" && +r.date === y)?.value })).filter((r) => r.india && r.china));
