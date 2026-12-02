import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, dur } from "../../../lib/kit";

type Row = { country: string; continent: string; share: number };
type Data = { year: number; rows: Row[] };

const CONT = ["Asia", "Europe", "Africa", "North America", "South America", "Oceania"];

const render: ChartRender = (ctx) => {
  const { rows } = ctx.data as Data;
  // five numbers per continent; whiskers reach the furthest point within 1.5 box-lengths, the rest are outliers
  const groups = CONT.map((c, ci) => {
    const v = rows.filter((r) => r.continent === c).sort((a, b) => a.share - b.share), s = v.map((r) => r.share);
    const q1 = d3.quantile(s, 0.25)!, q2 = d3.quantile(s, 0.5)!, q3 = d3.quantile(s, 0.75)!, k = 1.5 * (q3 - q1);
    const inn = v.filter((r) => r.share >= q1 - k && r.share <= q3 + k);
    return { c, ci, n: v.length, q1, q2, q3, lo: inn[0].share, hi: inn[inn.length - 1].share, out: v.filter((r) => !inn.includes(r)) };
  }).sort((a, b) => b.q2 - a.q2);
  const W = ctx.width < 520 ? 340 : 600, // phones (docs/mobile.md): a 340-wide drawing
    row = 50, T = 30, L = 120, R = 22, H = T + groups.length * row + 30, g = ctx.svg(W, H);
  const x = d3.scaleLinear().domain([0, 100]).range([L, W - R]);
  axisX(g, x, H - 22, 5, (v) => `${v}%`);
  g.append("g").selectAll("line").data([0, 25, 50, 75, 100]).join("line").attr("x1", (v) => x(v)).attr("x2", (v) => x(v)).attr("y1", T - 10).attr("y2", H - 32).style("stroke", "var(--grid)");
  g.append("text").attr("class", "lab").attr("x", x(50)).attr("y", 12).attr("text-anchor", "middle").style("font-size", "11px").text("half the people online");
  const G = g.selectAll("g.b").data(groups).join("g").attr("class", "b").attr("transform", (_d, i) => `translate(0,${T + i * row + row / 2})`);
  G.append("text").attr("class", "lab").attr("x", 0).attr("y", 4).style("font-weight", 600).text((d) => d.c);
  G.append("text").attr("class", "v").attr("x", 0).attr("y", 18).style("font-size", "10px").style("fill", "var(--muted)").text((d) => `${d.n} countries`);
  const whisk = G.append("line").attr("x1", (d) => x(d.lo)).attr("x2", (d) => x(d.hi)).style("stroke", (d) => ctx.ink(d.ci)).attr("stroke-width", 1.5);
  G.selectAll("line.cap").data((d) => [d.lo, d.hi].map((v) => ({ v, d }))).join("line").attr("class", "cap").attr("x1", (e) => x(e.v)).attr("x2", (e) => x(e.v)).attr("y1", -6).attr("y2", 6).style("stroke", (e) => ctx.ink(e.d.ci)).attr("stroke-width", 1.5);
  const box = G.append("rect").attr("x", (d) => x(d.q1)).attr("width", (d) => x(d.q3) - x(d.q1)).attr("y", -13).attr("height", 26).attr("rx", 5)
    .style("fill", (d) => ctx.ink(d.ci)).style("fill-opacity", 0.22).style("stroke", (d) => ctx.ink(d.ci)).attr("stroke-width", 1.5);
  const medl = G.append("line").attr("x1", (d) => x(d.q2)).attr("x2", (d) => x(d.q2)).attr("y1", -13).attr("y2", 13).style("stroke", (d) => ctx.ink(d.ci)).attr("stroke-width", 3.5).attr("stroke-linecap", "round");
  G.append("text").attr("class", "v").attr("x", (d) => x(d.q2)).attr("y", -17).attr("text-anchor", "middle").style("font-size", "10px").text((d) => `${Math.round(d.q2)}%`);
  const out = G.selectAll("circle").data((d) => d.out.map((r) => ({ r, d }))).join("circle").attr("cx", (e) => x(e.r.share)).attr("r", 3.5)
    .style("fill", "var(--surface)").style("stroke", (e) => ctx.ink(e.d.ci)).attr("stroke-width", 1.5);
  bind(ctx, out, (e) => ({ label: e.r.country, value: `${e.r.share}% online`, note: `an outlier in ${e.d.c}` }), (e) => e.d.ci);
  const info = (d: (typeof groups)[number]) => ({ label: d.c, value: `median ${d.q2.toFixed(0)}% online`, note: `middle half ${d.q1.toFixed(0)}–${d.q3.toFixed(0)}%, whiskers ${d.lo}–${d.hi}%` });
  bind(ctx, box, info, (d) => d.ci);
  ctx.play(groups.length, (i) => { G.style("opacity", (_d, j) => (j === i ? 1 : 0.25)); ctx.detail(info(groups[i])); }, groups.map((d) => d.c));
  ctx.onEnter(() => {
    const t = (i: number) => d3.transition().duration(dur(ctx, 800)).delay(i * 110).ease(d3.easeCubicOut);
    box.attr("x", (d) => x(d.q2)).attr("width", 0).each(function (d, i) { d3.select(this).transition(t(i) as any).attr("x", x(d.q1)).attr("width", x(d.q3) - x(d.q1)); });
    whisk.attr("x1", (d) => x(d.q2)).attr("x2", (d) => x(d.q2)).each(function (d, i) { d3.select(this).transition(t(i) as any).attr("x1", x(d.lo)).attr("x2", x(d.hi)); });
    medl.style("opacity", 0).transition().delay((_d, i) => i * 110).duration(dur(ctx, 300)).style("opacity", 1);
    out.style("opacity", 0).transition().delay(dur(ctx, 1200)).duration(dur(ctx, 400)).style("opacity", 1);
  });
};
export default render;
