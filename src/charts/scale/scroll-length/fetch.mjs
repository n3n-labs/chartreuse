// Mean distance from the Sun of each planet, and the Sun's radius. NASA NSSDCA Planetary and Sun Fact Sheets (US public domain).
import { writeFileSync } from "node:fs";
const p = (await (await fetch("https://nssdc.gsfc.nasa.gov/planetary/factsheet/")).text()).replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");
const names = ["Mercury", "Venus", "Earth", "Moon", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune", "Pluto"];
const row = (label) => { const i = p.indexOf(label); return p.slice(i + label.length).trim().split(" ").slice(0, 10).map((x) => +x.replace(/[,*]/g, "")); };
const dist = row("Distance from Sun (10 6 km)"), diam = row("Diameter (km)");
const sun = (await (await fetch("https://nssdc.gsfc.nasa.gov/planetary/factsheet/sunfact.html")).text()).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const sunR = +sun.match(/Volumetric mean radius \(km\) ([\d,.]+)/)[1].replace(/,/g, "");
const out = [{ body: "Sun", millionKm: 0, diameterKm: sunR * 2 }, ...names.map((n, i) => ({ body: n, millionKm: dist[i], diameterKm: diam[i] })).filter((r) => r.body !== "Moon")];
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(out, null, 1)); console.log(out);
