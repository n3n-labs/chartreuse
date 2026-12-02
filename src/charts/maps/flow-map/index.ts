import * as d3 from "d3";
import { feature } from "topojson-client";
import land50 from "world-atlas/land-50m.json";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, dur, num, fillRow } from "../../../lib/kit";

type Route = { kind: "domestic" | "international"; rank: number; a: string; b: string; seats: number };
type Data = { airports: Record<string, [number, number]>; routes: Route[] };
const short = (s: string) => s.replace(/[-–](Gimpo|Haneda|Chitose|Capital|Hongqiao|Taoyuan|Incheon|Narita|Kansai|Suvarnabhumi|Heathrow|JFK)$/, "");
const ASIA: [[number, number], [number, number]] = [[99, -8], [146, 44]]; // the crowded corner, drawn again in the inset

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
  // phones (docs/mobile.md): the world map full width (no inset, no names on it), the key as rows, then the busiest routes as a list
  const D = ctx.data as Data, narrow = ctx.width < 520, W = narrow ? 340 : 600, H = narrow ? 190 : 310, NL = 8, LT = H + 92, RH = narrow ? fillRow(ctx, W, NL, LT + 6, 36, 60) : 0;
  const g = ctx.svg(W, narrow ? LT + 14 + NL * RH + 6 : H + 34);
  const land = feature(land50 as any, (land50 as any).objects.land) as any;
  const routes = D.routes.slice().sort((a, b) => b.seats - a.seats), ports = [...new Set(routes.flatMap((r) => [r.a, r.b]))];
  const wid = d3.scaleSqrt().domain([0, d3.max(routes, (r) => r.seats)!]).range([0, 6.5]);
  const fs = num(ctx, "seats");
  const col = (r: Route) => (r.kind === "domestic" ? ctx.ink(0) : ctx.ink(1));
  const info = (r: Route) => ({ label: `${short(r.a)} ↔ ${short(r.b)}`, value: fs(r.seats), note: `${r.kind === "domestic" ? "busiest domestic" : "busiest international"} #${r.rank}` });
  const all: d3.Selection<any, Route, any, any>[] = [];
  // draw one map: land, arcs that bow to their left (short hops bow more, so even 450 km shows), airports, wide invisible hover strokes
  const panel = (layer: d3.Selection<SVGGElement, unknown, any, any>, proj: d3.GeoProjection, w: number, h: number, k: number) => {
    const clip = `fm-${Math.random().toString(36).slice(2, 8)}`;
    layer.append("clipPath").attr("id", clip).append("rect").attr("width", w).attr("height", h).attr("rx", 8);
    const m = layer.append("g").attr("clip-path", `url(#${clip})`);
    m.append("rect").attr("width", w).attr("height", h).style("fill", "var(--surface)");
    m.append("path").attr("d", d3.geoPath(proj)(land)!).style("fill", ctx.rest).style("opacity", 0.55);
    const arc = (r: Route) => { const [x1, y1] = proj(D.airports[r.a])!, [x2, y2] = proj(D.airports[r.b])!, dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, bow = Math.max(8 * k, L * 0.28);
      return `M${x1},${y1}Q${(x1 + x2) / 2 - (dy / L) * bow},${(y1 + y2) / 2 + (dx / L) * bow} ${x2},${y2}`; };
    const lines = m.append("g").selectAll("path").data(routes).join("path").attr("d", arc).style("fill", "none").style("stroke", col).attr("stroke-width", (r) => wid(r.seats) * k).attr("stroke-linecap", "round").style("opacity", 0.85);
    m.append("g").style("pointer-events", "none").selectAll("circle").data(ports).join("circle").attr("transform", (p) => `translate(${proj(D.airports[p])})`).attr("r", 1.6 * k).style("fill", "var(--fg)");
    const hit = m.append("g").selectAll("path").data(routes).join("path").attr("d", arc).style("fill", "none").style("stroke", "transparent").attr("stroke-width", 12);
    bind(ctx, hit, info, (r) => (r.kind === "domestic" ? 4 : 1));
    hit.on("pointerenter.f", (_e, r) => focus(r)).on("pointerleave.f", () => focus(null));
    all.push(lines);
    return m;
  };
  const focus = (r: Route | null) => all.forEach((l) => l.style("opacity", (x) => (!r || x === r ? 0.9 : 0.12)));
  // the world, from New York to Sydney
  const proj = d3.geoEqualEarth().rotate([-40, 0]).fitExtent(narrow ? [[10, 12], [W - 10, H - 10]] : [[24, 22], [W - 64, H - 14]], { type: "MultiPoint", coordinates: Object.values(D.airports) } as any);
  const main = panel(g.append("g"), proj, W, H, 1);
  // the inset: East Asia at about four times the scale, in the empty South Atlantic corner
  if (!narrow) {
  const IW = 214, IH = 168, IX = 6, IY = H - IH - 6;
  const box = (p: d3.GeoProjection) => { const [a, b] = [p(ASIA[0])!, p(ASIA[1])!]; return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])]; };
  const [bx, by, bw, bh] = box(proj);
  main.append("rect").attr("x", bx).attr("y", by).attr("width", bw).attr("height", bh).attr("rx", 3).style("fill", "none").style("stroke", "var(--muted)").attr("stroke-dasharray", "3 3").style("pointer-events", "none");
  const ip = d3.geoMercator().fitExtent([[64, 10], [IW - 10, IH - 24]], { type: "MultiPoint", coordinates: [[ASIA[0][0] + 3, ASIA[0][1] + 6], [ASIA[1][0] - 1, ASIA[1][1] - 1]] } as any);
  const inset = g.append("g").attr("transform", `translate(${IX},${IY})`);
  inset.append("rect").attr("x", -1.5).attr("y", -1.5).attr("width", IW + 3).attr("height", IH + 3).attr("rx", 9).style("fill", "var(--line)");
  panel(inset, ip, IW, IH, 1.25);
  inset.append("text").attr("x", 8).attr("y", IH - 8).style("font-size", "10px").style("pointer-events", "none").text("East Asia, enlarged");
  // names beside a few far-apart routes (main map) and the busiest in the inset
  const tag = (layer: d3.Selection<any, any, any, any>, p: d3.GeoProjection, rows: [string, string, number, number, string][]) => layer.append("g").style("pointer-events", "none").selectAll("text").data(rows.filter((n) => D.airports[n[0]] && Number.isFinite(n[2]))).join("text").attr("class", "lab")
    .attr("transform", (n) => { const [x, y] = p(D.airports[n[0]])!; return `translate(${x + n[2]},${y + n[3]})`; }).attr("text-anchor", (n) => n[4])
    .style("font-size", "10.5px").style("font-weight", 600).style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", 3).text((n) => n[1]);
  tag(g, proj, [["London–Heathrow", "London–New York", D.airports["New York–JFK"] && D.airports["London–Heathrow"] ? (proj(D.airports["New York–JFK"])![0] - proj(D.airports["London–Heathrow"])![0]) / 2 : NaN, 4, "middle"], ["Cairo", "Cairo–Jeddah", -6, -8, "end"], ["Mumbai", "Mumbai–Delhi", -8, 12, "end"], ["Sydney", "Sydney–Melbourne", -6, 22, "end"], ["Jakarta", "Jakarta–Singapore", 8, 12, "start"]]);
  tag(inset, ip, [["Jeju", "Jeju–Seoul, #1", -8, 6, "end"], ["Sapporo–Chitose", "Sapporo–Tokyo", -6, -6, "end"], ["Hong Kong", "Hong Kong–Taipei", -8, 14, "end"]]);
  }
  // key
  const key = g.append("g").attr("transform", `translate(8,${H + 22})`).selectAll("g").data([["ten busiest domestic routes", 0], ["ten busiest international routes", 1]] as [string, number][]).join("g").attr("transform", (_k, i) => (narrow ? `translate(0,${i * 22})` : `translate(${i * 210},0)`));
  key.append("line").attr("x2", 22).attr("y1", -4).attr("y2", -4).style("stroke", (k) => ctx.ink(k[1])).attr("stroke-width", 4).attr("stroke-linecap", "round");
  key.append("text").attr("class", "lab").attr("x", 28).style("font-size", "11px").text((k) => k[0]);
  g.append("text").attr("x", narrow ? 8 : W - 6).attr("y", narrow ? H + 66 : H + 22).attr("text-anchor", narrow ? "start" : "end").style("font-size", narrow ? "12px" : "10px").text(`width = ${fs.word || "value"}`);
  if (narrow) phoneList(ctx, g, routes.slice(0, NL), { y: LT + 14, W, RH, head: "The busiest routes", name: (r) => `${short(r.a)} ↔ ${short(r.b)}`, v: (r) => r.seats, text: (r) => fs.short(r.seats), fill: col, info });
  ctx.play(routes.length, (i) => { focus(routes[i]); ctx.detail(info(routes[i])); }, routes.map((r) => `${short(r.a)}–${short(r.b)}`));
  ctx.onEnter(() => {
    // every route is flown once, busiest first
    all.forEach((lines) => lines.each(function (_r, i) { const p = this as SVGPathElement, L = p.getTotalLength();
      d3.select(p).attr("stroke-dasharray", `${L} ${L}`).attr("stroke-dashoffset", L).transition().delay(i * dur(ctx, 90)).duration(dur(ctx, 700)).ease(d3.easeCubicInOut).attr("stroke-dashoffset", 0).on("end", () => d3.select(p).attr("stroke-dasharray", null)); }));
    ctx.sound.whoosh();
  });
};
export default render;
