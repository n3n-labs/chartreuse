// Objects launched into space by country, one year, from Our World in Data (UNOOSA Online Index of Objects Launched into Outer Space). Writes data.json.
import { writeFileSync } from "node:fs";
const csv = (t) => { const rows = []; let row = [], f = "", q = false; for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; } else if (c === '"') q = true; else if (c === ",") { row.push(f); f = ""; } else if (c === "\n") { row.push(f); rows.push(row); row = []; f = ""; } else if (c !== "\r") f += c; } if (f || row.length) { row.push(f); rows.push(row); } const [h, ...r] = rows; return r.map((x) => Object.fromEntries(h.map((k, i) => [k, x[i]]))); };
const rows = csv(await (await fetch("https://ourworldindata.org/grapher/yearly-number-of-objects-launched-into-outer-space.csv?v=1&csvType=full&useColumnShortNames=true")).text());
const yrs = [...new Set(rows.filter((r) => r.entity === "World").map((r) => +r.year))].sort((a, b) => a - b);
const YEAR = yrs.at(-1);
const y = rows.filter((r) => +r.year === YEAR);
const world = +y.find((r) => r.entity === "World").annual_launches;
const ctry = y.filter((r) => /^[A-Z]{3}$/.test(r.code)).map((r) => ({ name: r.entity, objects: +r.annual_launches })).sort((a, b) => b.objects - a.objects);
const top = ctry.slice(0, 5), other = world - top.reduce((s, r) => s + r.objects, 0);
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ year: YEAR, world, scope: "worldwide", groups: [...top, { name: "Everyone else", objects: other }], past: yrs.filter((v) => v >= YEAR - 10).map((v) => ({ year: v, world: +rows.find((r) => r.entity === "World" && +r.year === v).annual_launches })) }, null, 1));
console.log(YEAR, world, top, other, ctry.slice(5, 12));
