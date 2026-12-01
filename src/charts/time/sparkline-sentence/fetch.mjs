// Share of electricity from solar, % (Our World in Data, from Ember and the Energy Institute). Run: node fetch.mjs
import { writeFileSync } from "node:fs";
const out = new URL("./data.json", import.meta.url);
const save = (d) => writeFileSync(out, JSON.stringify(d));
const split = (l) => { const o = []; let c = "", q = false; for (const ch of l) { if (ch === "\"") q = !q; else if (ch === "," && !q) { o.push(c); c = ""; } else c += ch; } o.push(c); return o.map((s) => s.trim()); };
const csv = async (u, skip = 0) => { const t = await (await fetch(u, { headers: { "user-agent": "chartreuse-data/0.1" } })).text(); const [h, ...r] = t.trim().split(/\r?\n/).slice(skip); const k = split(h); return r.map((l) => Object.fromEntries(split(l).map((v, i) => [k[i], v]))); };
const OWID = (s) => `https://ourworldindata.org/grapher/${s}.csv?v=1&csvType=full&useColumnShortNames=true`;
const r1 = (v, n = 1) => Math.round(v * 10 ** n) / 10 ** n;
const rows = await csv(OWID("share-electricity-solar"));
const names = ["World", "Chile", "Australia", "Netherlands", "India", "China", "United States"];
const years = Array.from({ length: 2024 - 2010 + 1 }, (_, i) => 2010 + i);
save({ years, series: names.map((n) => ({ name: n, values: years.map((y) => { const r = rows.find((x) => x.entity === n && +x.year === y); return r ? r1(+r.solar_share_of_electricity__pct) : null; }) })) });
