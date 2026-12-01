// Fetches the source and writes data.json next to this file.
import { writeFileSync } from "node:fs";
const owid = async (slug) => { const t = await (await fetch(`https://ourworldindata.org/grapher/${slug}.csv?v=1&csvType=full&useColumnShortNames=true`)).text();
  const [h, ...rows] = t.trim().split("\n"); const cols = h.split(",");
  return rows.map((r) => { const c = r.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map((s) => s.replace(/,$/, "").replace(/^"|"$/g, "")); return Object.fromEntries(cols.map((k, i) => [k, c[i]])); }); };
const isoNum = async () => new Map((await (await fetch("https://raw.githubusercontent.com/lukes/ISO-3166-Countries-with-Regional-Codes/master/all/all.json")).json()).map((c) => [c["alpha-3"], c["country-code"]]));
const out = (d) => writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d, null, 1));
// World primary energy by source, 2024, TWh (Energy Institute Statistical Review via OWID).
const rows = await owid("energy-consumption-by-source-and-country"), w = rows.find((r) => r.entity === "World" && r.year === "2024");
const names = { oil_twh: "Oil", coal_twh: "Coal", gas_twh: "Gas", hydro_twh: "Hydro", nuclear_twh: "Nuclear", wind_twh: "Wind", solar_twh: "Solar", biofuels_twh: "Biofuels", other_renewables_twh: "Other renewables" };
out(Object.entries(names).map(([k, n]) => ({ source: n, twh: Math.round(+w[k]) })).sort((a, b) => b.twh - a.twh));
