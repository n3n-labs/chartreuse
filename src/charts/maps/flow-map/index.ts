import * as d3 from "d3";
import { feature } from "topojson-client";
import land50 from "world-atlas/land-50m.json";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, dur, num, fillRow, hint } from "../../../lib/kit";

type Route = { kind: string; rank: number; a: string; b: string; seats: number };
type Data = { airports: Record<string, [number, number]>; routes: Route[] };
// a name tag: at a place, its text, an offset and anchor; `mid` puts it halfway to another place
type Tag = { at: string; text: string; dx?: number; dy?: number; anchor?: string; mid?: string };
type Inset = { box: [[number, number], [number, number]]; label?: string; labels?: Tag[] };
const inkOf = (ctx: Ctx, i: number) => (i < 6 ? ctx.ink(i) : ctx.rest); // six inks, then the resting colour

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
  const D = ctx.data as Data, narrow = ctx.width < 520, W = narrow ? 340 : 600, H = narrow ? 190 : 310, NL = 8;
  // kinds of route come from the data: the hinted order first (the example's colours), new ones after; past six they share the resting colour
  const known = hint<string[]>(ctx, "groups") ?? [], seen = [...new Set(D.routes.map((r) => String(r.kind)))];
  const kinds = [...known.filter((k) => seen.includes(k)), ...seen.filter((k) => !known.includes(k))], ki = (r: Route) => kinds.indexOf(String(r.kind));
  const names = hint<Record<string, string>>(ctx, "names") ?? {}, notes = hint<Record<string, string>>(ctx, "notes") ?? {};
  const keys = (kinds.length > 6 ? [...kinds.slice(0, 6), "other"] : kinds).map((k, i) => [names[k] ?? k, i] as [string, number]);
  // wide: the key flows across, wrapping before the width note; phones: one row each
  const kx: number[] = [], ky: number[] = []; let cx = 0, cy = 0;
  keys.forEach((k) => { const w = Math.max(210, k[0].length * 6 + 40); if (cx && cx + w > W - 110) { cx = 0; cy += 20; } kx.push(cx); ky.push(cy); cx += w; });
  const KH = narrow ? keys.length * 22 : cy, LT = H + 48 + keys.length * 22, RH = narrow ? fillRow(ctx, W, NL, LT + 6, 36, 60) : 0;
  const g = ctx.svg(W, narrow ? LT + 14 + NL * RH + 6 : H + 34 + KH);
  const shortRe = hint<string>(ctx, "shortName"), short = (s: string) => (shortRe ? s.replace(new RegExp(shortRe), "") : s).replace(/\s*–[^–]+$/, ""); // "City–Airport" reads as the city
  const land = feature(land50 as any, (land50 as any).objects.land) as any;
  const routes = D.routes.filter((r) => D.airports[r.a] && D.airports[r.b] && Number.isFinite(r.seats)).sort((a, b) => b.seats - a.seats), ports = [...new Set(routes.flatMap((r) => [r.a, r.b]))];
  const wid = d3.scaleSqrt().domain([0, d3.max(routes, (r) => r.seats)!]).range([0, 6.5]);
  const fs = num(ctx, "seats");
  const col = (r: Route) => inkOf(ctx, ki(r)), pitch = (r: Route) => [4, 1][ki(r)] ?? ki(r); // the example's two pitches kept
  const info = (r: Route) => ({ label: `${short(r.a)} ↔ ${short(r.b)}`, value: fs(r.seats), note: `${notes[r.kind] ?? r.kind}${r.rank != null ? ` #${r.rank}` : ""}` });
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
    bind(ctx, hit, info, pitch);
    hit.on("pointerenter.f", (_e, r) => focus(r)).on("pointerleave.f", () => focus(null));
    all.push(lines);
    return m;
  };
  const focus = (r: Route | null) => all.forEach((l) => l.style("opacity", (x) => (!r || x === r ? 0.9 : 0.12)));
  // the world, centred on the hinted longitude or the places' own middle
  const lons = Object.values(D.airports).map((p) => (p[0] * Math.PI) / 180);
  const mid = hint<number>(ctx, "centre") ?? (Math.atan2(d3.sum(lons, Math.sin), d3.sum(lons, Math.cos)) * 180) / Math.PI;
  const proj = d3.geoEqualEarth().rotate([-mid, 0]).fitExtent(narrow ? [[10, 12], [W - 10, H - 10]] : [[24, 22], [W - 64, H - 14]], { type: "MultiPoint", coordinates: Object.values(D.airports) } as any);
  const main = panel(g.append("g"), proj, W, H, 1);
  // names beside a few routes (hints.labels), and the inset (hints.inset: a crowded corner drawn again, larger, bottom left)
  const tag = (layer: d3.Selection<any, any, any, any>, p: d3.GeoProjection, rows: Tag[]) => layer.append("g").style("pointer-events", "none").selectAll("text").data(rows.filter((n) => D.airports[n.at] && (!n.mid || D.airports[n.mid]))).join("text").attr("class", "lab")
    .attr("transform", (n) => { const [x, y] = p(D.airports[n.at])!, dx = n.mid ? (p(D.airports[n.mid])![0] - x) / 2 : n.dx ?? 6; return `translate(${x + dx},${y + (n.dy ?? 0)})`; }).attr("text-anchor", (n) => n.anchor ?? "start")
    .style("font-size", "10.5px").style("font-weight", 600).style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", 3).text((n) => n.text);
  const IN = hint<Inset>(ctx, "inset");
  const inBox = (p: [number, number]) => p[0] >= IN!.box[0][0] && p[0] <= IN!.box[1][0] && p[1] >= IN!.box[0][1] && p[1] <= IN!.box[1][1];
  if (!narrow && IN?.box && ports.filter((p) => inBox(D.airports[p])).length >= 3) { // only when the corner holds a few of the data's places
  const ASIA = IN.box, IW = 214, IH = 168, IX = 6, IY = H - IH - 6;
  const box = (p: d3.GeoProjection) => { const [a, b] = [p(ASIA[0])!, p(ASIA[1])!]; return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])]; };
  const [bx, by, bw, bh] = box(proj);
  main.append("rect").attr("x", bx).attr("y", by).attr("width", bw).attr("height", bh).attr("rx", 3).style("fill", "none").style("stroke", "var(--muted)").attr("stroke-dasharray", "3 3").style("pointer-events", "none");
  const ip = d3.geoMercator().fitExtent([[64, 10], [IW - 10, IH - 24]], { type: "MultiPoint", coordinates: [[ASIA[0][0] + 3, ASIA[0][1] + 6], [ASIA[1][0] - 1, ASIA[1][1] - 1]] } as any);
  const inset = g.append("g").attr("transform", `translate(${IX},${IY})`);
  inset.append("rect").attr("x", -1.5).attr("y", -1.5).attr("width", IW + 3).attr("height", IH + 3).attr("rx", 9).style("fill", "var(--line)");
  panel(inset, ip, IW, IH, 1.25);
  if (IN.label) inset.append("text").attr("x", 8).attr("y", IH - 8).style("font-size", "10px").style("pointer-events", "none").text(IN.label);
  tag(inset, ip, IN.labels ?? []);
  }
  if (!narrow) tag(g, proj, hint<Tag[]>(ctx, "labels") ?? []);
  // key
  const key = g.append("g").attr("transform", `translate(8,${H + 22})`).selectAll("g").data(keys).join("g").attr("transform", (_k, i) => (narrow ? `translate(0,${i * 22})` : `translate(${kx[i]},${ky[i]})`));
  key.append("line").attr("x2", 22).attr("y1", -4).attr("y2", -4).style("stroke", (k) => inkOf(ctx, k[1])).attr("stroke-width", 4).attr("stroke-linecap", "round");
  key.append("text").attr("class", "lab").attr("x", 28).style("font-size", "11px").text((k) => k[0]);
  g.append("text").attr("x", narrow ? 8 : W - 6).attr("y", narrow ? H + 22 + keys.length * 22 : H + 22).attr("text-anchor", narrow ? "start" : "end").style("font-size", narrow ? "12px" : "10px").text(`width = ${fs.word || "value"}`);
  if (narrow) phoneList(ctx, g, routes.slice(0, NL), { y: LT + 14, W, RH, head: hint<string>(ctx, "listHead") ?? "The biggest flows", name: (r) => `${short(r.a)} ↔ ${short(r.b)}`, v: (r) => r.seats, text: (r) => fs.short(r.seats), fill: col, info });
  ctx.onEnter(() => {
    // every route is flown once, busiest first
    all.forEach((lines) => lines.each(function (_r, i) { const p = this as SVGPathElement, L = p.getTotalLength();
      d3.select(p).attr("stroke-dasharray", `${L} ${L}`).attr("stroke-dashoffset", L).transition().delay(i * dur(ctx, 90)).duration(dur(ctx, 700)).ease(d3.easeCubicInOut).attr("stroke-dashoffset", 0).on("end", () => d3.select(p).attr("stroke-dasharray", null)); }));
    ctx.sound.whoosh();
  });
};
export default render;
