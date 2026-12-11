// Refresh data.json: life expectancy at birth for women and men, 2023 (World Bank WDI, from UN World Population Prospects).
import { writeFileSync } from "node:fs";
const save = (o) => { writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(o, null, 1)); console.log(JSON.stringify(o).slice(0, 1500)); };
const wb = async (ind) => (await (await fetch(`https://api.worldbank.org/v2/country/RUS;UKR;BRA;USA;CHN;IND;JPN;NGA;GBR;KOR;ZAF;EGY;MEX;FRA/indicator/${ind}?format=json&date=2023&per_page=100`)).json())[1];
const f = await wb("SP.DYN.LE00.FE.IN"), m = await wb("SP.DYN.LE00.MA.IN");
const tidy = { "Egypt, Arab Rep.": "Egypt", "Korea, Rep.": "South Korea", "Russian Federation": "Russia" };
save(f.map((r) => ({ country: tidy[r.country.value] || r.country.value, women: +r.value.toFixed(1), men: +m.find((x) => x.countryiso3code === r.countryiso3code).value.toFixed(1) })));
