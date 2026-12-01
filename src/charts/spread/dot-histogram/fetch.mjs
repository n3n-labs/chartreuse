// Nobel Prize API v2.1: Physics laureates -> age in the award year (award year minus birth year).
import { writeFileSync } from "node:fs";
const j = await (await fetch("https://api.nobelprize.org/2.1/laureates?limit=1200&nobelPrizeCategory=phy")).json();
const rows = [];
for (const l of j.laureates) { const b = l.birth?.date; if (!b || b.startsWith("0000")) continue;
  for (const p of l.nobelPrizes) if (p.category.en === "Physics") rows.push({ name: l.knownName?.en || l.fullName?.en, year: +p.awardYear, age: +p.awardYear - +b.slice(0, 4) }); }
rows.sort((a, b) => a.year - b.year);
writeFileSync(new URL("data.json", import.meta.url), JSON.stringify(rows));
console.log(rows.length, rows.at(-1));
