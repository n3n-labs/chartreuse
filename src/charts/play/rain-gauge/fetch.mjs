// Average precipitation in depth (mm per year), from the World Bank API (FAO AQUASTAT; CC BY 4.0). Writes data.json.
import { writeFileSync } from "node:fs";
const [, rows] = await (await fetch("https://api.worldbank.org/v2/country/all/indicator/AG.LND.PRCP.MM?format=json&per_page=400&mrnev=1")).json();
const pick = ["COL", "MYS", "IDN", "JPN", "GBR", "IND", "USA", "AUS", "EGY"];
const out = pick.map((c) => rows.find((r) => r.countryiso3code === c)).map((r) => ({ country: r.country.value.replace(", Arab Rep.", ""), mm: r.value, year: +r.date }));
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(out, null, 1));
console.log(out);
