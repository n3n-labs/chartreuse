// Refresh data.json: mean annual exposure to PM2.5 air pollution, latest year (World Bank WDI EN.ATM.PM25.MC.M3).
import { writeFileSync } from "node:fs";
const save = (o) => { writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(o, null, 1)); console.log(JSON.stringify(o).slice(0, 1500)); };
const j = (await (await fetch("https://api.worldbank.org/v2/country/IND;CHN;NGA;EGY;BGD;PAK;USA;GBR;BRA;JPN;DEU;FIN;WLD;MEX;IDN/indicator/EN.ATM.PM25.MC.M3?format=json&date=2010:2025&per_page=500")).json())[1].filter((r) => r.value != null);
const y = Math.max(...j.map((r) => +r.date));
save({ year: y, rows: j.filter((r) => +r.date === y).map((r) => ({ country: ({ "Egypt, Arab Rep.": "Egypt" })[r.country.value] || r.country.value, pm25: +r.value.toFixed(1) })) });
