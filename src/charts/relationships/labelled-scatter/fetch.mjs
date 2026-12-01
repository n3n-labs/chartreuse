// Mean height of men vs women born in 1996 (latest cohort), 24 countries. NCD-RisC via Our World in Data, CC BY 4.0.
const csvLine = (l) => { const o = []; let c = "", q = false; for (const ch of l) { if (ch === "\"") q = !q; else if (ch === "," && !q) { o.push(c); c = ""; } else c += ch; } o.push(c); return o; };
const owid = async (slug) => { const t = await (await fetch(`https://ourworldindata.org/grapher/${slug}.csv?v=1&csvType=full&useColumnShortNames=true`)).text(); const [h, ...rows] = t.trim().split("\n"); const cols = csvLine(h); return rows.map((r) => { const v = csvLine(r), o = {}; cols.forEach((k, i) => (o[k] = v[i])); return o; }); };
const latest = (rows, col, maxYear = 9999) => { const m = new Map(); for (const r of rows) { if (!/^[A-Z]{3}$/.test(r.code) || r[col] === "" || +r.year > maxYear) continue; const p = m.get(r.code); if (!p || +r.year > +p.year) m.set(r.code, r); } return m; };
const at = (rows, col, year) => { const m = new Map(); for (const r of rows) if (/^[A-Z]{3}$/.test(r.code) && r[col] !== "" && +r.year === year) m.set(r.code, r); return m; };
import { writeFileSync } from "node:fs";
const out = (d) => writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d));
const [m, w] = await Promise.all([owid("average-height-of-men"), owid("average-height-of-women")]);
const M = latest(m, "mean_male_height__cm"), W = latest(w, "mean_female_height__cm");
const pick = ["NLD","MNE","DNK","ISL","USA","GBR","FRA","ITA","JPN","CHN","KOR","IND","BRA","MEX","NGA","ETH","IDN","PHL","GTM","TLS","PER","ARG","AUS","CAN","DEU","SWE","EGY","ZAF","VNM","PAK","LAO","BOL"];
const d = pick.filter((x) => M.has(x) && W.has(x)).map((x) => ({ country: M.get(x).entity, men: +(+M.get(x).mean_male_height__cm).toFixed(1), women: +(+W.get(x).mean_female_height__cm).toFixed(1), year: +M.get(x).year }));
out(d); console.log(d.length, d[0]);
