// node src/charts/parts/waffle/fetch.mjs: world population by continent, latest year (Our World in Data, HYDE and UN WPP).
import { writeFileSync } from "node:fs";
const csv = async (slug) => (await (await fetch(`https://ourworldindata.org/grapher/${slug}.csv?v=1&csvType=full&useColumnShortNames=true`)).text()).trim().split("\n").map((l) => l.split(","));
const pop = await csv("population");
const conts = ["Asia", "Africa", "Europe", "North America", "South America", "Oceania"];
const year = Math.max(...pop.filter((r) => r[0] === "World").map((r) => +r[2]));
const out = conts.map((c) => ({ continent: c, people: +pop.find((r) => r[0] === c && +r[2] === year)[3], year }));
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(out, null, 1));
console.log(out, out.reduce((s, r) => s + r.people, 0), pop.find((r) => r[0] === "World" && +r[2] === year)[3]);
