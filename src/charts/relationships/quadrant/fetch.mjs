// Low-carbon share of electricity vs electricity generated per person, latest year. Our World in Data (Ember; Energy Institute), CC BY 4.0.
const csvLine = (l) => { const o = []; let c = "", q = false; for (const ch of l) { if (ch === "\"") q = !q; else if (ch === "," && !q) { o.push(c); c = ""; } else c += ch; } o.push(c); return o; };
const owid = async (slug) => { const t = await (await fetch(`https://ourworldindata.org/grapher/${slug}.csv?v=1&csvType=full&useColumnShortNames=true`)).text(); const [h, ...rows] = t.trim().split("\n"); const cols = csvLine(h); return rows.map((r) => { const v = csvLine(r), o = {}; cols.forEach((k, i) => (o[k] = v[i])); return o; }); };
const latest = (rows, col, maxYear = 9999) => { const m = new Map(); for (const r of rows) { if (!/^[A-Z]{3}$/.test(r.code) || r[col] === "" || +r.year > maxYear) continue; const p = m.get(r.code); if (!p || +r.year > +p.year) m.set(r.code, r); } return m; };
const at = (rows, col, year) => { const m = new Map(); for (const r of rows) if (/^[A-Z]{3}$/.test(r.code) && r[col] !== "" && +r.year === year) m.set(r.code, r); return m; };
import { writeFileSync } from "node:fs";
const out = (d) => writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d));
const [lc, pc, pop] = await Promise.all([owid("share-electricity-low-carbon"), owid("per-capita-electricity-generation"), owid("population")]);
const Y = 2023, a = at(lc, "low_carbon_share_of_electricity__pct", Y), b = at(pc, "per_capita_total_generation__kwh", Y), p = at(pop, "population_historical", Y);
const d = [...a.keys()].filter((x) => b.has(x) && p.has(x) && +p.get(x).population_historical > 1e7).map((x) => ({ country: a.get(x).entity, lowCarbon: +(+a.get(x).low_carbon_share_of_electricity__pct).toFixed(1), kwh: Math.round(+b.get(x).per_capita_total_generation__kwh) }));
out(d); console.log(d.length);
