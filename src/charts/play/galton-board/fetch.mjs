// Life expectancy at birth by country, latest year, from Our World in Data (UN WPP). Writes data.json.
import { writeFileSync } from "node:fs";
const csv = (t) => { const rows = []; let row = [], f = "", q = false; for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; } else if (c === '"') q = true; else if (c === ",") { row.push(f); f = ""; } else if (c === "\n") { row.push(f); rows.push(row); row = []; f = ""; } else if (c !== "\r") f += c; } if (f || row.length) { row.push(f); rows.push(row); } const [h, ...r] = rows; return r.map((x) => Object.fromEntries(h.map((k, i) => [k, x[i]]))); };
const rows = csv(await (await fetch("https://ourworldindata.org/grapher/life-expectancy.csv?v=1&csvType=full&useColumnShortNames=true")).text());
const YEAR = 2023;
const out = rows.filter((r) => /^[A-Z]{3}$/.test(r.code) && +r.year === YEAR).map((r) => ({ country: r.entity, value: Math.round(+r.life_expectancy_0 * 10) / 10 }));
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ year: YEAR, countries: out }));
console.log(out.length, "countries");
