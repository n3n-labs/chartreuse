// World electricity generation by source, TWh (Our World in Data, from Ember and the Energy Institute). Run: node fetch.mjs
import { writeFileSync } from "node:fs";
const out = new URL("./data.json", import.meta.url);
const save = (d) => writeFileSync(out, JSON.stringify(d));
const split = (l) => { const o = []; let c = "", q = false; for (const ch of l) { if (ch === "\"") q = !q; else if (ch === "," && !q) { o.push(c); c = ""; } else c += ch; } o.push(c); return o.map((s) => s.trim()); };
const csv = async (u, skip = 0) => { const t = await (await fetch(u, { headers: { "user-agent": "chartreuse-data/0.1" } })).text(); const [h, ...r] = t.trim().split(/\r?\n/).slice(skip); const k = split(h); return r.map((l) => Object.fromEntries(split(l).map((v, i) => [k[i], v]))); };
const OWID = (s) => `https://ourworldindata.org/grapher/${s}.csv?v=1&csvType=full&useColumnShortNames=true`;
const r1 = (v, n = 1) => Math.round(v * 10 ** n) / 10 ** n;
const rows = await csv(OWID("electricity-prod-source-stacked"));
const k = (r, s) => +r[`${s}_generation__twh`] || 0;
save(rows.filter((r) => r.entity === "World" && +r.year >= 1985).map((r) => ({ year: +r.year, coal: r1(k(r, "coal")), gas: r1(k(r, "gas")), nuclear: r1(k(r, "nuclear")), hydro: r1(k(r, "hydro")), windSolar: r1(k(r, "wind") + k(r, "solar")), other: r1(k(r, "oil") + +r.bioenergy_stacked_generation__twh + k(r, "other_renewables")) })));
