// Our World in Data grapher CSV (share-electricity-renewables) joined with OWID's continent list; countries only (ISO codes, no aggregates).
import { writeFileSync } from "node:fs";
const csv = async (s) => (await (await fetch(`https://ourworldindata.org/grapher/${s}.csv?v=1&csvType=full&useColumnShortNames=true`)).text()).trim().split("\n").slice(1).map((l) => { const m = l.match(/("[^"]*"|[^,]*)(,|$)/g).map((x) => x.replace(/,$/, "").replace(/^"|"$/g, "")); return m; });
const cont = new Map((await csv("continents-according-to-our-world-in-data")).map((r) => [r[1], r[3]]));
const rows = (await csv("share-electricity-renewables")).filter((r) => /^[A-Z]{3}$/.test(r[1]) && cont.has(r[1]) && r[3] !== "");

const latest = Math.max(...rows.map((r) => +r[2])); const year = 2024; const out = rows.filter((r) => +r[2] === year).map((r) => ({ country: r[0], continent: cont.get(r[1]), share: +(+r[3]).toFixed(1) }));
writeFileSync(new URL("data.json", import.meta.url), JSON.stringify({ year, rows: out }, null, 1)); console.log(latest, out.length);
