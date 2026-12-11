// node src/charts/parts/voronoi-treemap/fetch.mjs: calories available per person per day, world, by food (FAO via Our World in Data).
import { writeFileSync } from "node:fs";
const url = "https://ourworldindata.org/grapher/dietary-composition-by-country.csv?v=1&csvType=full&useColumnShortNames=true";
const rows = (await (await fetch(url)).text()).trim().split("\n").map((l) => l.split(","));
const head = rows[0], r = rows.filter((x) => x[0] === "World").sort((a, b) => +b[2] - +a[2])[0];
const c = (k) => +r[head.findIndex((h) => h.startsWith(k + "__"))] || 0;
const foods = [
  ["Wheat", "Grains", c("wheat")], ["Rice", "Grains", c("rice")], ["Maize", "Grains", c("maize")], ["Other grains", "Grains", c("barley") + c("cereals__other")],
  ["Sugar", "Sugar and oils", c("sugar__and__sweeteners") + c("sugar_crops")], ["Vegetable oils", "Sugar and oils", c("vegetable_oils")],
  ["Pork", "Animal foods", c("meat__pig")], ["Poultry", "Animal foods", c("meat__poultry")], ["Beef", "Animal foods", c("meat__beef_and_buffalo")], ["Other meat", "Animal foods", c("meat__sheep_and_goat") + c("meat__other")],
  ["Milk", "Animal foods", c("milk")], ["Eggs", "Animal foods", c("eggs")], ["Fish", "Animal foods", c("fish_and_seafood")], ["Animal fats", "Animal foods", c("animal_fats_group")],
  ["Fruit", "Plants", c("fruit")], ["Vegetables", "Plants", c("vegetables")], ["Starchy roots", "Plants", c("starchy_roots")], ["Pulses", "Plants", c("pulses")], ["Nuts and oilseeds", "Plants", c("nuts") + c("oilcrops")],
  ["Alcohol", "Other", c("alcoholic_beverages")], ["Other", "Other", c("miscellaneous_group")],
].map(([food, group, kcal]) => ({ food, group, kcal: Math.round(kcal) }));
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ year: +r[2], foods }, null, 1));
console.log(r[2], foods, foods.reduce((s, f) => s + f.kcal, 0));
