// Electricity generation by country and source, 2024, from Our World in Data's energy dataset (Ember, Energy Institute).
import { writeFileSync } from "node:fs";
const csv = await (await fetch("https://raw.githubusercontent.com/owid/energy-data/master/owid-energy-data.csv")).text();
const rows = csv.trim().split("\n").map((l) => l.split(",")), h = rows[0], ix = (n) => h.indexOf(n);
const YEAR = "2024", get = (c, k) => +c[ix(k)] || 0;
const src = { "Coal": ["coal_electricity"], "Gas and oil": ["gas_electricity", "oil_electricity"], "Nuclear": ["nuclear_electricity"], "Hydro": ["hydro_electricity"], "Wind and solar": ["wind_electricity", "solar_electricity"], "Bioenergy and other": ["other_renewable_electricity"] };
const pick = ["China", "United States", "India", "Russia", "Japan", "Brazil"];
const at = (name) => rows.find((c) => c[0] === name && c[1] === YEAR);
const mix = (c) => Object.fromEntries(Object.entries(src).map(([k, ks]) => [k, +ks.reduce((s, x) => s + get(c, x), 0).toFixed(1)]));
const world = mix(at("World"));
const out = pick.map((p) => ({ country: p, ...mix(at(p)) }));
const rest = { country: "Rest of world" }; for (const k of Object.keys(src)) rest[k] = +(world[k] - out.reduce((s, o) => s + o[k], 0)).toFixed(1);
out.push(rest);
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ year: +YEAR, unit: "TWh", sources: Object.keys(src), lowCarbon: ["Nuclear", "Hydro", "Wind and solar", "Bioenergy and other"], countries: out }, null, 1));
console.log(JSON.stringify(out));
