// The world's ten tallest buildings, from Wikipedia "List of tallest buildings" (CC BY-SA 4.0). Writes data.json.
import { writeFileSync } from "node:fs";
const html = await (await fetch("https://en.wikipedia.org/api/rest_v1/page/html/List_of_tallest_buildings", { headers: { "user-agent": "chartreuse-data/0.1" } })).text();
const table = html.match(/<table class="wikitable sortable[\s\S]*?<\/table>/)[0];
const txt = (s) => s.replace(/<sup[\s\S]*?<\/sup>/g, "").replace(/<[^>]*>/g, "").replace(/&#160;|&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const rows = [...table.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((m) => [...m[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map((c) => txt(c[1])));
// columns: rank, building, city, country, height m, height ft, floors, built
const out = rows.slice(1, 11).map((r) => ({ building: r[1].replace(/†/g, "").trim(), city: r[2], country: r[3], heightM: +r[4].replace(/[^\d.]/g, ""), floors: +r[6].replace(/,/g, ""), built: +r[7] }));
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(out, null, 1));
console.log(out);
