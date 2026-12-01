// node src/charts/parts/icon-array/fetch.mjs: the share of Nobel Prizes to people that went to women, by decade (Nobel Prize API).
import { writeFileSync } from "node:fs";
const j = await (await fetch("https://api.nobelprize.org/2.1/laureates?limit=1500")).json();
const m = new Map();
for (const l of j.laureates) { if (!l.gender) continue; for (const p of l.nobelPrizes || []) { const d = Math.floor(+p.awardYear / 10) * 10; const o = m.get(d) || { decade: d, women: 0, prizes: 0 }; o.prizes++; if (l.gender === "female") o.women++; m.set(d, o); } }
const decades = [...m.values()].sort((a, b) => a.decade - b.decade);
const all = decades.reduce((a, d) => ({ women: a.women + d.women, prizes: a.prizes + d.prizes }), { women: 0, prizes: 0 });
const last = Math.max(...j.laureates.flatMap((l) => (l.nobelPrizes || []).map((p) => +p.awardYear)));
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ through: last, all, decades }, null, 1));
console.log(last, all, decades);
