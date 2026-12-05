import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, dur, num, domainFor, hint } from "../../../lib/kit";

type Row = { year: number; month: number; anomaly: number } & Record<string, unknown>;
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const kde = (vals: number[], grid: number[], bw: number) => grid.map((t) => [t, d3.mean(vals, (v) => Math.exp(-0.5 * ((t - v) / bw) ** 2))! / (bw * Math.sqrt(2 * Math.PI))] as [number, number]);

const render: ChartRender = (ctx) => {
  const rows = ctx.data as Row[];
  // groups from any ordered field (hints.groupBy, else year); numbers cut into hints.bin-wide bins (decades for years), text kept in the data's order
  const gb = hint<string>(ctx, "groupBy") ?? "year", gv = (r: Row) => r[gb] as number | string, isNum = rows.every((r) => typeof gv(r) === "number");
  const bin = hint<number>(ctx, "bin") ?? (gb === "year" ? 10 : 0), key = (r: Row) => (isNum && bin > 0 ? Math.floor((gv(r) as number) / bin) * bin : gv(r));
  const decades = d3.groups(rows, key); if (isNum) decades.sort((a, b) => (a[0] as number) - (b[0] as number));
  const cycle = gb === "month" && isNum && !(bin > 1) && decades.length === 12 && decades.every(([k]) => +k >= 1 && +k <= 12); // month names only for the 12-month cycle
  const gl = (k: number | string) => (cycle ? MON[+k - 1] : !isNum || !(bin > 1) ? String(k) : gb === "year" && bin === 10 && +k % 10 === 0 ? `${k}s` : `${k}–${+k + bin - 1}`);
  const one = hint<string>(ctx, "item") ?? "value", many = hint<string>(ctx, "items") ?? "values";
  const f = num(ctx, "anomaly"), sg = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${f.short(Math.abs(v))}`, sgn = (v: number) => `${sg(v)}${f.word ? " " + f.word : ""}`;
  const dom = domainFor(ctx, rows.map((r) => r.anomaly), "anomaly"), span = dom[1] - dom[0];
  // density grid over the axis, bandwidth in proportion to the range (0.06 °C for the example)
  const grid = d3.range(0, 136).map((i) => dom[0] + (span * i) / 135), bw = span * 0.022;
  const ds = decades.map(([dec, v], i) => ({ dec, i, n: v.length, mean: d3.mean(v, (r) => r.anomaly)!, max: d3.greatest(v, (r) => r.anomaly)!, min: d3.least(v, (r) => r.anomaly)!, dens: kde(v.map((r) => r.anomaly), grid, bw) }));
  const lastDec = ds[ds.length - 1]?.dec, lw = d3.max(ds, (d) => gl(d.dec).length) ?? 5;
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide drawing
  const W = narrow ? 340 : 600, L = Math.max(narrow ? 46 : 58, 14 + lw * 5.6), R = narrow ? 10 : 16, T = 30, step = 22, ridge = 64, H = T + ridge + (ds.length - 1) * step + 34, g = ctx.svg(W, H);
  const x = d3.scaleLinear().domain(dom).range([L, W - R]);
  const h = d3.scaleLinear().domain([0, d3.max(ds, (d) => d3.max(d.dens, (p) => p[1]))!]).range([0, ridge]);
  const base = (i: number) => T + ridge + i * step;
  axisX(g, x, H - 22, 6, (v) => sg(v));
  // the zero line is the baseline the values are measured from (named by the example's hint)
  if (dom[0] < 0 || dom[0] === 0) {
    g.append("line").attr("x1", x(0)).attr("x2", x(0)).attr("y1", T - 10).attr("y2", H - 30).style("stroke", "var(--fg)").attr("stroke-dasharray", "2 4").style("opacity", 0.5);
    const zl = hint<string>(ctx, "zeroLabel"); if (zl) g.append("text").attr("class", "lab").attr("x", x(0) + 5).attr("y", T - 14).style("font-size", "11px").text(zl);
  }
  // highest month before the baseline ended (1980 for the example), to show that every latest-decade month sits beyond it
  const before = hint<number>(ctx, "before"), pre = before != null ? d3.greatest(rows.filter((r) => typeof r.year === "number" && r.year < before), (r) => r.anomaly) : undefined;
  if (pre) {
    const right = x(pre.anomaly) > W - (narrow ? 200 : 230);
    g.append("line").attr("x1", x(pre.anomaly)).attr("x2", x(pre.anomaly)).attr("y1", T + 6).attr("y2", H - 30).style("stroke", ctx.ink(3)).attr("stroke-width", 1.2).attr("stroke-dasharray", "4 3");
    g.append("text").attr("class", "lab").attr("x", x(pre.anomaly) + (right ? -5 : 5)).attr("y", T + 4).attr("text-anchor", right ? "end" : "start").style("font-size", "11px").style("fill", ctx.ink(3)).text(`highest ${one} before ${before}: ${sgn(pre.anomaly)}`);
  }
  const area = (k: number) => (d: (typeof ds)[number]) => d3.area<[number, number]>().curve(d3.curveBasis).x((p) => x(p[0])).y0(base(d.i)).y1((p) => base(d.i) - h(p[1]) * k)(d.dens)!;
  const line = (k: number) => (d: (typeof ds)[number]) => d3.line<[number, number]>().curve(d3.curveBasis).x((p) => x(p[0])).y((p) => base(d.i) - h(p[1]) * k)(d.dens)!;
  const col = d3.scaleLinear<number>().domain([0, ds.length - 1]).range([0.18, 0.95]);
  const G = g.selectAll("g.r").data(ds).join("g").attr("class", "r");
  const fill = G.append("path").attr("d", area(1)).style("fill", (d) => (d.dec === lastDec ? ctx.ink(3) : ctx.ink(0))).style("fill-opacity", (d) => col(d.i)).style("stroke", "var(--surface)").attr("stroke-width", 1.5);
  const edge = G.append("path").attr("d", line(1)).style("fill", "none").style("stroke", "var(--surface)").attr("stroke-width", 1.2).style("pointer-events", "none");
  G.append("text").attr("class", "v").attr("x", L - 8).attr("y", (d) => base(d.i) - 3).attr("text-anchor", "end").style("font-size", "10px").text((d) => gl(d.dec));
  const info = (d: (typeof ds)[number]) => ({ label: cycle || !isNum || !(bin > 1) || gb !== "year" ? gl(d.dec) : `The ${gl(d.dec)}`, value: `average ${sgn(d.mean)}`, note: `${d.n} ${d.n === 1 ? one : many}, from ${sg(d.min.anomaly)} to ${sgn(d.max.anomaly)}` });
  bind(ctx, fill, info, (d) => d.i);
  ctx.onEnter(() => {
    fill.attr("d", area(0)).transition().duration(dur(ctx, 700)).delay((d) => d.i * 90).ease(d3.easeCubicOut).attr("d", area(1));
    edge.attr("d", line(0)).transition().duration(dur(ctx, 700)).delay((d) => d.i * 90).ease(d3.easeCubicOut).attr("d", line(1));
  });
};
export default render;
