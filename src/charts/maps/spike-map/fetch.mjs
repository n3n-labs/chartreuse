// US cities of 100,000+ people: 2025 estimate, 2020 census and location (Wikipedia, from US Census Bureau estimates).
import { writeFileSync } from "node:fs";
const j = await (await fetch("https://en.wikipedia.org/w/api.php?action=parse&page=List_of_United_States_cities_by_population&prop=wikitext&format=json&formatversion=2")).json();
const t = j.parse.wikitext, start = t.indexOf("! rowspan=2 | Municipality"), end = t.indexOf("\n|}", start);
const rows = t.slice(start, end).split(/\n\|-/).slice(1).map((r) => {
  const name = r.match(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/), st = r.match(/\n\| \[\[[^\]|]+\|([A-Z]{2})\]\]/), ch = r.match(/\{\{change\|invert=on\|(\d+)\|(\d+)\}\}/), c = r.match(/\{\{coord\|([\d.]+)\|([NS])\|([\d.]+)\|([EW])/);
  if (!name || !st || !ch || !c) return null;
  return { city: (name[2] || name[1]).trim(), st: st[1], p2025: +ch[1], p2020: +ch[2], lat: +c[1] * (c[2] === "S" ? -1 : 1), lon: +c[3] * (c[4] === "W" ? -1 : 1) };
}).filter(Boolean);
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(rows));
console.log(rows.length, rows.slice(0, 3));
