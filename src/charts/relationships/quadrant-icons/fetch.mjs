// Greenhouse gas emissions and land use per kilogram of food, from Poore & Nemecek (2018) via Our World in Data, CC BY 4.0.
// One row per food with a Lucide-shaped icon name the chart draws (src/charts/relationships/quadrant-icons/index.ts, ICONS).
import { writeFileSync } from "node:fs";
const csvLine = (l) => { const o = []; let c = "", q = false; for (const ch of l) { if (ch === "\"") q = !q; else if (ch === "," && !q) { o.push(c); c = ""; } else c += ch; } o.push(c); return o; };
const owid = async (slug) => { const t = await (await fetch(`https://ourworldindata.org/grapher/${slug}.csv?v=1&csvType=full&useColumnShortNames=true`)).text(); const [h, ...rows] = t.trim().split("\n"); const cols = csvLine(h); return rows.map((r) => { const v = csvLine(r), o = {}; cols.forEach((k, i) => (o[k] = v[i])); return o; }); };
const byFood = (rows, col) => new Map(rows.map((r) => [r.entity, +r[col]]));
// source name → [the name people use, icon]
const PICK = {
  "Beef (beef herd)": ["Beef", "beef"], "Pig Meat": ["Pork", "ham"], "Poultry Meat": ["Poultry", "drumstick"], "Fish (farmed)": ["Farmed fish", "fish"],
  "Prawns (farmed)": ["Farmed prawns", "shrimp"], "Eggs": ["Eggs", "egg"], "Milk": ["Milk", "milk"], "Coffee": ["Coffee", "coffee"],
  "Dark Chocolate": ["Dark chocolate", "candy"], "Nuts": ["Nuts", "nut"], "Rice": ["Rice", "wheat"], "Wheat & Rye": ["Wheat and rye", "wheat"],
  "Tofu": ["Tofu", "bean"], "Apples": ["Apples", "apple"], "Bananas": ["Bananas", "banana"], "Root Vegetables": ["Root vegetables", "carrot"], "Wine": ["Wine", "wine"], "Citrus Fruit": ["Citrus fruit", "citrus"],
};
const [ghg, land] = await Promise.all([owid("ghg-per-kg-poore"), owid("land-use-per-kg-poore")]);
const g = byFood(ghg, "ghg_emissions_per_kilogram__poore__and__nemecek__2018"), l = byFood(land, "land_use_per_kilogram__poore__and__nemecek__2018");
const d = Object.entries(PICK).filter(([k]) => g.has(k) && l.has(k)).map(([k, [food, icon]]) => ({ food, icon, land: l.get(k), emissions: g.get(k) }));
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d));
console.log(d.length);
