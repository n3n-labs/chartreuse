import * as d3 from "d3";
import { feature } from "topojson-client";
import world from "world-atlas/countries-110m.json";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, dur, num, domainFor, hint , edge } from "../../../lib/kit";

type C = { id: string; name: string; before: number; after: number };
// k: 0..1 along the legend's range
const shade = (ctx: Ctx, k: number) => `color-mix(in oklab, ${ctx.ink(2)} ${Math.round(8 + Math.max(0, Math.min(1, k)) * 92)}%, var(--surface))`;

const render: ChartRender = (ctx) => {
  const D = ctx.data as { before: number; after: number; world: { before: number; after: number }; countries: C[] };
  const by = new Map(D.countries.map((c) => [c.id, c]));
  // the colour range comes from the data (0–100 when the values are shares); the word after values ("online") from hints
  const f = num(ctx, "before"), fw = num(ctx, "world"), word = hint<string>(ctx, "word"), sfx = word ? ` ${word}` : "";
  const [lo, hi] = domainFor(ctx, D.countries.flatMap((c) => [c.before, c.after]), "before", { whole: true }), K = (v: number) => (v - lo) / (hi - lo || 1);
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide map; small countries are hard to tap, so Play reads every country, biggest change first
  const W = narrow ? 340 : 600, MH = narrow ? 180 : 300, T = 40, H = T + MH + 44, g = ctx.svg(W, H);
  const geo = feature(world as any, (world as any).objects.countries) as any;
  geo.features = geo.features.filter((f: any) => f.id !== "010"); // no Antarctica
  const proj = d3.geoEqualEarth().fitExtent([[4, T], [W - 4, T + MH]], geo), path = d3.geoPath(proj);
  const uid = Math.random().toString(36).slice(2, 7);
  const defs = g.append("defs");
  const clipA = defs.append("clipPath").attr("id", `ba-a-${uid}`).append("rect").attr("x", 0).attr("y", 0).attr("height", H);
  const clipB = defs.append("clipPath").attr("id", `ba-b-${uid}`).append("rect").attr("y", 0).attr("height", H);
  const layer = (key: "before" | "after", clip: string) => g.append("g").attr("clip-path", `url(#${clip})`).selectAll("path").data(geo.features).join("path").attr("d", path as any)
    .style("fill", (f: any) => { const c = by.get(f.id); return c ? shade(ctx, K(c[key])) : ctx.rest; }).style("stroke", edge).attr("stroke-width", 0.5);
  const A = layer("before", `ba-a-${uid}`), B = layer("after", `ba-b-${uid}`);
  const info = (ft: any) => { const c = by.get(ft.id); return c ? { label: c.name, value: `${f.short(c.before)} → ${f(c.after)}${sfx}`, note: `${D.before} → ${D.after}` } : { label: ft.properties.name, value: "no data for both years" }; }; // ft, not f: f is the number format
  bind(ctx, A as any, info, (f: any) => Math.round(K(by.get(f.id)?.before ?? lo) * 6));
  bind(ctx, B as any, info, (f: any) => Math.round(K(by.get(f.id)?.after ?? lo) * 6));
  // year labels
  const yl = g.append("text").attr("class", "big").attr("x", 8).attr("y", 26).style("font-size", "22px").text(`${D.before}`);
  g.append("text").attr("class", "v").attr("x", 70).attr("y", 25).style("font-size", "12px").style("fill", "var(--muted)").text(`world ${fw.short(D.world.before)}`);
  g.append("text").attr("class", "big").attr("x", W - 8).attr("y", 26).attr("text-anchor", "end").style("font-size", "22px").text(`${D.after}`);
  g.append("text").attr("class", "v").attr("x", W - 70).attr("y", 25).attr("text-anchor", "end").style("font-size", "12px").style("fill", "var(--muted)").text(`world ${fw.short(D.world.after)}`);
  // legend
  const lg = g.append("g").attr("transform", `translate(${W / 2 - 120},${H - 18})`);
  d3.range(6).map((i) => lo + (i * (hi - lo)) / 5).forEach((v, i) => { lg.append("rect").attr("x", i * 40).attr("y", -10).attr("width", 40).attr("height", 10).style("fill", shade(ctx, i / 5)); lg.append("text").attr("class", "v").attr("x", i * 40).attr("y", 12).style("font-size", "10px").style("fill", "var(--muted)").text(f.short(v)); });
  lg.append("text").attr("class", "lab").attr("x", -8).attr("y", -1).attr("text-anchor", "end").style("font-size", "11px").text(word ?? f.word);
  // divider
  const div = g.append("g").style("cursor", "ew-resize").style("touch-action", "none");
  div.append("line").attr("y1", T - 6).attr("y2", T + MH).style("stroke", "var(--fg)").attr("stroke-width", 2);
  div.append("rect").attr("x", -16).attr("y", T + MH / 2 - 16).attr("width", 32).attr("height", 32).attr("rx", 16).style("fill", "var(--fg)");
  div.append("path").attr("d", `M-5,${T + MH / 2 - 6} l-6,6 l6,6 M5,${T + MH / 2 - 6} l6,6 l-6,6`).style("fill", "none").style("stroke", "var(--paper)").attr("stroke-width", 2).attr("stroke-linecap", "round");
  let at = W / 2, tenth = 5;
  const set = (px: number, quiet = false) => {
    at = Math.max(0, Math.min(W, px)); clipA.attr("width", at); clipB.attr("x", at).attr("width", W - at); div.attr("transform", `translate(${at},0)`);
    yl.style("opacity", at > 60 ? 1 : 0.3);
    const t = Math.floor((at / W) * 10); if (!quiet && t !== tenth) { at <= 0 || at >= W ? ctx.sound.chime() : ctx.sound.tick(); } tenth = t;
  };
  set(W / 2, true);
  div.call(d3.drag<SVGGElement, unknown>().on("drag", (e) => set(e.x)) as any);
  const go = (to: number) => { const from = at, tw = document.createElement("i"); d3.select(tw).transition().duration(dur(ctx, 700)).ease(d3.easeCubicInOut).tween("s", () => (t: number) => set(from + (to - from) * t)); if (ctx.reduced) set(to); };
  ctx.button(`${D.before}`, () => { go(W); ctx.detail({ label: `${D.before}`, value: `world: ${fw(D.world.before)}${sfx}` }); });
  ctx.button(`${D.after}`, () => { go(0); ctx.detail({ label: `${D.after}`, value: `world: ${fw(D.world.after)}${sfx}` }); });
  if (narrow) { const order = D.countries.slice().sort((a, b) => (b.after - b.before) - (a.after - a.before));
    ctx.play(order.length, (i) => { const c = order[i]; [A, B].forEach((s) => (s as any).style("opacity", (f: any) => (f.id === c.id ? 1 : 0.35)));
      ctx.detail({ label: c.name, value: `${f.short(c.before)} → ${f(c.after)}${sfx}`, note: `${D.before} → ${D.after}` }); }, order.map((c) => c.name)); }
  ctx.onEnter(() => { set(W, true); const tw = document.createElement("i"); d3.select(tw).transition().delay(dur(ctx, 300)).duration(dur(ctx, 1600)).ease(d3.easeCubicInOut).tween("s", () => (t: number) => set(W - (W / 2) * t, true)); });
};
export default render;
