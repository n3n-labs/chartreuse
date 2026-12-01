// The world's eight tallest buildings: height, floors, city, year. Wikipedia "List of tallest buildings" (from CTBUH), CC BY-SA 4.0.
import { writeFileSync } from "node:fs";
const t = await (await fetch("https://en.wikipedia.org/w/index.php?title=List_of_tallest_buildings&action=raw", { headers: { "user-agent": "chartreuse-data/0.1" } })).text();
const tab = t.slice(t.indexOf("sticky-header-multi")); const rows = tab.split(/\n\|-[^\n]*/).slice(2, 10);
const clean = (x) => x.replace(/<ref[\s\S]*?(<\/ref>|\/>)/g, "").replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, "$1").replace(/'''/g, "").trim();
const out = rows.map((r, i) => { const c = r.split("\n").filter((l) => l.startsWith("|")).map((l) => l.slice(1).trim());
  return { rank: i + 1, building: clean(c[1]), metres: +c[2].match(/cvt\|([\d.]+)\|m/)[1], floors: +c[3].match(/^\d+/)[0], city: clean(c[5]), country: c[6].match(/\{\{Flag\|([^}|]+)/i)[1], year: +clean(c[7]) }; });
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(out, null, 1)); console.log(out);
