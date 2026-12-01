// Daily Arctic sea ice extent, million km² (NSIDC Sea Ice Index, version 4), every other day. Run: node fetch.mjs
import { writeFileSync } from "node:fs";
const out = new URL("./data.json", import.meta.url);
const save = (d) => writeFileSync(out, JSON.stringify(d));
const split = (l) => { const o = []; let c = "", q = false; for (const ch of l) { if (ch === "\"") q = !q; else if (ch === "," && !q) { o.push(c); c = ""; } else c += ch; } o.push(c); return o.map((s) => s.trim()); };
const csv = async (u, skip = 0) => { const t = await (await fetch(u, { headers: { "user-agent": "chartreuse-data/0.1" } })).text(); const [h, ...r] = t.trim().split(/\r?\n/).slice(skip); const k = split(h); return r.map((l) => Object.fromEntries(split(l).map((v, i) => [k[i], v]))); };
const OWID = (s) => `https://ourworldindata.org/grapher/${s}.csv?v=1&csvType=full&useColumnShortNames=true`;
const r1 = (v, n = 1) => Math.round(v * 10 ** n) / 10 ** n;
const t = await (await fetch("https://noaadata.apps.nsidc.org/NOAA/G02135/north/daily/data/N_seaice_extent_daily_v4.0.csv")).text();
const rows = t.trim().split(/\r?\n/).slice(2).map((l) => l.split(",").map((s) => s.trim())).map((c) => ({ t: Date.UTC(+c[0], +c[1] - 1, +c[2]), v: +c[3] }));
const t0 = rows[0].t, pts = []; let last = -9;
for (const r of rows) { const d = Math.round((r.t - t0) / 864e5); if (d - last >= 2) { pts.push([d, Math.round(r.v * 100) / 100]); last = d; } }
const lo = rows.reduce((m, r) => (r.v < m.v ? r : m)), hi = rows.reduce((m, r) => (r.v > m.v ? r : m));
const day = (t) => new Date(t).toISOString().slice(0, 10);
save({ start: day(t0), record: { low: { date: day(lo.t), extent: lo.v }, high: { date: day(hi.t), extent: hi.v } }, points: pts });
