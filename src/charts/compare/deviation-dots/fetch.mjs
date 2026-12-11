// Refresh data.json: global surface temperature anomaly, °C against 1951-1980, complete years only (NASA GISTEMP v4).
import { writeFileSync } from "node:fs";
const save = (o) => { writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(o, null, 1)); console.log(JSON.stringify(o).slice(0, 2500)); };
const t = await (await fetch("https://data.giss.nasa.gov/gistemp/tabledata_v4/GLB.Ts+dSST.csv", { headers: { "user-agent": "Mozilla/5.0 (chart data refresh)" } })).text();
save(t.split("\n").filter((l) => /^\d{4},/.test(l)).map((l) => l.split(",")).filter((c) => c[13] !== "***").map((c) => ({ year: +c[0], anomaly: +c[13] })));
