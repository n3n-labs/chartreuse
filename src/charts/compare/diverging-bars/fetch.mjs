// Refresh data.json: annual net change in forest area (hectares), the eight biggest gains and losses (FAO Forest Resources Assessment via Our World in Data).
import { writeFileSync } from "node:fs";
const parse = (t) => { const rows = []; let r = [], f = "", q = false; for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === "\"") { if (t[i + 1] === "\"") { f += "\""; i++; } else q = false; } else f += c; } else if (c === "\"") q = true; else if (c === ",") { r.push(f); f = ""; } else if (c === "\n") { r.push(f); rows.push(r); r = []; f = ""; } else if (c !== "\r") f += c; } if (f || r.length) { r.push(f); rows.push(r); } const h = rows.shift(); return rows.map((x) => Object.fromEntries(h.map((k, i) => [k, x[i]]))); };
const owid = async (s) => parse(await (await fetch(`https://ourworldindata.org/grapher/${s}.csv?v=1&csvType=full&useColumnShortNames=true`)).text());
const save = (o) => { writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(o, null, 1)); console.log(JSON.stringify(o)); };
const d = await owid("annual-change-forest-area");
const years = [...new Set(d.map((r) => r.year))].sort(); const y = years[years.length - 1];
const rows = d.filter((r) => r.year === y && r.code && !r.code.startsWith("OWID") && r.net_change_forest_area !== "").map((r) => ({ country: r.entity, ha: Math.round(+r.net_change_forest_area) })).sort((a, b) => b.ha - a.ha);
save({ year: +y, rows: [...rows.slice(0, 8), ...rows.slice(-8)] });
