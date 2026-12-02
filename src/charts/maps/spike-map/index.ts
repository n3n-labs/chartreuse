import * as d3 from "d3";
import { feature, mesh } from "topojson-client";
import us from "us-atlas/states-albers-10m.json";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num } from "../../../lib/kit";

type City = { city: string; st: string; p2025: number; p2020: number; lat: number; lon: number };

const render: ChartRender = (ctx) => {
  const W = 600, k = W / 975, MH = 610 * k, g = ctx.svg(W, MH + 74).append("g").attr("transform", "translate(0,40)"); // headroom for the tallest spikes
  // us-atlas's Albers files are pre-projected with geoAlbersUsa scale 1300; scale both to the card
  const proj = d3.geoAlbersUsa().scale(1300 * k).translate([487.5 * k, 305 * k]);
  const path = d3.geoPath(d3.geoTransform({ point(x, y) { this.stream.point(x * k, y * k); } }));
  g.append("path").attr("d", path(feature(us as any, (us as any).objects.nation) as any)!).style("fill", "var(--hl)");
  g.append("path").attr("d", path(mesh(us as any, (us as any).objects.states, (a: any, b: any) => a !== b) as any)!).style("fill", "none").style("stroke", "var(--line)").attr("stroke-width", 0.6);
  const cities = (ctx.data as City[]).map((c) => { const p = proj([c.lon, c.lat]); return p ? { ...c, x: p[0], y: p[1], grew: c.p2025 >= c.p2020 } : null; }).filter(Boolean) as (City & { x: number; y: number; grew: boolean })[];
  cities.sort((a, b) => a.y - b.y); // north first, so southern spikes sit in front
  const h = d3.scaleLinear().domain([0, d3.max(cities, (c) => c.p2025)!]).range([0, 150]), w = 3.2;
  const spike = (c: { x: number; y: number; p2025: number }, s = 1) => `M${c.x - w},${c.y}L${c.x},${c.y - h(c.p2025) * s}L${c.x + w},${c.y}`;
  const sp = g.append("g").selectAll("path").data(cities).join("path").attr("d", (c) => spike(c))
    .style("fill", (c) => (c.grew ? ctx.ink(0) : ctx.ink(3))).style("fill-opacity", 0.4).style("stroke", (c) => (c.grew ? ctx.ink(0) : ctx.ink(3))).attr("stroke-width", 0.8).attr("stroke-linejoin", "round");
  const f = num(ctx, "p2025");
  const pct = (c: City) => ((c.p2025 / c.p2020 - 1) * 100);
  const info = (c: City) => ({ label: `${c.city}, ${c.st}`, value: f(c.p2025), note: `${pct(c) >= 0 ? "+" : ""}${pct(c).toFixed(1)}% from ${f.short(c.p2020)}` });
  bind(ctx, sp, info, (c) => (c.grew ? 4 : 1));
  sp.on("pointerenter.lift", function () { d3.select(this).style("fill-opacity", 0.9).raise(); }).on("pointerleave.lift", function () { d3.select(this).style("fill-opacity", 0.4); });
  // the five tallest, named at their tips
  const top = cities.slice().sort((a, b) => b.p2025 - a.p2025).slice(0, 5);
  g.append("g").style("pointer-events", "none").selectAll("text").data(top).join("text").attr("class", "lab").attr("x", (c) => c.x).attr("y", (c) => c.y - h(c.p2025) - 5).attr("text-anchor", "middle")
    .style("font-size", "10.5px").style("font-weight", 600).style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", 3).text((c) => c.city);
  const n = cities.filter((c) => c.grew).length;
  const key = g.append("g").attr("transform", `translate(8,${MH + 22})`).selectAll("g").data([[`grew since 2020 (${n} cities)`, 0], [`shrank (${cities.length - n})`, 3]] as [string, number][]).join("g").attr("transform", (_d, i) => `translate(${i * 190},0)`);
  key.append("path").attr("d", `M0,2L${w},-12L${w * 2},2`).style("fill", (d) => ctx.ink(d[1])).style("fill-opacity", 0.5).style("stroke", (d) => ctx.ink(d[1]));
  key.append("text").attr("class", "lab").attr("x", 14).attr("y", 1).style("font-size", "11px").text((d) => d[0]);
  const rank = cities.slice().sort((a, b) => b.p2025 - a.p2025).slice(0, 20);
  ctx.play(rank.length, (i) => { sp.style("opacity", (c) => (c === rank[i] ? 1 : 0.18)); ctx.detail(info(rank[i])); }, rank.map((c) => c.city));
  ctx.onEnter(() => {
    // spikes rise west to east, like a sunrise in reverse
    sp.attr("d", (c) => spike(c, 0)).transition().delay((c) => (c.x / W) * dur(ctx, 1200)).duration(dur(ctx, 600)).ease(d3.easeCubicOut).attr("d", (c) => spike(c));
    ctx.sound.whoosh();
  });
};
export default render;
