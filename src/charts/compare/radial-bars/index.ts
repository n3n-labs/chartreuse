import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Row = { country: string; tonnes: number };
type Data = { world: number; year: number; countries: Row[] };

const render: ChartRender = (ctx) => {
  const { world, countries } = ctx.data as Data;
  const d = countries.slice().sort((a, b) => b.tonnes - a.tonnes); // biggest outside
  const W = 600, H = 430, cx = 300, cy = 222, g = ctx.svg(W, H);
  const R0 = 58, R1 = 196, band = (R1 - R0) / d.length, thick = band * 0.74;
  const rOf = (i: number) => R1 - i * band - band / 2; // ring centre radius, i = 0 is outermost
  const MAXA = Math.PI * 1.5; // the largest bar sweeps three-quarters of a turn
  const a = d3.scaleLinear().domain([0, d[0].tonnes]).range([0, MAXA]);
  const top2 = (d[0].tonnes + d[1].tonnes) / world;
  const c = g.append("g").attr("transform", `translate(${cx},${cy})`);
  // guide rings at 1, 2 and 3 million tonnes, as faint spokes
  [1e6, 2e6, 3e6].forEach((t) => {
    const ang = a(t);
    c.append("line").attr("x1", Math.sin(ang) * (R0 - 6)).attr("y1", -Math.cos(ang) * (R0 - 6)).attr("x2", Math.sin(ang) * (R1 + 6)).attr("y2", -Math.cos(ang) * (R1 + 6)).style("stroke", "var(--grid)").attr("stroke-dasharray", "2 4");
    c.append("text").attr("class", "v").attr("x", Math.sin(ang) * (R1 + 16)).attr("y", -Math.cos(ang) * (R1 + 16) + 3).attr("text-anchor", "middle").style("font-size", "9.5px").style("fill", "var(--muted)").text(`${t / 1e6}m t`);
  });
  const arc = d3.arc<{ i: number; e: number }>().innerRadius((q) => rOf(q.i) - thick / 2).outerRadius((q) => rOf(q.i) + thick / 2).startAngle(0).endAngle((q) => q.e).cornerRadius(thick / 2);
  const ring = c.selectAll("g.ring").data(d).join("g").attr("class", "ring");
  // the empty track behind each bar
  ring.append("path").attr("d", (_r, i) => arc({ i, e: MAXA })!).style("fill", "var(--grid)").style("opacity", 0.45);
  const colour = (i: number) => (i < 2 ? ctx.ink(i === 0 ? 2 : 0) : ctx.rest);
  const bar = ring.append("path").attr("d", (r, i) => arc({ i, e: a(r.tonnes) })!).style("fill", (_r, i) => colour(i));
  // names in the open quarter at the top left, each level with its ring
  ring.append("text").attr("class", "lab").attr("x", -8).attr("y", (_r, i) => -rOf(i) + 3.5).attr("text-anchor", "end").style("font-size", "10px")
    .style("font-weight", (_r, i) => (i < 2 ? 700 : 400)).style("fill", (_r, i) => (i < 2 ? "var(--fg)" : null))
    .text((r) => `${r.country.replace("Central African Republic", "C. African Rep.")}  ${(r.tonnes / 1e6).toFixed(2)}m`);
  // centre: the share the top two grow
  c.append("text").attr("class", "big").attr("text-anchor", "middle").attr("y", 6).style("font-size", "30px").text(`${Math.round(top2 * 100)}%`);
  c.append("text").attr("class", "lab").attr("text-anchor", "middle").attr("y", 22).style("font-size", "9.5px").text("Brazil + Vietnam");
  const info = (r: Row) => ({ label: r.country, value: `${d3.format(",")(r.tonnes)} tonnes of green coffee`, note: `${((r.tonnes / world) * 100).toFixed(1)}% of the world's harvest` });
  bind(ctx, ring, info, (r) => d.indexOf(r));
  ring.on("pointerenter.f", function () { ring.style("opacity", 0.3); d3.select(this).style("opacity", 1); }).on("pointerleave.f", () => ring.style("opacity", 1));
  ctx.play(d.length, (i) => { ring.style("opacity", (_r, j) => (j === i ? 1 : 0.25)); ctx.detail(info(d[i])); }, d.map((r) => r.country));
  ctx.detail({ label: "World harvest, 2024", value: `${(world / 1e6).toFixed(1)} million tonnes`, note: `these twelve grow ${Math.round((d3.sum(d, (r) => r.tonnes) / world) * 100)}%` });
  ctx.onEnter(() => {
    // every bar sweeps round from twelve o'clock, outermost first
    bar.transition().duration(dur(ctx, 1200)).delay((_r, i) => i * 70).ease(d3.easeCubicOut)
      .attrTween("d", (r, i) => { const f = d3.interpolateNumber(0.0001, a(r.tonnes)); return (t) => arc({ i, e: f(t) })!; });
    ctx.sound.whoosh();
  });
};
export default render;
