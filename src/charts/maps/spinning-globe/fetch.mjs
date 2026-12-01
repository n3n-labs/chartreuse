// Fetches the source and writes data.json next to this file.
import { writeFileSync } from "node:fs";
const owid = async (slug) => { const t = await (await fetch(`https://ourworldindata.org/grapher/${slug}.csv?v=1&csvType=full&useColumnShortNames=true`)).text();
  const [h, ...rows] = t.trim().split("\n"); const cols = h.split(",");
  return rows.map((r) => { const c = r.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map((s) => s.replace(/,$/, "").replace(/^"|"$/g, "")); return Object.fromEntries(cols.map((k, i) => [k, c[i]])); }); };
const isoNum = async () => new Map((await (await fetch("https://raw.githubusercontent.com/lukes/ISO-3166-Countries-with-Regional-Codes/master/all/all.json")).json()).map((c) => [c["alpha-3"], c["country-code"]]));
const out = (d) => writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d, null, 1));
// Temperature anomaly by country, 2024, against 1991-2020 (Copernicus ERA5 via OWID).
const num = await isoNum(), rows = await owid("annual-temperature-anomalies");
out(rows.filter((r) => r.year === "2024" && r.code?.length === 3 && num.get(r.code) && r.temperature_anomaly !== "").map((r) => ({ id: num.get(r.code), name: r.entity, v: +(+r.temperature_anomaly).toFixed(2) })));
