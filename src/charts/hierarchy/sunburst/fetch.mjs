// node src/charts/hierarchy/sunburst/fetch.mjs: forest area by country, latest year, grouped by continent (World Bank, FAO; continents from Our World in Data).
import { writeFileSync } from "node:fs";
const j = await (await fetch("https://api.worldbank.org/v2/country/all/indicator/AG.LND.FRST.K2?format=json&per_page=400&mrnev=1")).json();
const cont = (await (await fetch("https://ourworldindata.org/grapher/continents-according-to-our-world-in-data.csv?v=1&csvType=full&useColumnShortNames=true")).text()).trim().split("\n").map((l) => l.match(/("[^"]*"|[^,]*)(,|$)/g).map((c) => c.replace(/,$/, "").replace(/^"|"$/g, "")));
const short = (n) => ({ "Russian Federation": "Russia", "Korea, Rep.": "South Korea", "Iran, Islamic Rep.": "Iran", "Egypt, Arab Rep.": "Egypt", "Turkiye": "Türkiye", "Viet Nam": "Vietnam", "Hong Kong SAR, China": "Hong Kong", "Congo, Dem. Rep.": "DR Congo", "Congo, Rep.": "Congo", "Venezuela, RB": "Venezuela", "Lao PDR": "Laos", "Papua New Guinea": "Papua New Guinea", "Bolivia": "Bolivia", "Slovak Republic": "Slovakia", "Czechia": "Czechia" }[n] || n);
const where = new Map(cont.slice(1).map((r) => [r[1], r[3]]));
const all = j[1].filter((r) => r.value && where.has(r.countryiso3code)).map((r) => ({ country: short(r.country.value), continent: where.get(r.countryiso3code), km2: Math.round(r.value), year: +r.date })).sort((a, b) => b.km2 - a.km2);
// the eight biggest forests per continent; the rest folded per continent
const out = [];
for (const c of ["Europe", "South America", "North America", "Africa", "Asia", "Oceania"]) {
  const cs = all.filter((r) => r.continent === c), top = cs.slice(0, 8), rest = cs.slice(8);
  out.push(...top.map(({ country, km2 }) => ({ continent: c, country, km2 })));
  if (rest.length) out.push({ continent: c, country: `${rest.length} other countries`, km2: rest.reduce((s, r) => s + r.km2, 0) });
}
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ year: Math.max(...all.map((r) => r.year)), countries: out }, null, 1));
console.log(out.length, all.slice(0, 6), new Set(all.map((r) => r.year)));
