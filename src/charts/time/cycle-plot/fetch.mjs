// Arctic sea ice extent by month, million km² (NSIDC Sea Ice Index, version 4). Run: node fetch.mjs
import { writeFileSync } from "node:fs";
const out = new URL("./data.json", import.meta.url);
const save = (d) => writeFileSync(out, JSON.stringify(d));
const split = (l) => { const o = []; let c = "", q = false; for (const ch of l) { if (ch === "\"") q = !q; else if (ch === "," && !q) { o.push(c); c = ""; } else c += ch; } o.push(c); return o.map((s) => s.trim()); };
const csv = async (u, skip = 0) => { const t = await (await fetch(u, { headers: { "user-agent": "chartreuse-data/0.1" } })).text(); const [h, ...r] = t.trim().split(/\r?\n/).slice(skip); const k = split(h); return r.map((l) => Object.fromEntries(split(l).map((v, i) => [k[i], v]))); };
const OWID = (s) => `https://ourworldindata.org/grapher/${s}.csv?v=1&csvType=full&useColumnShortNames=true`;
const r1 = (v, n = 1) => Math.round(v * 10 ** n) / 10 ** n;
const months = [];
for (let m = 1; m <= 12; m++) { const t = await (await fetch(`https://noaadata.apps.nsidc.org/NOAA/G02135/north/monthly/data/N_${String(m).padStart(2, "0")}_extent_v4.0.csv`)).text(); months.push(t.trim().split(/\r?\n/).slice(1).map((l) => l.split(",").map((s) => s.trim())).filter((c) => +c[4] > 0 && +c[0] >= 1979 && +c[0] <= 2025).map((c) => ({ year: +c[0], extent: +c[4] }))); }
save(months);
