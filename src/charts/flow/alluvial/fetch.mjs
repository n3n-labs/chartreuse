// Each country's largest source of electricity in 2000, 2012 and 2024, from Our World in Data's energy dataset (Ember, Energy Institute).
// other_renewable_electricity already includes bioenergy. Countries that generated at least 20 TWh in 2024; aggregates (regions, income groups) are dropped by their missing ISO code.
import { writeFileSync } from "node:fs";
const csv = await (await fetch("https://raw.githubusercontent.com/owid/energy-data/master/owid-energy-data.csv")).text();
const rows = csv.trim().split("\n").map((l) => l.split(",")), h = rows[0], ix = (n) => h.indexOf(n);
const get = (c, k) => +c[ix(k)] || 0;
const src = { "Coal": ["coal_electricity"], "Gas": ["gas_electricity"], "Oil": ["oil_electricity"], "Nuclear": ["nuclear_electricity"], "Hydro": ["hydro_electricity"], "Wind, solar and other": ["wind_electricity", "solar_electricity", "other_renewable_electricity"] };
const YEARS = ["2000", "2012", "2024"];
const by = new Map(); for (const c of rows.slice(1)) if (c[ix("iso_code")] && !c[ix("iso_code")].startsWith("OWID") && YEARS.includes(c[1])) { if (!by.has(c[0])) by.set(c[0], {}); by.get(c[0])[c[1]] = c; }
const top = (c) => { let best = null, bv = -1; for (const [k, ks] of Object.entries(src)) { const v = ks.reduce((s, x) => s + get(c, x), 0); if (v > bv) { bv = v; best = k; } } return bv > 0 ? best : null; };
const out = [];
for (const [name, ys] of by) { if (!YEARS.every((y) => ys[y]) || get(ys["2024"], "electricity_generation") < 20) continue;
  const path = YEARS.map((y) => top(ys[y])); if (path.some((p) => !p)) continue;
  out.push({ country: name, twh2024: +get(ys["2024"], "electricity_generation").toFixed(1), y2000: path[0], y2012: path[1], y2024: path[2] }); }
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ years: YEARS.map(Number), sources: Object.keys(src), countries: out }, null, 1));
console.log(out.length, out.filter((o) => o.y2000 !== o.y2024).map((o) => `${o.country}: ${o.y2000}→${o.y2012}→${o.y2024}`).join("\n"));
