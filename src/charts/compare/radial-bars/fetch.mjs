// Refresh data.json: green coffee production (tonnes) by country, 2024, top 12 and the world (FAO via Our World in Data).
import { writeFileSync } from "node:fs";
const parse = (t) => { const rows = []; let r = [], f = "", q = false; for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === "\"") { if (t[i + 1] === "\"") { f += "\""; i++; } else q = false; } else f += c; } else if (c === "\"") q = true; else if (c === ",") { r.push(f); f = ""; } else if (c === "\n") { r.push(f); rows.push(r); r = []; f = ""; } else if (c !== "\r") f += c; } if (f || r.length) { r.push(f); rows.push(r); } const h = rows.shift(); return rows.map((x) => Object.fromEntries(h.map((k, i) => [k, x[i]]))); };
const owid = async (s) => parse(await (await fetch(`https://ourworldindata.org/grapher/${s}.csv?v=1&csvType=full&useColumnShortNames=true`)).text());
const save = (o) => { writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(o, null, 1)); console.log(JSON.stringify(o)); };
const d = await owid("coffee-bean-production"); const k = Object.keys(d[0])[3];
const y = d.filter((r) => r.year === "2024");
const world = +y.find((r) => r.entity === "World")[k];
const top = y.filter((r) => r.code && !r.code.startsWith("OWID") && !r.entity.includes("(FAO)")).sort((a, b) => b[k] - a[k]).slice(0, 12).map((r) => ({ country: r.entity, tonnes: Math.round(+r[k]) }));
save({ world: Math.round(world), year: 2024, countries: top });
