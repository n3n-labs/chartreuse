import * as d3 from "d3";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, clip, dur, num, hint } from "../../../lib/kit";

type Food = { food: string; group: string; kcal: number };
type Data = { year: number; foods: Food[] };
type Pt = [number, number];

const onInk = (ctx: Ctx, i: number) => { const t = ctx.tokens, fgDark = d3.lab(t.fg).l < d3.lab(t.paper).l; const dark = fgDark ? "var(--fg)" : "var(--paper)", light = fgDark ? "var(--paper)" : "var(--fg)"; return d3.lab(t[`ink${i}`] || t.fg).l > 60 ? dark : light; };
const rng = (s: number) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)), ((s ^= s >>> 16) >>> 0) / 4294967296);

/** Keep the part of a convex polygon where a·x <= b (Sutherland–Hodgman, one edge). */
function clipHalf(poly: Pt[], ax: number, ay: number, b: number): Pt[] {
  const out: Pt[] = [], inside = (p: Pt) => ax * p[0] + ay * p[1] <= b;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length], pi = inside(p), qi = inside(q);
    if (pi) out.push(p);
    if (pi !== qi) { const fp = ax * p[0] + ay * p[1] - b, fq = ax * q[0] + ay * q[1] - b, t = fp / (fp - fq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
  }
  return out;
}

/** A weighted Voronoi map (power diagram) of `outer`, with each cell's area close to its share of `values`. */
function voronoiMap(outer: Pt[], values: number[], seed: number, iters = 260): Pt[][] {
  const n = values.length, A = Math.abs(d3.polygonArea(outer)), tot = d3.sum(values), target = values.map((v) => (v / tot) * A), r = rng(seed);
  const [[x0, y0], [x1, y1]] = [[d3.min(outer, (p) => p[0])!, d3.min(outer, (p) => p[1])!], [d3.max(outer, (p) => p[0])!, d3.max(outer, (p) => p[1])!]];
  const P: Pt[] = values.map(() => { for (;;) { const p: Pt = [x0 + r() * (x1 - x0), y0 + r() * (y1 - y0)]; if (d3.polygonContains(outer, p)) return p; } });
  const w = values.map(() => A / n / Math.PI / 4);
  let cells: Pt[][] = [];
  const build = () => P.map((p, i) => { let c = outer.slice(); for (let j = 0; j < n && c.length; j++) { if (j === i) continue; const q = P[j];
    c = clipHalf(c, 2 * (q[0] - p[0]), 2 * (q[1] - p[1]), q[0] * q[0] + q[1] * q[1] - p[0] * p[0] - p[1] * p[1] + w[i] - w[j]); } return c; });
  for (let it = 0; it < iters; it++) {
    cells = build();
    cells.forEach((c, i) => { if (c.length > 2) P[i] = d3.polygonCentroid(c); });
    cells = build();
    cells.forEach((c, i) => { const a = c.length > 2 ? Math.abs(d3.polygonArea(c)) : 1e-6, k = Math.sqrt(target[i] / a), rr = Math.sqrt(Math.max(w[i], 1e-6)) * Math.min(1.3, Math.max(0.75, k)); w[i] = rr * rr; });
    // no site may out-weigh a neighbour so much that it swallows it
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { if (i === j) continue; const dx = P[i][0] - P[j][0], dy = P[i][1] - P[j][1], d2 = dx * dx + dy * dy; if (w[i] - w[j] > 0.9 * d2) w[i] = w[j] + 0.9 * d2; }
  }
  return build();
}

