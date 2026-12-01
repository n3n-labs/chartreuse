// Fossil and low-carbon shares of electricity by year, from Our World in Data (Ember; Energy Institute). Writes data.json.
import { writeFileSync } from "node:fs";
const csv = (t) => { const rows = []; let row = [], f = "", q = false; for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; } else if (c === '"') q = true; else if (c === ",") { row.push(f); f = ""; } else if (c === "\n") { row.push(f); rows.push(row); row = []; f = ""; } else if (c !== "\r") f += c; } if (f || row.length) { row.push(f); rows.push(row); } const [h, ...r] = rows; return r.map((x) => Object.fromEntries(h.map((k, i) => [k, x[i]]))); };
const owid = async (s) => csv(await (await fetch(`https://ourworldindata.org/grapher/${s}.csv?v=1&csvType=full&useColumnShortNames=true`)).text());
const lo = await owid("share-electricity-low-carbon"), fo = await owid("share-electricity-fossil-fuels");
console.log(Object.keys(fo[0]));
const fk = Object.keys(fo[0]).find((k) => k.includes("fossil")), lk = Object.keys(lo[0]).find((k) => k.includes("low_carbon"));
const places = ["World", "China", "United States", "India", "European Union (27)", "United Kingdom"];
const out = places.map((p) => { const ys = lo.filter((r) => r.entity === p && +r.year >= 1990).map((r) => +r.year).sort();
  return { place: p, years: ys.map((y) => { const a = lo.find((r) => r.entity === p && +r.year === y), b = fo.find((r) => r.entity === p && +r.year === y); return { year: y, lowCarbon: Math.round(+a[lk] * 10) / 10, fossil: b ? Math.round(+b[fk] * 10) / 10 : null }; }).filter((r) => r.fossil != null) }; });
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(out));
out.forEach((p) => console.log(p.place, p.years[0], p.years.at(-1)));
