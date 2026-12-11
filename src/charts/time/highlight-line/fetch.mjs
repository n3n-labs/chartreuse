// Fertility rate, children per woman (Our World in Data, from UN World Population Prospects). Run: node fetch.mjs
import { writeFileSync } from "node:fs";
const out = new URL("./data.json", import.meta.url);
const save = (d) => writeFileSync(out, JSON.stringify(d));
const split = (l) => { const o = []; let c = "", q = false; for (const ch of l) { if (ch === "\"") q = !q; else if (ch === "," && !q) { o.push(c); c = ""; } else c += ch; } o.push(c); return o.map((s) => s.trim()); };
const csv = async (u, skip = 0) => { const t = await (await fetch(u, { headers: { "user-agent": "chartreuse-data/0.1" } })).text(); const [h, ...r] = t.trim().split(/\r?\n/).slice(skip); const k = split(h); return r.map((l) => Object.fromEntries(split(l).map((v, i) => [k[i], v]))); };
const OWID = (s) => `https://ourworldindata.org/grapher/${s}.csv?v=1&csvType=full&useColumnShortNames=true`;
const r1 = (v, n = 1) => Math.round(v * 10 ** n) / 10 ** n;
const rows = await csv(OWID("children-born-per-woman"));
const names = ["South Korea", "Japan", "China", "India", "United States", "Brazil", "Nigeria", "Italy", "France", "Iran", "Bangladesh", "Mexico", "Niger", "World"];
const years = Array.from({ length: 2023 - 1950 + 1 }, (_, i) => 1950 + i);
const latest = Math.max(...rows.map((r) => +r.year));
const low = rows.filter((r) => +r.year === latest && r.code && !r.code.startsWith("OWID")).sort((a, b) => a.fertility_rate_hist - b.fertility_rate_hist).slice(0, 3).map((r) => [r.entity, +r.fertility_rate_hist]);
save({ years, lowest: { year: latest, countries: low }, series: names.map((n) => ({ name: n, values: years.map((y) => { const r = rows.find((x) => x.entity === n && +x.year === y); return r ? r1(+r.fertility_rate_hist, 2) : null; }) })) });
