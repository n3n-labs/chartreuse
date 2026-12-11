// Monthly mean air temperature in 2024 for 20 cities, from Open-Meteo's historical weather API (ERA5 reanalysis, CC BY 4.0),
// then clustered by average linkage on the Euclidean distance between their 12-month profiles.
import { writeFileSync } from "node:fs";
const cities = [["London", 51.51, -0.13], ["Paris", 48.86, 2.35], ["Moscow", 55.76, 37.62], ["Reykjavik", 64.15, -21.94], ["Toronto", 43.65, -79.38], ["New York", 40.71, -74.01], ["Beijing", 39.9, 116.4], ["Tokyo", 35.68, 139.69], ["Cairo", 30.04, 31.24], ["Dubai", 25.2, 55.27], ["Delhi", 28.61, 77.21], ["Mumbai", 19.08, 72.88], ["Singapore", 1.35, 103.82], ["Lagos", 6.52, 3.38], ["Nairobi", -1.29, 36.82], ["Mexico City", 19.43, -99.13], ["Lima", -12.05, -77.04], ["São Paulo", -23.55, -46.63], ["Cape Town", -33.92, 18.42], ["Sydney", -33.87, 151.21]];
const url = `https://archive-api.open-meteo.com/v1/archive?latitude=${cities.map((c) => c[1]).join(",")}&longitude=${cities.map((c) => c[2]).join(",")}&start_date=2024-01-01&end_date=2024-12-31&daily=temperature_2m_mean&timezone=auto`;
const j = await (await fetch(url)).json();
const prof = j.map((r, i) => { const s = Array(12).fill(0), n = Array(12).fill(0); r.daily.time.forEach((t, k) => { const m = +t.slice(5, 7) - 1; if (r.daily.temperature_2m_mean[k] != null) { s[m] += r.daily.temperature_2m_mean[k]; n[m]++; } }); return { city: cities[i][0], months: s.map((v, m) => +(v / n[m]).toFixed(1)) }; });
const dist = (a, b) => Math.sqrt(a.months.reduce((t, v, i) => t + (v - b.months[i]) ** 2, 0));
let nodes = prof.map((p) => ({ name: p.city, leaves: [p] }));
while (nodes.length > 1) { let best = [0, 1, Infinity];
  for (let i = 0; i < nodes.length; i++) for (let k = i + 1; k < nodes.length; k++) { let t = 0; for (const a of nodes[i].leaves) for (const b of nodes[k].leaves) t += dist(a, b); t /= nodes[i].leaves.length * nodes[k].leaves.length; if (t < best[2]) best = [i, k, t]; }
  const [i, k, h] = best, a = nodes[i], b = nodes[k]; nodes = nodes.filter((_, x) => x !== i && x !== k); nodes.push({ height: +h.toFixed(2), children: [a, b], leaves: [...a.leaves, ...b.leaves] }); }
const strip = (n) => (n.children ? { height: n.height, children: n.children.map(strip) } : { name: n.name, months: n.leaves[0].months });
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(strip(nodes[0])));
const show = (n, p = "") => (n.children ? `(${n.children.map((c) => show(c)).join(",")}):${n.height}` : n.name); console.log(show(nodes[0]));
