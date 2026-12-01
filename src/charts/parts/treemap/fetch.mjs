// node src/charts/parts/treemap/fetch.mjs: CO2 emissions from fossil fuels and industry by country, latest year (Global Carbon Project via Our World in Data).
import { writeFileSync } from "node:fs";
const csv = async (slug) => (await (await fetch(`https://ourworldindata.org/grapher/${slug}.csv?v=1&csvType=full&useColumnShortNames=true`)).text()).trim().split("\n").map((l) => l.match(/("[^"]*"|[^,]*)(,|$)/g).map((c) => c.replace(/,$/, "").replace(/^"|"$/g, "")));
const [co2, cont] = [await csv("annual-co2-emissions-per-country"), await csv("continents-according-to-our-world-in-data")];
const where = new Map(cont.slice(1).map((r) => [r[1], r[3]]));
const year = Math.max(...co2.filter((r) => r[1] === "CHN").map((r) => +r[2]));
const all = co2.filter((r) => +r[2] === year && where.has(r[1])).map((r) => ({ country: r[0], continent: where.get(r[1]), tonnes: +r[3] })).sort((a, b) => b.tonnes - a.tonnes);
// keep the 45 biggest; fold the rest into one tile per continent
const top = all.slice(0, 45), rest = d3group(all.slice(45));
function d3group(rs) { const m = new Map(); rs.forEach((r) => m.set(r.continent, (m.get(r.continent) || 0) + r.tonnes)); return [...m].map(([c, t]) => ({ country: `Rest of ${c}`, continent: c, tonnes: t, count: rs.filter((r) => r.continent === c).length })); }
const world = +co2.find((r) => r[0] === "World" && +r[2] === year)[3];
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ year, world, countries: [...top, ...rest] }, null, 1));
console.log(year, world, top.slice(0, 5), rest);
