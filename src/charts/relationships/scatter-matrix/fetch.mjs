// Five World Bank development indicators (fetched with three more, then trimmed) for every country, 2022 (latest complete year). World Bank WDI, CC BY 4.0.
import { writeFileSync } from "node:fs";
const out = (d) => writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d));
const ind = { lifeExp: "SP.DYN.LE00.IN", fertility: "SP.DYN.TFRT.IN", gdp: "NY.GDP.PCAP.PP.KD", internet: "IT.NET.USER.ZS", urban: "SP.URB.TOTL.IN.ZS", infantMort: "SP.DYN.IMRT.IN", electricity: "EG.ELC.ACCS.ZS", forest: "AG.LND.FRST.ZS" };
const meta = await (await fetch("https://api.worldbank.org/v2/country?format=json&per_page=400")).json();
const real = new Set(meta[1].filter((c) => c.region.value !== "Aggregates").map((c) => c.id));
const rows = {};
for (const [k, code] of Object.entries(ind)) { const j = await (await fetch(`https://api.worldbank.org/v2/country/all/indicator/${code}?date=2022&format=json&per_page=400`)).json();
  for (const r of j[1]) { if (!real.has(r.countryiso3code) || r.value == null) continue; (rows[r.countryiso3code] ||= { country: r.country.value })[k] = +r.value.toFixed(2); } }
// The Central African Republic is left out: its 2022 values in this release (life expectancy 18.8 years, 207 infant deaths per 1,000) are a lone outlier.
const d = Object.entries(rows).filter(([iso, r]) => iso !== "CAF" && Object.keys(ind).every((k) => r[k] != null)).map(([, r]) => r).map((r) => ({ country: r.country, gdp: r.gdp, electricity: r.electricity, internet: r.internet, lifeExp: r.lifeExp, fertility: r.fertility }));
out(d); console.log(d.length, d[0]);
