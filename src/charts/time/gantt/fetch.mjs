// Oceanic Niño Index (NOAA Climate Prediction Center); episodes found with NOAA's rule of five overlapping seasons at or beyond ±0.5 °C. Run: node fetch.mjs
import { writeFileSync } from "node:fs";
const out = new URL("./data.json", import.meta.url);
const save = (d) => writeFileSync(out, JSON.stringify(d));
const split = (l) => { const o = []; let c = "", q = false; for (const ch of l) { if (ch === "\"") q = !q; else if (ch === "," && !q) { o.push(c); c = ""; } else c += ch; } o.push(c); return o.map((s) => s.trim()); };
const csv = async (u, skip = 0) => { const t = await (await fetch(u, { headers: { "user-agent": "chartreuse-data/0.1" } })).text(); const [h, ...r] = t.trim().split(/\r?\n/).slice(skip); const k = split(h); return r.map((l) => Object.fromEntries(split(l).map((v, i) => [k[i], v]))); };
const OWID = (s) => `https://ourworldindata.org/grapher/${s}.csv?v=1&csvType=full&useColumnShortNames=true`;
const r1 = (v, n = 1) => Math.round(v * 10 ** n) / 10 ** n;
const t = await (await fetch("https://www.cpc.ncep.noaa.gov/data/indices/oni.ascii.txt")).text();
const S = ["DJF", "JFM", "FMA", "MAM", "AMJ", "MJJ", "JJA", "JAS", "ASO", "SON", "OND", "NDJ"];
const rows = t.trim().split(/\r?\n/).slice(1).map((l) => l.trim().split(/\s+/)).map(([s, y, , a]) => ({ y: +y, m: S.indexOf(s), a: +a }));
const eps = []; let cur = null;
const flush = () => { if (cur && cur.n >= 5) eps.push(cur); cur = null; };
for (const r of rows) { const k = r.a >= 0.5 ? "El Niño" : r.a <= -0.5 ? "La Niña" : null; if (cur && cur.type !== k) flush(); if (k) { if (!cur) cur = { type: k, start: [r.y, r.m], n: 0, peak: 0 }; cur.end = [r.y, r.m]; cur.n++; if (Math.abs(r.a) > Math.abs(cur.peak)) cur.peak = r.a; } }
const open = cur && cur.n >= 5; flush();
const f = ([y, m]) => `${y}-${String(m + 1).padStart(2, "0")}`;
save({ last: f([rows.at(-1).y, rows.at(-1).m]), episodes: eps.filter((e) => e.end[0] >= 1990).map((e, i, a) => ({ type: e.type, start: f(e.start), end: f(e.end), seasons: e.n, peak: e.peak, ongoing: open && i === a.length - 1 })) });
