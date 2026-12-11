// CO2 at Mauna Loa (NOAA GML) vs global temperature anomaly (Met Office HadCRUT5 via Our World in Data), by year.
import { writeFileSync } from "node:fs";
const out = (d) => writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d));
const co2 = (await (await fetch("https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_annmean_mlo.csv")).text()).split("\n").filter((l) => /^\d{4},/.test(l)).map((l) => l.split(",")).map(([y, v]) => [+y, +v]);
const t = (await (await fetch("https://ourworldindata.org/grapher/temperature-anomaly.csv?v=1&csvType=full&useColumnShortNames=true")).text()).split("\n").filter((l) => l.startsWith("World,")).map((l) => l.split(",")).map((r) => [+r[2], +r[3]]);
const T = new Map(t);
const d = co2.filter(([y]) => T.has(y)).map(([year, ppm]) => ({ year, ppm: +ppm.toFixed(2), anomaly: +T.get(year).toFixed(3) }));
out(d); console.log(d.length, d[0], d.at(-1));
