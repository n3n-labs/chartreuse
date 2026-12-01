// Refresh data.json: births and deaths in the world per year (UN World Population Prospects; Our World in Data).
import { writeFileSync } from "node:fs";
const owid = async (slug) => { const t = await (await fetch(`https://ourworldindata.org/grapher/${slug}.csv?v=1&csvType=full&useColumnShortNames=true`)).text();
  const [h, ...rows] = t.trim().split("\n"); const cols = h.split(",");
  return rows.map((r) => { const c = r.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map((s) => s.replace(/,$/, "").replace(/^"|"$/g, "")); return Object.fromEntries(cols.map((k, i) => [k, c[i]])); }); };
const out = (d) => { writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d, null, 1)); console.log(JSON.stringify(d).slice(0, 900)); };
const b = await owid("number-of-births-per-year"), d = await owid("number-of-deaths-per-year");
const kb = Object.keys(b[0])[3], kd = Object.keys(d[0])[3];
const wb = b.filter((x) => x.entity === "World" && x[kb] !== ""), wd = d.filter((x) => x.entity === "World" && x[kd] !== "");
const Y = wb.at(-1).year; out({ year: +Y, births: +wb.at(-1)[kb], deaths: +wd.find((x) => x.year === Y)[kd], history: wb.filter((x) => +x.year % 10 === 0 || x.year === Y).map((x) => ({ year: +x.year, births: +x[kb], deaths: +(wd.find((y) => y.year === x.year) || {})[kd] })) });
