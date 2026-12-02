import * as d3 from "d3";
import { feature } from "topojson-client";
import world from "world-atlas/countries-110m.json";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Row = { id: string; code: string; name: string; v: number };

// One ink in five shades: mixed with the card's surface, so it works in light and dark.
const shade = (ctx: Ctx, t: number) => `color-mix(in oklab, ${ctx.ink(1)} ${Math.round(t * 100)}%, var(--surface))`;
const BINS = [0, 20, 40, 60, 80, 100.01], NAMES = ["under 20%", "20–40%", "40–60%", "60–80%", "80% or more"];

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[], by = new Map(d.map((r) => [r.id, r]));
  const narrow = ctx.width < 520; // phones (docs/mobile.md): wider key swatches, "countries" said under the key
  const W = 600, H = 300, g = ctx.svg(W, H + (narrow ? 84 : 58));
  const land = (feature(world as any, (world as any).objects.countries) as any).features.filter((f: any) => f.id !== "010");
  const proj = d3.geoEqualEarth().fitExtent([[2, 4], [W - 2, H]], { type: "FeatureCollection", features: land } as any), path = d3.geoPath(proj);
  const bin = (v: number) => d3.bisectRight(BINS, v) - 1, fill = (b: number) => shade(ctx, 0.16 + b * 0.21);
  g.append("path").attr("d", path(d3.geoGraticule10())!).style("fill", "none").style("stroke", "var(--grid)").attr("stroke-width", 0.5);
  const known = land.filter((f: any) => by.has(f.id)), unknown = land.filter((f: any) => !by.has(f.id));
  g.append("g").selectAll("path").data(unknown).join("path").attr("d", path as any).style("fill", "var(--hl)").style("stroke", "var(--surface)").attr("stroke-width", 0.4);
  const c = g.append("g").selectAll("path").data(known).join("path").attr("d", path as any)
    .style("fill", (f: any) => fill(bin(by.get(f.id)!.v))).style("stroke", "var(--surface)").attr("stroke-width", 0.5);
  const info = (f: any) => { const r = by.get(f.id)!; return { label: r.name, value: `${r.v}% renewable`, note: `of electricity made in 2024; ${NAMES[bin(r.v)]} band` }; };
  bind(ctx, c, info, (f: any) => bin(by.get(f.id)!.v));
  // the key: five swatches, each also a filter
  const kw = narrow ? 116 : 84, kx = (W - kw * 5) / 2, key = g.append("g").attr("transform", `translate(${kx},${H + 22})`);
  const sw = key.selectAll("g").data(NAMES).join("g").attr("transform", (_n, i) => `translate(${i * kw},0)`).style("cursor", "pointer");
  sw.append("rect").attr("width", kw - 4).attr("height", 10).attr("rx", 3).style("fill", (_n, i) => fill(i));
  sw.append("text").attr("x", (kw - 4) / 2).attr("y", 26).attr("text-anchor", "middle").style("font-size", "10.5px").text((n) => n);
  sw.append("text").attr("class", "v").attr("x", (kw - 4) / 2).attr("y", -5).attr("text-anchor", "middle").style("font-size", "10px").text((_n, i) => `${d.filter((r) => bin(r.v) === i).length}`);
  const light = (b: number | null) => c.style("opacity", (f: any) => (b == null || bin(by.get(f.id)!.v) === b ? 1 : 0.18));
  sw.on("pointerenter", (_e, n) => { const i = NAMES.indexOf(n); light(i); ctx.sound.pop(i); ctx.detail({ label: `${NAMES[i]} renewable`, value: `${d.filter((r) => bin(r.v) === i).length} countries` }); }).on("pointerleave", () => light(null));
  g.append("text").attr("x", narrow ? W / 2 : kx - 8).attr("y", narrow ? H + 78 : H + 31).attr("text-anchor", narrow ? "middle" : "end").style("font-size", "10px").text(narrow ? "number of countries in each band" : "countries");
  // Play walks down from the greenest band
  const order = [4, 3, 2, 1, 0];
  ctx.play(5, (i) => { const b = order[i]; light(b); ctx.detail({ label: `${NAMES[b]} renewable`, value: `${d.filter((r) => bin(r.v) === b).length} countries`, note: d.filter((r) => bin(r.v) === b).sort((a, z) => z.v - a.v).slice(0, 3).map((r) => r.name).join(", ") }); }, order.map((b) => NAMES[b]));
  ctx.onEnter(() => {
    // ink soaks in, greenest grids first
    c.style("fill", "var(--hl)").transition().delay((f: any) => (100 - by.get(f.id)!.v) * dur(ctx, 14)).duration(dur(ctx, 500)).style("fill", (f: any) => fill(bin(by.get(f.id)!.v)));
    ctx.sound.whoosh();
  });
};
export default render;
