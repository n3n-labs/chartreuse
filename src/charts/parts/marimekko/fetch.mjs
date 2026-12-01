// node src/charts/parts/marimekko/fetch.mjs: electricity generation by continent and source, TWh (Ember and Energy Institute via Our World in Data's energy dataset).
import { writeFileSync } from "node:fs";
const text = await (await fetch("https://raw.githubusercontent.com/owid/energy-data/master/owid-energy-data.csv")).text();
const [head, ...rows] = text.trim().split("\n").map((l) => l.split(","));
const H = (k) => head.indexOf(k), year = 2024;
const n = (r, k) => +r[H(k)] || 0;
const out = ["Asia", "North America", "Europe", "South America", "Africa", "Oceania"].map((c) => {
  const r = rows.find((x) => x[0] === c && +x[1] === year);
  return { continent: c, Coal: n(r, "coal_electricity"), Gas: n(r, "gas_electricity"), Hydro: n(r, "hydro_electricity"), Nuclear: n(r, "nuclear_electricity"), "Wind and solar": n(r, "wind_electricity") + n(r, "solar_electricity"), Other: n(r, "oil_electricity") + n(r, "biofuel_electricity") + n(r, "other_renewable_exc_biofuel_electricity") };
});
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ year, continents: out }, null, 1));
console.log(out);
