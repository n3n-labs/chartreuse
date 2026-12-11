// The three biggest producers of four favourite crops, latest year, from FAO via Our World in Data's crop production charts.
import { writeFileSync } from "node:fs";
const CROPS = { Coffee: "coffee-bean-production", Cocoa: "cocoa-bean-production", Bananas: "banana-production", Avocados: "avocado-production" };
const crops = [], links = [];
for (const [crop, slug] of Object.entries(CROPS)) {
  const csv = await (await fetch(`https://ourworldindata.org/grapher/${slug}.csv?v=1&csvType=full&useColumnShortNames=true`)).text();
  const rows = csv.trim().split("\n").slice(1).map((l) => l.split(",")).map((c) => ({ entity: c[0], code: c[1], year: +c[2], t: +c[3] }));
  const year = Math.max(...rows.filter((r) => r.entity === "World").map((r) => r.year));
  const world = rows.find((r) => r.entity === "World" && r.year === year).t;
  const top = rows.filter((r) => r.year === year && /^[A-Z]{3}$/.test(r.code)).sort((a, b) => b.t - a.t).slice(0, 3);
  crops.push({ crop, year, worldTonnes: world });
  top.forEach((r) => links.push({ crop, country: r.entity, tonnes: r.t }));
}
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ crops, links }, null, 1));
console.log(crops, links.map((l) => `${l.crop} ${l.country} ${(l.tonnes / crops.find((c) => c.crop === l.crop).worldTonnes * 100).toFixed(0)}%`).join("\n"));
