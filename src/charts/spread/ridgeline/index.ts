import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, dur } from "../../../lib/kit";

type Row = { year: number; month: number; anomaly: number };

const kde = (vals: number[], grid: number[], bw: number) => grid.map((t) => [t, d3.mean(vals, (v) => Math.exp(-0.5 * ((t - v) / bw) ** 2))! / (bw * Math.sqrt(2 * Math.PI))] as [number, number]);

const render: ChartRender = (ctx) => {
  const rows = ctx.data as Row[];
  const decades = d3.groups(rows, (r) => Math.floor(r.year / 10) * 10).sort((a, b) => a[0] - b[0]);
  const grid = d3.range(-0.9, 1.81, 0.02);
  const ds = decades.map(([dec, v], i) => ({ dec, i, n: v.length, mean: d3.mean(v, (r) => r.anomaly)!, max: d3.greatest(v, (r) => r.anomaly)!, min: d3.least(v, (r) => r.anomaly)!, dens: kde(v.map((r) => r.anomaly), grid, 0.06) }));
  const W = 600, L = 58, R = 16, T = 30, step = 22, ridge = 64, H = T + ridge + (ds.length - 1) * step + 34, g = ctx.svg(W, H);
  const x = d3.scaleLinear().domain([-0.9, 1.8]).range([L, W - R]);
  const h = d3.scaleLinear().domain([0, d3.max(ds, (d) => d3.max(d.dens, (p) => p[1]))!]).range([0, ridge]);
  const base = (i: number) => T + ridge + i * step;
  axisX(g, x, H - 22, 6, (v) => (v > 0 ? `+${v}` : `${v}`) + "°C");
  g.append("line").attr("x1", x(0)).attr("x2", x(0)).attr("y1", T - 10).attr("y2", H - 30).style("stroke", "var(--fg)").attr("stroke-dasharray", "2 4").style("opacity", 0.5);
  g.append("text").attr("class", "lab").attr("x", x(0) + 5).attr("y", T - 14).style("font-size", "11px").text("1951–1980 average");
  // warmest month before 1980, to show that every 2020s month sits beyond it
  const pre = d3.greatest(rows.filter((r) => r.year < 1980), (r) => r.anomaly)!;
  g.append("line").attr("x1", x(pre.anomaly)).attr("x2", x(pre.anomaly)).attr("y1", T + 6).attr("y2", H - 30).style("stroke", ctx.ink(3)).attr("stroke-width", 1.2).attr("stroke-dasharray", "4 3");
  g.append("text").attr("class", "lab").attr("x", x(pre.anomaly) + 5).attr("y", T + 4).style("font-size", "11px").style("fill", ctx.ink(3)).text(`warmest month before 1980: +${pre.anomaly}°C`);
  const area = (k: number) => (d: (typeof ds)[number]) => d3.area<[number, number]>().curve(d3.curveBasis).x((p) => x(p[0])).y0(base(d.i)).y1((p) => base(d.i) - h(p[1]) * k)(d.dens)!;
  const line = (k: number) => (d: (typeof ds)[number]) => d3.line<[number, number]>().curve(d3.curveBasis).x((p) => x(p[0])).y((p) => base(d.i) - h(p[1]) * k)(d.dens)!;
  const col = d3.scaleLinear<number>().domain([0, ds.length - 1]).range([0.18, 0.95]);
  const G = g.selectAll("g.r").data(ds).join("g").attr("class", "r");
  const fill = G.append("path").attr("d", area(1)).style("fill", (d) => (d.dec >= 2020 ? ctx.ink(3) : ctx.ink(0))).style("fill-opacity", (d) => col(d.i)).style("stroke", "var(--surface)").attr("stroke-width", 1.5);
  const edge = G.append("path").attr("d", line(1)).style("fill", "none").style("stroke", "var(--surface)").attr("stroke-width", 1.2).style("pointer-events", "none");
  G.append("text").attr("class", "v").attr("x", L - 8).attr("y", (d) => base(d.i) - 3).attr("text-anchor", "end").style("font-size", "10px").text((d) => `${d.dec}s`);
  const info = (d: (typeof ds)[number]) => ({ label: `The ${d.dec}s`, value: `average ${d.mean >= 0 ? "+" : ""}${d.mean.toFixed(2)}°C`, note: `${d.n} months, from ${d.min.anomaly >= 0 ? "+" : ""}${d.min.anomaly} to +${d.max.anomaly}°C` });
  bind(ctx, fill, info, (d) => d.i);
  ctx.play(ds.length, (i) => { G.style("opacity", (_d, j) => (j <= i ? 1 : 0.12)); ctx.detail(info(ds[i])); ctx.sound.play([ds[i].mean]); }, ds.map((d) => `${d.dec}s`));
  ctx.onEnter(() => {
    fill.attr("d", area(0)).transition().duration(dur(ctx, 700)).delay((d) => d.i * 90).ease(d3.easeCubicOut).attr("d", area(1));
    edge.attr("d", line(0)).transition().duration(dur(ctx, 700)).delay((d) => d.i * 90).ease(d3.easeCubicOut).attr("d", line(1));
  });
};
export default render;
