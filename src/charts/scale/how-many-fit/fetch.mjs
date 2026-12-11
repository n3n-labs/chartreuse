// Planet diameters and the Sun/Earth volume ratio. NASA NSSDCA Planetary and Sun Fact Sheets (US public domain).
import { writeFileSync } from "node:fs";
const txt = async (u) => (await (await fetch(u)).text()).replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");
const p = await txt("https://nssdc.gsfc.nasa.gov/planetary/factsheet/");
const names = ["Mercury", "Venus", "Earth", "Moon", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune", "Pluto"];
const row = (label) => { const i = p.indexOf(label); return p.slice(i + label.length).trim().split(" ").slice(0, 10).map((x) => +x.replace(/[,*]/g, "")); };
const diam = row("Diameter (km)"); const D = Object.fromEntries(names.map((n, i) => [n, diam[i]]));
const s = await txt("https://nssdc.gsfc.nasa.gov/planetary/factsheet/sunfact.html");
const sunRatio = +s.match(/Volume \(10 12 km 3 \) [\d,.]+ [\d.]+ ([\d,.]+)/)[1].replace(/,/g, "");
const fit = (small, big) => +Math.pow(D[big] / D[small], 3).toFixed(1);
const out = [
  { small: "Moon", big: "Earth", smallKm: D.Moon, bigKm: D.Earth, count: fit("Moon", "Earth") },
  { small: "Earth", big: "Neptune", smallKm: D.Earth, bigKm: D.Neptune, count: fit("Earth", "Neptune") },
  { small: "Earth", big: "Uranus", smallKm: D.Earth, bigKm: D.Uranus, count: fit("Earth", "Uranus") },
  { small: "Earth", big: "Saturn", smallKm: D.Earth, bigKm: D.Saturn, count: fit("Earth", "Saturn") },
  { small: "Earth", big: "Jupiter", smallKm: D.Earth, bigKm: D.Jupiter, count: fit("Earth", "Jupiter") },
  { small: "Earth", big: "Sun", smallKm: D.Earth, bigKm: null, count: sunRatio },
];
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(out, null, 1)); console.log(out);
