// Refresh data.json: what happens to the world's plastic waste, tonnes, latest year (OECD Global Plastics Outlook; Our World in Data).
import { writeFileSync } from "node:fs";
const owid = async (slug) => { const t = await (await fetch(`https://ourworldindata.org/grapher/${slug}.csv?v=1&csvType=full&useColumnShortNames=true`)).text();
  const [h, ...rows] = t.trim().split("\n"); const cols = h.split(",");
  return rows.map((r) => { const c = r.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map((s) => s.replace(/,$/, "").replace(/^"|"$/g, "")); return Object.fromEntries(cols.map((k, i) => [k, c[i]])); }); };
const out = (d) => { writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d, null, 1)); console.log(JSON.stringify(d).slice(0, 900)); };
const r = await owid("plastic-fate"); const w = r.filter((x) => x.entity === "World"); const L = w.at(-1);
out({ year: +L.year, fates: [["Recycled", L.value_recycled], ["Incinerated", L.value_incinerated], ["Landfilled", L.value_landfilled], ["Littered or mismanaged", L.littered_mismanaged_combined]].map(([fate, t]) => ({ fate, tonnes: +t })) });
