// Every Nobel Prize laureate, by prize category and gender, from the Nobel Prize API (CC0). Writes data.json.
import { writeFileSync } from "node:fs";
const out = [];
for (let off = 0; ; off += 100) {
  const j = await (await fetch(`https://api.nobelprize.org/2.1/nobelPrizes?limit=100&offset=${off}&sort=asc`)).json();
  for (const p of j.nobelPrizes) for (const l of p.laureates || []) out.push({ p: p.category.en, y: +p.awardYear, l: l.id });
  if (j.nobelPrizes.length < 100) break;
}
// gender per laureate
const L = new Map();
for (let off = 0; ; off += 100) {
  const j = await (await fetch(`https://api.nobelprize.org/2.1/laureates?limit=100&offset=${off}`)).json();
  for (const l of j.laureates) L.set(l.id, { name: l.knownName?.en || l.orgName?.en, g: l.gender || "org" });
  if (j.laureates.length < 100) break;
}
const cats = ["Physics", "Chemistry", "Physiology or Medicine", "Literature", "Peace", "Economic Sciences"];
const rows = out.map((r) => ({ name: L.get(r.l).name, year: r.y, category: r.p, gender: L.get(r.l).g === "female" ? "woman" : L.get(r.l).g === "male" ? "man" : "organisation" }));
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ categories: cats, laureates: rows.map((r) => [r.name, r.year, cats.indexOf(r.category), r.gender[0]]) }));
console.log(rows.length, cats.map((c) => [c, rows.filter((r) => r.category === c).length, rows.filter((r) => r.category === c && r.gender === "woman").length]), Math.max(...rows.map((r) => r.year)));
