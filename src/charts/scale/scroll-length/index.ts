import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num } from "../../../lib/kit";

type Row = { body: string; millionKm: number; diameterKm: number };

// lengths we can turn into km, so distance and size share one true scale
const KM: Record<string, number> = { km: 1, "thousand km": 1e3, "million km": 1e6, "billion km": 1e9, AU: 149597870.7, au: 149597870.7, m: 1e-3, miles: 1.609344, mi: 1.609344 };
const LEN = 23600; // about how many pixels the whole road runs (the example: one pixel = 250,000 km)
// a round step: 1, 2, 2.5 or 5 × 10ⁿ, at least v
const nice = (v: number) => { const e = 10 ** Math.floor(Math.log10(v)); return [1, 2, 2.5, 5, 10].map((m) => m * e).find((s) => s >= v * 0.99)!; };

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[];
  const fd = num(ctx, "millionKm"), fs = num(ctx, "diameterKm"), kd = KM[fd.unit], ks = KM[fs.unit], same = kd != null && ks != null;
  const maxV = d3.max(d, (r) => r.millionKm)! || 1;
  // the scale, from the data: one pixel = a round number of km (when both fields are lengths) or of the distance's own unit
  const perPx = same ? nice((maxV * kd) / LEN) / kd : nice(maxV / LEN); // in the distance field's unit
  const pxText = same ? `${d3.format(",")(perPx * kd)} km` : fd(perPx);
  const maxS = d3.max(d, (r) => r.diameterKm) || 1, sizePx = (r: Row) => (same ? (r.diameterKm * ks) / (perPx * kd) : (r.diameterKm / maxS) * 11);
  const first = d[0], last = d[d.length - 1], the = (n: string) => (n === "Sun" ? "the Sun" : n);
  const Wd = Math.max(300, ctx.width), VH = 440, top = 70, total = top + maxV / perPx + 160;
  const y = (r: Row) => top + r.millionKm / perPx;
  const wrap = d3.select(ctx.el).append("div").style("position", "relative").style("height", `${VH}px`).style("overflow-y", "auto").style("overscroll-behavior", "contain")
    .style("border-radius", "14px").style("background", "var(--hl)").style("border", "1px solid var(--line)").attr("tabindex", "0").attr("aria-label", `Scroll down to travel from ${the(first.body)} to ${last.body} at true scale`);
  const read = wrap.append("div").style("position", "sticky").style("top", "0").style("z-index", "2").style("padding", "10px 14px").style("display", "flex").style("justify-content", "space-between").style("align-items", "center").style("flex-wrap", "wrap").style("gap", "6px 10px")
    .style("background", "color-mix(in oklab, var(--surface) 88%, transparent)").style("backdrop-filter", "blur(6px)").style("border-bottom", "1px solid var(--line)").style("font", "500 13px var(--f-body)").style("color", "var(--fg-2)");
  const readL = read.append("span"), readR = read.append("span").style("font-family", "var(--f-mono)").style("color", "var(--fg)");
  const svg = wrap.append("svg").attr("width", Wd - 2).attr("height", total).style("display", "block").style("margin-top", "-38px");
  const lx = Math.round(Wd * 0.3);
  // the road: a dashed line, a tick every 100 million km and a label every 500 million
  svg.append("line").attr("x1", lx).attr("x2", lx).attr("y1", top).attr("y2", total - 60).style("stroke", "var(--line)").attr("stroke-dasharray", "2 6");
  // a tick about every 400 px, a label every fifth tick
  const tstep = d3.tickStep(0, maxV, Math.max(1, Math.round(LEN / 400))), ticks = d3.range(tstep, maxV + tstep / 2, tstep), major = (i: number) => (i + 1) % 5 === 0;
  svg.selectAll("line.t").data(ticks).join("line").attr("x1", 8).attr("x2", (_v, i) => (major(i) ? 26 : 16)).attr("y1", (v) => top + v / perPx).attr("y2", (v) => top + v / perPx).style("stroke", "var(--muted)");
  svg.selectAll("text.t").data(ticks.filter((_v, i) => major(i))).join("text").attr("x", 30).attr("y", (v) => top + v / perPx + 4).style("font", "10px var(--f-mono)").style("fill", "var(--muted)").text((v) => fd(v));
  // the bodies, at their true distances; drawn at least 2 px wide so they can be found
  const B = svg.selectAll("g.b").data(d).join("g").attr("class", "b").attr("transform", (r) => `translate(${lx},${y(r)})`);
  B.append("rect").attr("x", -20).attr("y", -18).attr("width", Wd - lx).attr("height", 36).style("fill", "transparent");
  B.filter((r) => r.body === "Sun").append("circle").attr("r", 16).style("fill", ctx.ink(1)).style("opacity", 0.15);
  B.append("circle").attr("r", (r) => Math.max(1.2, sizePx(r) / 2)).style("fill", (r) => (r.body === "Sun" ? ctx.ink(1) : r.body === "Earth" ? ctx.ink(0) : "var(--fg)"));
  B.append("circle").attr("r", 9).style("fill", "none").style("stroke", (r) => (r.body === "Earth" ? ctx.ink(0) : "var(--muted)")).attr("stroke-dasharray", "2 3");
  B.append("text").attr("x", 18).attr("y", -2).style("font", "700 13px var(--f-body)").style("fill", "var(--fg)").text((r) => r.body);
  B.append("text").attr("x", 18).attr("y", 13).style("font", "11px var(--f-body)").style("fill", "var(--muted)")
    .text((r) => (!same ? (r === first ? fs(r.diameterKm) : `${fd(r.millionKm)} · ${fs(r.diameterKm)}`) : r === first && !r.millionKm ? `${sizePx(r).toFixed(1)} px wide at this scale` : `${fd(r.millionKm)} · ${sizePx(r).toFixed(3)} px wide`));
  svg.append("text").attr("x", lx).attr("y", total - 30).attr("text-anchor", "middle").style("font", "12px var(--f-body)").style("fill", "var(--muted)").text(`You have reached ${last.body}.`);
  const hint = svg.append("text").attr("x", lx + 18).attr("y", top + 60).style("font", "600 12px var(--f-body)").style("fill", ctx.ink(0));
  // phones: the hint in two lines so it fits beside the road
  if (Wd < 520) { hint.append("tspan").attr("x", lx + 18).text("Scroll down ↓"); hint.append("tspan").attr("x", lx + 18).attr("dy", 16).text(`every pixel is ${pxText}`); }
  else hint.text(`Scroll down ↓ (every pixel is ${pxText})`);

  // the reading follows the middle of the window
  let passed = 0;
  // labels scrolled out of the window are hidden, so none sits cut off at its edge (and phones draw less)
  const texts = svg.selectAll<SVGTextElement, unknown>("text");
  const update = () => { const n = wrap.node()!, mid = n.scrollTop + VH / 2, v = Math.max(0, (mid - top) * perPx);
    const wr = n.getBoundingClientRect(); texts.style("visibility", function () { const r = this.getBoundingClientRect(); return r.top >= wr.top - 1 && r.bottom <= wr.bottom + 1 ? null : "hidden"; });
    readL.text(v < perPx * 4 ? `At ${the(first.body)}` : `${fd(+d3.format(".3~r")(v))} from ${the(first.body)}`);
    const k = d.filter((r) => y(r) <= mid).length; readR.text(k >= d.length ? `past ${last.body}` : `next: ${d[Math.max(1, k)].body}`);
    if (k !== passed) { if (k > passed) ctx.sound.pop(k); passed = k; } };
  let raf = 0; const onScroll = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(update); };
  wrap.on("scroll", onScroll); update();
  const fly = (i: number) => wrap.node()!.scrollTo({ top: Math.max(0, y(d[i]) - VH / 2), behavior: ctx.reduced ? "auto" : "smooth" });
  const info = (r: Row) => ({ label: r.body, value: r === first ? `${fs(r.diameterKm)} wide` : `${fd(r.millionKm)} from ${the(first.body)}`, note: same ? `${fs(r.diameterKm)} wide: ${sizePx(r).toFixed(3)} px at this scale` : `${fs(r.diameterKm)} wide` });
  bind(ctx, B, info, (r) => d.indexOf(r));
  // the controls live in the drawing, in the sticky reading bar, so the chart is self-contained
  const nav = read.append("span").style("display", "flex").style("gap", "6px").style("flex", "0 0 auto");
  const chip = (label: string, aria: string, go: () => void) => nav.append("button").attr("type", "button").attr("class", "cr-chip").attr("aria-label", aria)
    .style("padding", "2px 9px").style("font-size", "12px").text(label).on("click", () => { go(); ctx.sound.whoosh(); });
  chip("↑", `Back to ${the(first.body)}`, () => fly(0));
  chip(Wd < 520 ? "Next ↓" : "Next planet ↓", "Next planet", () => { const mid = wrap.node()!.scrollTop + VH / 2 + 2; const nx = d.findIndex((r) => y(r) > mid); fly(nx < 0 ? d.length - 1 : nx); });
  ctx.onEnter(() => { hint.attr("transform", "translate(0,0)").transition().duration(dur(ctx, 500)).attr("transform", "translate(0,10)").transition().duration(dur(ctx, 500)).attr("transform", "translate(0,0)")
    .transition().duration(dur(ctx, 500)).attr("transform", "translate(0,10)").transition().duration(dur(ctx, 500)).attr("transform", "translate(0,0)"); });
  return () => { cancelAnimationFrame(raf); wrap.on("scroll", null); };
};
export default render;
