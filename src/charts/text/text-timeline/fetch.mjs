// Wikipedia, "Word of the year": the Oxford, Collins and Merriam-Webster picks, one phrase per year.
import { writeFileSync } from "node:fs";
const j = await (await fetch("https://en.wikipedia.org/w/api.php?action=parse&page=Word_of_the_year&prop=wikitext&format=json&formatversion=2", { headers: { "User-Agent": "chart-data-fetch/0.1" } })).json();
const w = j.parse.wikitext;
const clean = (s) => s.replace(/<ref[^>]*\/>/g, "").replace(/<ref[\s\S]*?<\/ref>/g, "").replace(/\{\{efn[\s\S]*?\}\}\}?/g, "").replace(/^\s*(?:\w+="?\d"?\s*)+\|/, "")
  .replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, "$1").replace(/'''?/g, "").replace(/<small>.*?<\/small>/g, "").replace(/<[^>]+>/g, "").replace(/\{\{[^}]*\}\}/g, "").replace(/\s+/g, " ").trim();
function table(heading) {
  const k = w.search(heading), t = w.slice(w.indexOf("{|", k), w.indexOf("\n|}", w.indexOf("{|", k)));
  const out = [];
  for (const row of t.split(/\n\|-[^\n]*/).slice(1)) {
    const cells = row.split(/\n[|!]/).map((c) => c.trim()).filter((c) => c !== "");
    const year = +clean(cells[0]).slice(0, 4); if (!year) continue;
    out.push({ year, phrase: clean(cells[1] || "") });
  }
  return out;
}
const lanes = [["Oxford", /==\s*Oxford\s*==/], ["Collins", /==\s*''Collins English Dictionary''\s*==/], ["Merriam-Webster", /==\s*Merriam-Webster\s*==/]];
const rows = lanes.flatMap(([dict, h]) => table(h).filter((r) => r.year >= 2013 && r.phrase).map((r) => ({ dictionary: dict, ...r })));
writeFileSync(new URL("data.json", import.meta.url), JSON.stringify(rows, null, 1));
console.log(rows.map((r) => `${r.dictionary} ${r.year} ${r.phrase}`).join("\n"));
