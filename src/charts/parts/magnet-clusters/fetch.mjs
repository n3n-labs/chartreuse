// Countries by World Bank income group, with population, from the World Bank API (CC BY 4.0). Writes data.json.
import { writeFileSync } from "node:fs";
const [, countries] = await (await fetch("https://api.worldbank.org/v2/country?format=json&per_page=400")).json();
const [, pop] = await (await fetch("https://api.worldbank.org/v2/country/all/indicator/SP.POP.TOTL?format=json&per_page=400&mrnev=1")).json();
const P = new Map(pop.map((r) => [r.countryiso3code, { v: r.value, y: +r.date }]));
const groups = { LIC: "Low income", LMC: "Lower-middle income", UMC: "Upper-middle income", HIC: "High income" };
const out = countries.filter((c) => groups[c.incomeLevel.id] && P.get(c.id)?.v).map((c) => ({ country: c.name, group: groups[c.incomeLevel.id], population: P.get(c.id).v, year: P.get(c.id).y }));
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ groups: Object.values(groups), countries: out.map((r) => [r.country, Object.values(groups).indexOf(r.group), r.population]), year: Math.max(...out.map((r) => r.year)) }));
const tot = out.reduce((s, r) => s + r.population, 0);
for (const g of Object.values(groups)) { const s = out.filter((r) => r.group === g); console.log(g, s.length, (s.reduce((a, r) => a + r.population, 0) / tot * 100).toFixed(1)); }
console.log(out.length, new Set(out.map((r) => r.year)));
