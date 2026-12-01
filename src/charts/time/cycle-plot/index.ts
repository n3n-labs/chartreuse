import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, gridY, dur } from "../../../lib/kit";

type Pt = { year: number; extent: number };
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const render: ChartRender = (ctx) => {
  const months = ctx.data as Pt[][];
  const W = 600, H = 390, L = 34, R = 6, T = 30, B = 62, g = ctx.svg(W, H);
  const pw = (W - L - R) / 12, pad = 4;
  const y0 = d3.min(months.flat(), (p) => p.year)!, y1 = d3.max(months.flat(), (p) => p.year)!;
  const y = d3.scaleLinear().domain([2, 17]).range([H - B, T]);
  gridY(g, y, L, W - L - R, 5, (v) => `${v}`);
  g.append("text").attr("x", 2).attr("y", T - 14).style("font-size", "10px").text("million km²");
  // first ten years against the last ten, per month
  const change = months.map((m) => { const a = d3.mean(m.slice(0, 10), (p) => p.extent)!, b = d3.mean(m.slice(-10), (p) => p.extent)!; return { a, b, pct: (b - a) / a }; });
  const worst = change.indexOf(change.reduce((w, c) => (c.pct < w.pct ? c : w)));
  const P = g.selectAll("g.m").data(months.map((m, i) => ({ m, i }))).join("g").attr("class", "m").attr("transform", (q) => `translate(${L + q.i * pw},0)`);
  const x = d3.scaleLinear().domain([y0, y1]).range([pad, pw - pad]);
  P.append("rect").attr("x", 1).attr("width", pw - 2).attr("y", T - 4).attr("height", H - B - T + 8).attr("rx", 4).style("fill", (q) => (q.i === worst ? ctx.ink(1) : "transparent")).style("opacity", 0.08);
  const mean = P.append("line").attr("x1", pad).attr("x2", pw - pad).attr("y1", (q) => y(d3.mean(q.m, (p) => p.extent)!)).attr("y2", (q) => y(d3.mean(q.m, (p) => p.extent)!)).style("stroke", "var(--muted)").attr("stroke-width", 1.5).attr("stroke-dasharray", "2 2");
  const lines = P.append("path").attr("d", (q) => d3.line<Pt>().x((p) => x(p.year)).y((p) => y(p.extent))(q.m)).style("fill", "none").style("stroke", (q) => (q.i === worst ? ctx.ink(1) : ctx.ink(0))).attr("stroke-width", 1.8).attr("stroke-linejoin", "round");
  P.append("text").attr("class", "lab").attr("x", pw / 2).attr("y", H - B + 18).attr("text-anchor", "middle").style("font-size", "11px").style("font-weight", (q) => (q.i === worst ? 800 : 500)).text((q) => MON[q.i]);
  P.append("text").attr("class", "v").attr("x", pw / 2).attr("y", H - B + 34).attr("text-anchor", "middle").style("font-size", "10px").style("fill", (q) => (q.i === worst ? ctx.ink(1) : "var(--muted)")).style("font-weight", (q) => (q.i === worst ? 700 : 400)).text((q) => `${Math.round(change[q.i].pct * 100)}%`);
  g.append("text").attr("x", L).attr("y", H - 6).style("font-size", "10px").text(`Panels run ${y0} to ${y1}. %: last ten years against the first ten. Dashed: the month's average.`);
  // every year is a dot you can hover, hidden until hovered or played
  const dots = P.selectAll("circle").data((q) => q.m.map((p) => ({ ...p, i: q.i }))).join("circle").attr("cx", (p) => x(p.year)).attr("cy", (p) => y(p.extent)).attr("r", 2.2).style("fill", (p) => (p.i === worst ? ctx.ink(1) : ctx.ink(0))).style("opacity", 0.0);
  const hit = P.selectAll("rect.hit").data((q) => q.m.map((p) => ({ ...p, i: q.i }))).join("rect").attr("class", "hit").attr("x", (p) => x(p.year) - (pw - 2 * pad) / q2(months) / 2).attr("width", (pw - 2 * pad) / q2(months)).attr("y", T).attr("height", H - B - T).style("fill", "transparent");
  bind(ctx, hit, (p) => ({ label: `${MON[p.i]} ${p.year}`, value: `${p.extent} million km²`, note: `${MON[p.i]} average: ${d3.mean(months[p.i], (q) => q.extent)!.toFixed(2)}` }), (p) => p.i);
  hit.on("pointerenter.d", (_e, p) => dots.style("opacity", (q) => (q.year === p.year ? 1 : 0)).attr("r", (q) => (q.year === p.year ? 4 : 2.2))).on("pointerleave.d", () => dots.style("opacity", 0));
  ctx.play(y1 - y0 + 1, (k) => { const yr = y0 + k; dots.style("opacity", (q) => (q.year === yr ? 1 : 0)).attr("r", (q) => (q.year === yr ? 4 : 2.2));
    const sep = months[8].find((p) => p.year === yr), mar = months[2].find((p) => p.year === yr);
    ctx.detail({ label: `${yr}`, value: `September ${sep ? sep.extent : "–"} million km²`, note: `March ${mar ? mar.extent : "–"}` }); }, d3.range(y0, y1 + 1).map(String));
  ctx.onEnter(() => {
    lines.each(function (_q, i) { const p = this as SVGPathElement, n = p.getTotalLength();
      d3.select(p).attr("stroke-dasharray", `${n} ${n}`).attr("stroke-dashoffset", n).transition().delay(i * dur(ctx, 90)).duration(dur(ctx, 700)).ease(d3.easeCubicOut).attr("stroke-dashoffset", 0).on("end", () => d3.select(p).attr("stroke-dasharray", null)); });
    mean.style("opacity", 0).transition().delay(dur(ctx, 1600)).duration(dur(ctx, 400)).style("opacity", 1);
  });
};
// how many years a panel holds (for the hover strips)
const q2 = (months: Pt[][]) => d3.max(months, (m) => m.length)!;
export default render;
