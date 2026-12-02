import * as d3 from "d3";
import { createNoise2D } from "simplex-noise";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num } from "../../../lib/kit";

type Row = { country: string; population: number };

// A seeded random, so the land looks the same on every visit.
const rng = (s: number) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)), ((s ^= s >>> 16) >>> 0) / 4294967296);

const render: ChartRender = (ctx) => {
  const d = (ctx.data as Row[]).slice().sort((a, b) => b.population - a.population);
  const W = 640, H = 420, g = ctx.svg(W, H), noise = createNoise2D(rng(7));
  const f = num(ctx, "population"), total = d3.sum(d, (x) => x.population) || 1;
  // area ∝ population: radius ∝ sqrt
  const r = d3.scaleSqrt().domain([0, d[0].population]).range([0, 92]);
  // place islands with a force layout so none overlap
  const nodes = d.map((p, i) => ({ ...p, i, r: r(p.population) + 10, x: W / 2 + Math.cos(i * 2.4) * 120, y: H / 2 + Math.sin(i * 2.4) * 90 }));
  const sim = d3.forceSimulation(nodes as any).force("c", d3.forceCollide((n: any) => n.r + 6)).force("x", d3.forceX(W / 2).strength(0.04)).force("y", d3.forceY(H / 2).strength(0.07)).stop();
  for (let k = 0; k < 240; k++) sim.tick();
  nodes.forEach((n: any) => { n.x = Math.max(n.r, Math.min(W - n.r, n.x)); n.y = Math.max(n.r + 10, Math.min(H - n.r - 10, n.y)); });
  // sea: faint contour rings
  const sea = g.append("g");
  [1.9, 1.55, 1.25].forEach((k, j) => sea.selectAll(null).data(nodes).join("circle").attr("cx", (n: any) => n.x).attr("cy", (n: any) => n.y).attr("r", (n: any) => (n.r - 10) * k + 6)
    .style("fill", "none").style("stroke", ctx.ink(1)).style("opacity", 0.08 + j * 0.05).attr("stroke-dasharray", "2 5"));
  const coast = (n: any, t = 0) => { const R = n.r - 10, pts: [number, number][] = [];
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 36) { const k = 1 + 0.22 * noise(Math.cos(a) * 1.3 + n.i * 9, Math.sin(a) * 1.3 + t); pts.push([n.x + Math.cos(a) * R * k, n.y + Math.sin(a) * R * k]); }
    return d3.line().curve(d3.curveCatmullRomClosed)(pts)!; };
  const isle = g.selectAll("g.i").data(nodes).join("g").attr("class", "i");
  const shore = isle.append("path").attr("d", (n: any) => coast(n)).style("fill", "none").style("stroke", (n: any) => ctx.ink(n.i % 6)).attr("stroke-width", 6).style("opacity", 0.25);
  const land = isle.append("path").attr("d", (n: any) => coast(n)).style("fill", (n: any) => ctx.ink(n.i % 6)).style("stroke", "var(--surface)").attr("stroke-width", 1.5);
  // a peak marker and the name, typed by code
  isle.append("path").attr("d", (n: any) => `M${n.x - 5},${n.y + 3} L${n.x},${n.y - 6} L${n.x + 5},${n.y + 3}Z`).style("fill", "var(--surface)").style("opacity", 0.7);
  isle.append("text").attr("class", "lab").attr("x", (n: any) => n.x).attr("y", (n: any) => n.y + (n.r - 10) + 16).attr("text-anchor", "middle").style("font-weight", 600).text((n: any) => n.country);
  bind(ctx, isle, (n: any) => ({ label: n.country, value: f(n.population), note: `${((n.population / total) * 100).toFixed(1)} of every 100 across these ${d.length}` }), (n: any) => n.i);
  isle.on("pointerenter.wave", () => ctx.sound.whoosh());
  ctx.play(nodes.length, (i) => { isle.style("opacity", (_n, j) => (j === i ? 1 : 0.35)); const n: any = nodes[i]; ctx.detail({ label: n.country, value: f(n.population) }); }, nodes.map((n: any) => n.country));
  // the coast breathes
  let raf = 0; if (!ctx.reduced) { const t0 = performance.now(); const tick = (t: number) => { const s = (t - t0) / 6000; land.attr("d", (n: any) => coast(n, s)); shore.attr("d", (n: any) => coast(n, s)); raf = requestAnimationFrame(tick); }; raf = requestAnimationFrame(tick); }
  ctx.onEnter(() => isle.attr("transform", (n: any) => `translate(${n.x},${n.y}) scale(0.01) translate(${-n.x},${-n.y})`).transition().duration(dur(ctx, 700)).delay((_n, i) => i * 120).ease(d3.easeBackOut.overshoot(1.4)).attr("transform", (n: any) => `translate(${n.x},${n.y}) scale(1) translate(${-n.x},${-n.y})`));
  return () => cancelAnimationFrame(raf);
};
export default render;
