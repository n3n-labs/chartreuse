// Fetches the source and writes data.json next to this file.
// Solar's share of each country's electricity, 2000–2024 (Our World in Data energy data, from Ember and the Energy Institute).
import { writeFileSync } from "node:fs";
const parse = (t) => { const rows = []; let r = [], f = "", q = false; for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === "\"") { if (t[i + 1] === "\"") { f += "\""; i++; } else q = false; } else f += c; } else if (c === "\"") q = true; else if (c === ",") { r.push(f); f = ""; } else if (c === "\n") { r.push(f); rows.push(r); r = []; f = ""; } else if (c !== "\r") f += c; } if (f || r.length) { r.push(f); rows.push(r); } const h = rows.shift(); return rows.map((x) => Object.fromEntries(h.map((k, i) => [k, x[i]]))); };
const d = parse(await (await fetch("https://raw.githubusercontent.com/owid/energy-data/master/owid-energy-data.csv")).text());
const isoNum = new Map((await (await fetch("https://raw.githubusercontent.com/lukes/ISO-3166-Countries-with-Regional-Codes/master/all/all.json")).json()).map((c) => [c["alpha-3"], c["country-code"]]));
const years = Array.from({ length: 25 }, (_, i) => 2000 + i); // 2025 is still partial for most countries
const by = new Map();
for (const r of d) { if (r.iso_code?.length !== 3 || !isoNum.get(r.iso_code) || r.solar_share_elec === "") continue; const y = +r.year; if (y < years[0] || y > years.at(-1)) continue;
  if (!by.has(r.iso_code)) by.set(r.iso_code, { id: isoNum.get(r.iso_code), name: r.country, v: years.map(() => null) });
  by.get(r.iso_code).v[y - years[0]] = +(+r.solar_share_elec).toFixed(1); }
const rows = [...by.values()].filter((r) => r.v.some((x) => x != null)).sort((a, b) => a.name.localeCompare(b.name));
writeFileSync(new URL("./data.json", import.meta.url), "{\n \"years\": " + JSON.stringify(years) + ",\n \"rows\": [\n" + rows.map((r) => "  " + JSON.stringify(r)).join(",\n") + "\n ]\n}\n");
const at = (i, m) => rows.filter((r) => (r.v[i] ?? -1) >= m).length;
console.log(rows.length, "countries;", years.map((y, i) => `${y}:${at(i, 5)}`).join(" "));
