import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num as numFmt, domainFor, fillH, fillRow, clip } from "../../../lib/kit";

type Row = { country: string; prizes: number };
type Data = { people: number; rows: Row[] };

const SHORT: Record<string, string> = { "United States": "US", "United Kingdom": "UK", Netherlands: "Neth.", Switzerland: "Switz." };

const render: ChartRender = (ctx) => {
  const { rows } = ctx.data as Data;
  const d = rows.slice().sort((a, b) => b.prizes - a.prizes);
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide drawing, country names on two staggered rows
  const W = narrow ? 340 : 600, H = fillH(ctx, W, narrow ? 350 : 330), L = 40, R = 14, top = 34, base = H - 50, g = ctx.svg(W, H);
  const x = d3.scaleBand<string>().domain(d.map((r) => r.country)).range([L, W - R]).padding(0.3);
  const f = numFmt(ctx, "prizes"), short = (c: string) => SHORT[c] ?? c;
  const y = d3.scaleLinear().domain(domainFor(ctx, d.map((r) => r.prizes), "prizes")).range([base, top]);
  // horizontal guides
  y.ticks(6).forEach((t) => {
    g.append("line").attr("x1", L).attr("x2", W - R).attr("y1", y(t)).attr("y2", y(t)).style("stroke", "var(--grid)").attr("stroke-dasharray", t ? "2 4" : "none");
    g.append("text").attr("class", "v").attr("x", L - 8).attr("y", y(t) + 3).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text(f.short(t));
  });
  // the next three combined, as a faint bracket line, so the title's claim is visible
  const next3 = d3.sum(d.slice(1, 4), (r) => r.prizes);
  if (d.length >= 4) g.append("line").attr("x1", x(d[1].country)!).attr("x2", x(d[3].country)! + x.bandwidth()).attr("y1", y(next3)).attr("y2", y(next3)).style("stroke", ctx.ink(1)).attr("stroke-width", 1.5).attr("stroke-dasharray", "4 3");
  if (d.length >= 4) g.append("text").attr("class", "lab").attr("x", x(d[1].country)!).attr("y", y(next3) - 7).style("font-size", "11px").style("fill", ctx.ink(1)).text(`${d.slice(1, 4).map((r) => clip(short(r.country), 10)).join(" + ")} = ${f.short(next3)}`);
  const col = g.selectAll("g.c").data(d).join("g").attr("class", "c").attr("transform", (r) => `translate(${x(r.country)! + x.bandwidth() / 2},0)`);
  // a wide invisible hit area so thin stems are easy to tap
  col.append("rect").attr("x", -x.step() / 2).attr("width", x.step()).attr("y", top).attr("height", base - top + 40).style("fill", "transparent");
  const stem = col.append("line").attr("y1", base).attr("y2", (r) => y(r.prizes)).style("stroke", (_r, i) => (i ? ctx.rest : ctx.ink(0))).attr("stroke-width", 3).attr("stroke-linecap", "round");
  const dot = col.append("circle").attr("cy", (r) => y(r.prizes)).attr("r", (_r, i) => (i ? 8 : 11)).style("fill", ctx.ink(0)).style("stroke", "var(--surface)").attr("stroke-width", 2);
  const num = col.append("text").attr("class", "v").attr("y", (r, i) => y(r.prizes) - (i ? 14 : 18)).attr("text-anchor", "middle").style("font-size", (_r, i) => (i ? "11px" : "14px")).text((r) => f.short(r.prizes));
  col.append("text").attr("class", "lab").attr("y", (_r, i) => base + 18 + (narrow && i % 2 ? 15 : 0)).attr("text-anchor", "middle").style("font-size", "11px").text((r) => clip(short(r.country), Math.max(4, Math.floor(((narrow ? 2 : 1) * x.step()) / 6.2)))).call((t) => t.filter(function () { return (this as SVGTextElement).textContent!.endsWith("…"); }).append("title").text((r) => r.country));
  const info = (r: Row) => ({ label: r.country, value: f(r.prizes), note: r === d[0] || !d[0].prizes ? undefined : `${(r.prizes / d[0].prizes).toFixed(2)}× ${short(d[0].country)}` });
  bind(ctx, col, info, (r) => d.indexOf(r));
  col.on("pointerenter.f", function () { col.style("opacity", 0.35); d3.select(this).style("opacity", 1); }).on("pointerleave.f", () => col.style("opacity", 1));
  // dots drop from the sky onto their stems; a plink as each lands
  const timers: number[] = [];
  ctx.onEnter(() => {
    const T = dur(ctx, 900), gap = 110;
    stem.attr("y2", base).transition().duration(T * 0.6).delay((_r, i) => i * gap).ease(d3.easeCubicOut).attr("y2", (r) => y(r.prizes));
    dot.attr("cy", -20).transition().duration(T).delay((_r, i) => i * gap).ease(d3.easeBounceOut).attr("cy", (r) => y(r.prizes));
    num.style("opacity", 0).transition().duration(200).delay((_r, i) => i * gap + T).style("opacity", 1);
    d.forEach((r, i) => timers.push(window.setTimeout(() => ctx.sound.plink(d[0].prizes ? r.prizes / d[0].prizes : 0.5), i * gap + T * 0.36)));
  });
  return () => timers.forEach(clearTimeout);
};
export default render;
