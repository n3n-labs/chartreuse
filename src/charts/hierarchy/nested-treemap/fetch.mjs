// node src/charts/hierarchy/nested-treemap/fetch.mjs: GDP in current US$ by country, latest year, grouped by continent (World Bank; continents from Our World in Data).
import { writeFileSync } from "node:fs";
const j = await (await fetch("https://api.worldbank.org/v2/country/all/indicator/NY.GDP.MKTP.CD?format=json&per_page=400&date=2024")).json();
const cont = (await (await fetch("https://ourworldindata.org/grapher/continents-according-to-our-world-in-data.csv?v=1&csvType=full&useColumnShortNames=true")).text()).trim().split("\n").map((l) => l.match(/("[^"]*"|[^,]*)(,|$)/g).map((c) => c.replace(/,$/, "").replace(/^"|"$/g, "")));
const short = (n) => ({ "Russian Federation": "Russia", "Korea, Rep.": "South Korea", "Iran, Islamic Rep.": "Iran", "Egypt, Arab Rep.": "Egypt", "Turkiye": "Türkiye", "Viet Nam": "Vietnam", "Hong Kong SAR, China": "Hong Kong", "Congo, Dem. Rep.": "DR Congo", "Congo, Rep.": "Congo", "Venezuela, RB": "Venezuela", "Lao PDR": "Laos", "Papua New Guinea": "Papua New Guinea", "Bolivia": "Bolivia", "Slovak Republic": "Slovakia", "Czechia": "Czechia" }[n] || n);
const where = new Map(cont.slice(1).map((r) => [r[1], r[3]]));
const world = j[1].find((r) => r.countryiso3code === "WLD").value;
const all = j[1].filter((r) => r.value && where.has(r.countryiso3code)).map((r) => ({ country: short(r.country.value), continent: where.get(r.countryiso3code), usd: r.value })).sort((a, b) => b.usd - a.usd);
const keep = all.filter((r) => r.usd >= 1e11), small = all.filter((r) => r.usd < 1e11), m = new Map();
small.forEach((r) => m.set(r.continent, (m.get(r.continent) || { n: 0, usd: 0 })) && (m.get(r.continent).n++, (m.get(r.continent).usd += r.usd)));
const out = [...keep, ...[...m].map(([c, v]) => ({ country: `${v.n} smaller economies`, continent: c, usd: v.usd }))].map((r) => ({ ...r, usd: Math.round(r.usd / 1e8) / 10 }));
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ year: 2024, worldBn: Math.round(world / 1e9), countries: out }, null, 1));
console.log(out.length, out.slice(0, 4), world);
