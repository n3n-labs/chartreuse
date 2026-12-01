// Refresh data.json: objects launched into space per year, world (UNOOSA; Our World in Data).
import { writeFileSync } from "node:fs";
const owid = async (slug) => { const t = await (await fetch(`https://ourworldindata.org/grapher/${slug}.csv?v=1&csvType=full&useColumnShortNames=true`)).text();
  const [h, ...rows] = t.trim().split("\n"); const cols = h.split(",");
  return rows.map((r) => { const c = r.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map((s) => s.replace(/,$/, "").replace(/^"|"$/g, "")); return Object.fromEntries(cols.map((k, i) => [k, c[i]])); }); };
const out = (d) => { writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d, null, 1)); console.log(JSON.stringify(d).slice(0, 900)); };
const r = await owid("yearly-number-of-objects-launched-into-outer-space");
out(r.filter((x) => x.entity === "World").map((x) => ({ year: +x.year, objects: +x.annual_launches })));
