import * as d3 from "d3";
import { feature, mesh } from "topojson-client";
import us from "us-atlas/states-albers-10m.json";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Row = { fips: string; state: string; p2020: number; p2024: number; pct: number };

// Growth in one ink, loss in another, each in shades mixed with the surface.
const tint = (ctx: Ctx, v: number) => v < 0 ? `color-mix(in oklab, ${ctx.ink(3)} ${Math.round(35 + Math.min(1, -v / 2) * 55)}%, var(--surface))`
  : `color-mix(in oklab, ${ctx.ink(0)} ${Math.round(12 + Math.min(1, v / 8) * 83)}%, var(--surface))`;

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[], by = new Map(d.map((r) => [r.fips, r]));
  const W = 600, k = W / 975, MH = 610 * k, g = ctx.svg(W, MH + 92);
  const states = (feature(us as any, (us as any).objects.states) as any).features.filter((f: any) => by.has(f.id));
  const path = d3.geoPath(d3.geoTransform({ point(x, y) { this.stream.point(x * k, y * k); } }));
  const shapes = g.append("g").selectAll("path").data(states).join("path").attr("d", path as any).style("fill", (f: any) => tint(ctx, by.get(f.id)!.pct));
  g.append("path").attr("d", path(mesh(us as any, (us as any).objects.states, (a: any, b: any) => a !== b) as any)!).style("fill", "none").style("stroke", "var(--surface)").attr("stroke-width", 0.8).style("pointer-events", "none");
  const info = (r: Row) => ({ label: r.state, value: `${r.pct > 0 ? "+" : ""}${r.pct.toFixed(1)}% since 2020`, note: `${ctx.fmt(r.p2020)} → ${ctx.fmt(r.p2024)} people` });
  const rank = d.slice().sort((a, b) => b.pct - a.pct);
  bind(ctx, shapes, (f: any) => info(by.get(f.id)!), (f: any) => Math.min(5, rank.indexOf(by.get(f.id)!) >> 3));
  // name the two fastest and the slowest, on the map
  const named = [rank[0], rank[1], rank[rank.length - 1]];
  const lab = g.append("g").style("pointer-events", "none").selectAll("text").data(named).join("text").attr("class", "lab").attr("text-anchor", "middle")
    .attr("transform", (r) => { const [x, y] = path.centroid(states.find((f: any) => f.id === r.fips)); return `translate(${x + (r.state === "Florida" ? 14 : 0)},${y})`; })
    .style("font-size", "11px").style("font-weight", 600).style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", 3)
    .text((r) => `${r.state} ${r.pct > 0 ? "+" : ""}${r.pct.toFixed(1)}%`);
  // a strip below: every state as a dot on one % axis, linked to the map
  const y0 = MH + 40, x = d3.scaleLinear().domain([-2, 9]).range([40, W - 24]);
  g.append("line").attr("x1", x(0)).attr("x2", x(0)).attr("y1", y0 - 20).attr("y2", y0 + 16).style("stroke", "var(--muted)").attr("stroke-dasharray", "2 3");
  [-2, 0, 2, 4, 6, 8].forEach((t) => g.append("text").attr("class", "v").attr("x", x(t)).attr("y", y0 + 32).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text(`${t > 0 ? "+" : ""}${t}%`));
  const sim = d.map((r) => ({ r, x: x(r.pct), y: y0 }));
  const fs = d3.forceSimulation(sim as any).force("x", d3.forceX((n: any) => x(n.r.pct)).strength(1)).force("y", d3.forceY(y0).strength(0.08)).force("c", d3.forceCollide(4.6)).stop();
  for (let i = 0; i < 160; i++) fs.tick();
  const dots = g.append("g").selectAll("circle").data(sim).join("circle").attr("cx", (n) => n.x).attr("cy", (n) => n.y).attr("r", 4).style("fill", (n) => tint(ctx, n.r.pct)).style("stroke", "var(--fg-2)").attr("stroke-width", 0.5);
  bind(ctx, dots, (n) => info(n.r), (n) => Math.min(5, rank.indexOf(n.r) >> 3));
  const pair = (fips: string | null) => { shapes.style("opacity", (f: any) => (!fips || f.id === fips ? 1 : 0.35)); dots.attr("r", (n) => (n.r.fips === fips ? 7 : 4)); };
  shapes.on("pointerenter.link", (_e, f: any) => pair(f.id)).on("pointerleave.link", () => pair(null));
  dots.on("pointerenter.link", (_e, n) => pair(n.r.fips)).on("pointerleave.link", () => pair(null));
  g.append("text").attr("x", 40).attr("y", y0 - 22).style("font-size", "10.5px").text("each dot is a state");
  ctx.play(rank.length, (i) => { pair(rank[i].fips); ctx.detail(info(rank[i])); }, rank.map((r) => r.state));
  ctx.onEnter(() => {
    shapes.style("fill", "var(--hl)").transition().delay((f: any) => (9 - by.get(f.id)!.pct) * dur(ctx, 90)).duration(dur(ctx, 450)).style("fill", (f: any) => tint(ctx, by.get(f.id)!.pct));
    dots.attr("cx", x(0)).transition().duration(dur(ctx, 1100)).ease(d3.easeCubicOut).attr("cx", (n) => n.x);
    lab.style("opacity", 0).transition().delay(dur(ctx, 1100)).duration(dur(ctx, 400)).style("opacity", 1);
    ctx.sound.whoosh();
  });
};
export default render;
