// Global meat production by animal, tonnes (Our World in Data, from FAO). Run: node fetch.mjs
import { writeFileSync } from "node:fs";
const out = new URL("./data.json", import.meta.url);
const save = (d) => writeFileSync(out, JSON.stringify(d));
const split = (l) => { const o = []; let c = "", q = false; for (const ch of l) { if (ch === "\"") q = !q; else if (ch === "," && !q) { o.push(c); c = ""; } else c += ch; } o.push(c); return o.map((s) => s.trim()); };
const csv = async (u, skip = 0) => { const t = await (await fetch(u, { headers: { "user-agent": "chartreuse-data/0.1" } })).text(); const [h, ...r] = t.trim().split(/\r?\n/).slice(skip); const k = split(h); return r.map((l) => Object.fromEntries(split(l).map((v, i) => [k[i], v]))); };
const OWID = (s) => `https://ourworldindata.org/grapher/${s}.csv?v=1&csvType=full&useColumnShortNames=true`;
const r1 = (v, n = 1) => Math.round(v * 10 ** n) / 10 ** n;
const rows = await csv(OWID("global-meat-production-by-livestock-type"));
const k = (r, s) => +Object.entries(r).find(([c]) => c.startsWith(`meat__${s}__`))?.[1] || 0;
save(rows.filter((r) => r.entity === "World").map((r) => ({ year: +r.year, poultry: Math.round(k(r, "poultry") / 1e5) / 10, pig: Math.round(k(r, "pig") / 1e5) / 10, beef: Math.round(k(r, "beef_and_buffalo") / 1e5) / 10, sheepGoat: Math.round(k(r, "sheep_and_goat") / 1e5) / 10, other: Math.round((k(r, "game") + k(r, "horse") + k(r, "camel")) / 1e5) / 10 })));
