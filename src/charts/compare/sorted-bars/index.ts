import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, domainFor, clip, hint, motionSound, staggerPos } from "../../../lib/kit";

type Row = { country: string; share: number };

const render: ChartRender = (ctx) => {
  const d = (ctx.data as Row[]).slice().sort((a, b) => b.share - a.share);
  // compact (phones, and renders that give ctx.height; docs/mobile.md): each name above its bar so bars get the full width,
  // no value axis (every bar shows its value), rows that fill the height they are given, bars as thick as the row allows
  const narrow = ctx.width < 520, compact = narrow || ctx.height != null, W = narrow ? 340 : 600, NH = 17;
  const top = compact ? 4 : 30;
  // the label column is as wide as the longest name needs (12px text, about 6.4 units a letter), within 56..40% of the width;
  // names longer than that are shortened with "…" and keep their full text as a tooltip
  const need = d3.max(d, (r) => String(r.country).length * 6.4) ?? 0;
  const fill = ctx.height ? (ctx.height * W) / ctx.width - top - 8 : d.length * 34;
  // names sit above their bars only on phones, or when each row has room for a name line and a bar (about 40 units);
  // a tall render with many rows (19 countries at 1080x1350) keeps names in a column beside the bars, so nothing collides
  const stacked = ctx.height == null ? narrow : fill / d.length >= 40;
  const L = stacked ? 2 : Math.round(Math.max(56, Math.min(W * 0.4, need + 14)));
  const room = stacked ? Math.floor((W - 8) / 6.4) : Math.floor((L - 14) / 6.4);
  const RH = compact ? Math.max(stacked ? 26 : 18, Math.min(92, fill / d.length)) : 24;
  const H = top + d.length * RH + (compact ? 4 : 12), g = ctx.svg(W, H);
  const bh = stacked ? Math.min(RH * 0.64, RH - NH - 2) : compact ? Math.min(28, RH * 0.62) : RH - 10;
  const by = stacked ? RH - bh - 2 : compact ? (RH - bh) / 2 : 4, ty = stacked ? by - 5 : RH / 2 + 4, vy = stacked ? by + bh / 2 + 4 : RH / 2 + 4;
  const f = num(ctx, "share"), dom = domainFor(ctx, d.map((r) => r.share), "share", { whole: true });
  const x = d3.scaleLinear().domain(dom).range([L, W - (compact ? 40 : 52)]);
  const ticks = f.format === "percent" && dom[0] === 0 && dom[1] === 100 ? [0, 25, 50, 75, 100] : x.ticks(4);
  // a reference row (the example's "World", named in meta.hints.reference) is drawn in its own ink; users' data has none
  const refName = hint<string>(ctx, "reference"), refNote = hint<string>(ctx, "referenceNote") ?? "average";
  const isWorld = (r: Row) => refName != null && r.country === refName;
  // quiet guides at nice steps of the data (25, 50, 75, 100 % for shares)
  const guide = g.append("g"), mid = ticks[Math.floor(ticks.length / 2)];
  if (!compact) ticks.forEach((t) => {
    guide.append("line").attr("x1", x(t)).attr("x2", x(t)).attr("y1", top - 8).attr("y2", H - 10).style("stroke", "var(--grid)").attr("stroke-dasharray", t === mid && f.format === "percent" ? "none" : "2 4");
    guide.append("text").attr("class", "v").attr("x", x(t)).attr("y", top - 14).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text(f.short(t));
  });
  const row = g.selectAll("g.r").data(d).join("g").attr("class", "r").attr("transform", (_r, i) => `translate(0,${top + i * RH})`);
  // a soft lane so the eye can follow each row across
  row.append("rect").attr("x", L).attr("width", x(dom[1]) - L).attr("y", compact ? by : 2).attr("height", compact ? bh : RH - 6).attr("rx", 5).style("fill", "var(--hl)").style("opacity", (_r, i) => (i % 2 ? 0 : 0.6));
  row.append("text").attr("class", "lab").attr("x", stacked ? L : L - 10).attr("y", ty).attr("text-anchor", stacked ? "start" : "end").style("font-size", "12px")
    .style("font-weight", (r) => (isWorld(r) ? 700 : 400)).style("fill", (r) => (isWorld(r) ? "var(--fg)" : null)).text((r) => clip(String(r.country), room))
    .call((t) => t.filter((r) => String(r.country).length > room).append("title").text((r) => r.country));
  const bar = row.append("rect").attr("x", L).attr("y", by).attr("height", bh).attr("rx", 4).attr("width", (r) => x(r.share) - L)
    .style("fill", (r) => (isWorld(r) ? ctx.ink(1) : ctx.ink(0)));
  const val = row.append("text").attr("class", "v").attr("x", (r) => x(r.share) + 6).attr("y", vy).style("font-size", compact ? "12px" : "11px").text((r) => f.short(r.share));
  // the world bar gets a short note so the comparison reads without hovering
  const wi = d.findIndex(isWorld);
  if (wi >= 0) row.filter(isWorld).append("text").attr("class", "lab").attr("x", (r) => x(r.share) + 48).attr("y", vy).style("font-size", "11px").style("fill", ctx.ink(1)).text(`← ${refNote}`);
  const info = (r: Row) => ({ label: r.country, value: f(r.share), note: wi < 0 ? undefined : isWorld(r) ? `the reference, ${refName}` : `${r.share >= d[wi].share ? "above" : "below"} ${refName}'s ${f.short(d[wi].share)}` });
  bind(ctx, row, info, (r) => d.indexOf(r));
  row.on("pointerenter.f", function () { row.style("opacity", 0.4); d3.select(this).style("opacity", 1); }).on("pointerleave.f", () => row.style("opacity", 1));
  ctx.onEnter(() => {
    bar.attr("width", 0).transition().duration(dur(ctx, 900)).delay((_r, i) => i * 45).ease(d3.easeCubicOut).attr("width", (r) => x(r.share) - L);
    val.style("opacity", 0).attr("x", L + 6).transition().duration(dur(ctx, 900)).delay((_r, i) => i * 45).ease(d3.easeCubicOut).style("opacity", 1).attr("x", (r) => x(r.share) + 6)
      .tween("text", function (r) { const n = d3.interpolateNumber(0, r.share), el = this as SVGTextElement; return (t) => { el.textContent = f.short(n(t)); }; });
    // one paper roll from the first bar to the last: as loud as how many bars are still growing, brightening as they reach out
    motionSound(ctx, { ms: dur(ctx, 900) + 45 * (d.length - 1), pos: staggerPos(d.length, dur(ctx, 900), 45, d3.easeCubicOut), kind: "up" });
  });
};
export default render;
