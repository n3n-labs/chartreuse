// Refresh data.json: meat available per person (kg a year), G20 countries, 2024 (FAO via Our World in Data).
import { writeFileSync } from "node:fs";
const parse = (t) => { const rows = []; let r = [], f = "", q = false; for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === "\"") { if (t[i + 1] === "\"") { f += "\""; i++; } else q = false; } else f += c; } else if (c === "\"") q = true; else if (c === ",") { r.push(f); f = ""; } else if (c === "\n") { r.push(f); rows.push(r); r = []; f = ""; } else if (c !== "\r") f += c; } if (f || r.length) { r.push(f); rows.push(r); } const h = rows.shift(); return rows.map((x) => Object.fromEntries(h.map((k, i) => [k, x[i]]))); };
const owid = async (s) => parse(await (await fetch(`https://ourworldindata.org/grapher/${s}.csv?v=1&csvType=full&useColumnShortNames=true`)).text());
const save = (o) => { writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(o, null, 1)); console.log(JSON.stringify(o)); };
const d = await owid("meat-supply-per-person"); const k = Object.keys(d[0])[3];
const C = ["Argentina", "Australia", "Brazil", "Canada", "China", "France", "Germany", "India", "Indonesia", "Italy", "Japan", "Mexico", "Russia", "Saudi Arabia", "South Africa", "South Korea", "Turkey", "United Kingdom", "United States"];
save(C.map((c) => ({ country: c, kg: +(+d.find((r) => r.entity === c && r.year === "2024")[k]).toFixed(1) })));
