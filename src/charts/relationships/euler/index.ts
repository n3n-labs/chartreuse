import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, fillH, hint, edge as edgeOf } from "../../../lib/kit";

type Data = { sets: string[]; countries: { country: string; in: string[] }[] };
type C = { x: number; y: number; r: number };

// Area of the lens where two circles of radius a and b, d apart, overlap.
const lens = (a: number, b: number, d: number) => {
  if (d >= a + b) return 0; if (d <= Math.abs(a - b)) return Math.PI * Math.min(a, b) ** 2;
  const A = a * a * Math.acos((d * d + a * a - b * b) / (2 * d * a)), B = b * b * Math.acos((d * d + b * b - a * a) / (2 * d * b));
  return A + B - 0.5 * Math.sqrt((-d + a + b) * (d + a - b) * (d - a + b) * (d + a + b));
};
// The centre distance that gives a target overlap area (bisection; overlap shrinks as d grows).
const distFor = (a: number, b: number, area: number) => { let lo = Math.abs(a - b), hi = a + b; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (lens(a, b, m) > area) lo = m; else hi = m; } return (lo + hi) / 2; };
const rng = (s: number) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)), ((s ^= s >>> 16) >>> 0) / 4294967296);

const render: ChartRender = (ctx) => {
  const D = ctx.data as Data, S = D.sets;
  if (S.length < 2 || S.length > 3) throw new Error(`euler draws 2 or 3 sets; this data has ${S.length}${S.length ? ` (${S.join(", ")})` : ""}.${S.length > 3 ? " For 4 or more sets use upset-plot, which counts every combination as a bar." : ""}`);
  const rows = D.countries.filter((c) => c.in.some((s) => S.includes(s))), noun = hint<string>(ctx, "noun") ?? "members";
  const has = (c: { in: string[] }, s: string) => c.in.includes(s);
  const n = (f: (c: { in: string[] }) => boolean) => rows.filter(f).length;
  const cnt = S.map((s) => n((c) => has(c, s))), both = (i: number, j: number) => n((c) => has(c, S[i]) && has(c, S[j]));
  // how two sets sit, from their members: one wholly inside the other, apart, or overlapping by their shared members
  const rel = (i: number, j: number) => { const b = both(i, j); return b === 0 ? "apart" : b === Math.min(cnt[i], cnt[j]) ? "inside" : "overlap"; };
  // area-proportional circles: area = count × unit
  const narrow = ctx.width < 520; // phones (docs/mobile.md): 340 wide, the circles scaled to fit (areas stay proportional), names above and below
  const W = narrow ? 340 : 600, H = narrow ? fillH(ctx, 340, 440) : 380, unit = 1400, rad = (k: number) => Math.sqrt((k * unit) / Math.PI);
  const R = cnt.map(rad), target = (i: number, j: number) => distFor(R[i], R[j], both(i, j) * unit);
  const miss = (p: { x: number; y: number }, i: number, j: number, q: C) => { const d = Math.hypot(p.x - q.x, p.y - q.y), k = rel(i, j);
    return k === "inside" ? Math.max(0, d - Math.abs(R[i] - R[j])) : k === "apart" ? Math.max(0, R[i] + R[j] + 14 - d) : Math.abs(d - target(i, j)); };
  // the biggest set at the origin, the next to its right, the third where it best fits both (on the exact ring around a set it partly overlaps)
  const ord = d3.range(S.length).sort((a, b) => cnt[b] - cnt[a] || a - b), [a, b, t] = ord, c: C[] = [];
  c[a] = { x: 0, y: 0, r: R[a] };
  const rab = rel(a, b); c[b] = { x: rab === "inside" ? (R[a] - R[b]) * 0.5 : rab === "apart" ? R[a] + R[b] + 14 : target(a, b), y: 0, r: R[b] };
  if (t != null) {
    const cand: { x: number; y: number }[] = [];
    for (const j of [a, b]) if (rel(j, t) === "overlap") { const d = target(j, t); for (let i = 0; i < 720; i++) { const q = (i / 720) * Math.PI * 2; cand.push({ x: c[j].x + Math.cos(q) * d, y: c[j].y + Math.sin(q) * d }); } }
    if (!cand.length) for (let d = 0; d <= R[a] + R[b] + R[t] * 2 + 30; d += 2) for (let i = 0; i < 360; i++) { const q = (i / 360) * Math.PI * 2; cand.push({ x: c[a].x + Math.cos(q) * d, y: c[a].y + Math.sin(q) * d }); }
    let best = cand[0], bestErr = Infinity;
    for (const p of cand) { const e = miss(p, t, a, c[a]) + miss(p, t, b, c[b]) + Math.abs(p.y) * 0.001; if (e < bestErr) { bestErr = e; best = p; } }
    c[t] = { ...best, r: R[t] };
  }
  const ext = () => ({ x0: d3.min(c, (q) => q.x - q.r)!, x1: d3.max(c, (q) => q.x + q.r)!, y0: d3.min(c, (q) => q.y - q.r)!, y1: d3.max(c, (q) => q.y + q.r)! });
  // scale to fit (phones always; wider screens only when many members make big circles)
  let e = ext(); const k = Math.min(1, (W - (narrow ? 16 : 120)) / (e.x1 - e.x0), (H - (narrow ? 110 : 24)) / (e.y1 - e.y0)); c.forEach((q) => { q.x *= k; q.y *= k; q.r *= k; });
  // centre the drawing
  e = ext(); const ox = W / 2 - (e.x0 + e.x1) / 2 - (narrow ? 0 : 40), oy = H / 2 - (e.y0 + e.y1) / 2 + 6;
  c.forEach((q) => { q.x += ox; q.y += oy; });
  const circles = ord.map((i) => ({ s: S[i], c: c[i], i }));
  const g = ctx.svg(W, H);
  const g0 = g.append("g");
  const circ = g.insert("g", ":first-child").selectAll("circle").data(circles).join("circle").attr("cx", (q) => q.c.x).attr("cy", (q) => q.c.y).attr("r", (q) => q.c.r)
    .style("fill", (q) => ctx.ink(q.i)).style("fill-opacity", 0.12).style("stroke", (q) => ctx.ink(q.i)).attr("stroke-width", 2);
  // set names with counts, outside each circle: a free circle's name above it on its own side; a set wholly inside another gets its name
  // outside both, below, with a leader line
  const k45 = Math.SQRT1_2, mx = d3.mean(c, (q) => q.x)!, my = d3.mean(c, (q) => q.y)!, used = new Set<string>();
  const inside = (i: number) => ord.find((j) => j !== i && cnt[j] > cnt[i] && rel(i, j) === "inside");
  const nameAt = circles.map(({ c: q, i }) => {
    const out = inside(i);
    if (out != null) { const side = used.has("bl") ? 1 : -1; used.add(side < 0 ? "bl" : "br"); const C0 = c[out];
      const lab = narrow ? { x: side < 0 ? 40 : W - 40, y: H - 30 } : { x: C0.x + side * (C0.r + 10) * k45 + side * 4, y: C0.y + (C0.r + 10) * k45 + 4 };
      g0.append("line").attr("x1", q.x + side * q.r * k45).attr("y1", q.y + q.r * k45).attr("x2", lab.x - side * 4).attr("y2", lab.y - 8).style("stroke", ctx.ink(i)).attr("stroke-width", 1.2);
      return narrow ? { x: side < 0 ? 4 : W - 4, y: H - 22, a: side < 0 ? "start" : "end" } : { x: lab.x, y: lab.y + 4, a: side < 0 ? "end" : "start" }; }
    let low = S.length === 3 && q.y - my > q.r * 0.3, left = q.x <= mx;
    if (narrow) { const slot = [`${low ? "b" : "t"}${left ? "l" : "r"}`, "tl", "tr", "bl", "br"].find((z) => !used.has(z))!; used.add(slot); low = slot[0] === "b"; left = slot[1] === "l";
      return { x: left ? 4 : W - 4, y: low ? H - 22 : 16, a: left ? "start" : "end" }; }
    return low ? { x: q.x + (left ? -1 : 1) * q.r * 0.76, y: q.y + q.r * 0.8 + 12, a: left ? "end" : "start" } : left ? { x: q.x - q.r * 0.72, y: q.y - q.r * 0.78, a: "end" } : { x: q.x + q.r * 0.76, y: q.y - q.r * 0.8, a: "start" };
  });
  const nm = g.append("g").selectAll("g").data(circles).join("g").attr("transform", (_q, i) => `translate(${nameAt[i].x},${nameAt[i].y})`);
  nm.append("text").attr("text-anchor", (_q, i) => nameAt[i].a).style("font-size", "14px").style("font-weight", 800).style("fill", (q) => ctx.ink(q.i)).text((q) => q.s);
  nm.append("text").attr("class", "v").attr("y", 15).attr("text-anchor", (_q, i) => nameAt[i].a).style("font-size", "11px").text((q) => `${cnt[q.i]} ${noun}`);
  // one dot per member, spread evenly inside its exact region
  const inC = (p: { x: number; y: number }, q: C, m = 0) => Math.hypot(p.x - q.x, p.y - q.y) < q.r - m;
  const key = (p: { x: number; y: number }) => c.map((q) => (inC(p, q, 0) ? 1 : 0)).join("");
  // clearance from every circle's edge, in px (thin regions fall back to less)
  const edge = (p: { x: number; y: number }) => Math.min(...c.map((q) => Math.abs(Math.hypot(p.x - q.x, p.y - q.y) - q.r)));
  const rn = rng(11), grid: { x: number; y: number; k: string; e: number }[] = [];
  for (let gy = 4; gy < H; gy += 3.5) for (let gx = 4; gx < W; gx += 3.5) { const p = { x: gx + (rn() - 0.5) * 1.5, y: gy + (rn() - 0.5) * 1.5 }; const e = edge(p); if (e > 2) grid.push({ ...p, k: key(p), e }); }
  const regionOf = (m: { in: string[] }) => S.map((s) => (has(m, s) ? 1 : 0)).join("");
  const placed: { x: number; y: number; c: { country: string; in: string[] } }[] = [];
  const groups = d3.group(rows, regionOf), dr = Math.min(5.5, Math.sqrt(unit) * k * 0.2);
  for (const [kk, cs] of groups) {
    const inRegion = grid.filter((p) => p.k === kk); if (!inRegion.length) continue;
    const margin = [9, 7, 5, 3].find((m) => inRegion.filter((p) => p.e > m).length >= cs.length * 3) ?? 2, cand = inRegion.filter((p) => p.e > margin);
    // farthest-point sampling: each new dot goes where it is furthest from the dots already placed
    const centre = { x: d3.mean(cand, (p) => p.x)!, y: d3.mean(cand, (p) => p.y)! }, pick: { x: number; y: number }[] = [];
    const dist = cand.map((p) => Math.hypot(p.x - centre.x, p.y - centre.y) * 0.001);
    cs.slice().sort((a, b) => a.country.localeCompare(b.country)).forEach((m) => {
      let bi = 0; for (let i = 1; i < cand.length; i++) if (dist[i] > dist[bi]) bi = i;
      if (pick.length === 0) { bi = d3.minIndex(cand, (p) => Math.hypot(p.x - centre.x, p.y - centre.y)); }
      const p = cand[bi]; pick.push(p); placed.push({ x: p.x, y: p.y, c: m });
      cand.forEach((q, i) => (dist[i] = pick.length === 1 ? Math.hypot(q.x - p.x, q.y - p.y) : Math.min(dist[i], Math.hypot(q.x - p.x, q.y - p.y))));
    });
  }
  // a member takes the colour of the smallest set it belongs to (the innermost circle)
  const tone = (m: { in: string[] }) => d3.range(S.length).filter((i) => has(m, S[i])).sort((p, q) => cnt[p] - cnt[q] || p - q)[0];
  const dots = g.append("g").selectAll("circle").data(placed).join("circle").attr("cx", (p) => p.x).attr("cy", (p) => p.y).attr("r", dr)
    .style("fill", (p) => ctx.ink(tone(p.c))).style("stroke", edgeOf).attr("stroke-width", 1.2);
  const memb = (m: { in: string[] }) => S.filter((s) => has(m, s));
  const every = S.length === 3 ? "all three" : "both";
  bind(ctx, dots, (p) => ({ label: p.c.country, value: memb(p.c).join(" · "), note: `not in ${S.filter((s) => !has(p.c, s)).join(" or ") || `none: ${every}`}` }), (p) => memb(p.c).length);
  // region readouts, named from the sets ("A only", "A and B, not C", "In all three"); Play steps through them
  const nameOf = (code: string) => { const on = S.filter((_s, i) => code[i] === "1"), off = S.filter((_s, i) => code[i] !== "1");
    return on.length === 1 ? `${on[0]} only` : !off.length ? (S.length === 3 ? "In all three" : `${on[0]} and ${on[1]}`) : `${on.join(" and ")}, not ${off.join(" or ")}`; };
  const regions = [...groups.keys()].sort((p, q) => q.split("1").length - p.split("1").length || q.localeCompare(p)).map((code) => ({ label: nameOf(code), f: (m: { in: string[] }) => regionOf(m) === code }));
  const showRegion = (i: number) => { const rg = regions[i], members = rows.filter(rg.f); dots.style("opacity", (p) => (rg.f(p.c) ? 1 : 0.15)); ctx.detail({ label: rg.label, value: `${members.length} ${noun}`, note: members.map((m) => m.country).join(", ") }); };
  ctx.play(regions.length, showRegion, regions.map((rg) => rg.label));
  nm.style("cursor", "pointer").on("pointerenter", (_e, q) => { dots.style("opacity", (p) => (has(p.c, q.s) ? 1 : 0.15)); ctx.sound.pop(q.i); ctx.detail({ label: q.s, value: `${cnt[q.i]} ${noun}` }); })
    .on("pointerleave", () => dots.style("opacity", 1));
  ctx.onEnter(() => {
    circ.attr("r", 0).transition().duration(dur(ctx, 800)).delay((_q, i) => i * 220).ease(d3.easeBackOut.overshoot(1.2)).attr("r", (q) => q.c.r);
    dots.attr("r", 0).transition().delay((_p, i) => dur(ctx, 800) + i * 14).duration(dur(ctx, 300)).attr("r", dr);
    circles.forEach((_q, i) => d3.timeout(() => ctx.sound.pop(i * 2), dur(ctx, i * 220)));
  });
};
export default render;
