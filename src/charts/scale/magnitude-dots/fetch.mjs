// Fetches the source and writes data.json next to this file.
import { writeFileSync } from "node:fs";
const owid = async (slug) => { const t = await (await fetch(`https://ourworldindata.org/grapher/${slug}.csv?v=1&csvType=full&useColumnShortNames=true`)).text();
  const [h, ...rows] = t.trim().split("\n"); const cols = h.split(",");
  return rows.map((r) => { const c = r.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map((s) => s.replace(/,$/, "").replace(/^"|"$/g, "")); return Object.fromEntries(cols.map((k, i) => [k, c[i]])); }); };
const out = (d) => writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d, null, 1));
// Electric cars on the road (battery and plug-in hybrid), 2015-2025 (IEA Global EV Outlook via OWID).
const rows = await owid("electric-car-stocks"), years = [2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025];
const get = (e, y) => +(rows.find((r) => r.entity === e && +r.year === y)?.ev_stock ?? NaN);
out({ years, rows: years.map((y) => { const c = get("China", y), e = get("Europe", y), u = get("United States", y), w = get("World", y); return { year: y, China: c, Europe: e, "United States": u, "Rest of the world": w - c - e - u, world: w }; }) });
