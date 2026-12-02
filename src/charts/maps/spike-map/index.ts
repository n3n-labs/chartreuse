import * as d3 from "d3";
import { feature, mesh } from "topojson-client";
import us from "us-atlas/states-albers-10m.json";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, dur, num, fillRow } from "../../../lib/kit";

type City = { city: string; st: string; p2025: number; p2020: number; lat: number; lon: number };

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
  // phones (docs/mobile.md): the map full width with the three tallest named, a one-line key, then the ten biggest cities as a list
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, k = W / 975, MH = 610 * k, NL = 10, LT = MH + 74, RH = narrow ? fillRow(ctx, W, NL, LT + 46, 32, 56) : 0;
  const g = ctx.svg(W, narrow ? LT + 40 + NL * RH + 6 : MH + 74).append("g").attr("transform", "translate(0,40)"); // headroom for the tallest spikes
  // us-atlas's Albers files are pre-projected with geoAlbersUsa scale 1300; scale both to the card
  const proj = d3.geoAlbersUsa().scale(1300 * k).translate([487.5 * k, 305 * k]);
  const path = d3.geoPath(d3.geoTransform({ point(x, y) { this.stream.point(x * k, y * k); } }));
  g.append("path").attr("d", path(feature(us as any, (us as any).objects.nation) as any)!).style("fill", "var(--hl)");
  g.append("path").attr("d", path(mesh(us as any, (us as any).objects.states, (a: any, b: any) => a !== b) as any)!).style("fill", "none").style("stroke", "var(--line)").attr("stroke-width", 0.6);
  const cities = (ctx.data as City[]).map((c) => { const p = proj([c.lon, c.lat]); return p ? { ...c, x: p[0], y: p[1], grew: c.p2025 >= c.p2020 } : null; }).filter(Boolean) as (City & { x: number; y: number; grew: boolean })[];
  cities.sort((a, b) => a.y - b.y); // north first, so southern spikes sit in front
  const h = d3.scaleLinear().domain([0, d3.max(cities, (c) => c.p2025)!]).range([0, narrow ? 90 : 150]), w = narrow ? 2.4 : 3.2;
  const spike = (c: { x: number; y: number; p2025: number }, s = 1) => `M${c.x - w},${c.y}L${c.x},${c.y - h(c.p2025) * s}L${c.x + w},${c.y}`;
  const sp = g.append("g").selectAll("path").data(cities).join("path").attr("d", (c) => spike(c))
    .style("fill", (c) => (c.grew ? ctx.ink(0) : ctx.ink(3))).style("fill-opacity", 0.4).style("stroke", (c) => (c.grew ? ctx.ink(0) : ctx.ink(3))).attr("stroke-width", 0.8).attr("stroke-linejoin", "round");
  const f = num(ctx, "p2025");
  const pct = (c: City) => ((c.p2025 / c.p2020 - 1) * 100);
  const info = (c: City) => ({ label: `${c.city}, ${c.st}`, value: f(c.p2025), note: `${pct(c) >= 0 ? "+" : ""}${pct(c).toFixed(1)}% from ${f.short(c.p2020)}` });
  bind(ctx, sp, info, (c) => (c.grew ? 4 : 1));
  sp.on("pointerenter.lift", function () { d3.select(this).style("fill-opacity", 0.9).raise(); }).on("pointerleave.lift", function () { d3.select(this).style("fill-opacity", 0.4); });
  // the five tallest, named at their tips
  const top = cities.slice().sort((a, b) => b.p2025 - a.p2025).slice(0, narrow ? 2 : 5);
  g.append("g").style("pointer-events", "none").selectAll("text").data(top).join("text").attr("class", "lab").attr("x", (c) => c.x).attr("y", (c) => c.y - h(c.p2025) - 5).attr("text-anchor", "middle")
    .style("font-size", narrow ? "11px" : "10.5px").style("font-weight", 600).style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", 3).text((c) => c.city);
  const n = cities.filter((c) => c.grew).length;
  const key = g.append("g").attr("transform", `translate(8,${MH + 22})`).selectAll("g").data([[narrow ? `grew (${n})` : `grew since 2020 (${n} cities)`, 0], [`shrank (${cities.length - n})`, 3]] as [string, number][]).join("g").attr("transform", (_d, i) => `translate(${i * (narrow ? 130 : 190)},0)`);
  key.append("path").attr("d", `M0,2L${w},-12L${w * 2},2`).style("fill", (d) => ctx.ink(d[1])).style("fill-opacity", 0.5).style("stroke", (d) => ctx.ink(d[1]));
  key.append("text").attr("class", "lab").attr("x", 14).attr("y", 1).style("font-size", "11px").text((d) => d[0]);
  const rank = cities.slice().sort((a, b) => b.p2025 - a.p2025).slice(0, 20);
  if (narrow) phoneList(ctx, g, rank.slice(0, NL), { y: LT, W, RH, head: "The ten biggest", name: (c) => `${c.city}, ${c.st}`, v: (c) => c.p2025, text: (c) => f.short(c.p2025), fill: (c) => ctx.ink(c.grew ? 0 : 3), info });
  ctx.play(rank.length, (i) => { sp.style("opacity", (c) => (c === rank[i] ? 1 : 0.18)); ctx.detail(info(rank[i])); }, rank.map((c) => c.city));
  ctx.onEnter(() => {
    // spikes rise west to east, like a sunrise in reverse
    sp.attr("d", (c) => spike(c, 0)).transition().delay((c) => (c.x / W) * dur(ctx, 1200)).duration(dur(ctx, 600)).ease(d3.easeCubicOut).attr("d", (c) => spike(c));
    ctx.sound.whoosh();
  });
};
export default render;
