// Refresh data.json: every Nobel Prize awarded to a woman, by category and year (Nobel Prize API v2.1).
import { writeFileSync } from "node:fs";
const j = await (await fetch("https://api.nobelprize.org/2.1/laureates?gender=female&limit=200")).json();
const d = [];
for (const l of j.laureates) for (const p of l.nobelPrizes) d.push({ name: l.knownName?.en || l.fullName?.en, category: p.category.en, year: +p.awardYear });
d.sort((a, b) => a.year - b.year);
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d, null, 1)); console.log(d.length, d.slice(-3));
