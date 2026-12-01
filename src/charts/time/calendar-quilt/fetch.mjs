// Earthquakes of magnitude 4.5 or more worldwide in 2024, per UTC day (USGS Earthquake Catalog). Run: node fetch.mjs
import { writeFileSync } from "node:fs";
const out = new URL("./data.json", import.meta.url);
const save = (d) => writeFileSync(out, JSON.stringify(d));
const split = (l) => { const o = []; let c = "", q = false; for (const ch of l) { if (ch === "\"") q = !q; else if (ch === "," && !q) { o.push(c); c = ""; } else c += ch; } o.push(c); return o.map((s) => s.trim()); };
const csv = async (u, skip = 0) => { const t = await (await fetch(u, { headers: { "user-agent": "chartreuse-data/0.1" } })).text(); const [h, ...r] = t.trim().split(/\r?\n/).slice(skip); const k = split(h); return r.map((l) => Object.fromEntries(split(l).map((v, i) => [k[i], v]))); };
const OWID = (s) => `https://ourworldindata.org/grapher/${s}.csv?v=1&csvType=full&useColumnShortNames=true`;
const r1 = (v, n = 1) => Math.round(v * 10 ** n) / 10 ** n;
const rows = await csv("https://earthquake.usgs.gov/fdsnws/event/1/query?format=csv&starttime=2024-01-01&endtime=2025-01-01&minmagnitude=4.5&orderby=time-asc");
const days = new Map(); for (const r of rows) { const d = r.time.slice(0, 10); const o = days.get(d) || { date: d, count: 0, maxMag: 0, place: "" }; o.count++; if (+r.mag > o.maxMag) { o.maxMag = +r.mag; o.place = r.place; } days.set(d, o); }
const all = []; for (let t = Date.UTC(2024, 0, 1); t < Date.UTC(2025, 0, 1); t += 864e5) { const d = new Date(t).toISOString().slice(0, 10); all.push(days.get(d) || { date: d, count: 0, maxMag: 0, place: "" }); }
save(all);
