// Global annual mean surface temperature anomaly (vs 1951-1980), NASA GISTEMP v4 (public domain). Writes data.json.
import { writeFileSync } from "node:fs";
const t = await (await fetch("https://data.giss.nasa.gov/gistemp/tabledata_v4/GLB.Ts+dSST.csv", { headers: { "user-agent": "Mozilla/5.0 chartreuse-data" } })).text();
const lines = t.trim().split("\n"), h = lines[1].split(",");
const out = lines.slice(2).map((l) => l.split(",")).map((r) => ({ year: +r[0], anomaly: r[h.indexOf("J-D")] === "***" ? null : +r[h.indexOf("J-D")] })).filter((r) => r.anomaly != null);
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(out));
console.log(out.length, out[0], out.at(-1), [...out].sort((a, b) => b.anomaly - a.anomaly).slice(0, 5));
