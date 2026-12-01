// Refresh data.json: meat supply per person per year, every country, latest year (FAO; Our World in Data).
import { writeFileSync } from "node:fs";
const owid = async (slug) => { const t = await (await fetch(`https://ourworldindata.org/grapher/${slug}.csv?v=1&csvType=full&useColumnShortNames=true`)).text();
  const [h, ...rows] = t.trim().split("\n"); const cols = h.split(",");
  return rows.map((r) => { const c = r.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map((s) => s.replace(/,$/, "").replace(/^"|"$/g, "")); return Object.fromEntries(cols.map((k, i) => [k, c[i]])); }); };
const out = (d) => { writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d, null, 1)); console.log(JSON.stringify(d).slice(0, 900)); };
const r = await owid("meat-supply-per-person"); const k = Object.keys(r[0])[3];
const Y = String(Math.max(...r.map((x) => +x.year)));
out({ year: +Y, countries: r.filter((x) => x.year === Y && x.code?.length === 3 && x[k] !== "").map((x) => ({ country: x.entity, kg: +(+x[k]).toFixed(1) })).sort((a, b) => a.kg - b.kg) });
