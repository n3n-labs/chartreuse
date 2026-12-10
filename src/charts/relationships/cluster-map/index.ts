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

  // the key: every cluster with its count, the lead first and marked, in a panel at the top left
  const fmtP = d3.format(".0%"), kRow = 18, LW = narrow ? W - 16 : 200, LH = groups.length * kRow + 14;
  const key = g.append("g").attr("transform", "translate(8,8)");
  key.append("rect").attr("width", LW).attr("height", LH).attr("rx", 6).style("fill", "var(--surface)").style("fill-opacity", 0.85).style("stroke", "var(--grid)");
  const kr = key.selectAll("g").data(groups).join("g").attr("transform", (_g, k) => `translate(0,${10 + k * kRow})`);
  kr.filter((_g, k) => k === lead).append("rect").attr("x", 4).attr("y", -1).attr("width", LW - 8).attr("height", kRow - 2).attr("rx", 3).style("fill", ink(lead)).style("fill-opacity", 0.18);
  kr.append("circle").attr("cx", 14).attr("cy", kRow / 2 - 1).attr("r", 4).style("fill", (_g, k) => ink(k));
  kr.append("text").attr("class", "lab").attr("x", 24).attr("y", kRow / 2 + 3).style("font-size", "11.5px").style("font-weight", (_g, k) => (k === lead ? 700 : 400)).text((c) => clip(c, narrow ? 34 : 20));
  kr.append("text").attr("class", "v").attr("x", LW - 10).attr("y", kRow / 2 + 3).attr("text-anchor", "end").style("font-size", "11px").style("fill", (_g, k) => (k === lead ? ink(lead) : "var(--muted)")).text((_g, k) => String(counts[k]));

  // the map: fitted beside the key (wide frames) or under it, with a margin for the chips
  const pad = narrow ? 24 : 34, mx0 = wide ? LW + 24 : 0, my0 = wide ? 8 : LH + 20, bottom = H - 26;
  const xe = d3.extent(pts, (p) => p.x) as [number, number], ye = d3.extent(pts, (p) => p.y) as [number, number];
  // an embedding's axes mean nothing on their own, so the map may stretch up to 1.6 times one way to fill the frame
  const sx = (W - mx0 - 2 * pad) / (xe[1] - xe[0] || 1), sy = (bottom - my0 - 2 * pad) / (ye[1] - ye[0] || 1), kx = Math.min(sx, sy * 1.6), ky = Math.min(sy, sx * 1.6);
  const ox = mx0 + (W - mx0 - (xe[1] - xe[0]) * kx) / 2, oy = my0 + (bottom - my0 - (ye[1] - ye[0]) * ky) / 2;
  pts.forEach((p) => { p.px = ox + (p.x - xe[0]) * kx; p.py = oy + (ye[1] - p.y) * ky; });
  const hasS = pts.some((p) => Number.isFinite(p.s) && p.s > 0), rS = d3.scaleSqrt().domain([0, d3.max(pts, (p) => (Number.isFinite(p.s) ? p.s : 0)) || 1]).range([1.5, narrow ? 7 : 9]);
  const base = Math.max(1.6, Math.min(narrow ? 3 : 3.6, 900 / Math.sqrt(n) / 18)), rad = (p: (typeof pts)[number]) => (hasS && Number.isFinite(p.s) ? rS(Math.max(0, p.s)) : base);

  // glow
  const uid = Math.random().toString(36).slice(2, 8), defs = g.append("defs");
  const blur = (name: string, sd: number) => { defs.append("filter").attr("id", `cm-${name}-${uid}`).attr("x", "-50%").attr("y", "-50%").attr("width", "200%").attr("height", "200%").append("feGaussianBlur").attr("stdDeviation", sd); return `url(#cm-${name}-${uid})`; };
  const GLOW = blur("glow", 3.2), NEON = blur("neon", 4);

  // each cluster's centre, and an invisible hull that carries the cluster's hover
  const centre = groups.map((_g, k) => { const P = pts.filter((p) => p.c === k); return P.length ? [d3.mean(P, (p) => p.px)!, d3.mean(P, (p) => p.py)!] as [number, number] : [W / 2, H / 2] as [number, number]; });
  const hullOf = (k: number) => { const P = pts.filter((p) => p.c === k).map((p) => [p.px, p.py] as [number, number]); const h0 = P.length >= 3 ? d3.polygonHull(P) : null, h = h0 && Math.abs(d3.polygonArea(h0)) > 4 ? h0 : null;
    const [cx, cy] = centre[k]; if (!h) return { d: `M${cx - 14},${cy}a14,14 0 1,0 28,0a14,14 0 1,0 -28,0`, cx, cy };
    return { d: d3.line().curve(d3.curveCatmullRomClosed.alpha(0.8))(h) ?? "", cx, cy }; };
  const hulls = groups.map((_g, k) => ({ k, ...hullOf(k) }));
  const HG = g.append("g");
  const hull = HG.selectAll<SVGPathElement, (typeof hulls)[number]>("path").data(hulls).join("path").attr("d", (h) => h.d).style("fill", "transparent").style("stroke", "none");

  // threads: each point to its two nearest neighbours in its cluster, and every cluster's centre to the hub in the middle
  type P2 = (typeof pts)[number];
  const links: { a: P2; b: P2 }[] = [];
  groups.forEach((_g, k) => { const P = pts.filter((p) => p.c === k), seen = new Set<string>();
    P.forEach((a) => { P.filter((b) => b !== a).map((b) => ({ b, d: (a.px - b.px) ** 2 + (a.py - b.py) ** 2 })).sort((x, y) => x.d - y.d).slice(0, 2)
      .forEach(({ b }) => { const id = a.i < b.i ? `${a.i}-${b.i}` : `${b.i}-${a.i}`; if (!seen.has(id)) { seen.add(id); links.push({ a, b }); } }); }); });
  const hub: [number, number] = [d3.mean(centre, (c) => c[0])!, d3.mean(centre, (c) => c[1])!];
  const LKG = g.append("g").style("pointer-events", "none");
  const spoke = LKG.selectAll<SVGPathElement, number>("path.s").data(groups.map((_g, k) => k).filter((k) => counts[k])).join("path").attr("class", "s")
    .attr("d", (k) => { const [x, y] = centre[k], mx = (x + hub[0]) / 2 + (y - hub[1]) * 0.18, my = (y + hub[1]) / 2 - (x - hub[0]) * 0.18; return `M${hub[0]},${hub[1]}Q${mx},${my} ${x},${y}`; })
    .style("fill", "none").style("stroke", (k) => ink(k)).attr("stroke-width", (k) => (k === lead ? 1.4 : 0.9)).style("stroke-opacity", (k) => (k === lead ? 0.7 : 0.4));
  const link = LKG.selectAll<SVGLineElement, (typeof links)[number]>("line").data(links).join("line").attr("x1", (l) => l.a.px).attr("y1", (l) => l.a.py).attr("x2", (l) => l.b.px).attr("y2", (l) => l.b.py)
    .style("stroke", (l) => ink(l.a.c)).attr("stroke-width", 0.6).style("stroke-opacity", (l) => (l.a.c === lead ? 0.5 : 0.3));

  // points: a soft glow under each, then the dot; the lead cluster on top
  const order = [...pts].sort((a, b) => Number(a.c === lead) - Number(b.c === lead));
  const glow = g.append("g").attr("filter", GLOW).style("pointer-events", "none").selectAll("circle").data(order).join("circle").attr("cx", (p) => p.px).attr("cy", (p) => p.py).attr("r", (p) => rad(p) * 1.8)
    .style("fill", (p) => ink(p.c)).style("opacity", (p) => (p.c === lead ? 0.55 : 0.35));
  const dotG = g.append("g");
  const dot = dotG.selectAll<SVGCircleElement, P2>("circle").data(order).join("circle")
    .attr("cx", (p) => p.px).attr("cy", (p) => p.py).attr("r", rad).style("fill", (p) => ink(p.c)).style("opacity", (p) => (p.c === lead ? 1 : 0.8));
  // the hub: a bright node with the total
  const HB = g.append("g").attr("transform", `translate(${hub[0]},${hub[1]})`).style("pointer-events", "none");
  HB.append("circle").attr("r", 18).style("fill", ink(lead)).style("opacity", 0.45).attr("filter", GLOW);
  HB.append("circle").attr("r", 12).style("fill", ink(lead));
  HB.append("text").attr("class", "v").attr("text-anchor", "middle").attr("dy", "0.35em").style("font-size", "10px").style("font-weight", 700).style("fill", "var(--surface)").text(n >= 1000 ? d3.format(".2~s")(n) : String(n));
  HB.append("text").attr("class", "lab").attr("text-anchor", "middle").attr("y", 28).style("font-size", "11.5px").style("font-weight", 700).style("paint-order", "stroke").style("stroke", "var(--surface)").attr("stroke-width", 4).text(`all ${noun}`);

  // chips: each cluster's name and share in a rounded tag with a thin glowing edge in its ink, nudged apart
  type L = { k: number; x: number; y: number; w: number; t: string };
  const fs = narrow ? 10.5 : 11, chipH = fs + 8;
  const labs: L[] = hulls.filter((h) => groups[h.k] !== OTHER && counts[h.k]).map((h) => { const t = `${clip(groups[h.k], narrow ? 22 : 26)} ${fmtP(counts[h.k] / n)}`; return { k: h.k, x: h.cx, y: h.cy, w: t.length * fs * 0.56 + 14, t }; });
  const avoid = { x: hub[0], y: hub[1] + 12, w: 90, h: 50 };
  for (let it = 0; it < 60; it++) { for (const a of labs) { for (const b of labs) { if (a === b) continue;
      if (Math.abs(a.x - b.x) < (a.w + b.w) / 2 + 4 && Math.abs(a.y - b.y) < chipH + 4) { const dy = a.y <= b.y ? -1 : 1; a.y += dy * 1.5; b.y -= dy * 1.5; } }
    if (Math.abs(a.x - avoid.x) < (a.w + avoid.w) / 2 && Math.abs(a.y - avoid.y) < (chipH + avoid.h) / 2) a.y += a.y < avoid.y ? -2 : 2; } }
  labs.forEach((l) => { l.x = Math.max(mx0 + l.w / 2 + 4, Math.min(W - l.w / 2 - 4, l.x)); l.y = Math.max(my0 + chipH, Math.min(bottom - chipH, l.y)); });
  const LG = g.append("g").style("pointer-events", "none");
  const lab = LG.selectAll<SVGGElement, L>("g").data(labs).join("g").attr("transform", (l) => `translate(${l.x},${l.y})`);
  lab.append("rect").attr("x", (l) => -l.w / 2).attr("y", -chipH / 2).attr("width", (l) => l.w).attr("height", chipH).attr("rx", chipH / 2).style("fill", "none").style("stroke", (l) => ink(l.k)).attr("stroke-width", 3).style("stroke-opacity", (l) => (l.k === lead ? 0.8 : 0.45)).attr("filter", NEON);
  lab.append("rect").attr("x", (l) => -l.w / 2).attr("y", -chipH / 2).attr("width", (l) => l.w).attr("height", chipH).attr("rx", chipH / 2).style("fill", "var(--surface)").style("fill-opacity", 0.9).style("stroke", (l) => ink(l.k)).attr("stroke-width", (l) => (l.k === lead ? 1.5 : 1));
  lab.append("text").attr("class", "lab").attr("text-anchor", "middle").attr("dy", "0.35em").style("font-size", `${fs}px`).style("font-weight", (l) => (l.k === lead ? 700 : 600)).style("fill", (l) => (l.k === lead ? ink(l.k) : "var(--fg)")).text((l) => l.t);
  g.append("text").attr("class", "lab").attr("x", 8).attr("y", H - 8).style("font-size", "11px").style("fill", "var(--muted)").text(`${n} ${noun} in ${groups.filter((x) => x !== OTHER).length} clusters${groups.includes(OTHER) ? `, ${counts[groups.indexOf(OTHER)]} in no named cluster` : ""}; nearer means more alike`);

  // hover: a point, or a cluster
  bind(ctx, dot, (p) => ({ label: p.label || groups[p.c], value: groups[p.c], note: p.label ? `${counts[p.c]} ${noun} in this cluster` : undefined }), (p) => p.c);
  bind(ctx, hull, (h) => { const ex = [...new Set(pts.filter((p) => p.c === h.k && p.label).map((p) => p.label))].slice(0, 3);
    return { label: groups[h.k], value: `${counts[h.k]} ${noun}, ${fmtP(counts[h.k] / n)}`, note: ex.length ? `e.g. ${ex.join("; ")}` : undefined }; }, (h) => h.k);
  const rest = () => { dot.style("opacity", (p) => (p.c === lead ? 1 : 0.8)); glow.style("opacity", (p) => (p.c === lead ? 0.55 : 0.35)); link.style("stroke-opacity", (l) => (l.a.c === lead ? 0.5 : 0.3)); };
  hull.on("pointerenter.l", (_e, h) => { dot.style("opacity", (p) => (p.c === h.k ? 1 : 0.12)); glow.style("opacity", (p) => (p.c === h.k ? 0.7 : 0.05)); link.style("stroke-opacity", (l) => (l.a.c === h.k ? 0.7 : 0.05)); })
    .on("pointerleave.l", rest);

  // the entry: points drift in from the middle and settle into their clusters, then each hull closes, largest first
  ctx.onEnter(() => {
    ctx.sound.appear(); if (ctx.reduced) return;
    const cx = hub[0], cy = hub[1], T = dur(ctx, 1400);
    dot.attr("cx", (p) => cx + (p.px - cx) * 0.08 + (Math.random() - 0.5) * 40).attr("cy", (p) => cy + (p.py - cy) * 0.08 + (Math.random() - 0.5) * 40).style("opacity", 0)
      .transition().delay((p) => (p.i % 40) * 12).duration(T).ease(d3.easeCubicOut).attr("cx", (p) => p.px).attr("cy", (p) => p.py).style("opacity", (p) => (p.c === lead ? 0.95 : 0.7));
    glow.style("opacity", 0).transition().delay(T).duration(dur(ctx, 600)).style("opacity", (p) => (p.c === lead ? 0.55 : 0.35));
    link.style("opacity", 0).transition().delay((l) => T + 200 + l.a.c * 220).duration(dur(ctx, 500)).style("opacity", 1);
    spoke.each(function () { const L = (this as SVGPathElement).getTotalLength?.() ?? 0; d3.select(this).attr("stroke-dasharray", `${L} ${L}`).attr("stroke-dashoffset", L); })
      .transition().delay((k) => T + 200 + k * 220).duration(dur(ctx, 600)).attr("stroke-dashoffset", 0).on("start", (k) => ctx.sound.highlight(k)).on("end", function () { d3.select(this).attr("stroke-dasharray", null); });
    lab.style("opacity", 0).transition().delay((l) => T + 300 + l.k * 220).duration(dur(ctx, 400)).style("opacity", 1);
    setTimeout(() => ctx.sound.done(), T + 400 + groups.length * 220);
  });
};
export default render;
