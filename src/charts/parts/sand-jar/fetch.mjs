// Solar's share of electricity, by country and year, from Our World in Data (Ember; Energy Institute). Writes data.json.
import { writeFileSync } from "node:fs";
const csv = (t) => { const rows = []; let row = [], f = "", q = false; for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; } else if (c === '"') q = true; else if (c === ",") { row.push(f); f = ""; } else if (c === "\n") { row.push(f); rows.push(row); row = []; f = ""; } else if (c !== "\r") f += c; } if (f || row.length) { row.push(f); rows.push(row); } const [h, ...r] = rows; return r.map((x) => Object.fromEntries(h.map((k, i) => [k, x[i]]))); };
const rows = csv(await (await fetch("https://ourworldindata.org/grapher/share-electricity-solar.csv?v=1&csvType=full&useColumnShortNames=true")).text());
const pick = ["Chile", "Australia", "Spain", "Germany", "China", "India", "United States", "World"];
const years = [...new Set(rows.filter((r) => r.entity === "World").map((r) => +r.year))].filter((y) => y >= 2014).sort();
const out = pick.map((e) => ({ place: e, shares: years.map((y) => { const r = rows.find((x) => x.entity === e && +x.year === y); return r ? Math.round(+r.solar_share_of_electricity__pct * 10) / 10 : null; }) }));
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ years, places: out }, null, 1));
console.log(years, out);
