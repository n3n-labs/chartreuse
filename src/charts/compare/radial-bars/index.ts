import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, clip, fillH } from "../../../lib/kit";

type Row = { country: string; tonnes: number };
type Data = { world: number; year: number; countries: Row[] };

const render: ChartRender = (ctx) => {
  const { world, year, countries } = ctx.data as Data;
  const f = num(ctx, "tonnes"), fw = num(ctx, "world"),
    // spoke labels stay short (1M, 2M) for big counts, as the example's "1m t" did
    spoke = (v: number) => (f.format !== "percent" && f.format !== "currency" && !/^[°‰′″]/.test(f.unit) && Math.abs(v) >= 1e6 ? d3.format(".2~s")(v).replace("G", "B") : f.short(v)), per100 = (v: number) => (world ? (v / world) * 100 : 0);
  const all = countries.slice().sort((a, b) => b.tonnes - a.tonnes); // biggest outside
  // phones (docs/mobile.md): a 340-wide drawing with the top 7 rings and the rest merged into "Other", so each ring has room for its name
  const narrow = ctx.width < 520, rest = all.slice(7);
  const d = narrow && rest.length > 1 ? [...all.slice(0, 7), { ...rest[0], country: `${rest.length} others`, tonnes: d3.sum(rest, (r) => r.tonnes) }] : all;
  const W = narrow ? 340 : 600, H = narrow ? fillH(ctx, W, 380, 520) : 430, cx = W / 2, cy = narrow ? H / 2 + 6 : 222, g = ctx.svg(W, H);
  const R0 = narrow ? 44 : 58, R1 = narrow ? 150 : 196, band = (R1 - R0) / d.length, thick = band * 0.74;
  const rOf = (i: number) => R1 - i * band - band / 2; // ring centre radius, i = 0 is outermost
  const MAXA = Math.PI * 1.5; // the largest bar sweeps three-quarters of a turn
  const a = d3.scaleLinear().domain([0, d3.max(d, (r) => r.tonnes)!]).range([0, MAXA]);
  const top2 = (d[0].tonnes + d[1].tonnes) / world;
  const c = g.append("g").attr("transform", `translate(${cx},${cy})`);
  // guide spokes at nice steps of the data (1, 2 and 3 million tonnes in the example)
  a.ticks(3).filter((t) => t > 0 && t < d[0].tonnes).forEach((t) => {
    const ang = a(t);
    c.append("line").attr("x1", Math.sin(ang) * (R0 - 6)).attr("y1", -Math.cos(ang) * (R0 - 6)).attr("x2", Math.sin(ang) * (R1 + 6)).attr("y2", -Math.cos(ang) * (R1 + 6)).style("stroke", "var(--grid)").attr("stroke-dasharray", "2 4");
    c.append("text").attr("class", "v").attr("x", Math.sin(ang) * (R1 + 16)).attr("y", -Math.cos(ang) * (R1 + 16) + 3).attr("text-anchor", "middle").style("font-size", narrow ? "11px" : "9.5px").style("fill", "var(--muted)").text(spoke(t));
  });
  const arc = d3.arc<{ i: number; e: number }>().innerRadius((q) => rOf(q.i) - thick / 2).outerRadius((q) => rOf(q.i) + thick / 2).startAngle(0).endAngle((q) => q.e).cornerRadius(thick / 2);
  const ring = c.selectAll("g.ring").data(d).join("g").attr("class", "ring");
  // the empty track behind each bar
  ring.append("path").attr("d", (_r, i) => arc({ i, e: MAXA })!).style("fill", "var(--grid)").style("opacity", 0.45);
  const colour = (i: number) => (i < 2 ? ctx.ink(i === 0 ? 2 : 0) : ctx.rest);
  const bar = ring.append("path").attr("d", (r, i) => arc({ i, e: a(r.tonnes) })!).style("fill", (_r, i) => colour(i));
  // names in the open quarter at the top left, each level with its ring
  ring.append("text").attr("class", "lab").attr("x", -8).attr("y", (_r, i) => -rOf(i) + 3.5).attr("text-anchor", "end").style("font-size", narrow ? "11px" : "10px")
    .style("font-weight", (_r, i) => (i < 2 ? 700 : 400)).style("fill", (_r, i) => (i < 2 ? "var(--fg)" : null))
    .text((r) => `${r.country.replace("Central African Republic", "C. African Rep.")}  ${f.short(r.tonnes)}`);
  // centre: how much of the world total the top two make, out of every 100 (a share computed from the data)
  c.append("text").attr("class", "big").attr("text-anchor", "middle").attr("y", 0).style("font-size", "30px").text(`${Math.round(top2 * 100)}`);
  c.append("text").attr("class", "lab").attr("text-anchor", "middle").attr("y", 14).style("font-size", narrow ? "11px" : "9.5px").text("in every 100");
  c.append("text").attr("class", "lab").attr("text-anchor", "middle").attr("y", narrow ? 29 : 27).style("font-size", narrow ? "11px" : "9.5px").text(clip(`${d[0].country} + ${d[1].country}`, 22));
  const info = (r: Row) => ({ label: r.country, value: f(r.tonnes), note: `${per100(r.tonnes).toFixed(1)} in every 100 of the world total` });
  bind(ctx, ring, info, (r) => d.indexOf(r));
  ring.on("pointerenter.f", function () { ring.style("opacity", 0.3); d3.select(this).style("opacity", 1); }).on("pointerleave.f", () => ring.style("opacity", 1));
  ctx.play(d.length, (i) => { ring.style("opacity", (_r, j) => (j === i ? 1 : 0.25)); ctx.detail(info(d[i])); }, d.map((r) => r.country));
  ctx.detail({ label: `World, ${year}`, value: fw(world), note: `these ${d.length} make ${Math.round(per100(d3.sum(d, (r) => r.tonnes)))} in every 100` });
  ctx.onEnter(() => {
    // every bar sweeps round from twelve o'clock, outermost first
    bar.transition().duration(dur(ctx, 1200)).delay((_r, i) => i * 70).ease(d3.easeCubicOut)
      .attrTween("d", (r, i) => { const f = d3.interpolateNumber(0.0001, a(r.tonnes)); return (t) => arc({ i, e: f(t) })!; });
    ctx.sound.whoosh();
  });
};
export default render;
