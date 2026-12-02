import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Row = { city: string; min: number; minDate: string; max: number; maxDate: string; mean: number };
const day = d3.utcFormat("%e %b");

const render: ChartRender = (ctx) => {
  const d = (ctx.data as Row[]).slice().sort((a, b) => b.max - b.min - (a.max - a.min));
  const RH = 30, top = 40, L = 96, R = 18, W = ctx.width < 520 ? 340 : 600, // phones (docs/mobile.md): a 340-wide drawing
    H = top + d.length * RH + 26, g = ctx.svg(W, H);
  const x = d3.scaleLinear().domain([-62, 50]).range([L, W - R]);
  // a cold-to-hot gradient in two inks, shared by every bar (userSpaceOnUse keeps colour tied to temperature)
  const id = `rb-${Math.random().toString(36).slice(2, 8)}`;
  const grad = g.append("defs").append("linearGradient").attr("id", id).attr("gradientUnits", "userSpaceOnUse").attr("x1", x(-30)).attr("x2", x(40)).attr("y1", 0).attr("y2", 0);
  grad.append("stop").attr("offset", "0%").style("stop-color", ctx.ink(0));
  grad.append("stop").attr("offset", "100%").style("stop-color", ctx.ink(1));
  [-50, -25, 0, 25, 50].forEach((t) => {
    g.append("line").attr("x1", x(t)).attr("x2", x(t)).attr("y1", top - 10).attr("y2", H - 22).style("stroke", t ? "var(--grid)" : "var(--muted)").attr("stroke-dasharray", t ? "2 4" : "none");
    g.append("text").attr("class", "v").attr("x", x(t)).attr("y", H - 8).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text(`${t > 0 ? "+" : ""}${t}°C`);
  });
  const row = g.selectAll("g.r").data(d).join("g").attr("class", "r").attr("transform", (_r, i) => `translate(0,${top + i * RH})`);
  row.append("rect").attr("x", 0).attr("width", W).attr("y", 0).attr("height", RH).style("fill", "transparent");
  row.append("text").attr("class", "lab").attr("x", L - 10).attr("y", RH / 2 + 4).attr("text-anchor", "end").style("font-size", "12px").text((r) => r.city);
  const bar = row.append("rect").attr("y", RH / 2 - 5).attr("height", 10).attr("rx", 5).attr("x", (r) => x(r.min)).attr("width", (r) => x(r.max) - x(r.min)).style("fill", `url(#${id})`);
  // the year's mean, a ringed dot on the bar
  const mean = row.append("circle").attr("cx", (r) => x(r.mean)).attr("cy", RH / 2).attr("r", 6).style("fill", "var(--surface)").style("stroke", "var(--fg)").attr("stroke-width", 2.5);
  const lo = row.append("text").attr("class", "v").attr("x", (r) => x(r.min) - 6).attr("y", RH / 2 + 4).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text((r) => `${Math.round(r.min)}°`);
  const hi = row.append("text").attr("class", "v").attr("x", (r) => x(r.max) + 6).attr("y", RH / 2 + 4).style("font-size", "10px").style("fill", "var(--muted)").text((r) => `${Math.round(r.max)}°`);
  const span = (r: Row) => r.max - r.min;
  const info = (r: Row) => ({ label: r.city, value: `${r.min}°C to ${r.max}°C`, note: `coldest ${day(new Date(r.minDate))}, hottest ${day(new Date(r.maxDate))}; mean ${r.mean}°C; a ${Math.round(span(r))}° swing` });
  bind(ctx, row, info, (r) => d.indexOf(r));
  row.on("pointerenter.f", function () { row.style("opacity", 0.35); d3.select(this).style("opacity", 1); }).on("pointerleave.f", () => row.style("opacity", 1));
  // key
  const k = g.append("g").attr("transform", `translate(${W < 600 ? 8 : L},14)`); // phones: the key starts at the left edge
  k.append("circle").attr("cx", 6).attr("cy", -4).attr("r", 5).style("fill", "var(--surface)").style("stroke", "var(--fg)").attr("stroke-width", 2);
  k.append("text").attr("class", "lab").attr("x", 16).style("font-size", "11px").text("year's mean");
  k.append("rect").attr("x", 110).attr("y", -9).attr("width", 40).attr("height", 10).attr("rx", 5).style("fill", `url(#${id})`);
  k.append("text").attr("class", "lab").attr("x", 156).style("font-size", "11px").text("coldest night to hottest day");
  ctx.play(d.length, (i) => { row.style("opacity", (_r, j) => (j === i ? 1 : 0.3)); ctx.detail(info(d[i])); }, d.map((r) => r.city));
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
