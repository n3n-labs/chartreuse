import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint, fillRow, clip } from "../../../lib/kit";

type Row = { country: string; ha: number };
type Data = { year: number; rows: Row[] };

const SHORT: Record<string, string> = { "Democratic Republic of Congo": "DR Congo" };

const render: ChartRender = (ctx) => {
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide drawing
  const { rows } = ctx.data as Data;
  const d = rows.slice().sort((a, b) => b.ha - a.ha);
  const f = num(ctx, "ha"), sg = (v: number) => `${v > 0 ? "+" : "−"}${f.short(Math.abs(v))}`;
  const mha = (v: number) => `${v > 0 ? "+" : "−"}${f(Math.abs(v))}`;
  // the side headings ("Forest gained", "Forest lost" for the example) come from meta.hints
  const sides = hint<{ gain: string; loss: string }>(ctx, "sides") ?? { gain: "Gains", loss: "Losses" };
  const W = narrow ? 340 : 600, top = 40, RH = narrow ? fillRow(ctx, W, d.length, top + 38, 28, 60) : 24, H = top + d.length * RH + 28, g = ctx.svg(W, H);
  const hiV = d3.max(d, (r) => r.ha)!, padR = hiV > 0 ? sg(hiV).length * (narrow ? 7 : 6.2) + 8 : 0; // room for the biggest gain's value
  const x = d3.scaleLinear().domain([Math.min(0, d3.min(d, (r) => r.ha)! * 1.02), Math.max(0, hiV)]).range([18, W - 18 - padR]);
  const x0 = x(0);
  // headers either side of zero
  g.append("text").attr("class", "lab").attr("x", x0 + 8).attr("y", 16).style("font-size", "12px").style("font-weight", 700).style("fill", ctx.ink(2)).text(`${sides.gain} →`);
  g.append("text").attr("class", "lab").attr("x", x0 - 8).attr("y", 16).attr("text-anchor", "end").style("font-size", "12px").style("font-weight", 700).style("fill", ctx.ink(1)).text(`← ${sides.loss}`);
  // phones: ticks at least a label apart
  x.ticks(narrow ? 3 : 5).filter((t) => t !== 0).filter((t) => x(t) > 18 + sg(t).length * 3 && x(t) < W - 18 - sg(t).length * 3).filter((t, i, a) => !narrow || i === 0 || Math.abs(x(t) - x(a[i - 1])) > (sg(t).length + 2) * 6.6).forEach((t) => {
    g.append("line").attr("x1", x(t)).attr("x2", x(t)).attr("y1", top - 8).attr("y2", H - 22).style("stroke", "var(--grid)").attr("stroke-dasharray", "2 4");
    g.append("text").attr("class", "v").attr("x", x(t)).attr("y", H - 8).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text(sg(t));
  });
  g.append("line").attr("x1", x0).attr("x2", x0).attr("y1", top - 8).attr("y2", H - 22).style("stroke", "var(--muted)").attr("stroke-width", 1.2);
  // a hairline between gainers and losers
  const split = d.findIndex((r) => r.ha < 0);
  const row = g.selectAll("g.r").data(d).join("g").attr("class", "r").attr("transform", (_r, i) => `translate(0,${top + i * RH + (i >= split ? 10 : 0)})`);
  row.append("rect").attr("x", 0).attr("width", W).attr("y", 0).attr("height", RH).style("fill", "transparent");
  const bar = row.append("rect").attr("y", 4).attr("height", RH - 8).attr("rx", 3)
    .attr("x", (r) => Math.min(x0, x(r.ha))).attr("width", (r) => Math.abs(x(r.ha) - x0)).style("fill", (r) => (r.ha > 0 ? ctx.ink(2) : ctx.ink(1)));
  // names sit on the opposite side of zero; values at the bar's end
  row.append("text").attr("class", "lab").attr("x", (r) => (r.ha > 0 ? x0 - 8 : x0 + 8)).attr("y", RH / 2 + 4).attr("text-anchor", (r) => (r.ha > 0 ? "end" : "start")).style("font-size", "12px").text((r) => clip(SHORT[r.country] ?? r.country, Math.floor(((r.ha > 0 ? x0 : W - x0) - 12) / 6.6))).call((t) => t.filter(function () { return (this as SVGTextElement).textContent!.endsWith("…"); }).append("title").text((r) => r.country));
  const val = row.append("text").attr("class", "v").attr("y", RH / 2 + 4).style("font-size", narrow ? "11px" : "10.5px")
    .attr("x", (r) => (r.ha > 0 ? x(r.ha) + 5 : x(r.ha) - 5)).attr("text-anchor", (r) => (r.ha > 0 ? "start" : "end")).text((r) => sg(r.ha));
  // Brazil's bar is long enough to carry its value inside
  val.filter((r) => x(r.ha) < 60).attr("x", (r) => x(r.ha) + 6).attr("text-anchor", "start").style("fill", "var(--surface)");
  const info = (r: Row) => ({ label: r.country, value: mha(r.ha), note: r.ha > 0 ? `net gain` : `net loss` });
  bind(ctx, row, info, (r) => d.indexOf(r));
  row.on("pointerenter.f", function () { row.style("opacity", 0.35); d3.select(this).style("opacity", 1); }).on("pointerleave.f", () => row.style("opacity", 1));
  ctx.onEnter(() => {
    // bars grow out of the zero line, gains to the right and losses to the left, the biggest first
    const order = d.slice().sort((a, b) => Math.abs(b.ha) - Math.abs(a.ha));
    bar.attr("x", x0).attr("width", 0).transition().duration(dur(ctx, 800)).delay((r) => order.indexOf(r) * 55).ease(d3.easeCubicOut)
      .attr("x", (r) => Math.min(x0, x(r.ha))).attr("width", (r) => Math.abs(x(r.ha) - x0));
    val.style("opacity", 0).transition().duration(300).delay((r) => order.indexOf(r) * 55 + 600).style("opacity", 1);
    ctx.sound.whoosh();
  });
};
export default render;
