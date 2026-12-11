// Confirmed exoplanets and every method that has detected each one. NASA Exoplanet Archive, Planetary Systems Composite table (public, NASA).
import { writeFileSync } from "node:fs";
const out = (d) => writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d));
const q = "select pl_name,tran_flag,rv_flag,ttv_flag,ima_flag,micro_flag,ast_flag,etv_flag,ptv_flag,obm_flag,dkin_flag from pscomppars";
const t = await (await fetch("https://exoplanetarchive.ipac.caltech.edu/TAP/sync?format=csv&query=" + encodeURIComponent(q))).text();
const [h, ...rows] = t.trim().split("\n"); const cols = h.split(",").slice(1);
const names = { tran_flag: "Transit", rv_flag: "Radial velocity", ttv_flag: "Timing variations", ima_flag: "Imaging", micro_flag: "Microlensing", ast_flag: "Astrometry", etv_flag: "Eclipse timing", ptv_flag: "Pulsar timing", obm_flag: "Brightness modulation", dkin_flag: "Disk kinematics" };
const counts = {}, sizes = {};
for (const r of rows) { const v = r.split(",").slice(-cols.length); const s = cols.filter((c, i) => +v[i] === 1).map((c) => names[c]); for (const x of s) sizes[x] = (sizes[x] || 0) + 1; const key = s.join("|"); counts[key] = (counts[key] || 0) + 1; }
const d = { total: rows.length, sets: Object.entries(sizes).sort((a, b) => b[1] - a[1]).map(([name, size]) => ({ name, size })), combos: Object.entries(counts).map(([k, n]) => ({ sets: k ? k.split("|") : [], count: n })).sort((a, b) => b.count - a.count) };
out(d); console.log(JSON.stringify(d).slice(0, 1500));
