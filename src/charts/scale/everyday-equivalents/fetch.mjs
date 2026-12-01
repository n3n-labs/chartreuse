// CO2 per everyday activity. US EPA Greenhouse Gas Equivalencies Calculator, calculations and references (US public domain).
import { writeFileSync } from "node:fs";
const e = (await (await fetch("https://www.epa.gov/energy/greenhouse-gases-equivalencies-calculator-calculations-and-references", { headers: { "user-agent": "chartreuse-data/0.1" } })).text())
  .replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");
const num = (re) => { const m = e.match(re); if (!m) throw new Error("not found: " + re); return +m[1].replace(/,/g, "") * (m[2] ? Math.pow(10, -+m[2]) : 1); };
const out = [
  { thing: "Smartphones charged", unit: "charges", tonnesEach: num(/=\s*([\d.]+) x 10-(\d+) metric tons CO 2 \/smartphone charged/) },
  { thing: "Miles driven in an average petrol car", unit: "miles", tonnesEach: num(/=\s*([\d.]+) x 10-(\d+) metric tons CO 2 e\/mile/) },
  { thing: "Pounds of coal burned", unit: "pounds", tonnesEach: num(/=\s*([\d.]+) x 10-(\d+) metric tons CO 2 \/pound of coal/) },
  { thing: "Gallons of petrol burned", unit: "gallons", tonnesEach: num(/=\s*([\d.]+) × 10-(\d+) metric tons CO 2 \/gallon of gasoline/) },
  { thing: "Urban tree seedlings grown for 10 years", unit: "trees", tonnesEach: num(/=\s*([\d.]+)() metric ton CO 2 per urban tree/) },
  { thing: "Barrels of oil burned", unit: "barrels", tonnesEach: num(/=\s*([\d.]+)() metric tons CO 2 \/barrel/) },
  { thing: "Years of a US home's energy use", unit: "home-years", tonnesEach: num(/=\s*([\d.]+)() metric tons CO 2 \/home/) },
];
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(out.map((r) => ({ ...r, tonnesEach: +r.tonnesEach.toPrecision(4), perTonne: +(1 / r.tonnesEach).toPrecision(4) })), null, 1)); console.log(out.map((r) => [r.thing, r.tonnesEach, 1 / r.tonnesEach]));
