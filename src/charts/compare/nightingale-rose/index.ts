import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, legend, num, hint , edge } from "../../../lib/kit";

type Row = { month: string; army?: number } & Record<string, any>;
// the example's causes keep their colours (inks 0, 1, 3); a buyer's own number keys take the free inks, in the data's order
const OLD: Record<string, number> = { diseaseRate: 0, woundsRate: 1, otherRate: 3 };
const MONTH = /^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)|^\d{4}-\d{2}/i;

const render: ChartRender = (ctx) => {
  const all = ctx.data as Row[], names: Record<string, string> = hint<Record<string, string>>(ctx, "names") ?? {};
  // the causes: every number key bar "army" (the size it is out of, optional); a count with a matching "…Rate" key is the
  // count behind that rate (drawn), so only the rate is drawn. Past five causes the tail folds into one "Other" layer
  const keys = [...new Set(all.flatMap((r) => Object.keys(r)))].filter((k) => k !== "month" && all.some((r) => typeof r[k] === "number"));
  const counts = keys.filter((k) => keys.includes(`${k}Rate`));
  let C = keys.filter((k) => k !== "army" && !counts.includes(k)).sort((a, b) => ((OLD[a] ?? 9) - (OLD[b] ?? 9)) || keys.indexOf(a) - keys.indexOf(b));
  const fold = C.length > 5 ? C.slice(4) : [], OTH = " other";
  if (fold.length) C = [...C.slice(0, 4), OTH];
  const v = (r: Row, k: string) => (k === OTH ? d3.sum(fold, (f) => +r[f] || 0) : Math.max(0, +r[k] || 0));
  const pretty = (k: string) => k.replace(/Rate$/, "").replace(/([a-z])([A-Z])/g, (_m, a, b) => `${a} ${b.toLowerCase()}`).replace(/[_-]+/g, " ").replace(/^\w/, (c) => c.toUpperCase());
  const free = [0, 1, 2, 3, 4, 5].filter((i) => !C.some((k) => OLD[k] === i));
  const CAUSES = C.map((key) => ({ key, name: key === OTH ? "Other" : names[key] ?? pretty(key), ink: key === OTH ? -1 : OLD[key] ?? free.shift() ?? -1, count: counts.find((c) => `${c}Rate` === key) }));
  const ink = (i: number) => (i >= 0 ? ctx.ink(i) : ctx.rest);
  // periods: monthly rows make one rose per 12 months (a year from the first month; the last may be part of one), up to three;
  // any other rows (hours, directions, …) make one rose with a wedge each
  const monthly = all.every((r) => MONTH.test(String(r.month).trim())), MAXR = 3;
  const per = monthly ? 12 : Math.min(all.length, 36), keep = monthly ? Math.min(all.length, per * MAXR) : per, d = all.slice(all.length - keep);
  const years = d3.range(0, d.length, per).map((i) => d.slice(i, i + per));
  // phones and portrait frames: the roses one under the other, each nearly the full width (Neha, 11 Dec: "one under other
  // not parallel for phone screens or vertical screens"); wider: side by side
  const n = years.length, stack = n > 1 && (ctx.width < 520 || (!!ctx.height && ctx.height > ctx.width * 1.1));
  const W = stack ? 340 : 600, H = stack ? 60 + n * 300 : 420, g = ctx.svg(W, H);
  const centres = stack ? years.map((_y, k) => [W / 2, 150 + k * 300 + (k ? 20 : 0)]) : n === 1 ? [[300, 196]] : n === 2 ? [[168, 206], [470, 206]] : [[104, 206], [300, 206], [496, 206]], RMAX = stack ? 108 : n === 1 ? 162 : n === 2 ? 158 : 86;
  const big = (r: Row) => d3.max(CAUSES, (c) => v(r, c.key)) ?? 0;
  const peak = d3.max(d, big) || 1;
  // Nightingale drew area, not radius, in proportion to deaths: radius ∝ √rate
  const rad = d3.scaleSqrt().domain([0, peak]).range([0, RMAX]);
  const step = (Math.PI * 2) / per;
  const arc = d3.arc<{ i: number; v: number }>().innerRadius(0).outerRadius((w) => rad(w.v)).startAngle((w) => w.i * step).endAngle((w) => (w.i + 1) * step).padAngle(per > 24 ? 0.003 : 0.006);
  const gap = Math.min(190, (W - 20) / CAUSES.length);
  legend(ctx, g, CAUSES.map((c) => c.name), 20, H - 10, gap).select("rect").style("fill", (_n, i) => ink(CAUSES[i].ink));
  const lab = (r: Row) => { const s = String(r.month); return monthly ? s.replace(/^\d{4}-(\d{2}).*/, (_m, mm) => d3.timeFormat("%b")(new Date(2000, +mm - 1, 1))).slice(0, 3) : s.length > 6 ? s.slice(0, 5) + "…" : s; };
  const labR = (r: Row) => Math.max(rad(big(r)), 34) + 11;
  // each rose's period sits under its lowest wedge or label, with room for phone-sized labels, never past the full radius
  const bottom = (ys: Row[]) => d3.max(ys, (r, i) => Math.max(...d3.range(0, 1.0001, 0.1).map((t) => -Math.cos((i + t) * step) * rad(big(r))), -Math.cos((i + 0.5) * step) * labR(r) + 5)) ?? 0;
  const rose = g.selectAll("g.rose").data(years).join("g").attr("class", "rose").attr("transform", (_y, k) => `translate(${centres[k][0]},${centres[k][1]})`);
  rose.append("text").attr("class", "lab").attr("y", (ys) => Math.min(RMAX + 34, bottom(ys) + 62)).attr("text-anchor", "middle").style("font-size", "12px").style("font-weight", 700).style("fill", "var(--fg)")
    .text((ys) => (ys.length > 1 ? `${ys[0].month} – ${ys[ys.length - 1].month}` : String(ys[0].month)));
  const wedge = rose.selectAll("g.w").data((ys, k) => ys.map((r, i) => ({ r, i, k }))).join("g").attr("class", "w");
  // the causes' layers overlaid per wedge, the biggest at the back so each stays visible
  const layer = wedge.selectAll("path").data((w) => CAUSES.map((c, j) => ({ i: w.i, k: w.k, v: v(w.r, c.key), c, j })).sort((a, b) => b.v - a.v)).join("path")
    .attr("d", arc as any).style("fill", (q) => ink(q.c.ink)).style("fill-opacity", (q) => (q.j === 0 ? 0.78 : 0.92)).style("stroke", edge).attr("stroke-width", 0.8);
  // period labels just outside each wedge (every other one when they crowd)
  const every = Math.ceil(per / (n === 3 ? 8 : 24));
  wedge.filter((w) => w.i % every === 0).append("text").attr("class", "v").attr("text-anchor", "middle").attr("dy", "0.35em").style("font-size", "9px").style("fill", "var(--muted)")
    .attr("transform", (w) => { const a = (w.i + 0.5) * step, rr = labR(w.r); return `translate(${Math.sin(a) * rr},${-Math.cos(a) * rr})`; })
    .text((w) => lab(w.r));
  // the turning point over the last rose (in the example: the Sanitary Commission's clean-up), from the meta's hint
  if (n > 1) String(hint<string>(ctx, "turn") ?? "").split("\n").filter(Boolean).slice(0, 2).forEach((s, j) =>
    g.append("text").attr("class", "lab").attr("x", centres[n - 1][0]).attr("y", stack ? centres[n - 1][1] - RMAX - 34 + j * 14 : 62 + j * 14).attr("text-anchor", "middle").style("font-size", "11px").style("fill", "var(--fg)").text(s));
  if (keep < all.length) g.append("text").attr("x", W - 10).attr("y", 14).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text(`the last ${keep} of ${all.length} rows`);
  const fr = num(ctx, "diseaseRate"), fd = num(ctx, "disease"), fa = num(ctx, "army");
  const hasCounts = CAUSES.some((c) => c.count), deaths = (r: Row) => d3.sum(CAUSES, (c) => (c.count ? +r[c.count] || 0 : 0));
  const info = (w: { r: Row; i: number; k: number }) => ({ label: String(w.r.month), value: `${CAUSES[0].name}: ${fr(v(w.r, CAUSES[0].key))}`,
    note: [...CAUSES.slice(1).map((c) => `${c.name.toLowerCase()} ${fr.short(v(w.r, c.key))}`), hasCounts ? `${fd(deaths(w.r))}${typeof w.r.army === "number" ? ` of ${fa(w.r.army)}` : ""}` : ""].filter(Boolean).join(" · ") });
  bind(ctx, wedge, info, (w) => w.i);
  wedge.on("pointerenter.f", function () { wedge.style("opacity", 0.3); d3.select(this).style("opacity", 1); }).on("pointerleave.f", () => wedge.style("opacity", 1));
  // the summary: the first cause's share of the whole (of the counts when the data has them, else of the drawn values)
  const first = d3.sum(d, (r) => (hasCounts && CAUSES[0].count ? +r[CAUSES[0].count] || 0 : v(r, CAUSES[0].key))), tot = d3.sum(d, (r) => (hasCounts ? deaths(r) : d3.sum(CAUSES, (c) => v(r, c.key))));
  ctx.detail({ label: `${d[0].month} – ${d[d.length - 1].month}`, value: `${tot ? Math.round((first / tot) * 100) : 0} in every 100: ${CAUSES[0].name.toLowerCase()}`, note: hasCounts ? `${fd.short(first)} of ${fd(tot)}` : "" });
  ctx.onEnter(() => {
    // wedges open clockwise, period by period, like a clock hand sweeping
    layer.attr("d", (q) => arc({ i: q.i, v: 0 })!).transition().duration(dur(ctx, 600)).delay((q) => (q.k * per + q.i) * (960 / per)).ease(d3.easeCubicOut).attrTween("d", (q) => { const f = d3.interpolateNumber(0, q.v); return (t) => arc({ i: q.i, v: f(t) })!; });
    ctx.sound.whoosh();
  });
};
export default render;
