import * as d3 from "d3";
import { feature } from "topojson-client";
import world from "world-atlas/countries-110m.json";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num } from "../../../lib/kit";

type Row = { id: string; name: string; t: number };
// the "round" number (1, 2, 2.5, 5 × 10ⁿ) nearest to v on a log scale: what one dot stands for
const niceNear = (v: number) => { if (!(v > 0)) return 1; const p = 10 ** Math.floor(Math.log10(v));
  return d3.least([1, 2, 2.5, 5, 10].map((m) => m * p), (c) => Math.abs(Math.log(c / v)))!; };
// A seeded random, so the dots fall in the same places on every visit.
const rng = (s: number) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)), ((s ^= s >>> 16) >>> 0) / 4294967296);

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[], by = new Map(d.map((r) => [r.id, r])), total = d3.sum(d, (r) => r.t);
  // one dot stands for a round amount that keeps the map near 1,900 dots, whatever the data's scale
  const f = num(ctx, "t"), UNIT = niceNear(total / 1870);
  const W = 600, H = 300, g = ctx.svg(W, H + 40), rand = rng(11);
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
  const dot = g.append("g").style("pointer-events", "none").selectAll("circle").data(dots).join("circle").attr("cx", (p) => p.x).attr("cy", (p) => p.y).attr("r", 1.35).style("fill", ctx.ink(0)).style("opacity", 0.85);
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
  ctx.play(top.length, (i) => { light(top[i].id); ctx.detail(info({ id: top[i].id })); }, top.map((r) => r.name));
  ctx.onEnter(() => {
    // dots rain onto the map, a few at a time
    dot.style("opacity", 0).attr("cy", (p) => p.y - 8).transition().delay((_p, i) => (i / dots.length) * dur(ctx, 1600)).duration(dur(ctx, 300)).style("opacity", 0.85).attr("cy", (p) => p.y);
    ctx.sound.whoosh();
  });
};
export default render;
