// Refresh data.json: solar, wind and hydro electricity (TWh) in 2024 for six big producers (OWID energy data).
import { writeFileSync } from "node:fs";
const parse = (t) => { const rows = []; let r = [], f = "", q = false; for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === "\"") { if (t[i + 1] === "\"") { f += "\""; i++; } else q = false; } else f += c; } else if (c === "\"") q = true; else if (c === ",") { r.push(f); f = ""; } else if (c === "\n") { r.push(f); rows.push(r); r = []; f = ""; } else if (c !== "\r") f += c; } if (f || r.length) { r.push(f); rows.push(r); } const h = rows.shift(); return rows.map((x) => Object.fromEntries(h.map((k, i) => [k, x[i]]))); };
const d = parse(await (await fetch("https://raw.githubusercontent.com/owid/energy-data/master/owid-energy-data.csv")).text());
const C = ["China", "United States", "Brazil", "India", "Germany", "Japan"];
const out = C.map((c) => { const r = d.find((x) => x.country === c && x.year === "2024"); return { country: c, solar: +r.solar_electricity, wind: +r.wind_electricity, hydro: +r.hydro_electricity }; });
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(out, null, 1));
console.log(out);
