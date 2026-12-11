// node src/charts/hierarchy/icicle/fetch.mjs: electricity generation, continent > biggest countries > source, TWh (Our World in Data energy dataset).
import { writeFileSync } from "node:fs";
const text = await (await fetch("https://raw.githubusercontent.com/owid/energy-data/master/owid-energy-data.csv")).text();
const [head, ...rows] = text.trim().split("\n").map((l) => l.match(/("[^"]*"|[^,]*)(,|$)/g).map((c) => c.replace(/,$/, "").replace(/^"|"$/g, "")));
const cont = (await (await fetch("https://ourworldindata.org/grapher/continents-according-to-our-world-in-data.csv?v=1&csvType=full&useColumnShortNames=true")).text()).trim().split("\n").map((l) => l.match(/("[^"]*"|[^,]*)(,|$)/g).map((c) => c.replace(/,$/, "").replace(/^"|"$/g, "")));
const where = new Map(cont.slice(1).map((r) => [r[1], r[3]]));
const H = (k) => head.indexOf(k), year = 2024, n = (r, k) => +r[H(k)] || 0;
const mix = (r) => ({ Coal: n(r, "coal_electricity"), Gas: n(r, "gas_electricity"), Hydro: n(r, "hydro_electricity"), Nuclear: n(r, "nuclear_electricity"), "Wind and solar": n(r, "wind_electricity") + n(r, "solar_electricity"), Other: n(r, "oil_electricity") + n(r, "biofuel_electricity") + n(r, "other_renewable_exc_biofuel_electricity") });
const r6 = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round(v * 10) / 10]));
const tree = ["Asia", "North America", "Europe", "South America", "Africa", "Oceania"].map((c) => {
  const total = mix(rows.find((x) => x[0] === c && +x[1] === year));
  const cs = rows.filter((x) => +x[1] === year && where.get(x[H("iso_code")]) === c && x[H("electricity_generation")]).sort((a, b) => n(b, "electricity_generation") - n(a, "electricity_generation")).slice(0, 4);
  const kids = cs.map((x) => ({ name: x[0], mix: r6(mix(x)) }));
  const rest = Object.fromEntries(Object.keys(total).map((k) => [k, Math.max(0, total[k] - kids.reduce((s, q) => s + q.mix[k], 0))]));
  kids.push({ name: `Rest of ${c}`, mix: r6(rest) });
  return { name: c, children: kids };
});
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ year, continents: tree }, null, 1));
console.log(JSON.stringify(tree).slice(0, 800));
