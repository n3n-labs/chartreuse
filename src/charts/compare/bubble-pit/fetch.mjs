// People using the internet, by country, latest year, from Our World in Data (ITU via World Bank). Writes data.json.
import { writeFileSync } from "node:fs";
const csv = (t) => { const rows = []; let row = [], f = "", q = false; for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; } else if (c === '"') q = true; else if (c === ",") { row.push(f); f = ""; } else if (c === "\n") { row.push(f); rows.push(row); row = []; f = ""; } else if (c !== "\r") f += c; } if (f || row.length) { row.push(f); rows.push(row); } const [h, ...r] = rows; return r.map((x) => Object.fromEntries(h.map((k, i) => [k, x[i]]))); };
const rows = csv(await (await fetch("https://ourworldindata.org/grapher/number-of-internet-users.csv?v=1&csvType=full&useColumnShortNames=true")).text());
const latest = new Map(); for (const r of rows) if (/^[A-Z]{3}$/.test(r.code) && (!latest.has(r.entity) || +r.year > latest.get(r.entity).year)) latest.set(r.entity, { year: +r.year, users: +r.it_net_user_zs_number });
const all = [...latest].map(([country, v]) => ({ country, ...v }));
const YEAR = Math.max(...all.map((r) => r.year));
const cur = all.filter((r) => r.year >= YEAR - 1).sort((a, b) => b.users - a.users);
const world = rows.find((r) => r.entity === "World" && +r.year === YEAR) || rows.filter((r) => r.entity === "World").sort((a, b) => b.year - a.year)[0];
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ noun: "countries", scope: "worldwide", world: world ? { year: +world.year, users: +world.it_net_user_zs_number } : null, countries: cur.slice(0, 16).map((r) => ({ country: r.country, users: Math.round(r.users), year: r.year })) }, null, 1));
console.log(YEAR, world, cur.slice(0, 16));
