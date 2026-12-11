// GDP per person (current US$), from the World Bank API (CC BY 4.0). Writes data.json.
import { writeFileSync } from "node:fs";
const pick = ["CHE", "USA", "DEU", "JPN", "CHN", "BRA", "IND", "NGA"];
const [, rows] = await (await fetch(`https://api.worldbank.org/v2/country/${pick.join(";")}/indicator/NY.GDP.PCAP.CD?format=json&per_page=100&mrnev=1`)).json();
const out = pick.map((c) => rows.find((r) => r.countryiso3code === c)).map((r) => ({ country: r.country.value, usd: Math.round(r.value), year: +r.date }));
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(out, null, 1));
console.log(out);
