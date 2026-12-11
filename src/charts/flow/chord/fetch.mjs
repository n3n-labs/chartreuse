// Nobel laureates by country of birth and country of their affiliation when awarded (first prize with an affiliation).
// Countries use today's borders (the API's "countryNow"). Laureates without an affiliation (most Peace and Literature prizes) are left out.
import { writeFileSync } from "node:fs";
const res = await (await fetch("https://api.nobelprize.org/2.1/laureates?limit=1200")).json();
const G = ["USA", "United Kingdom", "Germany", "France", "Rest of Europe", "Rest of world"];
const EUROPE = new Set(["Austria", "Belgium", "Czech Republic", "Czechia", "Denmark", "Finland", "Greece", "Hungary", "Ireland", "Italy", "Netherlands", "the Netherlands", "Norway", "Poland", "Portugal", "Romania", "Russia", "Spain", "Sweden", "Switzerland", "Ukraine", "Belarus", "Lithuania", "Latvia", "Croatia", "Slovenia", "Slovakia", "Bosnia and Herzegovina", "North Macedonia", "Serbia", "Bulgaria", "Luxembourg", "Iceland", "Faroe Islands (Denmark)", "Scotland", "Northern Ireland", "Azerbaijan"]);
const group = (c) => (c === "USA" ? "USA" : c === "United Kingdom" || c === "Scotland" || c === "Northern Ireland" ? "United Kingdom" : c === "Germany" ? "Germany" : c === "France" ? "France" : EUROPE.has(c) ? "Rest of Europe" : "Rest of world");
const m = G.map(() => G.map(() => 0)), unknown = new Set();
let n = 0, firstYear = 9999, lastYear = 0;
for (const l of res.laureates) {
  const born = l.birth?.place?.countryNow?.en; if (!born) continue;
  const p = (l.nobelPrizes || []).find((p) => p.affiliations?.[0]?.countryNow?.en); if (!p) continue;
  const at = p.affiliations[0].countryNow.en;
  for (const c of [born, at]) if (group(c) === "Rest of world") unknown.add(c);
  m[G.indexOf(group(born))][G.indexOf(group(at))]++; n++; firstYear = Math.min(firstYear, +p.awardYear); lastYear = Math.max(lastYear, +p.awardYear);
}
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ groups: G, from: "country of birth", to: "country of affiliation when awarded", years: [firstYear, lastYear], laureates: n, matrix: m }, null, 1));
console.log(n, firstYear, lastYear, m, [...unknown].join("; "));
