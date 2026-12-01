import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Data = { sources: string[]; years: { year: number; shares: number[] }[] };

// Classical multidimensional scaling to 2D: similar states land close together.
function mds(X: number[][]): [number, number][] {
  const n = X.length, D2 = X.map((a) => X.map((b) => a.reduce((s, v, k) => s + (v - b[k]) ** 2, 0)));
  const rm = D2.map((r) => d3.mean(r)!), m = d3.mean(rm)!;
  const B = D2.map((r, i) => r.map((v, j) => -0.5 * (v - rm[i] - rm[j] + m)));
  const eig = (M: number[][]) => { let v = M.map((_r, i) => Math.sin(i + 1)); let lam = 0;
    for (let it = 0; it < 300; it++) { const w = M.map((r) => r.reduce((s, a, j) => s + a * v[j], 0)); lam = Math.hypot(...w); v = w.map((a) => a / (lam || 1)); }
    return { v, lam }; };
  const e1 = eig(B), B2 = B.map((r, i) => r.map((a, j) => a - e1.lam * e1.v[i] * e1.v[j])), e2 = eig(B2);
  return d3.range(n).map((i) => [e1.v[i] * Math.sqrt(e1.lam), e2.v[i] * Math.sqrt(e2.lam)]);
}

const render: ChartRender = (ctx) => {
  const { sources, years } = ctx.data as Data;
  let P = mds(years.map((y) => y.shares));
  if (P[0][0] > P[P.length - 1][0]) P = P.map(([a, b]) => [-a, b]); // time runs left to right
  if (P[0][1] < 0) P = P.map(([a, b]) => [a, -b]);
  const xs = d3.extent(P, (p) => p[0]) as [number, number], ys = d3.extent(P, (p) => p[1]) as [number, number];
  const W = 600, M = 46, H = Math.round(Math.max(300, Math.min(480, ((ys[1] - ys[0]) * (W - 2 * M)) / (xs[1] - xs[0]) + 2 * M + 30))), g = ctx.svg(W, H);
  const k = Math.min((W - 2 * M) / (xs[1] - xs[0]), (H - 2 * M - 30) / (ys[1] - ys[0])); // same scale on both axes keeps distances true
  const px = (p: [number, number]) => (W - (xs[1] - xs[0]) * k) / 2 + (p[0] - xs[0]) * k, py = (p: [number, number]) => 30 + (H - 30 - (ys[1] - ys[0]) * k) / 2 + (p[1] - ys[0]) * k;
  const pts = years.map((y, i) => ({ ...y, i, x: px(P[i]), y: py(P[i]) }));
  const shade = d3.scaleLinear().domain([0, pts.length - 1]).range([0.3, 1]);
  const path = g.append("path").attr("d", d3.line<(typeof pts)[number]>().x((p) => p.x).y((p) => p.y).curve(d3.curveCatmullRom.alpha(0.5))(pts)).style("fill", "none").style("stroke", ctx.ink(0)).attr("stroke-width", 2.4).style("opacity", 0.75);
  // little arrows show the direction of time
  const arrows = g.append("g").selectAll("path").data(pts.slice(1).filter((_p, i) => i % 3 === 1)).join("path")
    .attr("d", "M-5,-4 L3,0 L-5,4").attr("transform", (p) => { const a = pts[p.i - 1], ang = (Math.atan2(p.y - a.y, p.x - a.x) * 180) / Math.PI; return `translate(${(p.x + a.x) / 2},${(p.y + a.y) / 2}) rotate(${ang})`; }).style("fill", ctx.ink(0)).style("opacity", 0.8);
  const dots = g.selectAll("circle.y").data(pts).join("circle").attr("class", "y").attr("cx", (p) => p.x).attr("cy", (p) => p.y).attr("r", (p) => ([0, pts.length - 1].includes(p.i) ? 7 : 4.5))
    .style("fill", ctx.ink(0)).style("fill-opacity", (p) => shade(p.i)).style("stroke", "var(--surface)").attr("stroke-width", 1.5);
  const top3 = (p: (typeof pts)[number]) => p.shares.map((v, j) => ({ v, n: sources[j] })).sort((a, b) => b.v - a.v).slice(0, 3).map((s) => `${s.n} ${Math.round(s.v)}%`).join(", ");
  bind(ctx, dots, (p) => ({ label: `${p.year}`, value: top3(p), note: p.i ? `moved ${(d3.sum(p.shares, (v, j) => Math.abs(v - pts[p.i - 1].shares[j])) / 2).toFixed(0)}% of the mix since ${pts[p.i - 1].year}` : "the starting mix" }), (p) => p.i % 8);
  // year labels: only where they don't collide
  const placed: { x: number; y: number }[] = [];
  const want = pts.filter((p) => p.i === 0 || p.i === pts.length - 1 || p.year % 5 === 0 || [2021, 2022].includes(p.year));
  const labs = want.filter((p) => { const ok = placed.every((q) => Math.abs(q.x - p.x) > 30 || Math.abs(q.y - p.y) > 14); if (ok) placed.push({ x: p.x, y: p.y }); return ok; });
  g.append("g").selectAll("text").data(labs).join("text").attr("class", "v").attr("x", (p) => p.x + 9).attr("y", (p) => p.y - 8).style("font-size", "11px").style("font-weight", (p) => ([0, pts.length - 1].includes(p.i) ? 700 : 500)).text((p) => `${p.year}`);
  // the loop back: 2021 and 2022 return towards earlier mixes
  const back = pts.find((p) => p.year === 2022);
  if (back) { const near = pts.filter((p) => p.year < 2020).sort((a, b) => Math.hypot(a.x - back.x, a.y - back.y) - Math.hypot(b.x - back.x, b.y - back.y))[0];
    g.append("text").attr("class", "lab").attr("x", W / 2).attr("y", 18).attr("text-anchor", "middle").style("font-size", "12px").style("font-weight", 600).text(`In 2022 the mix looped back: closest to ${near.year}'s of any year before 2020`); }
  g.append("text").attr("x", W / 2).attr("y", H - 6).attr("text-anchor", "middle").style("font-size", "10px").text("Close points are similar mixes of eight sources; the axes have no units.");
  const marker = g.append("circle").attr("r", 11).style("fill", "none").style("stroke", ctx.ink(1)).attr("stroke-width", 3).style("opacity", 0).style("pointer-events", "none");
  ctx.play(pts.length, (i) => { const p = pts[i]; marker.style("opacity", 1).transition().duration(dur(ctx, 400)).attr("cx", p.x).attr("cy", p.y); ctx.detail({ label: `${p.year}`, value: top3(p), note: `coal ${p.shares[0]}%, wind ${p.shares[3]}%, solar ${p.shares[4]}%` }); }, pts.map((p) => `${p.year}`));
  ctx.onEnter(() => {
    const n = (path.node() as SVGPathElement).getTotalLength();
    path.attr("stroke-dasharray", `${n} ${n}`).attr("stroke-dashoffset", n).transition().duration(dur(ctx, 2400)).ease(d3.easeSinInOut).attr("stroke-dashoffset", 0).on("end", () => path.attr("stroke-dasharray", null));
    dots.attr("r", 0).transition().delay((p) => dur(ctx, 2400) * (p.i / (pts.length - 1))).duration(dur(ctx, 250)).attr("r", (p) => ([0, pts.length - 1].includes(p.i) ? 7 : 4.5));
    arrows.style("opacity", 0).transition().delay(dur(ctx, 2400)).duration(dur(ctx, 400)).style("opacity", 0.8);
  });
};
export default render;
