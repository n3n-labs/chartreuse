// Monthly mean total sunspot number, from SILSO, Royal Observatory of Belgium (CC BY-NC 4.0). Writes data.json.
import { writeFileSync } from "node:fs";
const t = await (await fetch("https://www.sidc.be/SILSO/INFO/snmtotcsv.php")).text();
const rows = t.trim().split("\n").map((l) => l.split(";").map((s) => s.trim())).map((r) => ({ y: +r[0], m: +r[1], v: +r[3] })).filter((r) => r.v >= 0);
const Y0 = 1950, Y1 = Math.max(...rows.filter((r) => r.m === 12).map((r) => r.y));
const years = []; for (let y = Y0; y <= Y1; y++) years.push({ year: y, months: Array.from({ length: 12 }, (_, m) => rows.find((r) => r.y === y && r.m === m + 1)?.v ?? null) });
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ years }));
console.log(Y0, Y1, years.at(-1));
