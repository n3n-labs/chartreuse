// Living Planet Index by region (WWF and ZSL), via Our World in Data. Writes data.json: change since 1970 in the latest year.
import { writeFileSync } from "node:fs";
const csv = (t) => { const rows = []; let row = [], f = "", q = false; for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; } else if (c === '"') q = true; else if (c === ",") { row.push(f); f = ""; } else if (c === "\n") { row.push(f); rows.push(row); row = []; f = ""; } else if (c !== "\r") f += c; } if (f || row.length) { row.push(f); rows.push(row); } const [h, ...r] = rows; return r.map((x) => Object.fromEntries(h.map((k, i) => [k, x[i]]))); };
const rows = csv(await (await fetch("https://ourworldindata.org/grapher/global-living-planet-index.csv?v=1&csvType=full&useColumnShortNames=true")).text());
const YEAR = Math.max(...rows.map((r) => +r.year));
const out = rows.filter((r) => +r.year === YEAR).map((r) => ({ region: r.entity, change: Math.round((+r.lpi_final - 1) * 1000) / 10, low: Math.round((+r.ci_low - 1) * 1000) / 10, high: Math.round((+r.ci_high - 1) * 1000) / 10 }));
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ year: YEAR, regions: out }, null, 1));
console.log(YEAR, out);
