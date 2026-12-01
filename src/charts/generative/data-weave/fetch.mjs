// Refresh data.json: global surface temperature anomaly by month, °C against 1951-1980, 1950 onwards (NASA GISTEMP v4).
import { writeFileSync } from "node:fs";
import { execSync } from "node:child_process";
// GISS closes the connection on Node's fetch, so read it with curl.
const t = execSync("curl -sL https://data.giss.nasa.gov/gistemp/tabledata_v4/GLB.Ts+dSST.csv").toString();
const rows = t.trim().split("\n").slice(2).map((l) => l.split(",")).filter((c) => +c[0] >= 1950 && c[13] !== "***");
const d = rows.map((c) => ({ year: +c[0], months: c.slice(1, 13).map(Number) }));
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d)); console.log(d.length, d.at(-1));
