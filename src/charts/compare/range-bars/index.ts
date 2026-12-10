import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, domainFor, hint, fillRow, clip } from "../../../lib/kit";

type Row = { city: string; min: number; minDate: string; max: number; maxDate: string; mean: number };
const day = d3.utcFormat("%e %b");

const render: ChartRender = (ctx) => {
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide drawing
  const d = (ctx.data as Row[]).slice().sort((a, b) => b.max - b.min - (a.max - a.min));
  // phones: each city above its bar, so bars get the full width; rows fill the height
  const W = narrow ? 340 : 600, top = 40, L = narrow ? 34 : 96, R = narrow ? 34 : 18, RH = narrow ? fillRow(ctx, W, d.length, top + 30, 40, 80) : 30, H = top + d.length * RH + 26, g = ctx.svg(W, H);
  const by = narrow ? RH - 12 : RH / 2; // the bar's centre in its row
  // the range from the data, with room on the left for the low labels (−62 to 50 °C in the example)
  const f = num(ctx, "max"), lo0 = d3.min(d, (r) => r.min) ?? 0, hi0 = d3.max(d, (r) => r.max) ?? 1, pad = (hi0 - lo0 || 1) * 0.1;
  const x = d3.scaleLinear().domain(domainFor(ctx, [lo0 - pad, hi0 + pad * 0.3], "max", { zero: false })).range([L, W - R]);
  const sh = (v: number) => f.short(Math.abs(hi0 - lo0) >= 20 ? Math.round(v) : v);
  const words = { lo: hint<string>(ctx, "lowWord") ?? "lowest", hi: hint<string>(ctx, "highWord") ?? "highest", range: hint<string>(ctx, "rangeLabel") ?? "lowest to highest" };
  // a cold-to-hot gradient in two inks, shared by every bar (userSpaceOnUse keeps colour tied to temperature)
  const id = `rb-${Math.random().toString(36).slice(2, 8)}`;
  const grad = g.append("defs").append("linearGradient").attr("id", id).attr("gradientUnits", "userSpaceOnUse").attr("x1", x(lo0 + (hi0 - lo0) * 0.25)).attr("x2", x(hi0 - (hi0 - lo0) * 0.12)).attr("y1", 0).attr("y2", 0);
  grad.append("stop").attr("offset", "0%").style("stop-color", ctx.ink(0));
  grad.append("stop").attr("offset", "100%").style("stop-color", ctx.ink(1));
  x.ticks(narrow ? 4 : 5).forEach((t) => {
    g.append("line").attr("x1", x(t)).attr("x2", x(t)).attr("y1", top - 10).attr("y2", H - 22).style("stroke", t ? "var(--grid)" : "var(--muted)").attr("stroke-dasharray", t ? "2 4" : "none");
    g.append("text").attr("class", "v").attr("x", x(t)).attr("y", H - 8).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text(`${t > 0 && lo0 < 0 ? "+" : ""}${f.short(t)}`);
  });
  const row = g.selectAll("g.r").data(d).join("g").attr("class", "r").attr("transform", (_r, i) => `translate(0,${top + i * RH})`);
  row.append("rect").attr("x", 0).attr("width", W).attr("y", 0).attr("height", RH).style("fill", "transparent");
  row.append("text").attr("class", "lab").attr("x", narrow ? 2 : L - 10).attr("y", narrow ? by - 12 : RH / 2 + 4).attr("text-anchor", narrow ? "start" : "end").style("font-size", "12px").text((r) => clip(r.city, Math.floor((narrow ? W - 8 : L - 14) / 6.4))).call((t) => t.filter(function () { return (this as SVGTextElement).textContent!.endsWith("…"); }).append("title").text((r) => r.city));
  const bar = row.append("rect").attr("y", by - 5).attr("height", 10).attr("rx", 5).attr("x", (r) => x(r.min)).attr("width", (r) => x(r.max) - x(r.min)).style("fill", `url(#${id})`);
  // the year's mean, a ringed dot on the bar
  const mean = row.append("circle").attr("cx", (r) => x(r.mean)).attr("cy", by).attr("r", 6).style("fill", "var(--surface)").style("stroke", "var(--fg)").attr("stroke-width", 2.5);
  const lo = row.append("text").attr("class", "v").attr("x", (r) => x(r.min) - 6).attr("y", by + 4).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text((r) => sh(r.min));
  const hi = row.append("text").attr("class", "v").attr("x", (r) => x(r.max) + 6).attr("y", by + 4).style("font-size", "10px").style("fill", "var(--muted)").text((r) => sh(r.max));
  const span = (r: Row) => r.max - r.min;
  const info = (r: Row) => ({ label: r.city, value: `${f.short(r.min)} to ${f(r.max)}`, note: `${words.lo} ${day(new Date(r.minDate))}, ${words.hi} ${day(new Date(r.maxDate))}; mean ${f(r.mean)}; a ${f(span(r))} range` });
  bind(ctx, row, info, (r) => d.indexOf(r));
  row.on("pointerenter.f", function () { row.style("opacity", 0.35); d3.select(this).style("opacity", 1); }).on("pointerleave.f", () => row.style("opacity", 1));
  // key
  const k = g.append("g").attr("transform", `translate(${W < 600 ? 8 : L},14)`); // phones: the key starts at the left edge
  k.append("circle").attr("cx", 6).attr("cy", -4).attr("r", 5).style("fill", "var(--surface)").style("stroke", "var(--fg)").attr("stroke-width", 2);
  k.append("text").attr("class", "lab").attr("x", 16).style("font-size", "11px").text("mean");
  k.append("rect").attr("x", 70).attr("y", -9).attr("width", 40).attr("height", 10).attr("rx", 5).style("fill", `url(#${id})`);
  k.append("text").attr("class", "lab").attr("x", 116).style("font-size", "11px").text(words.range);
  ctx.onEnter(() => {
    // each range stretches out from its mean to both extremes
    const T = dur(ctx, 900);
    bar.attr("x", (r) => x(r.mean)).attr("width", 0).transition().duration(T).delay((_r, i) => i * 60).ease(d3.easeCubicOut).attr("x", (r) => x(r.min)).attr("width", (r) => x(r.max) - x(r.min));
    lo.attr("x", (r) => x(r.mean) - 6).style("opacity", 0).transition().duration(T).delay((_r, i) => i * 60).ease(d3.easeCubicOut).attr("x", (r) => x(r.min) - 6).style("opacity", 1);
    hi.attr("x", (r) => x(r.mean) + 6).style("opacity", 0).transition().duration(T).delay((_r, i) => i * 60).ease(d3.easeCubicOut).attr("x", (r) => x(r.max) + 6).style("opacity", 1);
    mean.attr("r", 0).transition().duration(300).delay((_r, i) => i * 60).attr("r", 6);
    ctx.sound.whoosh();
  });
};
export default render;
