// Refresh data.json: share of people using the internet by country, 2005 and the latest year with wide coverage (ITU via World Bank; Our World in Data).
import { writeFileSync } from "node:fs";
const owid = async (slug) => { const t = await (await fetch(`https://ourworldindata.org/grapher/${slug}.csv?v=1&csvType=full&useColumnShortNames=true`)).text();
  const [h, ...rows] = t.trim().split("\n"); const cols = h.split(",");
  return rows.map((r) => { const c = r.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map((s) => s.replace(/,$/, "").replace(/^"|"$/g, "")); return Object.fromEntries(cols.map((k, i) => [k, c[i]])); }); };
const out = (d) => { writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d, null, 1)); console.log(JSON.stringify(d).slice(0, 900)); };
const num = new Map((await (await fetch("https://raw.githubusercontent.com/lukes/ISO-3166-Countries-with-Regional-Codes/master/all/all.json")).json()).map((c) => [c["alpha-3"], c["country-code"]]));
const r = await owid("share-of-individuals-using-the-internet"); const k = "it_net_user_zs";
const A = "2005", B = String(Math.max(...[...new Set(r.map((x) => x.year))].filter((y) => r.filter((x) => x.year === y).length > 180).map(Number)));
const by = new Map(); for (const x of r) if (x.code?.length === 3 && num.get(x.code) && (x.year === A || x.year === B) && x[k] !== "") { const o = by.get(x.code) || { id: num.get(x.code), name: x.entity }; o[x.year === A ? "before" : "after"] = +(+x[k]).toFixed(1); by.set(x.code, o); }
const w = r.filter((x) => x.entity === "World");
out({ before: +A, after: +B, world: { before: +(+w.find((x) => x.year === A)[k]).toFixed(1), after: +(+w.find((x) => x.year === B)[k]).toFixed(1) }, countries: [...by.values()].filter((o) => o.before != null && o.after != null) });
