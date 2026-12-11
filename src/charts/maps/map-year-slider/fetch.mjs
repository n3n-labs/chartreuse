// Fetches the source and writes data.json next to this file.
import { writeFileSync } from "node:fs";
const owid = async (slug) => { const t = await (await fetch(`https://ourworldindata.org/grapher/${slug}.csv?v=1&csvType=full&useColumnShortNames=true`)).text();
  const [h, ...rows] = t.trim().split("\n"); const cols = h.split(",");
  return rows.map((r) => { const c = r.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map((s) => s.replace(/,$/, "").replace(/^"|"$/g, "")); return Object.fromEntries(cols.map((k, i) => [k, c[i]])); }); };
const isoNum = async () => new Map((await (await fetch("https://raw.githubusercontent.com/lukes/ISO-3166-Countries-with-Regional-Codes/master/all/all.json")).json()).map((c) => [c["alpha-3"], c["country-code"]]));
const out = (d) => writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d, null, 1));
// Adult obesity (BMI 30+), share of adults, 1990-2022 (NCD-RisC via WHO GHO, OWID).
const num = await isoNum(), rows = await owid("share-of-adults-defined-as-obese"), k = Object.keys(rows[0])[3];
const years = [1990, 1994, 1998, 2002, 2006, 2010, 2014, 2018, 2022], by = new Map();
for (const r of rows) { if (r.code?.length !== 3 || !num.get(r.code) || !years.includes(+r.year) || r[k] === "") continue; const o = by.get(r.code) || { id: num.get(r.code), name: r.entity, v: years.map(() => null) }; o.v[years.indexOf(+r.year)] = +(+r[k]).toFixed(1); by.set(r.code, o); }
out({ years, rows: [...by.values()] });
