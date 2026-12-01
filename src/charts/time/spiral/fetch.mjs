// Monthly mean CO2 at Mauna Loa, ppm (NOAA Global Monitoring Laboratory). Run: node fetch.mjs
import { writeFileSync } from "node:fs";
const out = new URL("./data.json", import.meta.url);
const save = (d) => writeFileSync(out, JSON.stringify(d));
const split = (l) => { const o = []; let c = "", q = false; for (const ch of l) { if (ch === "\"") q = !q; else if (ch === "," && !q) { o.push(c); c = ""; } else c += ch; } o.push(c); return o.map((s) => s.trim()); };
const csv = async (u, skip = 0) => { const t = await (await fetch(u, { headers: { "user-agent": "chartreuse-data/0.1" } })).text(); const [h, ...r] = t.trim().split(/\r?\n/).slice(skip); const k = split(h); return r.map((l) => Object.fromEntries(split(l).map((v, i) => [k[i], v]))); };
const OWID = (s) => `https://ourworldindata.org/grapher/${s}.csv?v=1&csvType=full&useColumnShortNames=true`;
const r1 = (v, n = 1) => Math.round(v * 10 ** n) / 10 ** n;
const t = await (await fetch("https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_mm_mlo.csv")).text();
const rows = t.split(/\r?\n/).filter((l) => /^\d{4},/.test(l)).map((l) => l.split(",")).map((c) => ({ y: +c[0], m: +c[1], ppm: +c[3] })).filter((r) => r.y >= 1959 && r.ppm > 0);
const y0 = 1959, years = [...new Set(rows.map((r) => r.y))];
save({ start: y0, months: years.map((y) => Array.from({ length: 12 }, (_, m) => { const r = rows.find((x) => x.y === y && x.m === m + 1); return r ? r.ppm : null; })) });
