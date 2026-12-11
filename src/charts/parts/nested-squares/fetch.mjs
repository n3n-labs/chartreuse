// node src/charts/parts/nested-squares/fetch.mjs: where Earth's water is, km³ (USGS Water Science School table, after Shiklomanov 1993).
import { writeFileSync } from "node:fs";
const html = await (await fetch("https://www.usgs.gov/special-topics/water-science-school/science/where-earths-water", { headers: { "user-agent": "Mozilla/5.0 (chart data refresh)" } })).text();
const t = html.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ");
const km3 = (label, after = 0) => { const i = t.indexOf(label, after); const m = t.slice(i + label.length).match(/^\s*([\d,]+)\s+([\d,]+)/); return { v: +m[2].replace(/,/g, ""), i }; };
const ocean = km3("Oceans, Seas, & Bays"), ice = km3("Ice caps, Glaciers, & Permanent Snow"), gw = km3("Groundwater", ocean.i);
const gwFresh = km3("Fresh", gw.i), soil = km3("Soil Moisture"), permafrost = km3("Ground Ice & Permafrost"), lakes = km3("Lakes", ocean.i);
const lakesFresh = km3("Fresh", lakes.i), air = km3("Atmosphere", ocean.i), swamp = km3("Swamp Water"), rivers = km3("Rivers", ocean.i), bio = km3("Biological Water");
const gwSaline = km3("Saline", gw.i), lakesSaline = km3("Saline", lakes.i);
const total = ocean.v + ice.v + gw.v + soil.v + permafrost.v + lakes.v + air.v + swamp.v + rivers.v + bio.v;
const fresh = ice.v + gwFresh.v + soil.v + permafrost.v + lakesFresh.v + air.v + swamp.v + rivers.v + bio.v;
const liquid = gwFresh.v + soil.v + lakesFresh.v + air.v + swamp.v + rivers.v + bio.v;
const surface = lakesFresh.v + swamp.v + rivers.v;
const out = [
  { level: "All of Earth's water", km3: total, biggestOther: "oceans, seas and bays", otherKm3: ocean.v + gwSaline.v + lakesSaline.v, otherNote: "salty: oceans, saline groundwater and saline lakes" },
  { level: "Fresh water", km3: fresh, otherKm3: ice.v + permafrost.v, otherNote: "frozen in ice caps, glaciers, snow and permafrost" },
  { level: "Liquid fresh water", km3: liquid, otherKm3: gwFresh.v + soil.v + air.v + bio.v, otherNote: "underground, in soil, in the air and in living things" },
  { level: "Fresh lakes, swamps and rivers", km3: surface, otherKm3: lakesFresh.v + swamp.v, otherNote: "in fresh lakes and swamps" },
  { level: "Rivers", km3: rivers.v },
];
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(out, null, 1));
console.log(out);
