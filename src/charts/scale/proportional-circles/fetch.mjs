// Equatorial diameters of the planets, the Moon and Pluto (NASA Goddard, NSSDCA Planetary Fact Sheet - Metric).
import { writeFileSync } from "node:fs";
const html = await (await fetch("https://nssdc.gsfc.nasa.gov/planetary/factsheet/")).text();
const cells = (row) => [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1].replace(/<[^>]*>|&nbsp;/g, "").trim());
const rows = [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((m) => cells(m[1]));
const names = rows.find((r) => r.includes("EARTH")).slice(1), dia = rows.find((r) => /Diameter/.test(r[0])).slice(1), mass = rows.find((r) => /^Mass/.test(r[0])).slice(1);
const d = names.map((n, i) => ({ body: n[0] + n.slice(1).toLowerCase(), km: +dia[i].replace(/,/g, ""), mass: +mass[i] }));
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d, null, 1));
console.log(d);
