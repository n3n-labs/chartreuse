// English Wikipedia page views by hour, 7 Oct to 3 Nov 2024, users only (Wikimedia Pageviews API). Run: node fetch.mjs
import { writeFileSync } from "node:fs";
const out = new URL("./data.json", import.meta.url);
const save = (d) => writeFileSync(out, JSON.stringify(d));
const split = (l) => { const o = []; let c = "", q = false; for (const ch of l) { if (ch === "\"") q = !q; else if (ch === "," && !q) { o.push(c); c = ""; } else c += ch; } o.push(c); return o.map((s) => s.trim()); };
const csv = async (u, skip = 0) => { const t = await (await fetch(u, { headers: { "user-agent": "chartreuse-data/0.1" } })).text(); const [h, ...r] = t.trim().split(/\r?\n/).slice(skip); const k = split(h); return r.map((l) => Object.fromEntries(split(l).map((v, i) => [k[i], v]))); };
const OWID = (s) => `https://ourworldindata.org/grapher/${s}.csv?v=1&csvType=full&useColumnShortNames=true`;
const r1 = (v, n = 1) => Math.round(v * 10 ** n) / 10 ** n;
const j = await (await fetch("https://wikimedia.org/api/rest_v1/metrics/pageviews/aggregate/en.wikipedia/all-access/user/hourly/2024100700/2024110323", { headers: { "user-agent": "chartreuse-data/0.1" } })).json();
const acc = { weekday: Array.from({ length: 24 }, () => [0, 0]), weekend: Array.from({ length: 24 }, () => [0, 0]) };
for (const it of j.items) { const s = it.timestamp; const d = new Date(Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8), +s.slice(8, 10))); const k = [0, 6].includes(d.getUTCDay()) ? "weekend" : "weekday"; const a = acc[k][d.getUTCHours()]; a[0] += it.views; a[1]++; }
save(Array.from({ length: 24 }, (_, h) => ({ hour: h, weekday: Math.round(acc.weekday[h][0] / acc.weekday[h][1]), weekend: Math.round(acc.weekend[h][0] / acc.weekend[h][1]) })));
