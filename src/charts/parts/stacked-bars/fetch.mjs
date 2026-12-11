// node src/charts/parts/stacked-bars/fetch.mjs: Paris 2024 Olympic medal table, top 12 by gold (Wikipedia, CC BY-SA).
import { writeFileSync } from "node:fs";
const raw = await (await fetch("https://en.wikipedia.org/w/index.php?title=2024_Summer_Olympics_medal_table&action=raw")).text();
const names = { USA: "United States", CHN: "China", JPN: "Japan", AUS: "Australia", FRA: "France", NED: "Netherlands", GBR: "Great Britain", KOR: "South Korea", ITA: "Italy", GER: "Germany", NZL: "New Zealand", CAN: "Canada" };
const block = raw.slice(raw.indexOf("{{Medals table"));
const out = [];
for (const m of block.matchAll(/gold_([A-Z]{3}) = (\d+) *\| silver_\1 = (\d+) *\| bronze_\1 = (\d+)/g)) out.push({ code: m[1], country: names[m[1]] || m[1], gold: +m[2], silver: +m[3], bronze: +m[4] });
const top = out.slice(0, 12);
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(top, null, 1));
console.log(top);
