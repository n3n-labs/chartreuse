// Refresh data.json: mean distance from the Sun of the planets, and the Moon's distance from Earth, million km (NASA Planetary Fact Sheet).
import { writeFileSync } from "node:fs";
const h = await (await fetch("https://nssdc.gsfc.nasa.gov/planetary/factsheet/")).text();
const row = h.split("<tr>").find((r) => r.includes("Distance from Sun"));
const v = [...row.matchAll(/<td align=center[^>]*>([\d.]+)\*?<\/td>/g)].map((m) => +m[1]);
const names = ["Mercury", "Venus", "Earth", "Moon", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune", "Pluto"];
const d = names.map((name, i) => ({ name, fromSun: v[i] })).filter((p) => p.name !== "Pluto");
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d, null, 1)); console.log(d);
