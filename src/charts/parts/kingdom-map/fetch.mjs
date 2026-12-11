// World electricity generation by source, latest year. Our World in Data (Ember, Energy Institute), CC BY 4.0.
import { writeFileSync } from "node:fs";
const t = await (await fetch("https://ourworldindata.org/grapher/share-elec-by-source.csv?v=1&csvType=full&useColumnShortNames=true")).text();
const [head, ...rows] = t.trim().split("\n"); const h = head.split(",");
const w = rows.map((r) => r.split(",")).filter((r) => r[0] === "World").sort((a, b) => +b[2] - +a[2])[0];
const v = (k) => +w[h.indexOf(k)];
const out = { year: +w[2], sources: [
  { source: "Coal", share: v("coal_share_of_electricity__pct") },
  { source: "Gas", share: v("gas_share_of_electricity__pct") },
  { source: "Hydro", share: v("hydro_share_of_electricity__pct") },
  { source: "Nuclear", share: v("nuclear_share_of_electricity__pct") },
  { source: "Solar", share: v("solar_share_of_electricity__pct") },
  { source: "Wind", share: v("wind_share_of_electricity__pct") },
  { source: "Oil, bioenergy and other", share: v("oil_share_of_electricity__pct") + v("bioenergy_share_of_electricity__pct") + v("other_renewables_excluding_bioenergy_share_of_electricity__pct") },
].map((s) => ({ ...s, share: +s.share.toFixed(2) })) };
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(out, null, 1));
console.log(out);
