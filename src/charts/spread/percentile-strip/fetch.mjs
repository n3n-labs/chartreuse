// World Bank API: GDP per capita, PPP (current international $), NY.GDP.PCAP.PP.CD, countries only.
import { writeFileSync } from "node:fs";
const meta = await (await fetch("https://api.worldbank.org/v2/country?format=json&per_page=400")).json();
const real = new Set(meta[1].filter((c) => c.region.value !== "Aggregates").map((c) => c.id));
const j = await (await fetch("https://api.worldbank.org/v2/country/all/indicator/NY.GDP.PCAP.PP.CD?format=json&per_page=20000&date=2024")).json();
const rows = j[1].filter((r) => r.value != null && real.has(r.countryiso3code)).map((r) => ({ country: r.country.value, code: r.countryiso3code, gdp: Math.round(r.value) }));
writeFileSync(new URL("data.json", import.meta.url), JSON.stringify({ year: 2024, rows }));
console.log(rows.length, rows.slice(0, 3));
