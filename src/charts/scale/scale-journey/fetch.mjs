// Population of eight places from a tiny island nation to the whole world, 2024. World Bank WDI (SP.POP.TOTL), CC BY 4.0.
import { writeFileSync } from "node:fs";
const codes = ["TUV", "MCO", "ISL", "NZL", "CAN", "BRA", "IND", "WLD"];
const j = await (await fetch(`https://api.worldbank.org/v2/country/${codes.join(";")}/indicator/SP.POP.TOTL?format=json&date=2024&per_page=50`)).json();
const out = codes.map((c) => { const r = j[1].find((x) => x.countryiso3code === c); return { place: r.country.value, code: c, year: +r.date, people: r.value }; });
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(out, null, 1)); console.log(out);
