// Planets as creatures: diameter, moons, length of day and mean temperature from NASA's Planetary Fact Sheet (metric). Writes data.json.
import { writeFileSync } from "node:fs";
const html = await (await fetch("https://nssdc.gsfc.nasa.gov/planetary/factsheet/")).text();
const rows = [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map((m) => [...m[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((c) => c[1].replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim()));
const names = rows[0].slice(1).map((s) => s[0] + s.slice(1).toLowerCase());
const row = (k) => rows.find((r) => r[0].startsWith(k)).slice(1).map((v) => +v.replace(/,/g, "").replace(/\*/g, ""));
const dia = row("Diameter"), moons = row("Number of Moons"), day = row("Length of Day"), temp = row("Mean Temperature"), dist = row("Distance from Sun"), ring = rows.find((r) => r[0].startsWith("Ring System")).slice(1);
const out = names.map((n, i) => ({ body: n, diameterKm: dia[i], moons: moons[i], dayHours: day[i], meanTempC: temp[i], distanceFromSunMillionKm: dist[i], rings: ring[i] === "Yes" })).filter((r) => r.body !== "Moon");
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(out, null, 1));
console.log(out);
