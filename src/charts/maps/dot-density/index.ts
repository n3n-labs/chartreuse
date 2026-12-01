import * as d3 from "d3";
import { feature } from "topojson-client";
import world from "world-atlas/countries-110m.json";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Row = { id: string; name: string; t: number };
const UNIT = 20e6; // one dot = 20 million tonnes of CO2
// A seeded random, so the dots fall in the same places on every visit.
const rng = (s: number) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)), ((s ^= s >>> 16) >>> 0) / 4294967296);

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[], by = new Map(d.map((r) => [r.id, r])), total = d3.sum(d, (r) => r.t);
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
  const info = (f: any) => { const r = by.get(f.id); return r ? { label: r.name, value: `${ctx.fmt(r.t / 1e6)} million tonnes of CO2`, note: `${Math.round(r.t / UNIT)} dots; ${(r.t / total * 100).toFixed(1)}% of the world's 2024 emissions` } : { label: f.properties.name, value: "no data", note: "" }; };
  bind(ctx, shapes, info, (f: any) => Math.min(5, Math.round(Math.log10((by.get(f.id)?.t || 1e6) / 1e6))));
  const light = (id: string | null) => { dot.style("fill", (p) => (!id || p.id === id ? ctx.ink(0) : ctx.rest)); shapes.style("fill", (f: any) => (f.id === id ? "var(--grid)" : "var(--hl)")); };
  shapes.on("pointerenter.light", (_e, f: any) => light(f.id)).on("pointerleave.light", () => light(null));
  // key
  const ky = H + 26;
  g.append("circle").attr("cx", 10).attr("cy", ky - 4).attr("r", 2.2).style("fill", ctx.ink(0));
  g.append("text").attr("class", "lab").attr("x", 18).attr("y", ky).style("font-size", "11px").text("= 20 million tonnes of CO2 from fossil fuels and industry, 2024");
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
