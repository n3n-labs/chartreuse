// Africa's land borders as a network. Borders: shared boundary arcs between countries in Natural Earth 1:50m (world-atlas, public domain).
// Regions: UN M49 (via lukes/ISO-3166-Countries-with-Regional-Codes). Population: World Bank SP.POP.TOTL, 2024.
import { readFileSync, writeFileSync } from "node:fs";
import { neighbors } from "topojson-client";
const topo = JSON.parse(readFileSync(new URL("../../../../node_modules/world-atlas/countries-50m.json", import.meta.url)));
const csv = await (await fetch("https://raw.githubusercontent.com/lukes/ISO-3166-Countries-with-Regional-Codes/master/all/all.csv")).text();
const iso = new Map(); for (const l of csv.trim().split("\n").slice(1)) { const c = l.match(/("[^"]*"|[^,]*)(,|$)/g).map((x) => x.replace(/,$/, "").replace(/^"|"$/g, "")); iso.set(c[3], { name: c[0], a3: c[2], region: c[5], sub: c[6], inter: c[7] }); }
const wb = (await (await fetch("https://api.worldbank.org/v2/country/all/indicator/SP.POP.TOTL?date=2024&format=json&per_page=400")).json())[1];
const pop = new Map(wb.map((r) => [r.countryiso3code, r.value]));
const geoms = topo.objects.countries.geometries, nb = neighbors(geoms);
const GROUPS = ["Northern Africa", "Western Africa", "Middle Africa", "Eastern Africa", "Southern Africa"];
const SHORT = { "Democratic Republic of the Congo": "DR Congo", "Dem. Rep. Congo": "DR Congo", "Central African Rep.": "Central African Rep.", "Eq. Guinea": "Equatorial Guinea", "S. Sudan": "South Sudan", "W. Sahara": "Western Sahara", "Côte d'Ivoire": "Côte d'Ivoire", "eSwatini": "Eswatini" };
const nodes = [], idx = new Map();
geoms.forEach((g, i) => { const m = iso.get(String(g.id).padStart(3, "0")); if (!m || m.region !== "Africa") return;
  const group = m.sub === "Northern Africa" ? "Northern Africa" : m.inter; if (!GROUPS.includes(group)) return;
  if (["IOT", "SHN", "ATF"].includes(m.a3)) return; // territories with no permanent population figure
  idx.set(i, nodes.length); nodes.push({ id: m.a3, name: SHORT[g.properties.name] || g.properties.name, group, population: pop.get(m.a3) ?? null }); });
const links = []; for (const [i, j] of idx) for (const k of nb[i]) if (idx.has(k) && i < k) links.push([j, idx.get(k)]);
nodes.forEach((n, i) => (n.borders = links.filter((l) => l.includes(i)).length));
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ groups: GROUPS, nodes, links }, null, 0));
console.log(nodes.length, links.length, nodes.slice().sort((a, b) => b.borders - a.borders).slice(0, 6).map((n) => `${n.name} ${n.borders}`), nodes.filter((n) => !n.borders).map((n) => n.name), nodes.filter((n) => n.population == null).map((n) => n.name));
