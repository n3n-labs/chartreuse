import * as d3 from "d3";
import { feature } from "topojson-client";
import world from "world-atlas/countries-110m.json";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, dur, num, fillRow } from "../../../lib/kit";

type Row = { id: string; name: string; t: number };
// the "round" number (1, 2, 2.5, 5 × 10ⁿ) nearest to v on a log scale: what one dot stands for
const niceNear = (v: number) => { if (!(v > 0)) return 1; const p = 10 ** Math.floor(Math.log10(v));
  return d3.least([1, 2, 2.5, 5, 10].map((m) => m * p), (c) => Math.abs(Math.log(c / v)))!; };
// A seeded random, so the dots fall in the same places on every visit.
const rng = (s: number) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)), ((s ^= s >>> 16) >>> 0) / 4294967296);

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
  const d = ctx.data as Row[], by = new Map(d.map((r) => [r.id, r])), total = d3.sum(d, (r) => r.t);
  // one dot stands for a round amount that keeps the map near 1,900 dots, whatever the data's scale
  const f = num(ctx, "t"), UNIT = niceNear(total / 1870);
  // phones (docs/mobile.md): the dot map full width, the key on one line, then the biggest countries as a list (tap a country on the map too)
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, H = narrow ? 172 : 300, NL = 7, LT = H + 62, RH = narrow ? fillRow(ctx, W, NL, LT + 6, 36, 60) : 0;
  const g = ctx.svg(W, narrow ? LT + NL * RH + 6 : H + 40), rand = rng(11);
  const land = (feature(world as any, (world as any).objects.countries) as any).features.filter((f: any) => f.id !== "010");
  const proj = d3.geoEqualEarth().fitExtent([[2, 4], [W - 2, H]], { type: "FeatureCollection", features: land } as any), path = d3.geoPath(proj);
  const shapes = g.append("g").selectAll("path").data(land).join("path").attr("d", path as any).style("fill", "var(--hl)").style("stroke", "var(--line)").attr("stroke-width", 0.4);
  // scatter each country's dots inside its outline: try random points in its box, keep those that land inside
  type Dot = { x: number; y: number; id: string };
  const dots: Dot[] = [];
  for (const f of land) {
    const r = by.get(f.id); if (!r) continue;
    const n = Math.round(r.t / UNIT); if (!n) continue;
    const [[x0, y0], [x1, y1]] = path.bounds(f); let got = 0, tries = 0;
    while (got < n && tries < n * 400) { tries++; const x = x0 + rand() * (x1 - x0), y = y0 + rand() * (y1 - y0), ll = proj.invert!([x, y]);
      if (ll && d3.geoContains(f, ll)) { dots.push({ x, y, id: f.id }); got++; } }
    const [cx, cy] = path.centroid(f); for (; got < n; got++) dots.push({ x: cx + (rand() - 0.5) * 3, y: cy + (rand() - 0.5) * 3, id: f.id });
  }
  d3.shuffler(rand)(dots); // order only sets the rain's timing
  const dot = g.append("g").style("pointer-events", "none").selectAll("circle").data(dots).join("circle").attr("cx", (p) => p.x).attr("cy", (p) => p.y).attr("r", narrow ? 1 : 1.35).style("fill", ctx.ink(0)).style("opacity", 0.85);
  const info = (f: any) => { const r = by.get(f.id); return r ? { label: r.name, value: f(r.t), note: `${Math.round(r.t / UNIT)} dots of ${d3.format(",")(dots.length)}` } : { label: f.properties.name, value: "no data", note: "" }; };
  bind(ctx, shapes, info, (f: any) => Math.min(5, Math.max(0, Math.round(Math.log10((by.get(f.id)?.t || UNIT) / UNIT)))));
  const light = (id: string | null) => { dot.style("fill", (p) => (!id || p.id === id ? ctx.ink(0) : ctx.rest)); shapes.style("fill", (f: any) => (f.id === id ? "var(--grid)" : "var(--hl)")); };
  shapes.on("pointerenter.light", (_e, f: any) => light(f.id)).on("pointerleave.light", () => light(null));
  // key
  const ky = H + 26;
  g.append("circle").attr("cx", 10).attr("cy", ky - 4).attr("r", 2.2).style("fill", ctx.ink(0));
  g.append("text").attr("class", "lab").attr("x", 18).attr("y", ky).style("font-size", "11px").text(`= ${f(UNIT)}`);
  g.append("text").attr("class", "v").attr("x", W - 6).attr("y", ky).attr("text-anchor", "end").style("font-size", "11px").text(`${d3.format(",")(dots.length)} dots`);
  const top = d.slice(0, 6);
  if (narrow) phoneList(ctx, g, d.slice().sort((a, b) => b.t - a.t).slice(0, NL), { y: LT, W, RH, head: "The biggest", name: (r) => r.name, v: (r) => r.t, text: (r) => f.short(r.t), fill: () => ctx.ink(0), info: (r) => ({ label: r.name, value: f(r.t), note: `${Math.round(r.t / UNIT)} dots of ${d3.format(",")(dots.length)}` }) });
  ctx.play(top.length, (i) => { light(top[i].id); ctx.detail(info({ id: top[i].id })); }, top.map((r) => r.name));
  ctx.onEnter(() => {
    // dots rain onto the map, a few at a time
    dot.style("opacity", 0).attr("cy", (p) => p.y - 8).transition().delay((_p, i) => (i / dots.length) * dur(ctx, 1600)).duration(dur(ctx, 300)).style("opacity", 0.85).attr("cy", (p) => p.y);
    ctx.sound.whoosh();
  });
};
export default render;
