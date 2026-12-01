// Meat supply per person vs GDP per person, 2022. Our World in Data (FAO; World Bank), CC BY 4.0.
const csvLine = (l) => { const o = []; let c = "", q = false; for (const ch of l) { if (ch === "\"") q = !q; else if (ch === "," && !q) { o.push(c); c = ""; } else c += ch; } o.push(c); return o; };
const owid = async (slug) => { const t = await (await fetch(`https://ourworldindata.org/grapher/${slug}.csv?v=1&csvType=full&useColumnShortNames=true`)).text(); const [h, ...rows] = t.trim().split("\n"); const cols = csvLine(h); return rows.map((r) => { const v = csvLine(r), o = {}; cols.forEach((k, i) => (o[k] = v[i])); return o; }); };
const latest = (rows, col, maxYear = 9999) => { const m = new Map(); for (const r of rows) { if (!/^[A-Z]{3}$/.test(r.code) || r[col] === "" || +r.year > maxYear) continue; const p = m.get(r.code); if (!p || +r.year > +p.year) m.set(r.code, r); } return m; };
const at = (rows, col, year) => { const m = new Map(); for (const r of rows) if (/^[A-Z]{3}$/.test(r.code) && r[col] !== "" && +r.year === year) m.set(r.code, r); return m; };
import { writeFileSync } from "node:fs";
const out = (d) => writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d));
const [meat, gdp, cont] = await Promise.all([owid("meat-supply-per-person"), owid("gdp-per-capita-worldbank"), owid("continents-according-to-our-world-in-data")]);
const col = Object.keys(meat[0]).find((k) => k.startsWith("meat"));
const Y = 2022, m = at(meat, col, Y), g = at(gdp, "ny_gdp_pcap_pp_kd", Y), k = new Map(cont.map((r) => [r.code, r.owid_region]));
const d = [...m.keys()].filter((x) => g.has(x)).map((x) => ({ country: m.get(x).entity, continent: k.get(x) || "", gdp: Math.round(+g.get(x).ny_gdp_pcap_pp_kd), meat: +(+m.get(x)[col]).toFixed(1) }));
out(d); console.log(d.length);
