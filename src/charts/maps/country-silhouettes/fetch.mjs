// Fetches the source and writes data.json next to this file.
import { writeFileSync } from "node:fs";
const owid = async (slug) => { const t = await (await fetch(`https://ourworldindata.org/grapher/${slug}.csv?v=1&csvType=full&useColumnShortNames=true`)).text();
  const [h, ...rows] = t.trim().split("\n"); const cols = h.split(",");
  return rows.map((r) => { const c = r.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map((s) => s.replace(/,$/, "").replace(/^"|"$/g, "")); return Object.fromEntries(cols.map((k, i) => [k, c[i]])); }); };
const isoNum = async () => new Map((await (await fetch("https://raw.githubusercontent.com/lukes/ISO-3166-Countries-with-Regional-Codes/master/all/all.json")).json()).map((c) => [c["alpha-3"], c["country-code"]]));
const out = (d) => writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d, null, 1));
// Green coffee beans produced, 2023, tonnes (FAO via OWID). The top eight growers.
const num = await isoNum(), rows = await owid("coffee-bean-production"), k = Object.keys(rows[0])[3];
const world = rows.find((r) => r.entity === "World" && r.year === "2023");
out({ world: +world[k], rows: rows.filter((r) => r.year === "2023" && r.code?.length === 3 && num.get(r.code)).map((r) => ({ id: num.get(r.code), name: r.entity, t: +r[k] })).sort((a, b) => b.t - a.t).slice(0, 8) });
