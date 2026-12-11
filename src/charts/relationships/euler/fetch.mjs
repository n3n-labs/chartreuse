// Current members of the EU, NATO and the Council of Europe (membership statements with no end date). Wikidata (CC0).
import { writeFileSync } from "node:fs";
const orgs = { Q458: "European Union", Q7184: "NATO", Q8908: "Council of Europe" };
const q = `SELECT DISTINCT ?c ?cLabel ?org WHERE {
  VALUES ?org { ${Object.keys(orgs).map((k) => "wd:" + k).join(" ")} }
  ?c p:P463 ?st . ?st ps:P463 ?org . FILTER NOT EXISTS { ?st pq:P582 ?end }
  ?c wdt:P31 ?t . VALUES ?t { wd:Q3624078 wd:Q6256 }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } }`;
const j = await (await fetch("https://query.wikidata.org/sparql?format=json&query=" + encodeURIComponent(q), { headers: { "User-Agent": "chart-library-data-fetch/0.1" } })).json();
const m = new Map();
for (const b of j.results.bindings) { const n = b.cLabel.value.replace(/^Kingdom of (Denmark|the Netherlands)$/, (_, x) => x === "Denmark" ? "Denmark" : "Netherlands"); (m.get(n) || m.set(n, new Set()).get(n)).add(orgs[b.org.value.split("/").pop()]); }
// Wikidata lacks Slovakia's Council of Europe statement (member since 30 June 1993, one of the 46 listed at coe.int); add it so the set has all 46.
if (m.has("Slovakia")) m.get("Slovakia").add("Council of Europe");
const d = { sets: Object.values(orgs), countries: [...m].map(([country, s]) => ({ country, in: [...s] })).sort((a, b) => a.country.localeCompare(b.country)) };
for (const s of d.sets) console.log(s, d.countries.filter((c) => c.in.includes(s)).length, d.countries.filter((c) => c.in.includes(s)).map((c) => c.country).join(", "));
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d));
