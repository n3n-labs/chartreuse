// Refresh data.json: CO2 emissions, total and per person, for the ten largest emitters (Global Carbon Budget; Our World in Data).
import { writeFileSync } from "node:fs";
const owid = async (slug) => { const t = await (await fetch(`https://ourworldindata.org/grapher/${slug}.csv?v=1&csvType=full&useColumnShortNames=true`)).text();
  const [h, ...rows] = t.trim().split("\n"); const cols = h.split(",");
  return rows.map((r) => { const c = r.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map((s) => s.replace(/,$/, "").replace(/^"|"$/g, "")); return Object.fromEntries(cols.map((k, i) => [k, c[i]])); }); };
const out = (d) => { writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d, null, 1)); console.log(JSON.stringify(d).slice(0, 900)); };
const t = await owid("annual-co2-emissions-per-country"), p = await owid("co-emissions-per-capita");
const Y = String(Math.max(...t.filter((x) => x.entity === "World").map((x) => +x.year)));
const top = t.filter((x) => x.year === Y && x.code?.length === 3).sort((a, b) => b.emissions_total - a.emissions_total).slice(0, 10);
const wt = t.find((x) => x.entity === "World" && x.year === Y), wp = p.find((x) => x.entity === "World" && x.year === Y);
out({ year: +Y, world: { total: Math.round(+wt.emissions_total), perPerson: +(+wp.emissions_total_per_capita).toFixed(2) }, countries: top.map((x) => ({ country: x.entity, total: Math.round(+x.emissions_total), perPerson: +(+p.find((y) => y.entity === x.entity && y.year === Y).emissions_total_per_capita).toFixed(2) })) });
