import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, hint, fillH, clip } from "../../../lib/kit";

// Cluster map: points on a 2D map (an embedding, two measures) grouped into labelled clusters, each wrapped in a soft hull
// with its name and size. The largest cluster leads; the rest recede. On entry the points drift in from the middle and
// gather into their clusters, then the hulls close around them.

type Pt = { x?: number; y?: number; cluster?: string | null; label?: string | null; size?: number | null };
type Data = { points?: Pt[]; clusters?: string[] } | Pt[];

const OTHER = "Other";

const render: ChartRender = (ctx) => {
  const D = ctx.data as Data;
  const raw = (Array.isArray(D) ? D : D.points ?? []).filter((p) => p && Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.y)));
  const narrow = ctx.width < 520, wide = !!ctx.height && ctx.height < ctx.width * 0.8 && !narrow, W = narrow ? 360 : wide ? 860 : 600;
  if (raw.length < 2) { const g = ctx.svg(W, 200); g.append("text").attr("class", "lab").attr("x", W / 2).attr("y", 100).attr("text-anchor", "middle").text("A cluster map needs at least two points with x and y"); return; }
  const H = fillH(ctx, W, narrow ? 520 : wide ? 440 : 520, 1300), g = ctx.svg(W, H);
  const noun = hint<string>(ctx, "noun") ?? "points";

  // clusters by size; past six the smallest share "Other"; points with no cluster join "Other" too
  const sizes = d3.rollups(raw, (v) => v.length, (p) => (p.cluster != null && String(p.cluster) !== "" ? String(p.cluster) : OTHER)).sort((a, b) => b[1] - a[1]);
  const named = sizes.map(([c]) => c).filter((c) => c !== OTHER), keep = named.length > 6 || sizes.some(([c]) => c === OTHER) ? named.slice(0, 5) : named;
  const groupOf = (p: Pt) => { const c = p.cluster != null && String(p.cluster) !== "" ? String(p.cluster) : OTHER; return keep.includes(c) ? c : OTHER; };
  const groups = [...keep, ...(raw.some((p) => !keep.includes(groupOf(p)) || groupOf(p) === OTHER) ? [OTHER] : [])];
  const pts = raw.map((p, i) => ({ x: Number(p.x), y: Number(p.y), c: groups.indexOf(groupOf(p)), label: p.label != null ? String(p.label) : "", s: Number(p.size), i, px: 0, py: 0 }));
  const lead = 0, ink = (k: number) => (groups[k] === OTHER ? ctx.rest : ctx.ink(k));
  const counts = groups.map((_g, k) => pts.filter((p) => p.c === k).length), n = pts.length;

  // the map: equal scales on both axes (distance means the same both ways), fitted with a margin for the labels
  const pad = narrow ? 26 : 34, top = 16, bottom = H - 30;
  const xe = d3.extent(pts, (p) => p.x) as [number, number], ye = d3.extent(pts, (p) => p.y) as [number, number];
  // an embedding's axes mean nothing on their own, so the map may stretch up to 1.6 times one way to fill the frame
  const sx = (W - 2 * pad) / (xe[1] - xe[0] || 1), sy = (bottom - top - 2 * pad - 30) / (ye[1] - ye[0] || 1), kx = Math.min(sx, sy * 1.6), ky = Math.min(sy, sx * 1.6);
  const ox = (W - (xe[1] - xe[0]) * kx) / 2, oy = top + 30 + (bottom - top - 30 - (ye[1] - ye[0]) * ky) / 2;
  pts.forEach((p) => { p.px = ox + (p.x - xe[0]) * kx; p.py = oy + (ye[1] - p.y) * ky; });
  const hasS = pts.some((p) => Number.isFinite(p.s) && p.s > 0), rS = d3.scaleSqrt().domain([0, d3.max(pts, (p) => (Number.isFinite(p.s) ? p.s : 0)) || 1]).range([1.5, narrow ? 7 : 9]);
  const base = Math.max(1.6, Math.min(narrow ? 3.4 : 4, 900 / Math.sqrt(n) / 18)), rad = (p: (typeof pts)[number]) => (hasS && Number.isFinite(p.s) ? rS(Math.max(0, p.s)) : base);

  // hulls: the convex hull of each cluster's points, padded and smoothed; a cluster of one or two points gets a circle
  const hullOf = (k: number) => { const P = pts.filter((p) => p.c === k).map((p) => [p.px, p.py] as [number, number]); const h0 = P.length >= 3 ? d3.polygonHull(P) : null, h = h0 && Math.abs(d3.polygonArea(h0)) > 4 ? h0 : null;
    if (!h) { const [cx, cy] = [d3.mean(P, (q) => q[0])!, d3.mean(P, (q) => q[1])!]; return { d: `M${cx - 14},${cy}a14,14 0 1,0 28,0a14,14 0 1,0 -28,0`, cx, cy, top: cy - 14 }; }
    const c = d3.polygonCentroid(h), grow = narrow ? 9 : 12, out = h.map(([x, y]) => { const dx = x - c[0], dy = y - c[1], L = Math.hypot(dx, dy) || 1; return [x + (dx / L) * grow, y + (dy / L) * grow] as [number, number]; });
    return { d: d3.line().curve(d3.curveCatmullRomClosed.alpha(0.8))(out) ?? "", cx: c[0], cy: c[1], top: d3.min(out, (q) => q[1])! }; };
  const hulls = groups.map((_g, k) => ({ k, ...hullOf(k) }));
  const HG = g.append("g");
  const hull = HG.selectAll<SVGPathElement, (typeof hulls)[number]>("path").data(hulls.filter((h) => groups[h.k] !== OTHER)).join("path").attr("d", (h) => h.d)
    .style("fill", (h) => ink(h.k)).style("fill-opacity", (h) => (h.k === lead ? 0.16 : 0.07)).style("stroke", (h) => ink(h.k)).style("stroke-opacity", (h) => (h.k === lead ? 0.9 : 0.45)).attr("stroke-width", (h) => (h.k === lead ? 1.6 : 1));

  // points, the lead cluster on top
  const dotG = g.append("g");
  const dot = dotG.selectAll<SVGCircleElement, (typeof pts)[number]>("circle").data([...pts].sort((a, b) => Number(a.c === lead) - Number(b.c === lead))).join("circle")
    .attr("cx", (p) => p.px).attr("cy", (p) => p.py).attr("r", rad).style("fill", (p) => ink(p.c)).style("opacity", (p) => (p.c === lead ? 0.95 : 0.7));

  // labels: name and share at the top of each hull, kept inside the frame and nudged apart
  const fmtP = d3.format(".0%");
  type L = { k: number; x: number; y: number; w: number; lines: string[] };
  const chars = narrow ? 16 : 22;
  const wrap2 = (s: string) => { const w = s.split(/\s+/), out: string[] = []; let cur = ""; for (const x of w) { if (cur && (cur + " " + x).length > chars) { out.push(cur); cur = x; } else cur = cur ? cur + " " + x : x; } if (cur) out.push(cur); return out.length > 2 ? [out[0], clip(out.slice(1).join(" "), chars)] : out; };
  const labs: L[] = hulls.filter((h) => groups[h.k] !== OTHER).map((h) => { const lines = wrap2(groups[h.k]); return { k: h.k, x: h.cx, y: h.top - 6 - (lines.length - 1) * 13, w: Math.max(...lines.map((l) => l.length)) * 6.6 + 8, lines }; });
  for (let it = 0; it < 30; it++) for (const a of labs) for (const b of labs) { if (a === b) continue; const ah = a.lines.length * 13 + 16, bh = b.lines.length * 13 + 16;
    if (Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (ah + bh) / 2) { const dy = a.y <= b.y ? -1 : 1; a.y += dy * 1.5; b.y -= dy * 1.5; } }
  labs.forEach((l) => { l.x = Math.max(l.w / 2 + 4, Math.min(W - l.w / 2 - 4, l.x)); l.y = Math.max(14, Math.min(H - 40, l.y)); });
  const LG = g.append("g").style("pointer-events", "none");
  const lab = LG.selectAll<SVGTextElement, L>("text").data(labs).join("text").attr("class", "lab").attr("text-anchor", "middle").style("font-size", narrow ? "11.5px" : "12.5px")
    .style("font-weight", (l) => (l.k === lead ? 700 : 600)).style("paint-order", "stroke").style("stroke", "var(--surface)").attr("stroke-width", 4).attr("stroke-linejoin", "round")
    .each(function (l) { const t = d3.select(this); l.lines.forEach((s, i) => t.append("tspan").attr("x", l.x).attr("y", l.y + i * 13).text(s));
      t.append("tspan").attr("class", "v").attr("x", l.x).attr("y", l.y + l.lines.length * 13).style("font-size", "11px").style("font-weight", l.k === lead ? 700 : 400).style("fill", l.k === lead ? ink(l.k) : "var(--muted)").text(`${counts[l.k]} · ${fmtP(counts[l.k] / n)}`); });
  g.append("text").attr("class", "lab").attr("x", 8).attr("y", H - 8).style("font-size", "11px").style("fill", "var(--muted)").text(`${n} ${noun} in ${groups.filter((x) => x !== OTHER).length} clusters${groups.includes(OTHER) ? `, ${counts[groups.indexOf(OTHER)]} in no named cluster` : ""}; nearer means more alike`);

  // hover: a point, or a cluster
  bind(ctx, dot, (p) => ({ label: p.label || groups[p.c], value: groups[p.c], note: p.label ? `${counts[p.c]} ${noun} in this cluster` : undefined }), (p) => p.c);
  bind(ctx, hull, (h) => { const ex = [...new Set(pts.filter((p) => p.c === h.k && p.label).map((p) => p.label))].slice(0, 3);
    return { label: groups[h.k], value: `${counts[h.k]} ${noun}, ${fmtP(counts[h.k] / n)}`, note: ex.length ? `e.g. ${ex.join("; ")}` : undefined }; }, (h) => h.k);
  hull.on("pointerenter.l", (_e, h) => { dot.style("opacity", (p) => (p.c === h.k ? 1 : 0.15)); hull.style("fill-opacity", (x) => (x === h ? 0.22 : 0.03)); })
    .on("pointerleave.l", () => { dot.style("opacity", (p) => (p.c === lead ? 0.95 : 0.7)); hull.style("fill-opacity", (x) => (x.k === lead ? 0.16 : 0.07)); });

  // the entry: points drift in from the middle and settle into their clusters, then each hull closes, largest first
  ctx.onEnter(() => {
    ctx.sound.appear(); if (ctx.reduced) return;
    const cx = W / 2, cy = (top + bottom) / 2, T = dur(ctx, 1400);
    dot.attr("cx", (p) => cx + (p.px - cx) * 0.08 + (Math.random() - 0.5) * 40).attr("cy", (p) => cy + (p.py - cy) * 0.08 + (Math.random() - 0.5) * 40).style("opacity", 0)
      .transition().delay((p) => (p.i % 40) * 12).duration(T).ease(d3.easeCubicOut).attr("cx", (p) => p.px).attr("cy", (p) => p.py).style("opacity", (p) => (p.c === lead ? 0.95 : 0.7));
    hull.style("opacity", 0).transition().delay((h) => T + 200 + h.k * 220).duration(dur(ctx, 500)).style("opacity", 1).on("start", (h) => ctx.sound.highlight(h.k));
    lab.style("opacity", 0).transition().delay((l) => T + 300 + l.k * 220).duration(dur(ctx, 400)).style("opacity", 1);
    setTimeout(() => ctx.sound.done(), T + 400 + groups.length * 220);
  });
};
export default render;
