// Electricity mix by source, 2023, five contrasting countries. Our World in Data (Ember; Energy Institute), CC BY 4.0.
const csvLine = (l) => { const o = []; let c = "", q = false; for (const ch of l) { if (ch === "\"") q = !q; else if (ch === "," && !q) { o.push(c); c = ""; } else c += ch; } o.push(c); return o; };
const owid = async (slug) => { const t = await (await fetch(`https://ourworldindata.org/grapher/${slug}.csv?v=1&csvType=full&useColumnShortNames=true`)).text(); const [h, ...rows] = t.trim().split("\n"); const cols = csvLine(h); return rows.map((r) => { const v = csvLine(r), o = {}; cols.forEach((k, i) => (o[k] = v[i])); return o; }); };
const latest = (rows, col, maxYear = 9999) => { const m = new Map(); for (const r of rows) { if (!/^[A-Z]{3}$/.test(r.code) || r[col] === "" || +r.year > maxYear) continue; const p = m.get(r.code); if (!p || +r.year > +p.year) m.set(r.code, r); } return m; };
const at = (rows, col, year) => { const m = new Map(); for (const r of rows) if (/^[A-Z]{3}$/.test(r.code) && r[col] !== "" && +r.year === year) m.set(r.code, r); return m; };
import { writeFileSync } from "node:fs";
const out = (d) => writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d));
const rows = await owid("share-elec-by-source"); console.log(Object.keys(rows[0]).join(" | "));
const cols = { coal: "coal_share_of_electricity__pct", gas: "gas_share_of_electricity__pct", oil: "oil_share_of_electricity__pct", nuclear: "nuclear_share_of_electricity__pct", hydro: "hydro_share_of_electricity__pct", wind: "wind_share_of_electricity__pct", solar: "solar_share_of_electricity__pct" };
const want = ["France", "Norway", "Poland", "Denmark", "Australia", "World"];
const d = want.map((e) => { const r = rows.filter((x) => x.entity === e && x.coal_share_of_electricity__pct !== "").sort((a, b) => b.year - a.year).find((x) => +x.year === 2023); const o = { country: e, year: +r.year }; for (const [k, c] of Object.entries(cols)) o[k] = +(+r[c] || 0).toFixed(1); return o; });
out(d); console.log(d);
