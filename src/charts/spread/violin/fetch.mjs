// Nobel Prize API v2.1: every laureate who is a person -> age (award year minus birth year) per prize category.
import { writeFileSync } from "node:fs";
const j = await (await fetch("https://api.nobelprize.org/2.1/laureates?limit=1200")).json();
const rows = [];
for (const l of j.laureates) { const b = l.birth?.date; if (!b || !/^\d{4}/.test(b) || b.startsWith("0000")) continue;
  for (const p of l.nobelPrizes) rows.push({ name: l.knownName?.en || l.fullName?.en, category: p.category.en, year: +p.awardYear, age: +p.awardYear - +b.slice(0, 4) }); }
writeFileSync(new URL("data.json", import.meta.url), JSON.stringify(rows));
console.log(j.laureates.length, rows.length, [...new Set(rows.map((r) => r.category))]);
