// Annual CO2 emissions by country, tonnes (Our World in Data, from the Global Carbon Project). Run: node fetch.mjs
import { writeFileSync } from "node:fs";
const out = new URL("./data.json", import.meta.url);
const save = (d) => writeFileSync(out, JSON.stringify(d));
const split = (l) => { const o = []; let c = "", q = false; for (const ch of l) { if (ch === "\"") q = !q; else if (ch === "," && !q) { o.push(c); c = ""; } else c += ch; } o.push(c); return o.map((s) => s.trim()); };
const csv = async (u, skip = 0) => { const t = await (await fetch(u, { headers: { "user-agent": "chartreuse-data/0.1" } })).text(); const [h, ...r] = t.trim().split(/\r?\n/).slice(skip); const k = split(h); return r.map((l) => Object.fromEntries(split(l).map((v, i) => [k[i], v]))); };
const OWID = (s) => `https://ourworldindata.org/grapher/${s}.csv?v=1&csvType=full&useColumnShortNames=true`;
const r1 = (v, n = 1) => Math.round(v * 10 ** n) / 10 ** n;
const rows = (await csv(OWID("annual-co2-emissions-per-country"))).filter((r) => r.code && !r.code.startsWith("OWID") && +r.year >= 1950);
const years = [...new Set(rows.map((r) => +r.year))].sort((a, b) => a - b);
const keep = new Set(); for (const y of years) rows.filter((r) => +r.year === y).sort((a, b) => b.emissions_total - a.emissions_total).slice(0, 10).forEach((r) => keep.add(r.entity));
save({ years, countries: [...keep].map((n) => ({ name: n, mt: years.map((y) => { const r = rows.find((x) => x.entity === n && +x.year === y); return r ? Math.round(+r.emissions_total / 1e6) : 0; }) })) });
