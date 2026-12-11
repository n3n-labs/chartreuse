// Refresh data.json: people by five-year age group and sex in Japan and Nigeria, 2023 (World Bank WDI, from UN World Population Prospects).
import { writeFileSync } from "node:fs";
const save = (o) => { writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(o, null, 1)); console.log(JSON.stringify(o).slice(0, 1500)); };
const G = ["0004", "0509", "1014", "1519", "2024", "2529", "3034", "3539", "4044", "4549", "5054", "5559", "6064", "6569", "7074", "7579", "80UP"];
const get = async (ind) => (await (await fetch(`https://api.worldbank.org/v2/country/JPN;NGA/indicator/${ind}?format=json&date=2023&per_page=10`)).json())[1];
const tot = { MA: await get("SP.POP.TOTL.MA.IN"), FE: await get("SP.POP.TOTL.FE.IN") };
const out = { Japan: [], Nigeria: [] };
for (const g of G) { const row = {}; for (const s of ["MA", "FE"]) row[s] = await get(`SP.POP.${g}.${s}.5Y`);
  for (const c of ["JPN", "NGA"]) { const pct = (s) => row[s].find((r) => r.countryiso3code === c).value, n = (s) => tot[s].find((r) => r.countryiso3code === c).value;
    out[c === "JPN" ? "Japan" : "Nigeria"].push({ age: g === "80UP" ? "80+" : `${+g.slice(0, 2)}–${+g.slice(2)}`, men: Math.round(pct("MA") / 100 * n("MA")), women: Math.round(pct("FE") / 100 * n("FE")) }); } }
save(out);
