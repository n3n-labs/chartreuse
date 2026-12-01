// node src/charts/parts/donut/fetch.mjs: world meat production by animal, 1964 and the latest year, from Our World in Data (FAO).
import { writeFileSync } from "node:fs";
const url = "https://ourworldindata.org/grapher/global-meat-production-by-livestock-type.csv?v=1&csvType=full&useColumnShortNames=true";
const rows = (await (await fetch(url)).text()).trim().split("\n").map((l) => l.split(","));
const head = rows[0], world = rows.filter((r) => r[0] === "World");
const pick = (y) => { const r = world.find((w) => +w[2] === y); const c = (k) => +r[head.findIndex((h) => h.startsWith(k))] || 0;
  return { year: y, Poultry: c("meat__poultry"), Pig: c("meat__pig"), "Beef and buffalo": c("meat__beef_and_buffalo"), "Sheep and goat": c("meat__sheep_and_goat"), Other: c("meat__game") + c("meat__horse") + c("meat__camel") }; };
const last = Math.max(...world.map((w) => +w[2])), first = Math.min(...world.map((w) => +w[2]));
const a = pick(first), b = pick(last);
const out = ["Poultry", "Pig", "Beef and buffalo", "Sheep and goat", "Other"].map((k) => ({ animal: k, then: Math.round(a[k]), now: Math.round(b[k]) }));
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ thenYear: first, nowYear: last, parts: out }, null, 1));
console.log(first, last, out);
