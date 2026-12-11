// Paris 2024 Olympics medal table, top 12 by the official ranking. Wikipedia (from the IOC), CC BY-SA 4.0.
import { writeFileSync } from "node:fs";
const t = await (await fetch("https://en.wikipedia.org/w/index.php?title=2024_Summer_Olympics_medal_table&action=raw", { headers: { "user-agent": "chartreuse-data/0.1" } })).text();
const s = t.slice(t.indexOf("{{Medals table"));
const out = [];
for (const m of s.matchAll(/\|\s*gold_([A-Z]{3})\s*=\s*(\d+)\s*\|\s*silver_\1\s*=\s*(\d+)\s*\|\s*bronze_\1\s*=\s*(\d+)/g)) out.push({ code: m[1], gold: +m[2], silver: +m[3], bronze: +m[4] });
const names = { USA: "United States", CHN: "China", JPN: "Japan", AUS: "Australia", FRA: "France", NED: "Netherlands", GBR: "Great Britain", KOR: "South Korea", ITA: "Italy", GER: "Germany", NZL: "New Zealand", CAN: "Canada", UZB: "Uzbekistan", HUN: "Hungary", ESP: "Spain" };
const top = out.sort((a, b) => b.gold - a.gold || b.silver - a.silver || b.bronze - a.bronze).slice(0, 12).map((r) => ({ country: names[r.code] || r.code, ...r, total: r.gold + r.silver + r.bronze }));
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(top, null, 1)); console.log(top);
