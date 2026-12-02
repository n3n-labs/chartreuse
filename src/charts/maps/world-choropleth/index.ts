import * as d3 from "d3";
import { feature } from "topojson-client";
import world from "world-atlas/countries-110m.json";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, dur, num, domainFor } from "../../../lib/kit";

type Row = { id: string; code: string; name: string; v: number };

// One ink in five shades: mixed with the card's surface, so it works in light and dark.
const shade = (ctx: Ctx, t: number) => `color-mix(in oklab, ${ctx.ink(1)} ${Math.round(t * 100)}%, var(--surface))`;
// Bands from the data's own range: nice breaks (20, 40 … for shares), labelled in the field's format.
const bands = (ctx: Ctx, vals: number[], field: string) => {
  const f = num(ctx, field), [lo, hi] = domainFor(ctx, vals, field, { whole: true });
  let e = d3.ticks(lo, hi, 5); if (e.length > 7) e = d3.ticks(lo, hi, 3); // at most six bands
  if (e[0] > lo) e.unshift(lo); if (e[e.length - 1] < hi) e.push(hi);
  const k = Math.max(1, e.length - 1), bin = (v: number) => Math.max(0, Math.min(k - 1, d3.bisectRight(e, v) - 1));
  const a = (v: number) => (f.format === "percent" ? f.short(v).replace(/%$/, "") : f.short(v));
  const names = d3.range(k).map((i) => (k === 1 ? f.short(e[0]) + "–" + f.short(e[1]) : i === 0 ? `under ${f.short(e[1])}` : i === k - 1 ? `${f.short(e[i])} or more` : `${a(e[i])}–${f.short(e[i + 1])}`));
  return { f, lo, hi, k, bin, names };
};

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[], by = new Map(d.map((r) => [r.id, r]));
  const narrow = ctx.width < 520; // phones (docs/mobile.md): wider key swatches, "countries" said under the key
  const W = 600, H = 300, g = ctx.svg(W, H + (narrow ? 84 : 58));
  const land = (feature(world as any, (world as any).objects.countries) as any).features.filter((f: any) => f.id !== "010");
  const proj = d3.geoEqualEarth().fitExtent([[2, 4], [W - 2, H]], { type: "FeatureCollection", features: land } as any), path = d3.geoPath(proj);
  const B = bands(ctx, d.map((r) => r.v), "v"), fv = B.f, NAMES = B.names, K = B.k, bin = B.bin;
  const fill = (b: number) => shade(ctx, 0.16 + (K > 1 ? b / (K - 1) : 1) * 0.84);
  g.append("path").attr("d", path(d3.geoGraticule10())!).style("fill", "none").style("stroke", "var(--grid)").attr("stroke-width", 0.5);
  const known = land.filter((f: any) => by.has(f.id)), unknown = land.filter((f: any) => !by.has(f.id));
  g.append("g").selectAll("path").data(unknown).join("path").attr("d", path as any).style("fill", "var(--hl)").style("stroke", "var(--surface)").attr("stroke-width", 0.4);
  const c = g.append("g").selectAll("path").data(known).join("path").attr("d", path as any)
    .style("fill", (f: any) => fill(bin(by.get(f.id)!.v))).style("stroke", "var(--surface)").attr("stroke-width", 0.5);
  const info = (f: any) => { const r = by.get(f.id)!; return { label: r.name, value: fv(r.v), note: `${NAMES[bin(r.v)]} band` }; };
  bind(ctx, c, info, (f: any) => bin(by.get(f.id)!.v));
  // the key: five swatches, each also a filter
  const kw = Math.min(84, 420 / K), kx = (W - kw * K) / 2, key = g.append("g").attr("transform", `translate(${kx},${H + 22})`);
  const sw = key.selectAll("g").data(NAMES).join("g").attr("transform", (_n, i) => `translate(${i * kw},0)`).style("cursor", "pointer");
  sw.append("rect").attr("width", kw - 4).attr("height", 10).attr("rx", 3).style("fill", (_n, i) => fill(i));
  sw.append("text").attr("x", (kw - 4) / 2).attr("y", 26).attr("text-anchor", "middle").style("font-size", "10.5px").text((n) => n);
  sw.append("text").attr("class", "v").attr("x", (kw - 4) / 2).attr("y", -5).attr("text-anchor", "middle").style("font-size", "10px").text((_n, i) => `${d.filter((r) => bin(r.v) === i).length}`);
  const light = (b: number | null) => c.style("opacity", (f: any) => (b == null || bin(by.get(f.id)!.v) === b ? 1 : 0.18));
  sw.on("pointerenter", (_e, n) => { const i = NAMES.indexOf(n); light(i); ctx.sound.pop(i); ctx.detail({ label: NAMES[i], value: `${d.filter((r) => bin(r.v) === i).length} countries` }); }).on("pointerleave", () => light(null));
  g.append("text").attr("x", kx - 8).attr("y", H + 31).attr("text-anchor", "end").style("font-size", "10px").text("countries");
  // Play walks down from the greenest band
  const order = d3.range(K).reverse();
  ctx.play(K, (i) => { const b = order[i]; light(b); ctx.detail({ label: NAMES[b], value: `${d.filter((r) => bin(r.v) === b).length} countries`, note: d.filter((r) => bin(r.v) === b).sort((a, z) => z.v - a.v).slice(0, 3).map((r) => r.name).join(", ") }); }, order.map((b) => NAMES[b]));
  ctx.onEnter(() => {
    // ink soaks in, greenest grids first
    c.style("fill", "var(--hl)").transition().delay((f: any) => ((B.hi - by.get(f.id)!.v) / (B.hi - B.lo || 1)) * dur(ctx, 1400)).duration(dur(ctx, 500)).style("fill", (f: any) => fill(bin(by.get(f.id)!.v)));
    ctx.sound.whoosh();
  });
};
export default render;
