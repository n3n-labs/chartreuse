// CO2 per person vs GDP per person, 2022, every country with both. Our World in Data (CC BY 4.0).
const csvLine = (l) => { const o = []; let c = "", q = false; for (const ch of l) { if (ch === "\"") q = !q; else if (ch === "," && !q) { o.push(c); c = ""; } else c += ch; } o.push(c); return o; };
const owid = async (slug) => { const t = await (await fetch(`https://ourworldindata.org/grapher/${slug}.csv?v=1&csvType=full&useColumnShortNames=true`)).text(); const [h, ...rows] = t.trim().split("\n"); const cols = csvLine(h); return rows.map((r) => { const v = csvLine(r), o = {}; cols.forEach((k, i) => (o[k] = v[i])); return o; }); };
const latest = (rows, col, maxYear = 9999) => { const m = new Map(); for (const r of rows) { if (!/^[A-Z]{3}$/.test(r.code) || r[col] === "" || +r.year > maxYear) continue; const p = m.get(r.code); if (!p || +r.year > +p.year) m.set(r.code, r); } return m; };
const at = (rows, col, year) => { const m = new Map(); for (const r of rows) if (/^[A-Z]{3}$/.test(r.code) && r[col] !== "" && +r.year === year) m.set(r.code, r); return m; };
import { writeFileSync } from "node:fs";
const out = (d) => writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d));
const [co2, gdp, cont] = await Promise.all([owid("co-emissions-per-capita"), owid("gdp-per-capita-worldbank"), owid("continents-according-to-our-world-in-data")]);
const Y = 2022, c = at(co2, "emissions_total_per_capita", Y), g = at(gdp, "ny_gdp_pcap_pp_kd", Y), k = new Map(cont.map((r) => [r.code, r.owid_region]));
const d = [...c.keys()].filter((x) => g.has(x) && k.has(x)).map((x) => ({ country: c.get(x).entity, continent: k.get(x), gdp: Math.round(+g.get(x).ny_gdp_pcap_pp_kd), co2: +(+c.get(x).emissions_total_per_capita).toFixed(2) }));
out(d); console.log(d.length);
