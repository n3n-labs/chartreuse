// Refresh data.json: share of electricity from renewables, G20 countries and the world, 2024 (OWID energy data).
import { writeFileSync } from "node:fs";
const parse = (t) => { const rows = []; let r = [], f = "", q = false; for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === "\"") { if (t[i + 1] === "\"") { f += "\""; i++; } else q = false; } else f += c; } else if (c === "\"") q = true; else if (c === ",") { r.push(f); f = ""; } else if (c === "\n") { r.push(f); rows.push(r); r = []; f = ""; } else if (c !== "\r") f += c; } if (f || r.length) { r.push(f); rows.push(r); } const h = rows.shift(); return rows.map((x) => Object.fromEntries(h.map((k, i) => [k, x[i]]))); };
const d = parse(await (await fetch("https://raw.githubusercontent.com/owid/energy-data/master/owid-energy-data.csv")).text());
const C = ["Argentina", "Australia", "Brazil", "Canada", "China", "France", "Germany", "India", "Indonesia", "Italy", "Japan", "Mexico", "Russia", "Saudi Arabia", "South Africa", "South Korea", "Turkey", "United Kingdom", "United States", "World"];
const out = C.map((c) => { const r = d.find((x) => x.country === c && x.year === "2024"); return { country: c, share: +(+r.renewables_share_elec).toFixed(1) }; });
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(out, null, 1));
console.log(out);
