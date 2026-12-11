// Refresh data.json: population by country, 2023 (UN World Population Prospects; Our World in Data).
import { writeFileSync } from "node:fs";
const owid = async (slug) => { const t = await (await fetch(`https://ourworldindata.org/grapher/${slug}.csv?v=1&csvType=full&useColumnShortNames=true`)).text();
  const [h, ...rows] = t.trim().split("\n"); const cols = h.split(",");
  return rows.map((r) => { const c = r.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map((s) => s.replace(/,$/, "").replace(/^"|"$/g, "")); return Object.fromEntries(cols.map((k, i) => [k, c[i]])); }); };
const out = (d) => { writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d, null, 1)); console.log(JSON.stringify(d).slice(0, 900)); };
const num = new Map((await (await fetch("https://raw.githubusercontent.com/lukes/ISO-3166-Countries-with-Regional-Codes/master/all/all.json")).json()).map((c) => [c["alpha-3"], [c["country-code"], c.region || (c["alpha-3"] === "TWN" ? "Asia" : "")]]));
const r = await owid("population"); const k = Object.keys(r[0])[3]; const Y = "2023";
out(r.filter((x) => x.year === Y && x.code?.length === 3 && num.get(x.code)).map((x) => ({ id: num.get(x.code)[0], country: x.entity, continent: num.get(x.code)[1], population: +x[k] })).sort((a, b) => b.population - a.population));
