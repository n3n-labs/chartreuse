// node src/charts/hierarchy/circle-packing/fetch.mjs: population of every country, grouped by continent (Our World in Data).
import { writeFileSync } from "node:fs";
const csv = async (slug) => (await (await fetch(`https://ourworldindata.org/grapher/${slug}.csv?v=1&csvType=full&useColumnShortNames=true`)).text()).trim().split("\n").map((l) => l.match(/("[^"]*"|[^,]*)(,|$)/g).map((c) => c.replace(/,$/, "").replace(/^"|"$/g, "")));
const [pop, cont] = [await csv("population"), await csv("continents-according-to-our-world-in-data")];
const where = new Map(cont.slice(1).map((r) => [r[1], r[3]]));
const year = Math.max(...pop.filter((r) => r[0] === "World").map((r) => +r[2]));
const out = pop.filter((r) => +r[2] === year && r[1] && !r[1].startsWith("OWID") && where.has(r[1]))
  .map((r) => ({ country: r[0], continent: where.get(r[1]), people: +r[3] })).filter((r) => r.people >= 1e5).sort((a, b) => b.people - a.people);
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ year, countries: out }));
console.log(year, out.length, out.slice(0, 5));
