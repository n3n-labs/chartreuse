import * as d3 from "d3";
import { feature } from "topojson-client";
import world from "world-atlas/countries-110m.json";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, dur, num, hint } from "../../../lib/kit";

type Row = { id: string; name: string; v: number };
// below zero in ink 1; above zero in shades of ink 3, banded by nice breaks up to the data's 95th percentile (0.5° steps for the example)
const tint = (ctx: Ctx, b: number, neg: boolean, k: number) => (neg && b === 0 ? `color-mix(in oklab, ${ctx.ink(1)} 70%, var(--surface))`
  : `color-mix(in oklab, ${ctx.ink(3)} ${Math.round(((b - (neg ? 0 : -1)) / (k - (neg ? 1 : 0))) * 95)}%, var(--surface))`);

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[], by = new Map(d.map((r) => [r.id, r]));
  const f = num(ctx, "v"), v = d.map((r) => r.v).sort(d3.ascending), neg = (v[0] ?? 0) < 0, top = Math.max(0, d3.quantile(v, 0.95) ?? 0);
  const cuts = [...(neg ? [0] : []), ...d3.ticks(0, top, 4).filter((t) => t > Math.max(0, v[0]) && t < v[v.length - 1])];
  const K = cuts.length + 1, sg = (x: number) => (x > 0 ? "+" : ""), bare = (x: number) => f.short(x).replace(f.unit, "").replace(/°$/, "");
  const lo = (i: number) => (i === 0 ? (neg ? 0 : v[0]) : cuts[i - 1]);
  const NAMES = d3.range(K).map((i) => (neg && i === 0 ? "below 0" : i === K - 1 ? `${f.short(cuts[i - 1] ?? v[0])}+` : `${bare(lo(i))}–${f.short(cuts[i])}`));
  const W = 600, H = 400, R = 180, g = ctx.svg(W, H);
  const land = (feature(world as any, (world as any).objects.countries) as any).features;
  const proj = d3.geoOrthographic().scale(R).translate([W / 2 - 60, H / 2]).clipAngle(90).rotate([-20, -15]), path = d3.geoPath(proj);
  const bin = (x: number) => d3.bisectRight(cuts, x), fill = (f: any) => (by.has(f.id) ? tint(ctx, bin(by.get(f.id)!.v), neg, K) : "var(--hl)");
  const sea = g.append("circle").attr("cx", W / 2 - 60).attr("cy", H / 2).attr("r", R).style("fill", "var(--hl)").style("stroke", "var(--line)");
  const grat = g.append("path").datum(d3.geoGraticule10()).style("fill", "none").style("stroke", "var(--grid)").attr("stroke-width", 0.6);
  const c = g.append("g").selectAll("path").data(land).join("path").style("fill", fill).style("stroke", "var(--surface)").attr("stroke-width", 0.5);
  const draw = () => { grat.attr("d", path as any); c.attr("d", path as any); };
  draw();
  const info = (f: any) => { const r = by.get(f.id); return r ? { label: r.name, value: `${sg(r.v)}${f(r.v)}`, note: hint<string>(ctx, "note") ?? "" } : { label: f.properties.name, value: "no data", note: "" }; };
  bind(ctx, c, info, (f: any) => (by.has(f.id) ? bin(by.get(f.id)!.v) : 0));
  // key on the right, one row per band, with a count
  const kx = W - 120, k = g.append("g").attr("transform", `translate(${kx},${H / 2 - 80})`);
  k.append("text").attr("class", "lab").attr("y", -14).style("font-size", "11px").style("font-weight", 600).text(hint<string>(ctx, "keyTitle") ?? f.word);
  const rows = k.selectAll("g").data(NAMES).join("g").attr("transform", (_n, i) => `translate(0,${(K - 1 - i) * 24})`).style("cursor", "pointer");
  rows.append("rect").attr("width", 16).attr("height", 16).attr("rx", 4).attr("y", -12).style("fill", (_n, i) => tint(ctx, i, neg, K));
  rows.append("text").attr("class", "lab").attr("x", 22).style("font-size", "11px").text((n) => n);
  rows.append("text").attr("class", "v").attr("x", 112).attr("text-anchor", "end").style("font-size", "10.5px").text((_n, i) => d.filter((r) => bin(r.v) === i).length);
  rows.on("pointerenter", (_e, n) => { const i = NAMES.indexOf(n); c.style("opacity", (f: any) => (by.has(f.id) && bin(by.get(f.id)!.v) === i ? 1 : 0.2)); ctx.sound.pop(i); })
    .on("pointerleave", () => c.style("opacity", 1));
  k.append("text").attr("y", K * 24 - 4).style("font-size", "10px").text("countries; drag to turn");
  // spin slowly until someone grabs it
  let spinning = !ctx.reduced, last = 0;
  const timer = d3.timer((t) => { if (!spinning) return; const r = proj.rotate(); proj.rotate([r[0] + (t - last) * 0.006, r[1], r[2]]); last = t; draw(); });
  const grab = d3.drag<SVGSVGElement, unknown>().on("start", () => { spinning = false; ctx.sound.tick(); })
    .on("drag", (e) => { const r = proj.rotate(), s = 75 / R; proj.rotate([r[0] + e.dx * s, Math.max(-70, Math.min(70, r[1] - e.dy * s)), r[2]]); draw(); });
  (d3.select(ctx.el).select("svg") as any).call(grab);
  sea.style("cursor", "grab");
  // Play turns the globe to each of the six warmest countries
  const hot = d.slice().sort((a, b) => b.v - a.v).slice(0, 6);
  ctx.play(hot.length, (i) => { spinning = false; const f = land.find((x: any) => x.id === hot[i].id), [lon, lat] = d3.geoCentroid(f), from = proj.rotate(), to: [number, number, number] = [-lon, -lat, 0], ip = d3.interpolate(from, to);
    d3.transition().duration(dur(ctx, 900)).tween("turn", () => (t) => { proj.rotate(ip(t) as any); draw(); });
    c.style("opacity", (x: any) => (x.id === hot[i].id ? 1 : 0.45)); ctx.detail(info(f)); }, hot.map((r) => r.name));
  ctx.onEnter(() => {
    c.style("fill", "var(--hl)").transition().delay((f: any) => (by.has(f.id) ? ((v[v.length - 1] - by.get(f.id)!.v) / (v[v.length - 1] - v[0] || 1)) * dur(ctx, 1400) : 0)).duration(dur(ctx, 500)).style("fill", fill);
    ctx.sound.whoosh();
  });
  return () => timer.stop();
};
export default render;