const render: ChartRender = (ctx) => {
  const { year, foods } = ctx.data as Data, total = d3.sum(foods, (f) => f.kcal), fk = num(ctx, "kcal");
  // groups in the hinted order, then any others in data order; at most five, so inks stay in range
  const seen = [...new Set(foods.map((f) => f.group))], hinted = (hint<string[]>(ctx, "groups") || []).filter((n) => seen.includes(n));
  const GROUPS = [...hinted, ...seen.filter((n) => !hinted.includes(n))].slice(0, 6);
  // phones (docs/mobile.md): a 340-wide drawing, the circle centred on top, the key in two columns under it
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, R = narrow ? 164 : 204, cx = narrow ? W / 2 : 236, cy = narrow ? R + 6 : 226;
  const nG = new Set(foods.map((f) => f.group)).size, H = narrow ? cy + R + 34 + Math.ceil(Math.min(6, nG) / 2) * 42 + 8 : 440, g = ctx.svg(W, H);
  const circle: Pt[] = d3.range(72).map((k) => [cx + Math.cos((k / 72) * Math.PI * 2) * R, cy + Math.sin((k / 72) * Math.PI * 2) * R]);
  const groups = GROUPS.map((name, gi) => ({ name, gi, items: foods.filter((f) => f.group === name) })).filter((gp) => gp.items.length);
  const gPolys = voronoiMap(circle, groups.map((gp) => d3.sum(gp.items, (f) => f.kcal)), 11);
  type Cell = { f: Food; gi: number; poly: Pt[]; c: Pt; a: number };
  const cells: Cell[] = groups.flatMap((gp, k) => { const polys = gp.items.length > 1 ? voronoiMap(gPolys[k], gp.items.map((f) => f.kcal), 23 + k) : [gPolys[k]];
    return gp.items.map((f, j) => ({ f, gi: gp.gi, poly: polys[j], c: d3.polygonCentroid(polys[j]), a: Math.abs(d3.polygonArea(polys[j])) })); });
  const line = d3.line().curve(d3.curveLinearClosed);

  const root = g.append("g");
  const cell = root.selectAll("path.cell").data(cells).join("path").attr("class", "cell").attr("d", (c) => line(c.poly)).style("fill", (c) => ctx.ink(c.gi))
    .style("fill-opacity", (c) => 0.62 + 0.38 * (c.f.kcal / d3.max(cells.filter((q) => q.gi === c.gi), (q) => q.f.kcal)!)).style("stroke", "var(--surface)").attr("stroke-width", 1.5).attr("stroke-linejoin", "round");
  // group borders on top, thicker
  root.selectAll("path.grp").data(gPolys).join("path").attr("class", "grp").attr("d", (p) => line(p)).style("fill", "none").style("stroke", "var(--surface)").attr("stroke-width", 4).attr("stroke-linejoin", "round").style("pointer-events", "none");
  root.append("circle").attr("cx", cx).attr("cy", cy).attr("r", R + 1).style("fill", "none").style("stroke", "var(--surface)").attr("stroke-width", 4).style("pointer-events", "none");
  // labels where the cell has room
  const lab = root.selectAll("g.lab").data(cells.filter((c) => (narrow ? c.a > 2000 && c.f.food.length <= Math.max(4, Math.floor(Math.sqrt(c.a) / 6)) : c.a > 1500))).join("g").attr("class", "lab").attr("transform", (c) => `translate(${c.c[0]},${c.c[1]})`).style("pointer-events", "none");
  lab.append("text").attr("class", "lab").attr("text-anchor", "middle").attr("y", -2).style("font-weight", 600).style("font-size", (c) => (c.a > 6000 ? "13px" : "10px")).style("fill", (c) => onInk(ctx, c.gi))
    .text((c) => clip(c.f.food, Math.max(4, Math.floor(Math.sqrt(c.a) / 6))));
  lab.append("text").attr("class", "v").attr("text-anchor", "middle").attr("y", 11).style("font-size", (c) => (c.a > 6000 ? "11px" : "9px")).style("fill", (c) => onInk(ctx, c.gi)).text((c) => fk.short(c.f.kcal));

  // key, with each group's calories
  const key = g.append("g").attr("transform", narrow ? `translate(4,${cy + R + 34})` : `translate(${cx + R + 30},${cy - 92})`).selectAll("g").data(groups).join("g").attr("transform", (_gp, i) => (narrow ? `translate(${(i % 2) * 170},${Math.floor(i / 2) * 42})` : `translate(0,${i * 42})`)).style("cursor", "pointer");
  key.append("rect").attr("width", 12).attr("height", 12).attr("rx", 3).attr("y", -10).style("fill", (gp) => ctx.ink(gp.gi));
  key.append("text").attr("class", "lab").attr("x", 20).style("font-weight", 600).text((gp) => gp.name);
  key.append("text").attr("class", "v").attr("x", 20).attr("y", 15).style("font-size", "11px").style("fill", "var(--muted)").text((gp) => `${fk.short(d3.sum(gp.items, (f) => f.kcal))} · ${Math.round((d3.sum(gp.items, (f) => f.kcal) / total) * 100)}%`);
  g.append("text").attr("class", "lab").attr("x", narrow ? 4 : cx + R + 30).attr("y", narrow ? cy + R + 34 + Math.ceil(groups.length / 2) * 42 : cy + 132).style("fill", "var(--muted)").text(`${fk(total)} in all`);

  const info = (c: Cell) => ({ label: c.f.food, value: fk(c.f.kcal), note: `${((c.f.kcal / total) * 100).toFixed(1)}% of the total · ${c.f.group}, ${year}` });
  bind(ctx, cell, info, (c) => c.gi);
  const focus = (gi: number | null) => cell.style("opacity", (c) => (gi == null || c.gi === gi ? 1 : 0.25));
  cell.on("pointerenter.f", (_e, c) => focus(c.gi)).on("pointerleave.f", () => focus(null));
  key.on("pointerenter", (_e, gp) => focus(gp.gi)).on("pointerleave", () => focus(null));
  ctx.play(groups.length, (i) => { focus(groups[i].gi); const s = d3.sum(groups[i].items, (f) => f.kcal); ctx.detail({ label: groups[i].name, value: fk(s), note: `${Math.round((s / total) * 100)}% of the total` }); }, groups.map((gp) => gp.name));

  ctx.onEnter(() => {
    // cells bloom out of their own centres, one food group at a time
    cell.attr("transform", (c) => `translate(${c.c[0]},${c.c[1]}) scale(0.01) translate(${-c.c[0]},${-c.c[1]})`).transition().duration(dur(ctx, 650))
      .delay((c) => groups.findIndex((gp) => gp.gi === c.gi) * 260 + Math.random() * 120).ease(d3.easeBackOut.overshoot(1.3)).attr("transform", "translate(0,0) scale(1)")
      .on("start", (c) => { if (c === cells.find((q) => q.gi === c.gi)) ctx.sound.pop(c.gi); });
    lab.style("opacity", 0).transition().delay(dur(ctx, groups.length * 260 + 500)).duration(dur(ctx, 300)).style("opacity", 1);
  });
};
export default render;
