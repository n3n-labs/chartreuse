// Share of members of parliament who are women, latest year. Our World in Data (V-Dem), CC BY 4.0.
import { writeFileSync } from "node:fs";
const t = await (await fetch("https://ourworldindata.org/grapher/share-of-women-in-parliament.csv?v=1&csvType=full&useColumnShortNames=true")).text();
const rows = t.trim().split("\n").slice(1).map((r) => r.match(/("[^"]*"|[^,]*)(?:,|$)/g).map((c) => c.replace(/,$/, "").replace(/^"|"$/g, "")));
const pick = ["Rwanda", "Mexico", "New Zealand", "Sweden", "Spain", "France", "United Kingdom", "Germany", "Brazil", "India", "United States", "China", "Japan", "Nigeria"];
const year = Math.max(...rows.map((r) => +r[2]));
const out = pick.map((c) => { const r = rows.filter((x) => x[0] === c && x[3] !== "").sort((a, b) => +b[2] - +a[2])[0]; return { country: c, year: +r[2], women: +(+r[3]).toFixed(1) }; });
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(out, null, 1)); console.log(year, out);
