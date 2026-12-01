import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Row = { body: string; millionKm: number; diameterKm: number };

const KM_PER_PX = 250_000; // the scale: one screen pixel is 250,000 km, at any screen width

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[];
  const Wd = Math.max(300, ctx.width), VH = 440, top = 70, total = top + (d3.max(d, (r) => r.millionKm)! * 1e6) / KM_PER_PX + 160;
  const nf = d3.format(","), y = (r: Row) => top + (r.millionKm * 1e6) / KM_PER_PX;
  const wrap = d3.select(ctx.el).append("div").style("position", "relative").style("height", `${VH}px`).style("overflow-y", "auto").style("overscroll-behavior", "contain")
    .style("border-radius", "14px").style("background", "var(--hl)").style("border", "1px solid var(--line)").attr("tabindex", "0").attr("aria-label", "Scroll down to travel from the Sun to Pluto at true scale");
  const read = wrap.append("div").style("position", "sticky").style("top", "0").style("z-index", "2").style("padding", "10px 14px").style("display", "flex").style("justify-content", "space-between").style("gap", "10px")
    .style("background", "color-mix(in oklab, var(--surface) 88%, transparent)").style("backdrop-filter", "blur(6px)").style("border-bottom", "1px solid var(--line)").style("font", "500 13px var(--f-body)").style("color", "var(--fg-2)");
  const readL = read.append("span"), readR = read.append("span").style("font-family", "var(--f-mono)").style("color", "var(--fg)");
  const svg = wrap.append("svg").attr("width", Wd - 2).attr("height", total).style("display", "block").style("margin-top", "-38px");
  const lx = Math.round(Wd * 0.3);
  // the road: a dashed line, a tick every 100 million km and a label every 500 million
  svg.append("line").attr("x1", lx).attr("x2", lx).attr("y1", top).attr("y2", total - 60).style("stroke", "var(--line)").attr("stroke-dasharray", "2 6");
  const ticks = d3.range(100, d3.max(d, (r) => r.millionKm)! + 1, 100);
  svg.selectAll("line.t").data(ticks).join("line").attr("x1", 8).attr("x2", (v) => (v % 500 ? 16 : 26)).attr("y1", (v) => top + (v * 1e6) / KM_PER_PX).attr("y2", (v) => top + (v * 1e6) / KM_PER_PX).style("stroke", "var(--muted)");
  svg.selectAll("text.t").data(ticks.filter((v) => v % 500 === 0)).join("text").attr("x", 30).attr("y", (v) => top + (v * 1e6) / KM_PER_PX + 4).style("font", "10px var(--f-mono)").style("fill", "var(--muted)").text((v) => `${nf(v)} million km`);
  // the bodies, at their true distances; drawn at least 2 px wide so they can be found
  const B = svg.selectAll("g.b").data(d).join("g").attr("class", "b").attr("transform", (r) => `translate(${lx},${y(r)})`);
  B.append("rect").attr("x", -20).attr("y", -18).attr("width", Wd - lx).attr("height", 36).style("fill", "transparent");
  B.filter((r) => r.body === "Sun").append("circle").attr("r", 16).style("fill", ctx.ink(1)).style("opacity", 0.15);
  B.append("circle").attr("r", (r) => Math.max(1.2, r.diameterKm / KM_PER_PX / 2)).style("fill", (r) => (r.body === "Sun" ? ctx.ink(1) : r.body === "Earth" ? ctx.ink(0) : "var(--fg)"));
  B.append("circle").attr("r", 9).style("fill", "none").style("stroke", (r) => (r.body === "Earth" ? ctx.ink(0) : "var(--muted)")).attr("stroke-dasharray", "2 3");
  B.append("text").attr("x", 18).attr("y", -2).style("font", "700 13px var(--f-body)").style("fill", "var(--fg)").text((r) => r.body);
  B.append("text").attr("x", 18).attr("y", 13).style("font", "11px var(--f-body)").style("fill", "var(--muted)")
    .text((r) => (r.body === "Sun" ? `${(r.diameterKm / KM_PER_PX).toFixed(1)} px wide at this scale` : `${nf(r.millionKm)} million km · ${(r.diameterKm / KM_PER_PX).toFixed(3)} px wide`));
  svg.append("text").attr("x", lx).attr("y", total - 30).attr("text-anchor", "middle").style("font", "12px var(--f-body)").style("fill", "var(--muted)").text("You have reached Pluto's average distance.");
  const hint = svg.append("text").attr("x", lx + 18).attr("y", top + 60).style("font", "600 12px var(--f-body)").style("fill", ctx.ink(0)).text("Scroll down ↓ (every pixel is 250,000 km)");

  // the reading follows the middle of the window
  let passed = 0;
  const update = () => { const n = wrap.node()!, mid = n.scrollTop + VH / 2, km = Math.max(0, (mid - top) * KM_PER_PX);
    readL.text(km < 1e6 ? "At the Sun" : `${nf(Math.round(km / 1e6))} million km from the Sun`);
    const last = d.filter((r) => y(r) <= mid).length; readR.text(last >= d.length ? "past Pluto" : `next: ${d[Math.max(1, last)].body}`);
    if (last !== passed) { if (last > passed) ctx.sound.pop(last); passed = last; } };
  let raf = 0; const onScroll = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(update); };
  wrap.on("scroll", onScroll); update();
  const fly = (i: number) => wrap.node()!.scrollTo({ top: Math.max(0, y(d[i]) - VH / 2), behavior: ctx.reduced ? "auto" : "smooth" });
  const info = (r: Row) => ({ label: r.body, value: r.body === "Sun" ? `${nf(r.diameterKm)} km wide` : `${nf(r.millionKm)} million km from the Sun`, note: `${nf(r.diameterKm)} km wide: ${(r.diameterKm / KM_PER_PX).toFixed(3)} px at this scale` });
  bind(ctx, B, info, (r) => d.indexOf(r));
  ctx.button("Next planet ↓", () => { const mid = wrap.node()!.scrollTop + VH / 2 + 2; const nx = d.findIndex((r) => y(r) > mid); fly(nx < 0 ? d.length - 1 : nx); ctx.sound.whoosh(); });
  ctx.button("Back to the Sun ↑", () => { fly(0); ctx.sound.whoosh(); });
  ctx.play(d.length, (i) => { fly(i); ctx.detail(info(d[i])); }, d.map((r) => r.body));
  ctx.onEnter(() => { hint.attr("transform", "translate(0,0)").transition().duration(dur(ctx, 500)).attr("transform", "translate(0,10)").transition().duration(dur(ctx, 500)).attr("transform", "translate(0,0)")
    .transition().duration(dur(ctx, 500)).attr("transform", "translate(0,10)").transition().duration(dur(ctx, 500)).attr("transform", "translate(0,0)"); });
  return () => { cancelAnimationFrame(raf); wrap.on("scroll", null); };
};
export default render;
