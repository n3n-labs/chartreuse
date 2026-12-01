// Refresh data.json: annual mean carbon dioxide at Mauna Loa, ppm (NOAA Global Monitoring Laboratory).
import { writeFileSync } from "node:fs";
const save = (o) => { writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(o, null, 1)); console.log(JSON.stringify(o).slice(0, 2500)); };
const t = await (await fetch("https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_annmean_mlo.csv")).text();
save(t.split("\n").filter((l) => /^\d{4},/.test(l)).map((l) => { const [y, v] = l.split(","); return { year: +y, ppm: +v }; }));
