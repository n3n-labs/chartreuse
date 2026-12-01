// Refresh data.json: population of the world and of each UN continent in 2013 and 2023 (UN World Population Prospects via Our World in Data).
import { writeFileSync } from "node:fs";
const parse = (t) => { const rows = []; let r = [], f = "", q = false; for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === "\"") { if (t[i + 1] === "\"") { f += "\""; i++; } else q = false; } else f += c; } else if (c === "\"") q = true; else if (c === ",") { r.push(f); f = ""; } else if (c === "\n") { r.push(f); rows.push(r); r = []; f = ""; } else if (c !== "\r") f += c; } if (f || r.length) { r.push(f); rows.push(r); } const h = rows.shift(); return rows.map((x) => Object.fromEntries(h.map((k, i) => [k, x[i]]))); };
const owid = async (s) => parse(await (await fetch(`https://ourworldindata.org/grapher/${s}.csv?v=1&csvType=full&useColumnShortNames=true`)).text());
const save = (o) => { writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(o, null, 1)); console.log(JSON.stringify(o)); };
const d = await owid("population"); const k = Object.keys(d[0])[3];
const R = ["Asia (UN)", "Africa (UN)", "Latin America and the Caribbean (UN)", "Northern America (UN)", "Oceania (UN)", "Europe (UN)", "World"];
const v = (e, y) => +d.find((r) => r.entity === e && r.year === y)[k];
save(R.map((e) => ({ region: e.replace(" (UN)", ""), y2013: v(e, "2013"), y2023: v(e, "2023") })));
