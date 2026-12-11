// Refresh data.json: children per woman in 1970 and 2023 (UN World Population Prospects via Our World in Data).
import { writeFileSync } from "node:fs";
const parse = (t) => { const rows = []; let r = [], f = "", q = false; for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === "\"") { if (t[i + 1] === "\"") { f += "\""; i++; } else q = false; } else f += c; } else if (c === "\"") q = true; else if (c === ",") { r.push(f); f = ""; } else if (c === "\n") { r.push(f); rows.push(r); r = []; f = ""; } else if (c !== "\r") f += c; } if (f || r.length) { r.push(f); rows.push(r); } const h = rows.shift(); return rows.map((x) => Object.fromEntries(h.map((k, i) => [k, x[i]]))); };
const owid = async (s) => parse(await (await fetch(`https://ourworldindata.org/grapher/${s}.csv?v=1&csvType=full&useColumnShortNames=true`)).text());
const save = (o) => { writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(o, null, 1)); console.log(JSON.stringify(o)); };
const d = await owid("children-per-woman-un"); const k = "fertility_rate__sex_all__age_all__variant_estimates";
const C = ["South Korea", "Iran", "Bangladesh", "Brazil", "China", "India", "Mexico", "Nigeria", "United States", "Japan", "Italy", "Niger"];
const v = (c, y) => +(+d.find((r) => r.entity === c && r.year === y)[k]).toFixed(2);
save(C.map((c) => ({ country: c, y1970: v(c, "1970"), y2023: v(c, "2023") })));
