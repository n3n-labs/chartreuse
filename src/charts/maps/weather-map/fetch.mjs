// Life satisfaction (Cantril ladder, 0-10), latest year per country. Our World in Data (World Happiness Report), CC BY 4.0.
// Each country gets the centroid of its largest landmass from world-atlas (Natural Earth, public domain) so the field can be drawn.
import { writeFileSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import * as d3 from "d3";
import { feature } from "topojson-client";
const require = createRequire(import.meta.url);
const world = JSON.parse(readFileSync(require.resolve("world-atlas/countries-110m.json"), "utf8"));
const t = await (await fetch("https://ourworldindata.org/grapher/happiness-cantril-ladder.csv?v=1&csvType=full&useColumnShortNames=true")).text();
const rows = t.trim().split("\n").slice(1).map((r) => r.match(/("[^"]*"|[^,]*)(?:,|$)/g).map((c) => c.replace(/,$/, "").replace(/^"|"$/g, ""))).filter((r) => /^[A-Z]{3}$/.test(r[1]));
const last = new Map(); for (const r of rows) { const p = last.get(r[1]); if (!p || +r[2] > +p[2]) last.set(r[1], r); }
const year = Math.max(...[...last.values()].map((r) => +r[2]));
const feats = feature(world, world.objects.countries).features;
const alias = { "United States": "United States of America", "Democratic Republic of Congo": "Dem. Rep. Congo", Congo: "Congo", "Central African Republic": "Central African Rep.", "Bosnia and Herzegovina": "Bosnia and Herz.", "Dominican Republic": "Dominican Rep.", Eswatini: "eSwatini", "Cote d'Ivoire": "Côte d'Ivoire", "North Macedonia": "Macedonia", "South Sudan": "S. Sudan", Czechia: "Czechia", "East Timor": "Timor-Leste", "Northern Cyprus": "N. Cyprus", Somaliland: "Somaliland" };
const centroid = (f) => { const g = f.geometry; if (g.type === "MultiPolygon") { const parts = g.coordinates.map((c) => ({ type: "Polygon", coordinates: c })); const big = parts.sort((a, b) => d3.geoArea(b) - d3.geoArea(a))[0]; return d3.geoCentroid(big); } return d3.geoCentroid(f); };
const out = [], missing = [];
for (const r of last.values()) { if (+r[2] !== year) continue; const name = alias[r[0]] || r[0]; const f = feats.find((f) => f.properties.name === name);
  if (!f) { missing.push(r[0]); continue; } const [lon, lat] = centroid(f); out.push({ country: r[0], iso3: r[1], score: +(+r[3]).toFixed(2), lon: +lon.toFixed(2), lat: +lat.toFixed(2) }); }
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ year, countries: out })); console.log(year, out.length, "missing:", missing);
