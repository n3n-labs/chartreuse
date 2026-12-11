// Fetches the source and writes data.json next to this file.
import { writeFileSync } from "node:fs";
const owid = async (slug) => { const t = await (await fetch(`https://ourworldindata.org/grapher/${slug}.csv?v=1&csvType=full&useColumnShortNames=true`)).text();
  const [h, ...rows] = t.trim().split("\n"); const cols = h.split(",");
  return rows.map((r) => { const c = r.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map((s) => s.replace(/,$/, "").replace(/^"|"$/g, "")); return Object.fromEntries(cols.map((k, i) => [k, c[i]])); }); };
const isoNum = async () => new Map((await (await fetch("https://raw.githubusercontent.com/lukes/ISO-3166-Countries-with-Regional-Codes/master/all/all.json")).json()).map((c) => [c["alpha-3"], c["country-code"]]));
const out = (d) => writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d, null, 1));
// Annual CO2 emissions from fossil fuels and industry, 2024 (Global Carbon Budget via OWID).
const num = await isoNum(), rows = await owid("annual-co2-emissions-per-country");
out(rows.filter((r) => r.year === "2024" && r.code?.length === 3 && num.get(r.code) && r.emissions_total !== "").map((r) => ({ id: num.get(r.code), name: r.entity, t: Math.round(+r.emissions_total) })).sort((a, b) => b.t - a.t));
