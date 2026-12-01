// GDP in current US dollars (World Bank, NY.GDP.MKTP.CD). Run: node fetch.mjs
import { writeFileSync } from "node:fs";
const out = new URL("./data.json", import.meta.url);
const save = (d) => writeFileSync(out, JSON.stringify(d));
const split = (l) => { const o = []; let c = "", q = false; for (const ch of l) { if (ch === "\"") q = !q; else if (ch === "," && !q) { o.push(c); c = ""; } else c += ch; } o.push(c); return o.map((s) => s.trim()); };
const csv = async (u, skip = 0) => { const t = await (await fetch(u, { headers: { "user-agent": "chartreuse-data/0.1" } })).text(); const [h, ...r] = t.trim().split(/\r?\n/).slice(skip); const k = split(h); return r.map((l) => Object.fromEntries(split(l).map((v, i) => [k[i], v]))); };
const OWID = (s) => `https://ourworldindata.org/grapher/${s}.csv?v=1&csvType=full&useColumnShortNames=true`;
const r1 = (v, n = 1) => Math.round(v * 10 ** n) / 10 ** n;
const codes = ["USA", "CHN", "JPN", "DEU", "IND", "GBR", "FRA", "ITA", "BRA", "CAN"];
const [, rows] = await (await fetch(`https://api.worldbank.org/v2/country/${codes.join(";")}/indicator/NY.GDP.MKTP.CD?format=json&per_page=2000&date=1980:2023`)).json();
const years = [1980, 1985, 1990, 1995, 2000, 2005, 2010, 2015, 2020, 2023];
const names = { USA: "United States", CHN: "China", JPN: "Japan", DEU: "Germany", IND: "India", GBR: "United Kingdom", FRA: "France", ITA: "Italy", BRA: "Brazil", CAN: "Canada" };
save({ years, countries: codes.map((c) => ({ name: names[c], gdp: years.map((y) => { const r = rows.find((x) => x.countryiso3code === c && +x.date === y); return r?.value ? Math.round(r.value / 1e9) : null; }) })) });
