// Refresh data.json: global surface temperature anomaly, annual mean (J-D), °C against 1951-1980 (NASA GISTEMP v4).
import { writeFileSync } from "node:fs";
import { execSync } from "node:child_process";
// GISS closes the connection on Node's fetch, so read it with curl.
const t = execSync("curl -sL https://data.giss.nasa.gov/gistemp/tabledata_v4/GLB.Ts+dSST.csv").toString();
const rows = t.trim().split("\n").slice(2).map((l) => l.split(",")).filter((c) => c[13] && c[13] !== "***");
const d = rows.map((c) => ({ year: +c[0], anomaly: +c[13] }));
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d)); console.log(d.slice(-5));
