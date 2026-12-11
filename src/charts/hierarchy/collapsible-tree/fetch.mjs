// Every Nobel Prize awarded, by category > decade > laureate. Nobel Prize Outreach API v2.1 (data CC0).
import { writeFileSync } from "node:fs";
const j = await (await fetch("https://api.nobelprize.org/2.1/nobelPrizes?limit=1000&sort=asc")).json();
const cats = {};
for (const p of j.nobelPrizes) { const cat = p.category.en, dec = Math.floor(+p.awardYear / 10) * 10 + "s";
  for (const l of p.laureates || []) { const name = l.knownName?.en || l.orgName?.en; (( cats[cat] ||= {})[dec] ||= []).push({ name, year: +p.awardYear, org: !!l.orgName }); } }
const d = { name: "Nobel Prizes", children: Object.entries(cats).map(([name, ds]) => ({ name, children: Object.entries(ds).map(([name, ls]) => ({ name, children: ls })) })) };
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d));
console.log(j.nobelPrizes.length, j.nobelPrizes.at(-1).awardYear, d.children.map((c) => c.name + ":" + c.children.reduce((s, x) => s + x.children.length, 0)).join(" "));
