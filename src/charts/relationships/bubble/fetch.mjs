// Children per woman vs life expectancy, bubble = population, 2023. Our World in Data (UN WPP), CC BY 4.0.
const csvLine = (l) => { const o = []; let c = "", q = false; for (const ch of l) { if (ch === "\"") q = !q; else if (ch === "," && !q) { o.push(c); c = ""; } else c += ch; } o.push(c); return o; };
const owid = async (slug) => { const t = await (await fetch(`https://ourworldindata.org/grapher/${slug}.csv?v=1&csvType=full&useColumnShortNames=true`)).text(); const [h, ...rows] = t.trim().split("\n"); const cols = csvLine(h); return rows.map((r) => { const v = csvLine(r), o = {}; cols.forEach((k, i) => (o[k] = v[i])); return o; }); };
const latest = (rows, col, maxYear = 9999) => { const m = new Map(); for (const r of rows) { if (!/^[A-Z]{3}$/.test(r.code) || r[col] === "" || +r.year > maxYear) continue; const p = m.get(r.code); if (!p || +r.year > +p.year) m.set(r.code, r); } return m; };
const at = (rows, col, year) => { const m = new Map(); for (const r of rows) if (/^[A-Z]{3}$/.test(r.code) && r[col] !== "" && +r.year === year) m.set(r.code, r); return m; };
import { writeFileSync } from "node:fs";
const out = (d) => writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d));
const [f, l, pop, cont] = await Promise.all([owid("children-per-woman-un"), owid("life-expectancy"), owid("population"), owid("continents-according-to-our-world-in-data")]);
const Y = 2023, fc = "fertility_rate__sex_all__age_all__variant_estimates", F = at(f, fc, Y), L = at(l, "life_expectancy_0", Y), P = at(pop, "population_historical", Y), k = new Map(cont.map((r) => [r.code, r.owid_region]));
const d = [...F.keys()].filter((x) => L.has(x) && P.has(x) && k.has(x) && +P.get(x).population_historical > 1e6).map((x) => ({ country: F.get(x).entity, continent: k.get(x), fertility: +(+F.get(x)[fc]).toFixed(2), lifeExp: +(+L.get(x).life_expectancy_0).toFixed(1), population: +P.get(x).population_historical }));
out(d); console.log(d.length);
