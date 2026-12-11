// Refresh data.json: Paris 2024 Olympic medal table, top 15 by golds (Wikipedia, from the IOC medal table).
import { writeFileSync } from "node:fs";
const j = await (await fetch("https://en.wikipedia.org/w/api.php?action=parse&page=2024_Summer_Olympics_medal_table&prop=wikitext&format=json&formatversion=2", { headers: { "user-agent": "chart-fetch/1.0" } })).json();
const t = j.parse.wikitext, n = (k, c) => +(t.match(new RegExp(`\\|\\s*${k}_${c}\\s*=\\s*(\\d+)`)) || [0, 0])[1];
const names = { USA: "United States", CHN: "China", JPN: "Japan", AUS: "Australia", FRA: "France", NED: "Netherlands", GBR: "Great Britain", KOR: "South Korea", ITA: "Italy", GER: "Germany", NZL: "New Zealand", CAN: "Canada", UZB: "Uzbekistan", HUN: "Hungary", ESP: "Spain", SWE: "Sweden", KEN: "Kenya", NOR: "Norway", IRL: "Ireland", BRA: "Brazil" };
const codes = [...t.matchAll(/\|\s*gold_([A-Z]{3})\s*=\s*\d+/g)].map((m) => m[1]);
const d = codes.map((c) => ({ code: c, country: names[c] || c, gold: n("gold", c), silver: n("silver", c), bronze: n("bronze", c) }))
  .sort((a, b) => b.gold - a.gold || b.silver - a.silver || b.bronze - a.bronze).slice(0, 15);
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d, null, 1)); console.log(d);
