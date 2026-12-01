import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Row = { year: number; ppm: number[] };
const MONTHS = "JFMAMJJASOND".split("");

const render: ChartRender = (ctx) => {
  const D = ctx.data as Row[], N = D.length;
  const W = 600, H = 600, xa = 70, xb = 520;
  const lo = d3.min(D, (d) => d3.min(d.ppm))!, hi = d3.max(D, (d) => d3.max(d.ppm))!;
  const y = d3.scaleLinear().domain([lo - 8, hi + 8]).range([H - 46, 34]);
  const mx = (m: number) => xa + (m / 11) * (xb - xa);
  const mean = (d: Row) => d3.mean(d.ppm)!;
  const AMP = 3; // the yearly wiggle is drawn three times taller than the ppm scale, so the ridges read
  // each year a ridge: flat lead-in at its mean, the twelve months, flat lead-out
  const pts = (d: Row): [number, number][] => [[36, y(mean(d))], [xa - 22, y(mean(d))], ...d.ppm.map((v, m) => [mx(m), y(mean(d) + (v - mean(d)) * AMP)] as [number, number]), [xb + 22, y(mean(d))], [W - 54, y(mean(d))]];
  const line = d3.line().curve(d3.curveBasis);
  const area = (d: Row) => `${line(pts(d))}L${W - 54},${H}L36,${H}Z`;
  const g = ctx.svg(W, H);

  // ppm scale at right, months at the bottom
  d3.range(Math.ceil(lo / 20) * 20, hi + 1, 20).forEach((v) => g.append("text").attr("class", "v").attr("x", W).attr("y", y(v) + 3).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text(`${v} ppm`));
  MONTHS.forEach((m, i) => g.append("text").attr("class", "v").attr("x", mx(i)).attr("y", H - 18).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text(m));
  g.append("text").attr("class", "lab").attr("x", 0).attr("y", 14).style("font-size", "11px").style("fill", "var(--muted)").text("one line per year at its average, oldest at the bottom; the seasonal wiggle is drawn 3× taller");

  // ridges drawn from the top (newest) down, so each older ridge hides what lies behind it
  const order = D.slice().reverse();
  const ridge = g.append("g").selectAll("g").data(order).join("g");
  ridge.append("path").attr("d", area).style("fill", "var(--surface)");
  const stroke = ridge.append("path").attr("d", (d) => line(pts(d))).style("fill", "none")
    .style("stroke", (d) => (d.year === D[N - 1].year ? ctx.ink(1) : d.year % 10 === 0 ? "var(--fg)" : "var(--fg)")).attr("stroke-width", (d) => (d.year === D[N - 1].year ? 2.2 : d.year % 10 === 0 ? 1.5 : 0.9))
    .style("opacity", (d) => (d.year === D[N - 1].year || d.year % 10 === 0 ? 1 : 0.7));
  const hit = ridge.append("path").attr("d", (d) => line(pts(d))).style("fill", "none").style("stroke", "transparent").attr("stroke-width", 7).style("pointer-events", "stroke");
  // decade labels on the left lead-in
  const tagged = D.filter((d) => d.year % 10 === 0 || d.year === D[0].year || d.year === D[N - 1].year).filter((d) => !(d.year % 10 === 0 && D[N - 1].year - d.year < 4 && d.year !== D[N - 1].year));
  g.append("g").selectAll("text").data(tagged).join("text").attr("class", "v").attr("x", 32).attr("y", (d) => y(mean(d)) + 3).attr("text-anchor", "end").style("font-size", "10px")
    .style("fill", (d) => (d.year === D[N - 1].year ? ctx.ink(1) : "var(--muted)")).style("font-weight", (d) => (d.year === D[N - 1].year ? 700 : 400)).text((d) => d.year);

  const info = (d: Row) => { const a = d3.extent(d.ppm) as [number, number], prev = D[D.indexOf(d) - 1];
    return { label: `${d.year}`, value: `${mean(d).toFixed(1)} ppm on average`, note: `swings ${(a[1] - a[0]).toFixed(1)} ppm over the year${prev ? ` · ${(mean(d) - mean(prev)) >= 0 ? "+" : ""}${(mean(d) - mean(prev)).toFixed(2)} ppm on ${prev.year}` : ""}` }; };
  bind(ctx, hit, info, (d) => Math.floor((D.indexOf(d) / N) * 8));
  hit.on("pointerenter.h", function (_e, d) { stroke.filter((s) => s === d).style("stroke", ctx.ink(0)).attr("stroke-width", 2.4).style("opacity", 1); })
    .on("pointerleave.h", function (_e, d) { stroke.filter((s) => s === d).style("stroke", d.year === D[N - 1].year ? ctx.ink(1) : "var(--fg)").attr("stroke-width", d.year === D[N - 1].year ? 2.2 : d.year % 10 === 0 ? 1.5 : 0.9).style("opacity", d.year === D[N - 1].year || d.year % 10 === 0 ? 1 : 0.7); });
  ctx.play(N, (i) => { const d = D[i]; stroke.style("opacity", (s) => (s === d ? 1 : 0.18)).style("stroke", (s) => (s === d ? ctx.ink(0) : "var(--fg)")); ctx.detail(info(d)); if (d.year % 10 === 0) ctx.sound.tick(); }, D.map((d) => `${d.year}`));

  // the ridges rise one year at a time from 1959
  ctx.onEnter(() => { ridge.style("opacity", 0).attr("transform", "translate(0,14)").transition().delay((d) => D.indexOf(d) * 38).duration(dur(ctx, 420)).ease(d3.easeCubicOut).style("opacity", 1).attr("transform", "translate(0,0)")
    .on("start", (d) => { if (d.year % 10 === 0) ctx.sound.tick(); }); });
};
export default render;
