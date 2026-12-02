import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Row = { country: string; share: number };

const render: ChartRender = (ctx) => {
  const d = (ctx.data as Row[]).slice().sort((a, b) => b.share - a.share);
  // phones (docs/mobile.md): a 340-wide drawing, the label column as wide as the longest name, rows that fill the height
  // a portrait video gives (ctx.height), and bars two thirds of their row
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, top = 30;
  const L = narrow ? Math.min(140, 16 + 6.6 * d3.max(d, (r) => r.country.length)!) : 118;
  const RH = narrow && ctx.height ? Math.max(16, Math.min(46, ((ctx.height * W) / ctx.width - top - 12) / d.length)) : 24;
  const H = top + d.length * RH + 12, g = ctx.svg(W, H), by = narrow ? RH * 0.17 : 4, bh = narrow ? RH * 0.66 : RH - 10;
  const x = d3.scaleLinear().domain([0, 100]).range([L, W - 52]);
  const isWorld = (r: Row) => r.country === "World";
  // quiet guides at 25, 50, 75, 100 %
  const guide = g.append("g");
  [0, 25, 50, 75, 100].forEach((t) => {
    guide.append("line").attr("x1", x(t)).attr("x2", x(t)).attr("y1", top - 8).attr("y2", H - 10).style("stroke", "var(--grid)").attr("stroke-dasharray", t === 50 ? "none" : "2 4");
    guide.append("text").attr("class", "v").attr("x", x(t)).attr("y", top - 14).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text(`${t}%`);
  });
  const row = g.selectAll("g.r").data(d).join("g").attr("class", "r").attr("transform", (_r, i) => `translate(0,${top + i * RH})`);
  // a soft lane so the eye can follow each row across
  row.append("rect").attr("x", L).attr("width", x(100) - L).attr("y", 2).attr("height", RH - 6).attr("rx", 5).style("fill", "var(--hl)").style("opacity", (_r, i) => (i % 2 ? 0 : 0.6));
  row.append("text").attr("class", "lab").attr("x", L - 10).attr("y", RH / 2 + 3).attr("text-anchor", "end").style("font-size", "12px")
    .style("font-weight", (r) => (isWorld(r) ? 700 : 400)).style("fill", (r) => (isWorld(r) ? "var(--fg)" : null)).text((r) => r.country);
  const bar = row.append("rect").attr("x", L).attr("y", by).attr("height", bh).attr("rx", 4).attr("width", (r) => x(r.share) - L)
    .style("fill", (r) => (isWorld(r) ? ctx.ink(1) : ctx.ink(0)));
  const val = row.append("text").attr("class", "v").attr("x", (r) => x(r.share) + 6).attr("y", RH / 2 + 3).style("font-size", "11px").text((r) => `${r.share.toFixed(0)}%`);
  // the world bar gets a short note so the comparison reads without hovering
  const wi = d.findIndex(isWorld);
  if (wi >= 0) row.filter(isWorld).append("text").attr("class", "lab").attr("x", (r) => x(r.share) + 40).attr("y", RH / 2 + 3).style("font-size", "11px").style("fill", ctx.ink(1)).text("← world average");
  const info = (r: Row) => ({ label: r.country, value: `${r.share.toFixed(1)}% of electricity`, note: isWorld(r) ? "the world as a whole" : `${r.share >= d[wi].share ? "above" : "below"} the world's ${d[wi].share.toFixed(0)}%` });
  bind(ctx, row, info, (r) => d.indexOf(r));
  row.on("pointerenter.f", function () { row.style("opacity", 0.4); d3.select(this).style("opacity", 1); }).on("pointerleave.f", () => row.style("opacity", 1));
  ctx.play(d.length, (i) => { row.style("opacity", (_r, j) => (j === i ? 1 : 0.3)); ctx.detail(info(d[i])); }, d.map((r) => r.country));
  ctx.onEnter(() => {
    bar.attr("width", 0).transition().duration(dur(ctx, 900)).delay((_r, i) => i * 45).ease(d3.easeCubicOut).attr("width", (r) => x(r.share) - L);
    val.style("opacity", 0).attr("x", L + 6).transition().duration(dur(ctx, 900)).delay((_r, i) => i * 45).ease(d3.easeCubicOut).style("opacity", 1).attr("x", (r) => x(r.share) + 6)
      .tween("text", function (r) { const n = d3.interpolateNumber(0, r.share), el = this as SVGTextElement; return (t) => { el.textContent = `${n(t).toFixed(0)}%`; }; });
    ctx.sound.whoosh();
  });
};
export default render;
