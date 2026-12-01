// Confirmed exoplanets with a measured mass (Mass or M sin i, not a mass-radius estimate): orbital period, mass, discovery method. NASA Exoplanet Archive (public).
import { writeFileSync } from "node:fs";
const out = (d) => writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d));
const q = "select pl_name,discoverymethod,pl_orbper,pl_bmasse,disc_year from pscomppars where pl_orbper is not null and pl_bmasse is not null and pl_bmassprov != 'M-R relationship'";
const t = await (await fetch("https://exoplanetarchive.ipac.caltech.edu/TAP/sync?format=csv&query=" + encodeURIComponent(q))).text();
const [h, ...rows] = t.trim().split("\n");
const keep = new Set(["Transit", "Radial Velocity", "Microlensing", "Imaging"]);
const d = rows.map((r) => { const m = r.match(/^"([^"]*)","([^"]*)",([^,]*),([^,]*),([^,]*)$/); return m && { name: m[1], method: keep.has(m[2]) ? m[2] : "Other", period: +(+m[3]).toPrecision(3), mass: +(+m[4]).toPrecision(3), year: +m[5] }; }).filter(Boolean).filter((r) => r.period > 0 && r.mass > 0);
const methods = ["Transit", "Radial Velocity", "Microlensing", "Imaging", "Other"];
out({ methods, cols: ["name", "method", "period", "mass", "year"], rows: d.map((r) => [r.name, methods.indexOf(r.method), r.period, r.mass, r.year]) }); console.log(d.length, d[0], [...new Set(d.map((x) => x.method))].map((m) => m + " " + d.filter((x) => x.method === m).length));
