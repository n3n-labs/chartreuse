// Germany's share of electricity by source, % (Our World in Data, from Ember and the Energy Institute). Run: node fetch.mjs
import { writeFileSync } from "node:fs";
const out = new URL("./data.json", import.meta.url);
const save = (d) => writeFileSync(out, JSON.stringify(d));
const split = (l) => { const o = []; let c = "", q = false; for (const ch of l) { if (ch === "\"") q = !q; else if (ch === "," && !q) { o.push(c); c = ""; } else c += ch; } o.push(c); return o.map((s) => s.trim()); };
const csv = async (u, skip = 0) => { const t = await (await fetch(u, { headers: { "user-agent": "chartreuse-data/0.1" } })).text(); const [h, ...r] = t.trim().split(/\r?\n/).slice(skip); const k = split(h); return r.map((l) => Object.fromEntries(split(l).map((v, i) => [k[i], v]))); };
const OWID = (s) => `https://ourworldindata.org/grapher/${s}.csv?v=1&csvType=full&useColumnShortNames=true`;
const r1 = (v, n = 1) => Math.round(v * 10 ** n) / 10 ** n;
const rows = await csv(OWID("share-elec-by-source"));
const keys = [["coal", "Coal"], ["gas", "Gas"], ["nuclear", "Nuclear"], ["wind", "Wind"], ["solar", "Solar"], ["hydro", "Hydro"], ["bioenergy", "Bioenergy"], ["oil", "Oil"]];
const ger = rows.filter((r) => r.entity === "Germany" && +r.year >= 1990);
save({ sources: keys.map((k) => k[1]), years: ger.map((r) => ({ year: +r.year, shares: keys.map(([k]) => r1(+r[`${k}_share_of_electricity__pct`] || 0)) })) });
