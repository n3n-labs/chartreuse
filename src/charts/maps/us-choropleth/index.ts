import * as d3 from "d3";
import { feature, mesh } from "topojson-client";
import us from "us-atlas/states-albers-10m.json";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, dur, num, domainFor, fillRow } from "../../../lib/kit";

type Row = { fips: string; state: string; p2020: number; p2024: number; pct: number };

// Growth in one ink, loss in another, each in shades mixed with the surface; full strength at the data's own extremes.
const tint = (ctx: Ctx, v: number, lo: number, hi: number) => v < 0 ? `color-mix(in oklab, ${ctx.ink(3)} ${Math.round(35 + Math.min(1, v / (lo || -1)) * 55)}%, var(--surface))`
  : `color-mix(in oklab, ${ctx.ink(0)} ${Math.round(12 + Math.min(1, v / (hi || 1)) * 83)}%, var(--surface))`;

// phones (docs/mobile.md): a ranked list under the drawing, each name above its bar and the value at the bar's end (a helper kept in this file)
const phoneList = <T,>(ctx: Ctx, g: d3.Selection<any, any, any, any>, rows: T[], o: { y: number; W: number; RH: number; head?: string; name: (r: T) => string; v: (r: T) => number; text: (r: T) => string; fill: (r: T) => string; info: (r: T) => { label: string; value: string; note?: string } }) => {
  const m = d3.max(rows, (r) => Math.abs(o.v(r))) || 1, bw = (r: T) => Math.max(2, (Math.abs(o.v(r)) / m) * (o.W - 74)), L = g.append("g");
  if (o.head) L.append("text").attr("class", "lab").attr("x", 2).attr("y", o.y - 10).style("font-weight", 700).text(o.head);
  const row = L.selectAll("g").data(rows).join("g").attr("transform", (_r, i) => `translate(0,${o.y + i * o.RH})`);
  row.append("rect").attr("width", o.W).attr("height", o.RH).style("fill", "transparent");
  row.append("text").attr("class", "lab").attr("x", 2).attr("y", o.RH * 0.42).style("font-size", "12px").text(o.name);
  row.append("rect").attr("x", 2).attr("y", o.RH * 0.5).attr("height", o.RH * 0.36).attr("rx", 3).attr("width", bw).style("fill", o.fill);
  const inside = (r: T) => bw(r) > o.W - 150; // a long bar carries its value inside its end
  row.append("text").attr("class", "v").attr("x", (r) => (inside(r) ? bw(r) - 4 : bw(r) + 8)).attr("y", o.RH * 0.68 + 4).attr("text-anchor", (r) => (inside(r) ? "end" : "start")).style("fill", (r) => (inside(r) ? "var(--fg)" : null)).style("font-size", "12px").text(o.text);
  bind(ctx, row, o.info, (_r, ) => 0);
  return row;
};
const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[], by = new Map(d.map((r) => [r.fips, r]));
  const fp = num(ctx, "pct"), fn = num(ctx, "p2024"), sgn = (v: number) => `${v > 0 ? "+" : ""}${fp.short(v)}`;
  const [mn, mx] = d3.extent(d, (r) => r.pct) as [number, number], lo = Math.min(0, mn), hi = Math.max(0, mx);
  // phones (docs/mobile.md): the map full width, then the fastest and slowest states as a list (tap a state on the map to read it)
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, k = W / 975, MH = 610 * k, NL = 8, LT = MH + 34, RH = narrow ? fillRow(ctx, W, NL, LT + 6, 36, 64) : 0;
  const g = ctx.svg(W, narrow ? LT + NL * RH + 6 : MH + 92);
  const states = (feature(us as any, (us as any).objects.states) as any).features.filter((f: any) => by.has(f.id));
  const path = d3.geoPath(d3.geoTransform({ point(x, y) { this.stream.point(x * k, y * k); } }));
  const shapes = g.append("g").selectAll("path").data(states).join("path").attr("d", path as any).style("fill", (f: any) => tint(ctx, by.get(f.id)!.pct, lo, hi));
  g.append("path").attr("d", path(mesh(us as any, (us as any).objects.states, (a: any, b: any) => a !== b) as any)!).style("fill", "none").style("stroke", "var(--surface)").attr("stroke-width", 0.8).style("pointer-events", "none");
  const info = (r: Row) => ({ label: r.state, value: sgn(r.pct), note: `${fn.short(r.p2020)} → ${fn(r.p2024)}` });
  const rank = d.slice().sort((a, b) => b.pct - a.pct);
  bind(ctx, shapes, (f: any) => info(by.get(f.id)!), (f: any) => Math.min(5, rank.indexOf(by.get(f.id)!) >> 3));
  // name the two fastest and the slowest, on the map
  const named = [rank[0], rank[1], rank[rank.length - 1]];
  const lab = g.append("g").style("pointer-events", "none").selectAll("text").data(narrow ? [] : named).join("text").attr("class", "lab").attr("text-anchor", "middle")
    .attr("transform", (r) => { const [x, y] = path.centroid(states.find((f: any) => f.id === r.fips)); return `translate(${x + (r.state === "Florida" ? 14 : 0)},${y})`; })
    .style("font-size", "11px").style("font-weight", 600).style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", 3)
    .text((r) => `${r.state} ${sgn(r.pct)}`);
  // a strip below: every state as a dot on one axis of the data's own range, linked to the map
  const y0 = MH + 40, x = d3.scaleLinear().domain(domainFor(ctx, d.map((r) => r.pct), "pct")).range([40, W - 24]);
  if (!narrow) g.append("line").attr("x1", x(0)).attr("x2", x(0)).attr("y1", y0 - 20).attr("y2", y0 + 16).style("stroke", "var(--muted)").attr("stroke-dasharray", "2 3");
  if (!narrow) x.ticks(6).forEach((t) => g.append("text").attr("class", "v").attr("x", x(t)).attr("y", y0 + 32).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text(sgn(t)));
  const sim = d.map((r) => ({ r, x: x(r.pct), y: y0 }));
  const fs = d3.forceSimulation(sim as any).force("x", d3.forceX((n: any) => x(n.r.pct)).strength(1)).force("y", d3.forceY(y0).strength(0.08)).force("c", d3.forceCollide(4.6)).stop();
  for (let i = 0; i < 160; i++) fs.tick();
  const dots = g.append("g").selectAll("circle").data(narrow ? [] : sim).join("circle").attr("cx", (n) => n.x).attr("cy", (n) => n.y).attr("r", 4).style("fill", (n) => tint(ctx, n.r.pct, lo, hi)).style("stroke", "var(--fg-2)").attr("stroke-width", 0.5);
  bind(ctx, dots, (n) => info(n.r), (n) => Math.min(5, rank.indexOf(n.r) >> 3));
  const pair = (fips: string | null) => { shapes.style("opacity", (f: any) => (!fips || f.id === fips ? 1 : 0.35)); dots.attr("r", (n) => (n.r.fips === fips ? 7 : 4)); };
  shapes.on("pointerenter.link", (_e, f: any) => pair(f.id)).on("pointerleave.link", () => pair(null));
  dots.on("pointerenter.link", (_e, n) => pair(n.r.fips)).on("pointerleave.link", () => pair(null));
  if (narrow) { const rows = [...rank.slice(0, NL / 2), ...rank.slice(-NL / 2)];
    phoneList(ctx, g, rows, { y: LT, W, RH, head: "Fastest and slowest growth", name: (r) => r.state, v: (r) => r.pct, text: (r) => sgn(r.pct), fill: (r) => tint(ctx, r.pct, lo, hi), info }); }
  else g.append("text").attr("x", 40).attr("y", y0 - 22).style("font-size", "10.5px").text("each dot is a state");
  ctx.play(rank.length, (i) => { pair(rank[i].fips); ctx.detail(info(rank[i])); }, rank.map((r) => r.state));
  ctx.onEnter(() => {
    shapes.style("fill", "var(--hl)").transition().delay((f: any) => ((mx - by.get(f.id)!.pct) / (mx - mn || 1)) * dur(ctx, 990)).duration(dur(ctx, 450)).style("fill", (f: any) => tint(ctx, by.get(f.id)!.pct, lo, hi));
    dots.attr("cx", x(0)).transition().duration(dur(ctx, 1100)).ease(d3.easeCubicOut).attr("cx", (n) => n.x);
    lab.style("opacity", 0).transition().delay(dur(ctx, 1100)).duration(dur(ctx, 400)).style("opacity", 1);
    ctx.sound.whoosh();
  });
};
export default render;
