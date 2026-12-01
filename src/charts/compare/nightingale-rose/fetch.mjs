// Refresh data.json: Florence Nightingale's monthly army deaths in the Crimean War, April 1854 to March 1856 (HistData::Nightingale via Rdatasets).
import { writeFileSync } from "node:fs";
const save = (o) => { writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(o, null, 1)); console.log(JSON.stringify(o).slice(0, 2500)); };
const t = await (await fetch("https://vincentarelbundock.github.io/Rdatasets/csv/HistData/Nightingale.csv")).text();
const rows = t.trim().split("\n").slice(1).map((l) => l.replace(/"/g, "").split(","));
save(rows.map((c) => ({ month: `${c[2]} ${c[3]}`, army: +c[4], disease: +c[5], wounds: +c[6], other: +c[7], diseaseRate: +c[8], woundsRate: +c[9], otherRate: +c[10] })));
