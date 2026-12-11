// Refresh data.json: share of people using the internet, 2010 and the latest year (ITU via World Bank and Our World in Data).
import { writeFileSync } from "node:fs";
const parse = (t) => { const rows = []; let r = [], f = "", q = false; for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === "\"") { if (t[i + 1] === "\"") { f += "\""; i++; } else q = false; } else f += c; } else if (c === "\"") q = true; else if (c === ",") { r.push(f); f = ""; } else if (c === "\n") { r.push(f); rows.push(r); r = []; f = ""; } else if (c !== "\r") f += c; } if (f || r.length) { r.push(f); rows.push(r); } const h = rows.shift(); return rows.map((x) => Object.fromEntries(h.map((k, i) => [k, x[i]]))); };
const owid = async (s) => parse(await (await fetch(`https://ourworldindata.org/grapher/${s}.csv?v=1&csvType=full&useColumnShortNames=true`)).text());
const save = (o) => { writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(o, null, 1)); console.log(JSON.stringify(o)); };
const d = await owid("share-of-individuals-using-the-internet"); const k = "it_net_user_zs";
const C = ["India", "Nigeria", "Indonesia", "Brazil", "China", "Egypt", "Mexico", "South Africa", "Vietnam", "Bangladesh", "Kenya", "Pakistan", "World"];
const at = (c, y) => { const r = d.find((r) => r.entity === c && r.year === String(y)); return r && r[k] !== "" ? +(+r[k]).toFixed(1) : null; };
save(C.map((c) => { let y = 2024; while (at(c, y) == null) y--; return { country: c, y2010: at(c, 2010), latest: at(c, y), latestYear: y }; }));
