// Individuals using the internet, % of population (World Bank, IT.NET.USER.ZS, from ITU). Run: node fetch.mjs
import { writeFileSync } from "node:fs";
const out = new URL("./data.json", import.meta.url);
const save = (d) => writeFileSync(out, JSON.stringify(d));
const split = (l) => { const o = []; let c = "", q = false; for (const ch of l) { if (ch === "\"") q = !q; else if (ch === "," && !q) { o.push(c); c = ""; } else c += ch; } o.push(c); return o.map((s) => s.trim()); };
const csv = async (u, skip = 0) => { const t = await (await fetch(u, { headers: { "user-agent": "chartreuse-data/0.1" } })).text(); const [h, ...r] = t.trim().split(/\r?\n/).slice(skip); const k = split(h); return r.map((l) => Object.fromEntries(split(l).map((v, i) => [k[i], v]))); };
const OWID = (s) => `https://ourworldindata.org/grapher/${s}.csv?v=1&csvType=full&useColumnShortNames=true`;
const r1 = (v, n = 1) => Math.round(v * 10 ** n) / 10 ** n;
const codes = ["KOR", "GBR", "USA", "JPN", "DEU", "CHN", "BRA", "MEX", "IDN", "IND", "KEN", "NGA"];
const [, rows] = await (await fetch(`https://api.worldbank.org/v2/country/${codes.join(";")}/indicator/IT.NET.USER.ZS?format=json&per_page=2000&date=1990:2023`)).json();
const years = Array.from({ length: 34 }, (_, i) => 1990 + i);
save({ years, countries: codes.map((c) => ({ name: rows.find((r) => r.countryiso3code === c).country.value, values: years.map((y) => { const r = rows.find((x) => x.countryiso3code === c && +x.date === y); return r?.value == null ? null : r1(r.value); }) })) });
