// node src/charts/parts/progress-ring/fetch.mjs: share of the world's people using the internet, by year (World Bank, ITU).
import { writeFileSync } from "node:fs";
const j = await (await fetch("https://api.worldbank.org/v2/country/WLD/indicator/IT.NET.USER.ZS?format=json&per_page=100")).json();
const out = j[1].filter((r) => r.value != null).map((r) => ({ year: +r.date, share: r.value })).sort((a, b) => a.year - b.year);
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(out));
console.log(out.slice(0, 3), out.slice(-3));
