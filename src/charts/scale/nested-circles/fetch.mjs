// Where Earth's water is, in cubic kilometres. USGS Water Science School (after Shiklomanov 1993), US public domain.
import { writeFileSync } from "node:fs";
const s = (await (await fetch("https://www.usgs.gov/water-science-school/science/where-earths-water", { headers: { "user-agent": "chartreuse-data/0.1" } })).text()).replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");
const t = s.slice(s.indexOf("Oceans, Seas, & Bays"));
const km3 = (label, from = 0) => { const i = t.indexOf(label, from); const nums = t.slice(i + label.length).trim().split(" "); return { km3: +nums[1].replace(/,/g, ""), at: i }; };
const ocean = km3("Oceans, Seas, & Bays"), ice = km3("Ice caps, Glaciers, & Permanent Snow"), gw = km3("Groundwater"), gwf = km3("Fresh", gw.at), lakes = km3("Lakes"), lf = km3("Fresh", lakes.at), atm = km3("Atmosphere"), riv = km3("Rivers");
const all = [ocean, ice, gw, km3("Soil Moisture"), km3("Ground Ice & Permafrost"), lakes, atm, km3("Swamp Water"), riv, km3("Biological Water")].reduce((a, r) => a + r.km3, 0);
const out = [
  { level: "All water on Earth", km3: all, note: "sum of every store in the table" },
  { level: "All fresh water", km3: ice.km3 + gwf.km3 + km3("Soil Moisture").km3 + km3("Ground Ice & Permafrost").km3 + lf.km3 + atm.km3 + km3("Swamp Water").km3 + riv.km3 + km3("Biological Water").km3, note: "sum of the freshwater stores in the table" },
  { level: "Ice caps, glaciers and permanent snow", km3: ice.km3 },
  { level: "Fresh groundwater", km3: gwf.km3 },
  { level: "Fresh lakes", km3: lf.km3 },
  { level: "Atmosphere", km3: atm.km3 },
  { level: "Rivers", km3: riv.km3 },
];
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(out, null, 1)); console.log(out);
