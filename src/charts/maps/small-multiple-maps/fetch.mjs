// Fetches the source and writes data.json next to this file.
import { writeFileSync } from "node:fs";
const owid = async (slug) => { const t = await (await fetch(`https://ourworldindata.org/grapher/${slug}.csv?v=1&csvType=full&useColumnShortNames=true`)).text();
  const [h, ...rows] = t.trim().split("\n"); const cols = h.split(",");
  return rows.map((r) => { const c = r.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map((s) => s.replace(/,$/, "").replace(/^"|"$/g, "")); return Object.fromEntries(cols.map((k, i) => [k, c[i]])); }); };
const isoNum = async () => new Map((await (await fetch("https://raw.githubusercontent.com/lukes/ISO-3166-Countries-with-Regional-Codes/master/all/all.json")).json()).map((c) => [c["alpha-3"], c["country-code"]]));
const out = (d) => writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d, null, 1));
// Share of people using the internet in four years (ITU via World Bank, OWID).
const num = await isoNum(), rows = await owid("share-of-individuals-using-the-internet");
const years = [2000, 2008, 2016, 2023], by = new Map();
for (const r of rows) { if (r.code?.length !== 3 || !num.get(r.code) || !years.includes(+r.year) || r.it_net_user_zs === "") continue; const o = by.get(r.code) || { id: num.get(r.code), name: r.entity, v: years.map(() => null) }; o.v[years.indexOf(+r.year)] = +(+r.it_net_user_zs).toFixed(1); by.set(r.code, o); }
out({ years, rows: [...by.values()] });
