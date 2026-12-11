// Monthly sunspot number since 1749, averaged to years. NOAA Space Weather Prediction Center (from SILSO), US public domain.
import { writeFileSync } from "node:fs";
const j = await (await fetch("https://services.swpc.noaa.gov/json/solar-cycle/observed-solar-cycle-indices.json")).json();
const by = new Map(); for (const r of j) { const y = +r["time-tag"].slice(0, 4); if (!by.has(y)) by.set(y, []); by.get(y).push(r.ssn); }
const out = [...by].filter(([, v]) => v.length === 12).map(([year, v]) => ({ year, sunspots: +(v.reduce((a, b) => a + b, 0) / 12).toFixed(1) }));
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(out)); console.log(out.length, out[0], out.at(-1), out.reduce((a, b) => (b.sunspots > a.sunspots ? b : a)));
