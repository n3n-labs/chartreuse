// Fetches the source and writes data.json next to this file.
import { writeFileSync } from "node:fs";
const owid = async (slug) => { const t = await (await fetch(`https://ourworldindata.org/grapher/${slug}.csv?v=1&csvType=full&useColumnShortNames=true`)).text();
  const [h, ...rows] = t.trim().split("\n"); const cols = h.split(",");
  return rows.map((r) => { const c = r.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map((s) => s.replace(/,$/, "").replace(/^"|"$/g, "")); return Object.fromEntries(cols.map((k, i) => [k, c[i]])); }); };
const isoNum = async () => new Map((await (await fetch("https://raw.githubusercontent.com/lukes/ISO-3166-Countries-with-Regional-Codes/master/all/all.json")).json()).map((c) => [c["alpha-3"], c["country-code"]]));
const out = (d) => writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d, null, 1));
// GDP per person (PPP) and CO2 per person, 2023 (World Bank; Global Carbon Budget via OWID).
const num = await isoNum(), gdp = await owid("gdp-per-capita-worldbank"), co2 = await owid("co-emissions-per-capita");
const g = new Map(gdp.filter((r) => r.year === "2023" && r.ny_gdp_pcap_pp_kd).map((r) => [r.code, +r.ny_gdp_pcap_pp_kd]));
out(co2.filter((r) => r.year === "2023" && r.code?.length === 3 && num.get(r.code) && g.has(r.code) && r.emissions_total_per_capita !== "").map((r) => ({ id: num.get(r.code), name: r.entity, gdp: Math.round(g.get(r.code)), co2: +(+r.emissions_total_per_capita).toFixed(2) })));
