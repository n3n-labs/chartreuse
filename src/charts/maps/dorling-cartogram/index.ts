import * as d3 from "d3";
import { feature } from "topojson-client";
import world from "world-atlas/countries-110m.json";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num } from "../../../lib/kit";

type Row = { id: string; name: string; twh: number };
// the largest "round" number (1, 2, 2.5, 4, 5 × 10ⁿ) not above v, for the key's reference circles
const niceFloor = (v: number) => { const p = 10 ** Math.floor(Math.log10(v)); return ([5, 4, 2.5, 2, 1].find((m) => m * p <= v) ?? 1) * p; };

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[], total = d3.sum(d, (r) => r.twh), W = 600, H = 340, g = ctx.svg(W, H + 26);
  const land = (feature(world as any, (world as any).objects.countries) as any).features.filter((f: any) => f.id !== "010");
  const proj = d3.geoEqualEarth().fitExtent([[10, 10], [W - 10, H - 10]], { type: "FeatureCollection", features: land } as any), path = d3.geoPath(proj);
  const ghost = g.append("path").attr("d", path({ type: "FeatureCollection", features: land } as any)!).style("fill", "var(--hl)");
  const f = num(ctx, "twh"), max = d3.max(d, (r) => r.twh) || 1, r = d3.scaleSqrt().domain([0, max]).range([0, 62]);
  // each circle starts at its country's centre, then a collide force nudges neighbours apart
  const nodes = d.map((row, i) => { const f = land.find((x: any) => x.id === row.id); const [x, y] = f ? path.centroid(f) : [W / 2, H / 2]; return { ...row, i, r: Math.max(2, r(row.twh)), x, y, x0: x, y0: y }; });
  const sim = d3.forceSimulation(nodes as any).force("x", d3.forceX((n: any) => n.x0).strength(0.12)).force("y", d3.forceY((n: any) => n.y0).strength(0.12)).force("c", d3.forceCollide((n: any) => n.r + 0.8).iterations(3)).stop();
  for (let k = 0; k < 300; k++) sim.tick();
  nodes.forEach((n) => { n.x = Math.max(n.r, Math.min(W - n.r, n.x)); n.y = Math.max(n.r, Math.min(H - n.r, n.y)); });
  const node = g.append("g").selectAll("g").data(nodes).join("g").attr("transform", (n) => `translate(${n.x},${n.y})`);
  const circ = node.append("circle").attr("r", (n) => n.r).style("fill", (n) => (n.i === 0 ? ctx.ink(4) : ctx.ink(2))).style("fill-opacity", (n) => (n.i === 0 ? 0.95 : 0.75)).style("stroke", "var(--surface)").attr("stroke-width", 1);
  node.filter((n) => n.r >= 13).append("text").attr("text-anchor", "middle").attr("y", (n) => (n.r > 22 ? -1 : 3)).style("fill", "var(--surface)").style("font-weight", 700).style("pointer-events", "none")
    .style("font-size", (n) => `${Math.min(14, Math.max(8.5, n.r / 3))}px`).text((n) => { const nm = n.name === "United States" ? "USA" : n.name === "United Kingdom" ? "UK" : n.name; return nm.length <= n.r / 3.4 ? nm : nm.slice(0, 3).toUpperCase(); });
  node.filter((n) => n.r > 22).append("text").attr("class", "v").attr("text-anchor", "middle").attr("y", 13).style("fill", "var(--surface)").style("pointer-events", "none").style("font-size", "10px").text((n) => f(n.twh));
  const info = (n: Row) => ({ label: n.name, value: f(n.twh), note: `${(n.twh / total * 100).toFixed(1)} in every 100 of these ${d.length} countries' total` });
  bind(ctx, node, info, (n) => Math.min(5, n.i >> 2));
  node.on("pointerenter.up", function () { d3.select(this).raise().select("circle").attr("stroke-width", 2.5); }).on("pointerleave.up", function () { d3.select(this).select("circle").attr("stroke-width", 1); });
  // key: three nested reference circles in the empty South Pacific, bottom-aligned
  const kx = 52, kb = H - 4, keyG = g.append("g").style("pointer-events", "none");
  [...new Set([niceFloor(max / 2), niceFloor(max / 8), niceFloor(max / 32)])].forEach((v) => { const rr = r(v); keyG.append("circle").attr("cx", kx).attr("cy", kb - rr).attr("r", rr).style("fill", "none").style("stroke", "var(--muted)").attr("stroke-dasharray", "2 2");
    keyG.append("line").attr("x1", kx).attr("x2", kx + 52).attr("y1", kb - 2 * rr).attr("y2", kb - 2 * rr).style("stroke", "var(--muted)").attr("stroke-width", 0.5);
    keyG.append("text").attr("class", "v").attr("x", kx + 55).attr("y", kb - 2 * rr + 3).style("font-size", "9.5px").text(f(v)); });
  g.append("text").attr("x", 6).attr("y", H + 20).style("font-size", "10.5px").text("Circle area is each country's amount; circles sit near their country.");
  const top = nodes.slice(0, 10);
  ctx.play(top.length, (i) => { node.style("opacity", (n) => (n === top[i] ? 1 : 0.25)); ctx.detail(info(top[i])); }, top.map((n) => n.name));
  ctx.onEnter(() => {
    // the map fades, and every country swells from its own centre into its circle
    ghost.style("opacity", 1).transition().delay(dur(ctx, 300)).duration(dur(ctx, 900)).style("opacity", 0.5);
    node.attr("transform", (n) => `translate(${n.x0},${n.y0})`).transition().delay((n) => (d.length - n.i) * dur(ctx, 12)).duration(dur(ctx, 900)).ease(d3.easeCubicInOut).attr("transform", (n) => `translate(${n.x},${n.y})`);
    circ.attr("r", 1).transition().delay((n) => (d.length - n.i) * dur(ctx, 12)).duration(dur(ctx, 900)).ease(d3.easeBackOut.overshoot(1.2)).attr("r", (n) => n.r);
    ctx.sound.whoosh();
  });
};
export default render;
