// WTI crude oil at Cushing, Oklahoma, daily spot price (EIA, through FRED's DCOILWTICO), made into one candle per week of 2020.
// The source has one price a day, so a candle is built from daily prices: open = the last price of the week before, close = the
// week's last price, high and low = the highest and lowest of those. Prices within a day are not in it.
import { writeFileSync } from "node:fs";
const res = await fetch("https://fred.stlouisfed.org/graph/fredgraph.csv?id=DCOILWTICO&cosd=2019-12-30&coed=2021-01-01");
if (!res.ok) throw new Error(`FRED answered ${res.status}`);
const days = (await res.text()).trim().split("\n").slice(1).map((l) => l.split(",")).filter(([, v]) => v !== "" && Number.isFinite(+v)).map(([date, v]) => ({ date, v: +v }));
const monday = (s) => { const d = new Date(`${s}T00:00:00Z`); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); };
const weeks = new Map(); for (const d of days) { const k = monday(d.date); weeks.set(k, [...(weeks.get(k) ?? []), d.v]); }
const rows = []; let prev = null;
for (const [date, vs] of weeks) {
  const close = vs[vs.length - 1];
  if (prev != null) rows.push({ date, open: prev, high: Math.max(prev, ...vs), low: Math.min(prev, ...vs), close });
  prev = close; // the first week only gives the next one its open
}
writeFileSync(new URL("data.json", import.meta.url), JSON.stringify(rows, null, 1));
console.log(rows.length, rows.filter((r) => r.low < 0), rows[0], rows[rows.length - 1]);
