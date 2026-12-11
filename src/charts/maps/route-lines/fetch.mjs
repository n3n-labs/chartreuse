// Every storm of the 2025 Atlantic hurricane season, six-hourly track and wind (NOAA National Hurricane Center, HURDAT2).
import { writeFileSync } from "node:fs";
const t = await (await fetch("https://www.nhc.noaa.gov/data/hurdat/hurdat2-1851-2025-092326.txt")).text();
const lines = t.split(/\r?\n/), storms = [];
for (let i = 0; i < lines.length; i++) { const h = lines[i].split(",").map((s) => s.trim()); if (!/^AL\d{6}$/.test(h[0])) continue; const n = +h[2], pts = [];
  for (let k = 1; k <= n; k++) { const c = lines[i + k].split(",").map((s) => s.trim()); const lat = parseFloat(c[4]) * (c[4].endsWith("S") ? -1 : 1), lon = parseFloat(c[5]) * (c[5].endsWith("W") ? -1 : 1);
    if (["0000", "0600", "1200", "1800"].includes(c[1]) || c[2] === "L") pts.push([+lon.toFixed(1), +lat.toFixed(1), +c[6], c[0]]); }
  if (h[0].endsWith("2025")) storms.push({ id: h[0], name: h[1][0] + h[1].slice(1).toLowerCase(), pts }); i += n; }
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(storms));
console.log(storms.length, storms.map((s) => s.name + ":" + Math.max(...s.pts.map((p) => p[2]))).join(" "));
