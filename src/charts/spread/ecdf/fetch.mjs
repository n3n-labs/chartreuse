// Our World in Data grapher CSV (share-of-individuals-using-the-internet) joined with OWID's continent list; countries only (ISO codes, no aggregates).
import { writeFileSync } from "node:fs";
const csv = async (s) => (await (await fetch(`https://ourworldindata.org/grapher/${s}.csv?v=1&csvType=full&useColumnShortNames=true`)).text()).trim().split("\n").slice(1).map((l) => { const m = l.match(/("[^"]*"|[^,]*)(,|$)/g).map((x) => x.replace(/,$/, "").replace(/^"|"$/g, "")); return m; });
const cont = new Map((await csv("continents-according-to-our-world-in-data")).map((r) => [r[1], r[3]]));
const rows = (await csv("share-of-individuals-using-the-internet")).filter((r) => /^[A-Z]{3}$/.test(r[1]) && cont.has(r[1]) && r[3] !== "");

const years = [2005, 2015, 2023]; const out = {}; for (const y of years) out[y] = rows.filter((r) => +r[2] === y).map((r) => ({ country: r[0], share: +(+r[3]).toFixed(1) }));
writeFileSync(new URL("data.json", import.meta.url), JSON.stringify({ years, rows: years.flatMap((y) => out[y].map((d) => ({ year: y, ...d }))) }, null, 1)); console.log(years.map((y) => out[y].length));
