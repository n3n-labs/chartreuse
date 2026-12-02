import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, domainFor } from "../../../lib/kit";

type Row = { country: string; share: number };

const render: ChartRender = (ctx) => {
  const d = (ctx.data as Row[]).slice().sort((a, b) => b.share - a.share);
  // compact (phones, and renders that give ctx.height; docs/mobile.md): each name above its bar so bars get the full width,
  // no value axis (every bar shows its value), rows that fill the height they are given, bars as thick as the row allows
  const narrow = ctx.width < 520, compact = narrow || ctx.height != null, W = narrow ? 340 : 600, NH = 17;
  const top = compact ? 4 : 30, L = compact ? 2 : 118;
  const fill = ctx.height ? (ctx.height * W) / ctx.width - top - 8 : d.length * 34;
  const RH = compact ? Math.max(26, Math.min(92, fill / d.length)) : 24;
  const H = top + d.length * RH + (compact ? 4 : 12), g = ctx.svg(W, H);
  const bh = compact ? Math.min(RH * 0.64, RH - NH - 2) : RH - 10, by = compact ? RH - bh - 2 : 4, ty = compact ? by - 5 : RH / 2 + 3, vy = compact ? by + bh / 2 + 4 : RH / 2 + 3;
  const f = num(ctx, "share"), dom = domainFor(ctx, d.map((r) => r.share), "share", { whole: true });
  const x = d3.scaleLinear().domain(dom).range([L, W - (compact ? 40 : 52)]);
  const ticks = f.format === "percent" && dom[0] === 0 && dom[1] === 100 ? [0, 25, 50, 75, 100] : x.ticks(4);
  const isWorld = (r: Row) => r.country === "World";
  // quiet guides at nice steps of the data (25, 50, 75, 100 % for shares)
  const guide = g.append("g"), mid = ticks[Math.floor(ticks.length / 2)];
  if (!compact) ticks.forEach((t) => {
    guide.append("line").attr("x1", x(t)).attr("x2", x(t)).attr("y1", top - 8).attr("y2", H - 10).style("stroke", "var(--grid)").attr("stroke-dasharray", t === mid && f.format === "percent" ? "none" : "2 4");
    guide.append("text").attr("class", "v").attr("x", x(t)).attr("y", top - 14).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text(f.short(t));
  });
  const row = g.selectAll("g.r").data(d).join("g").attr("class", "r").attr("transform", (_r, i) => `translate(0,${top + i * RH})`);
  // a soft lane so the eye can follow each row across
  row.append("rect").attr("x", L).attr("width", x(dom[1]) - L).attr("y", compact ? by : 2).attr("height", compact ? bh : RH - 6).attr("rx", 5).style("fill", "var(--hl)").style("opacity", (_r, i) => (i % 2 ? 0 : 0.6));
  row.append("text").attr("class", "lab").attr("x", compact ? L : L - 10).attr("y", ty).attr("text-anchor", compact ? "start" : "end").style("font-size", "12px")
    .style("font-weight", (r) => (isWorld(r) ? 700 : 400)).style("fill", (r) => (isWorld(r) ? "var(--fg)" : null)).text((r) => r.country);
  const bar = row.append("rect").attr("x", L).attr("y", by).attr("height", bh).attr("rx", 4).attr("width", (r) => x(r.share) - L)
    .style("fill", (r) => (isWorld(r) ? ctx.ink(1) : ctx.ink(0)));
  const val = row.append("text").attr("class", "v").attr("x", (r) => x(r.share) + 6).attr("y", vy).style("font-size", compact ? "12px" : "11px").text((r) => f.short(r.share));
  // the world bar gets a short note so the comparison reads without hovering
  const wi = d.findIndex(isWorld);
  if (wi >= 0) row.filter(isWorld).append("text").attr("class", "lab").attr("x", (r) => x(r.share) + 40).attr("y", vy).style("font-size", "11px").style("fill", ctx.ink(1)).text("← world average");
  const info = (r: Row) => ({ label: r.country, value: f(r.share), note: wi < 0 ? undefined : isWorld(r) ? "the world as a whole" : `${r.share >= d[wi].share ? "above" : "below"} the world's ${f.short(d[wi].share)}` });
  bind(ctx, row, info, (r) => d.indexOf(r));
  row.on("pointerenter.f", function () { row.style("opacity", 0.4); d3.select(this).style("opacity", 1); }).on("pointerleave.f", () => row.style("opacity", 1));
  ctx.play(d.length, (i) => { row.style("opacity", (_r, j) => (j === i ? 1 : 0.3)); ctx.detail(info(d[i])); }, d.map((r) => r.country));
  ctx.onEnter(() => {
    bar.attr("width", 0).transition().duration(dur(ctx, 900)).delay((_r, i) => i * 45).ease(d3.easeCubicOut).attr("width", (r) => x(r.share) - L);
    val.style("opacity", 0).attr("x", L + 6).transition().duration(dur(ctx, 900)).delay((_r, i) => i * 45).ease(d3.easeCubicOut).style("opacity", 1).attr("x", (r) => x(r.share) + 6)
      .tween("text", function (r) { const n = d3.interpolateNumber(0, r.share), el = this as SVGTextElement; return (t) => { el.textContent = f.short(n(t)); }; });
    ctx.sound.whoosh();
  });
};
export default render;
