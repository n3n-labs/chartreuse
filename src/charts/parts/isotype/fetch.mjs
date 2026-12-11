// node src/charts/parts/isotype/fetch.mjs: Nobel Prizes awarded to people, by category and gender (Nobel Prize API).
import { writeFileSync } from "node:fs";
const j = await (await fetch("https://api.nobelprize.org/2.1/laureates?limit=1500")).json();
const cats = ["Physics", "Chemistry", "Physiology or Medicine", "Literature", "Peace", "Economic Sciences"];
const out = cats.map((c) => ({ category: c, women: 0, men: 0 }));
for (const l of j.laureates) { if (!l.gender) continue; for (const p of l.nobelPrizes || []) { const o = out.find((x) => x.category === p.category.en); if (o) l.gender === "female" ? o.women++ : o.men++; } }
const last = Math.max(...j.laureates.flatMap((l) => (l.nobelPrizes || []).map((p) => +p.awardYear)));
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ through: last, categories: out }, null, 1));
console.log(last, j.laureates.length, out);
