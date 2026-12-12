import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, fillH , edge } from "../../../lib/kit";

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
  const f = num(ctx, "shares");
  let P = mds(years.map((y) => y.shares));
  if (P[0][0] > P[P.length - 1][0]) P = P.map(([a, b]) => [-a, b]); // time runs left to right
  if (P[0][1] < 0) P = P.map(([a, b]) => [a, -b]);
  const xs = d3.extent(P, (p) => p[0]) as [number, number], ys = d3.extent(P, (p) => p[1]) as [number, number];
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide drawing that fills the height
  // phones keep the curve's own aspect (a flat curve gets a short drawing, not a tall empty one); a render that gives a height fills it
  const W = narrow ? 340 : 600, M = narrow ? 30 : 46, asp = (ys[1] - ys[0]) / (xs[1] - xs[0]);
  const H = narrow ? (ctx.height ? fillH(ctx, W, 400) : Math.round(Math.max(220, Math.min(400, asp * (W - 2 * M) + 2 * M + 30)))) : Math.round(Math.max(300, Math.min(480, asp * (W - 2 * M) + 2 * M + 30))), g = ctx.svg(W, H);
  const ts = narrow ? Math.max(1, W / ctx.width) : 1; // how much the core's 11 px text floor grows labels on a phone
  const k = Math.min((W - 2 * M) / (xs[1] - xs[0]), (H - 2 * M - 30) / (ys[1] - ys[0])); // same scale on both axes keeps distances true
  const px = (p: [number, number]) => (W - (xs[1] - xs[0]) * k) / 2 + (p[0] - xs[0]) * k, py = (p: [number, number]) => 30 + (H - 30 - (ys[1] - ys[0]) * k) / 2 + (p[1] - ys[0]) * k;
  const pts = years.map((y, i) => ({ ...y, i, x: px(P[i]), y: py(P[i]) }));
  const shade = d3.scaleLinear().domain([0, pts.length - 1]).range([0.3, 1]);
  const path = g.append("path").attr("d", d3.line<(typeof pts)[number]>().x((p) => p.x).y((p) => p.y).curve(d3.curveCatmullRom.alpha(0.5))(pts)).style("fill", "none").style("stroke", ctx.ink(0)).attr("stroke-width", 2.4).style("opacity", 0.75);
  // little arrows show the direction of time
  const arrows = g.append("g").selectAll("path").data(pts.slice(1).filter((_p, i) => i % 3 === 1)).join("path")
    .attr("d", "M-5,-4 L3,0 L-5,4").attr("transform", (p) => { const a = pts[p.i - 1], ang = (Math.atan2(p.y - a.y, p.x - a.x) * 180) / Math.PI; return `translate(${(p.x + a.x) / 2},${(p.y + a.y) / 2}) rotate(${ang})`; }).style("fill", ctx.ink(0)).style("opacity", 0.8);
  const dots = g.selectAll("circle.y").data(pts).join("circle").attr("class", "y").attr("cx", (p) => p.x).attr("cy", (p) => p.y).attr("r", (p) => ([0, pts.length - 1].includes(p.i) ? 7 : 4.5))
    .style("fill", ctx.ink(0)).style("fill-opacity", (p) => shade(p.i)).style("stroke", edge).attr("stroke-width", 1.5);
  const top3 = (p: (typeof pts)[number]) => p.shares.map((v, j) => ({ v, n: sources[j] })).sort((a, b) => b.v - a.v).slice(0, 3).map((s) => `${s.n} ${f.short(s.v)}`).join(", ");
  bind(ctx, dots, (p) => ({ label: `${p.year}`, value: top3(p), note: p.i ? `moved ${f.short(d3.sum(p.shares, (v, j) => Math.abs(v - pts[p.i - 1].shares[j])) / 2)} of the mix since ${pts[p.i - 1].year}` : "the starting mix" }), (p) => p.i % 8);
  // a step back, found in the data: along the overall direction from the first mix to the last, the year that moved back the most
  // (when that is over 5% of the whole way), and the latest earlier year it fell back to (2021, back to 2019, for the example)
  const F = years[0].shares, dir = years[years.length - 1].shares.map((v, j) => v - (F[j] ?? 0)), len = Math.hypot(...dir) || 1;
  const along = (q: (typeof pts)[number]) => d3.sum(q.shares, (v, j) => (v - (F[j] ?? 0)) * dir[j]) / len;
  const stepI = d3.minIndex(pts, (q) => (q.i ? along(q) - along(pts[q.i - 1]) : Infinity));
  const back = stepI > 0 && along(pts[stepI - 1]) - along(pts[stepI]) > 0.05 * len ? pts[stepI] : undefined;
  const near = back ? pts.slice(0, back.i - 1).reverse().find((q) => along(q) <= along(back)) : undefined;
  // year labels: only where they don't collide
  const placed: { x: number; y: number }[] = [];
  const want = pts.filter((p) => p.i === 0 || p.i === pts.length - 1 || p.year % 5 === 0 || (back && (p === back || p.i === back.i - 1)));
  // on phones a label goes above its dot, or below it, wherever its (grown) box covers no other dot and no other label
  const lw = 28 * ts, lh = 11 * ts, side = (p: (typeof pts)[number]) => (p.x + 40 > W ? -1 : 1);
  const boxAt = (p: (typeof pts)[number], dy: number) => { const x0 = side(p) > 0 ? p.x + 9 : p.x - 9 - lw; return { x0, x1: x0 + lw, y0: p.y + dy - lh, y1: p.y + dy }; };
  const free = (p: (typeof pts)[number], b: { x0: number; x1: number; y0: number; y1: number }) => pts.every((q) => q === p || q.x < b.x0 - 5 || q.x > b.x1 + 5 || q.y < b.y0 - 5 || q.y > b.y1 + 5);
  const lby = new Map<number, number>(), boxes: { x0: number; x1: number; y0: number; y1: number }[] = [];
  const end = (p: (typeof pts)[number]) => p.i === 0 || p.i === pts.length - 1; // the first and last years are always named
  const labs = narrow ? [...want.filter(end), ...want.filter((p) => !end(p))].filter((p) => { for (const [k, dy] of [-8, 8 + lh, -8].entries()) { const b = boxAt(p, dy);
      if ((free(p, b) || (k === 2 && end(p))) && boxes.every((o) => b.x1 < o.x0 || b.x0 > o.x1 || b.y1 < o.y0 || b.y0 > o.y1)) { boxes.push(b); lby.set(p.i, p.y + dy); return true; } } return false; })
    : want.filter((p) => { const ok = placed.every((q) => Math.abs(q.x - p.x) > 30 || Math.abs(q.y - p.y) > 14); if (ok) placed.push({ x: p.x, y: p.y }); return ok; });
  g.append("g").selectAll("text").data(labs).join("text").attr("class", "v").attr("x", (p) => (p.x + 40 > W ? p.x - 9 : p.x + 9)).attr("text-anchor", (p) => (p.x + 40 > W ? "end" : "start")).attr("y", (p) => lby.get(p.i) ?? p.y - 8).style("font-size", "11px").style("font-weight", (p) => ([0, pts.length - 1].includes(p.i) ? 700 : 500)).text((p) => `${p.year}`);
  if (back && near) g.append("text").attr("class", "lab").attr("x", W / 2).attr("y", 18).attr("text-anchor", "middle").style("font-size", "12px").style("font-weight", 600).text(narrow ? `${back.year} stepped back towards ${near.year}` : `In ${back.year} the mix stepped back towards ${near.year}'s`);
  g.append("text").attr("x", W / 2).attr("y", H - 6).attr("text-anchor", "middle").style("font-size", "10px").text(narrow ? `Close points: similar mixes; no units` : `Close points are similar mixes of ${sources.length} parts; the axes have no units.`);
  const marker = g.append("circle").attr("r", 11).style("fill", "none").style("stroke", ctx.ink(1)).attr("stroke-width", 3).style("opacity", 0).style("pointer-events", "none");
  ctx.play(pts.length, (i) => { const p = pts[i]; marker.style("opacity", 1).transition().duration(dur(ctx, 400)).attr("cx", p.x).attr("cy", p.y); ctx.detail({ label: `${p.year}`, value: top3(p), note: p.i ? (() => { const j = d3.maxIndex(p.shares, (v, k) => Math.abs(v - pts[0].shares[k])), dv = p.shares[j] - pts[0].shares[j]; return `biggest change since ${pts[0].year}: ${sources[j]} ${dv >= 0 ? "+" : ""}${f.short(dv)}`; })() : "the starting mix" }); }, pts.map((p) => `${p.year}`));
  ctx.onEnter(() => {
    const n = (path.node() as SVGPathElement).getTotalLength();
    path.attr("stroke-dasharray", `${n} ${n}`).attr("stroke-dashoffset", n).transition().duration(dur(ctx, 2400)).ease(d3.easeSinInOut).attr("stroke-dashoffset", 0).on("end", () => path.attr("stroke-dasharray", null));
    dots.attr("r", 0).transition().delay((p) => dur(ctx, 2400) * (p.i / (pts.length - 1))).duration(dur(ctx, 250)).attr("r", (p) => ([0, pts.length - 1].includes(p.i) ? 7 : 4.5));
    arrows.style("opacity", 0).transition().delay(dur(ctx, 2400)).duration(dur(ctx, 400)).style("opacity", 0.8);
  });
};
export default render;
