// Refresh data.json: monthly mean total sunspot number for solar cycles 20 to 25 (WDC-SILSO, Royal Observatory of Belgium).
import { writeFileSync } from "node:fs";
const t = await (await fetch("https://www.sidc.be/SILSO/INFO/snmtotcsv.php")).text();
const m = t.trim().split("\n").map((l) => l.split(";")).map((c) => ({ y: +c[0], m: +c[1], ssn: +c[3] })).filter((r) => r.ssn >= 0);
// cycle minima (start months), from SILSO's table of solar cycles
const starts = [[20, 1964, 10], [21, 1976, 3], [22, 1986, 9], [23, 1996, 8], [24, 2008, 12], [25, 2019, 12]];
const key = (y, mo) => y * 12 + mo;
const d = starts.map(([cycle, y, mo], i) => { const a = key(y, mo), b = i < starts.length - 1 ? key(starts[i + 1][1], starts[i + 1][2]) : Infinity;
  const ms = m.filter((r) => key(r.y, r.m) >= a && key(r.y, r.m) < b); return { cycle, start: `${y}-${String(mo).padStart(2, "0")}`, months: ms.map((r) => +r.ssn.toFixed(1)) }; });
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d)); console.log(d.map((c) => [c.cycle, c.months.length, Math.max(...c.months)]));
