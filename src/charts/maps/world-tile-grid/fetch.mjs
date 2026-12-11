// Fetches the source and writes data.json next to this file.
import { writeFileSync, readFileSync } from "node:fs";
import { geoCentroid } from "d3";
import { feature } from "topojson-client";
const owid = async (slug) => { const t = await (await fetch(`https://ourworldindata.org/grapher/${slug}.csv?v=1&csvType=full&useColumnShortNames=true`)).text();
  const [h, ...rows] = t.trim().split("\n"); const cols = h.split(",");
  return rows.map((r) => { const c = r.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map((s) => s.replace(/,$/, "").replace(/^"|"$/g, "")); return Object.fromEntries(cols.map((k, i) => [k, c[i]])); }); };
const isoNum = async () => new Map((await (await fetch("https://raw.githubusercontent.com/lukes/ISO-3166-Countries-with-Regional-Codes/master/all/all.json")).json()).map((c) => [c["alpha-3"], c["country-code"]]));
const out = (d) => writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d, null, 1));
// Median age by country, 2023 estimates (UN World Population Prospects via OWID).
const num = await isoNum(), rows = await owid("median-age"), k = Object.keys(rows[0])[3];
// each country's centre, from world-atlas 1:50m, places its tile on the grid
const w50 = JSON.parse(readFileSync(new URL("../../../../node_modules/world-atlas/countries-50m.json", import.meta.url)));
const cen = new Map(feature(w50, w50.objects.countries).features.filter((f) => f.id).map((f) => [f.id, geoCentroid(f).map((x) => +x.toFixed(1))]));
out(rows.filter((r) => r.year === "2023" && r.code?.length === 3 && num.get(r.code) && r[k] !== "" && cen.has(num.get(r.code))).map((r) => ({ id: num.get(r.code), code: r.code, name: r.entity, v: +(+r[k]).toFixed(1), lon: cen.get(num.get(r.code))[0], lat: cen.get(num.get(r.code))[1] })));
