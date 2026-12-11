// Annual CO2 emissions by country, 2023, nested in continents. Our World in Data (Global Carbon Project), CC BY 4.0.
const csvLine = (l) => { const o = []; let c = "", q = false; for (const ch of l) { if (ch === "\"") q = !q; else if (ch === "," && !q) { o.push(c); c = ""; } else c += ch; } o.push(c); return o; };
const owid = async (slug) => { const t = await (await fetch(`https://ourworldindata.org/grapher/${slug}.csv?v=1&csvType=full&useColumnShortNames=true`)).text(); const [h, ...rows] = t.trim().split("\n"); const cols = csvLine(h); return rows.map((r) => { const v = csvLine(r), o = {}; cols.forEach((k, i) => (o[k] = v[i])); return o; }); };
const latest = (rows, col, maxYear = 9999) => { const m = new Map(); for (const r of rows) { if (!/^[A-Z]{3}$/.test(r.code) || r[col] === "" || +r.year > maxYear) continue; const p = m.get(r.code); if (!p || +r.year > +p.year) m.set(r.code, r); } return m; };
const at = (rows, col, year) => { const m = new Map(); for (const r of rows) if (/^[A-Z]{3}$/.test(r.code) && r[col] !== "" && +r.year === year) m.set(r.code, r); return m; };
import { writeFileSync } from "node:fs";
const out = (d) => writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d));
const [e, cont] = await Promise.all([owid("annual-co2-emissions-per-country"), owid("continents-according-to-our-world-in-data")]);
const E = at(e, "emissions_total", 2023), k = new Map(cont.map((r) => [r.code, r.owid_region]));
const by = {}; for (const [c, r] of E) { const ct = k.get(c); if (!ct || +r.emissions_total <= 0) continue; (by[ct] ||= []).push({ name: r.entity, value: Math.round(+r.emissions_total / 1e5) / 10 }); }
const d = { name: "World", children: Object.entries(by).map(([name, ch]) => ({ name, children: ch.sort((a, b) => b.value - a.value) })) };
out(d); console.log(Object.entries(by).map(([a, b]) => a + " " + b.length).join(", "));
