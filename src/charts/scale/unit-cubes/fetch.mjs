// Confirmed exoplanets by discovery method. NASA Exoplanet Archive, Planetary Systems Composite table (public).
import { writeFileSync } from "node:fs";
const q = "select discoverymethod,count(*) as n from pscomppars group by discoverymethod";
const j = await (await fetch("https://exoplanetarchive.ipac.caltech.edu/TAP/sync?format=json&query=" + encodeURIComponent(q))).json();
const main = ["Transit", "Radial Velocity", "Microlensing", "Imaging"];
const out = main.map((m) => ({ method: m, planets: j.find((r) => r.discoverymethod === m).n }));
out.push({ method: "Other methods", planets: j.filter((r) => !main.includes(r.discoverymethod)).reduce((a, r) => a + r.n, 0) });
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(out, null, 1)); console.log(out, out.reduce((a, r) => a + r.planets, 0));
