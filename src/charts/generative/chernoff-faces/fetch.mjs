// Happiness (World Happiness Report), life expectancy (UN WPP) and GDP per person (World Bank, PPP), via Our World in Data. Writes data.json.
import { writeFileSync } from "node:fs";
const csv = (t) => { const rows = []; let row = [], f = "", q = false; for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; } else if (c === '"') q = true; else if (c === ",") { row.push(f); f = ""; } else if (c === "\n") { row.push(f); rows.push(row); row = []; f = ""; } else if (c !== "\r") f += c; } if (f || row.length) { row.push(f); rows.push(row); } const [h, ...r] = rows; return r.map((x) => Object.fromEntries(h.map((k, i) => [k, x[i]]))); };
const owid = async (s) => csv(await (await fetch(`https://ourworldindata.org/grapher/${s}.csv?v=1&csvType=full&useColumnShortNames=true`)).text());
const latest = (rows, key) => { const m = new Map(); for (const r of rows) if (r[key] !== "" && (!m.has(r.entity) || +r.year > m.get(r.entity).year)) m.set(r.entity, { year: +r.year, v: +r[key] }); return m; };
const H = latest(await owid("happiness-cantril-ladder"), "cantril_ladder_score");
const L = latest(await owid("life-expectancy"), "life_expectancy_0");
const G = latest(await owid("gdp-per-capita-worldbank"), "ny_gdp_pcap_pp_kd");
const pick = ["Finland", "Costa Rica", "Germany", "United States", "Japan", "Brazil", "China", "India", "South Africa", "Egypt", "Nigeria", "Afghanistan"];
const out = pick.map((c) => ({ country: c, happiness: +H.get(c).v.toFixed(2), happinessYear: H.get(c).year, lifeExpectancy: +L.get(c).v.toFixed(1), lifeYear: L.get(c).year, gdpPerCapita: Math.round(G.get(c).v), gdpYear: G.get(c).year }));
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(out, null, 1));
console.log(out);
