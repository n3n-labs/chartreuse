// Annual temperature anomaly by latitude band, °C versus 1951-1980 (NASA GISS Surface Temperature Analysis, GISTEMP v4). Run: node fetch.mjs
import { writeFileSync } from "node:fs";
const out = new URL("./data.json", import.meta.url);
const save = (d) => writeFileSync(out, JSON.stringify(d));
const split = (l) => { const o = []; let c = "", q = false; for (const ch of l) { if (ch === "\"") q = !q; else if (ch === "," && !q) { o.push(c); c = ""; } else c += ch; } o.push(c); return o.map((s) => s.trim()); };
const csv = async (u, skip = 0) => { const t = await (await fetch(u, { headers: { "user-agent": "chartreuse-data/0.1" } })).text(); const [h, ...r] = t.trim().split(/\r?\n/).slice(skip); const k = split(h); return r.map((l) => Object.fromEntries(split(l).map((v, i) => [k[i], v]))); };
const OWID = (s) => `https://ourworldindata.org/grapher/${s}.csv?v=1&csvType=full&useColumnShortNames=true`;
const r1 = (v, n = 1) => Math.round(v * 10 ** n) / 10 ** n;
const rows = (await csv("https://data.giss.nasa.gov/gistemp/tabledata_v4/ZonAnn.Ts+dSST.csv")).filter((r) => !r.Glob.includes("*"));
const bands = [["64N-90N", "Arctic"], ["44N-64N", "Northern mid-latitudes"], ["24N-44N", "Northern subtropics"], ["EQU-24N", "Northern tropics"], ["24S-EQU", "Southern tropics"], ["44S-24S", "Southern subtropics"], ["64S-44S", "Southern mid-latitudes"], ["90S-64S", "Antarctic"]];
save({ years: rows.map((r) => +r.Year), bands: bands.map(([k, n]) => ({ key: k, name: n, values: rows.map((r) => +r[k]) })) });
