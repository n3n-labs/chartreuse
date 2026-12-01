// node src/charts/parts/share-or-count/fetch.mjs: objects launched into space by country, 2014 and the latest year (UNOOSA via Our World in Data).
import { writeFileSync } from "node:fs";
const url = "https://ourworldindata.org/grapher/yearly-number-of-objects-launched-into-outer-space.csv?v=1&csvType=full&useColumnShortNames=true";
const rows = (await (await fetch(url)).text()).trim().split("\n").map((l) => l.split(","));
const last = Math.max(...rows.slice(1).map((r) => +r[2])), first = last - 10;
const year = (y) => rows.filter((r) => +r[2] === y && r[1] && !r[1].startsWith("OWID"));
const total = (y) => +rows.find((r) => r[0] === "World" && +r[2] === y)[3];
const top = year(last).sort((a, b) => +b[3] - +a[3]).slice(0, 5).map((r) => r[0]);
const pack = (y) => { const rs = year(y), get = (n) => +(rs.find((r) => r[0] === n)?.[3] || 0); const parts = top.map((n) => ({ country: n, objects: get(n) }));
  parts.push({ country: "Everyone else", objects: total(y) - parts.reduce((s, p) => s + p.objects, 0) }); return { year: y, parts }; };
const out = [pack(first), pack(last)];
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out));
