// NOAA Global Monitoring Laboratory: annual mean carbon dioxide at Mauna Loa, Hawaii, parts per million in dry air.
import { writeFileSync } from "node:fs";
const res = await fetch("https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_annmean_mlo.csv");
if (!res.ok) throw new Error(`NOAA answered ${res.status}`);
const rows = (await res.text()).trim().split("\n").filter((l) => /^\d{4},/.test(l)).map((l) => l.split(",")).map(([year, mean]) => ({ year: +year, reading: +mean }));
writeFileSync(new URL("data.json", import.meta.url), JSON.stringify(rows, null, 1));
console.log(rows.length, rows[0], rows[rows.length - 1]);
