import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, fillH } from "../../../lib/kit";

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
  const D = ctx.data as Data, [EU, NATO, COE] = D.sets;
  const has = (c: { in: string[] }, s: string) => c.in.includes(s);
  const n = (f: (c: { in: string[] }) => boolean) => D.countries.filter(f).length;
  const nE = n((c) => has(c, EU)), nN = n((c) => has(c, NATO)), nC = n((c) => has(c, COE));
  const nEN = n((c) => has(c, EU) && has(c, NATO)), nNC = n((c) => has(c, NATO) && has(c, COE)), nEC = n((c) => has(c, EU) && has(c, COE));
  // area-proportional circles: area = count × unit
  const narrow = ctx.width < 520; // phones (docs/mobile.md): 340 wide, the circles scaled to fit (areas stay proportional), names above and below
  const W = narrow ? 340 : 600, H = narrow ? fillH(ctx, 340, 440) : 380, unit = 1400, rad = (k: number) => Math.sqrt((k * unit) / Math.PI);
  const rC = rad(nC), rN = rad(nN), rE = rad(nE);
  const dNC = distFor(rN, rC, nNC * unit), dEN = distFor(rE, rN, nEN * unit), dEC = nEC === nE ? 0 : distFor(rE, rC, nEC * unit);
  // Council of Europe at the origin, NATO to its right; EU placed on the circle around NATO, as far inside the Council as it can go
  const cC: C = { x: 0, y: 0, r: rC }, cN: C = { x: dNC, y: 0, r: rN };
  let best: C = { x: 0, y: 0, r: rE }, bestErr = Infinity;
  for (let t = 0; t < 720; t++) { const a = (t / 720) * Math.PI * 2, e = { x: cN.x + Math.cos(a) * dEN, y: cN.y + Math.sin(a) * dEN, r: rE };
    const err = Math.max(0, Math.hypot(e.x, e.y) - (rC - rE) - dEC) + Math.abs(e.y) * 0.001; if (err < bestErr) { bestErr = err; best = e; } }
  const cE = best;
  if (narrow) { const bx = [cC.x - cC.r, cN.x + cN.r, cE.x - cE.r, cE.x + cE.r], by = [cC.y - cC.r, cC.y + cC.r, cN.y - cN.r, cN.y + cN.r, cE.y - cE.r, cE.y + cE.r];
    const k = Math.min(1, (W - 16) / (Math.max(...bx) - Math.min(...bx)), (H - 110) / (Math.max(...by) - Math.min(...by))); [cC, cN, cE].forEach((c) => { c.x *= k; c.y *= k; c.r *= k; }); }
  // centre the drawing
  const xs = [cC.x - cC.r, cN.x + cN.r, cE.x - cE.r], ys = [cC.y - cC.r, cC.y + cC.r, cN.y - cN.r, cN.y + cN.r, cE.y - cE.r, cE.y + cE.r];
  const ox = W / 2 - (Math.min(...xs) + Math.max(...xs)) / 2 - (narrow ? 0 : 40), oy = H / 2 - (Math.min(...ys) + Math.max(...ys)) / 2 + 6;
  [cC, cN, cE].forEach((c) => { c.x += ox; c.y += oy; });
  const circles = [{ s: COE, c: cC, i: 2 }, { s: NATO, c: cN, i: 1 }, { s: EU, c: cE, i: 0 }];
  const g = ctx.svg(W, H);
  const g0 = g.append("g");
  const circ = g.insert("g", ":first-child").selectAll("circle").data(circles).join("circle").attr("cx", (k) => k.c.x).attr("cy", (k) => k.c.y).attr("r", (k) => k.c.r)
    .style("fill", (k) => ctx.ink(k.i)).style("fill-opacity", 0.12).style("stroke", (k) => ctx.ink(k.i)).attr("stroke-width", 2);
  // set names with counts, outside each circle
  // the EU circle sits inside the Council's, so its name goes outside both, bottom left, with a leader line
  const k45 = Math.SQRT1_2, euEdge = { x: cE.x - cE.r * k45, y: cE.y + cE.r * k45 }, euLab = narrow ? { x: 40, y: H - 30 } : { x: cC.x - (rC + 10) * k45 - 4, y: cC.y + (rC + 10) * k45 + 4 };
  g0.append("line").attr("x1", euEdge.x).attr("y1", euEdge.y).attr("x2", euLab.x + 4).attr("y2", euLab.y - 8).style("stroke", ctx.ink(0)).attr("stroke-width", 1.2);
  const nameAt = narrow ? [{ x: 4, y: 16, a: "start" }, { x: W - 4, y: 16, a: "end" }, { x: 4, y: H - 22, a: "start" }]
    : [{ x: cC.x - rC * 0.72, y: cC.y - rC * 0.78, a: "end" }, { x: cN.x + rN * 0.76, y: cN.y - rN * 0.8, a: "start" }, { x: euLab.x, y: euLab.y + 4, a: "end" }];
  const nm = g.append("g").selectAll("g").data(circles).join("g").attr("transform", (_k, i) => `translate(${nameAt[i].x},${nameAt[i].y})`);
  nm.append("text").attr("text-anchor", (_k, i) => nameAt[i].a).style("font-size", "14px").style("font-weight", 800).style("fill", (k) => ctx.ink(k.i)).text((k) => k.s);
  nm.append("text").attr("class", "v").attr("y", 15).attr("text-anchor", (_k, i) => nameAt[i].a).style("font-size", "11px").text((k) => `${k.s === EU ? nE : k.s === NATO ? nN : nC} countries`);
  // one dot per country, spread evenly inside its exact region
  const inC = (p: { x: number; y: number }, c: C, m = 0) => Math.hypot(p.x - c.x, p.y - c.y) < c.r - m;
  const key = (p: { x: number; y: number }) => [inC(p, cE, 0) ? 1 : 0, inC(p, cN, 0) ? 1 : 0, inC(p, cC, 0) ? 1 : 0].join("");
  // clearance from every circle's edge, in px (thin regions fall back to less)
  const edge = (p: { x: number; y: number }) => Math.min(...[cE, cN, cC].map((c) => Math.abs(Math.hypot(p.x - c.x, p.y - c.y) - c.r)));
  const R = rng(11), grid: { x: number; y: number; k: string; e: number }[] = [];
  for (let gy = 4; gy < H; gy += 3.5) for (let gx = 4; gx < W; gx += 3.5) { const p = { x: gx + (R() - 0.5) * 1.5, y: gy + (R() - 0.5) * 1.5 }; const e = edge(p); if (e > 2) grid.push({ ...p, k: key(p), e }); }
  const regionOf = (c: { in: string[] }) => [has(c, EU) ? 1 : 0, has(c, NATO) ? 1 : 0, has(c, COE) ? 1 : 0].join("");
  const placed: { x: number; y: number; c: { country: string; in: string[] } }[] = [];
  const groups = d3.group(D.countries, regionOf);
  for (const [k, cs] of groups) {
    const inRegion = grid.filter((p) => p.k === k); if (!inRegion.length) continue;
    const margin = [9, 7, 5, 3].find((m) => inRegion.filter((p) => p.e > m).length >= cs.length * 3) ?? 2, cand = inRegion.filter((p) => p.e > margin);
    // farthest-point sampling: each new dot goes where it is furthest from the dots already placed
    const centre = { x: d3.mean(cand, (p) => p.x)!, y: d3.mean(cand, (p) => p.y)! }, pick: { x: number; y: number }[] = [];
    const dist = cand.map((p) => Math.hypot(p.x - centre.x, p.y - centre.y) * 0.001);
    cs.slice().sort((a, b) => a.country.localeCompare(b.country)).forEach((c) => {
      let bi = 0; for (let i = 1; i < cand.length; i++) if (dist[i] > dist[bi]) bi = i;
      if (pick.length === 0) { bi = d3.minIndex(cand, (p) => Math.hypot(p.x - centre.x, p.y - centre.y)); }
      const p = cand[bi]; pick.push(p); placed.push({ x: p.x, y: p.y, c });
      cand.forEach((q, i) => (dist[i] = pick.length === 1 ? Math.hypot(q.x - p.x, q.y - p.y) : Math.min(dist[i], Math.hypot(q.x - p.x, q.y - p.y))));
    });
  }
  const tone = (c: { in: string[] }) => (has(c, EU) ? 0 : has(c, NATO) ? 1 : 2);
  const dots = g.append("g").selectAll("circle").data(placed).join("circle").attr("cx", (p) => p.x).attr("cy", (p) => p.y).attr("r", 5.5)
    .style("fill", (p) => ctx.ink(tone(p.c))).style("stroke", "var(--surface)").attr("stroke-width", 1.2);
  const memb = (c: { in: string[] }) => D.sets.filter((s) => has(c, s));
  bind(ctx, dots, (p) => ({ label: p.c.country, value: memb(p.c).join(" · "), note: `not in ${D.sets.filter((s) => !has(p.c, s)).join(" or ") || "none: all three"}` }), (p) => memb(p.c).length);
  // region readouts: hover a circle's name to list its members
  const regions = [
    { label: `In all three`, f: (c: { in: string[] }) => has(c, EU) && has(c, NATO) },
    { label: `EU, not NATO`, f: (c: { in: string[] }) => has(c, EU) && !has(c, NATO) },
    { label: `NATO, not EU, in the Council`, f: (c: { in: string[] }) => !has(c, EU) && has(c, NATO) && has(c, COE) },
    { label: `NATO, outside Europe's Council`, f: (c: { in: string[] }) => has(c, NATO) && !has(c, COE) },
    { label: `Council of Europe only`, f: (c: { in: string[] }) => has(c, COE) && !has(c, EU) && !has(c, NATO) },
  ];
  const showRegion = (i: number) => { const rg = regions[i], members = D.countries.filter(rg.f); dots.style("opacity", (p) => (rg.f(p.c) ? 1 : 0.15)); ctx.detail({ label: rg.label, value: `${members.length} countries`, note: members.map((c) => c.country).join(", ") }); };
  nm.style("cursor", "pointer").on("pointerenter", (_e, k) => { dots.style("opacity", (p) => (has(p.c, k.s) ? 1 : 0.15)); ctx.sound.pop(k.i); ctx.detail({ label: k.s, value: `${n((c) => has(c, k.s))} countries` }); })
    .on("pointerleave", () => dots.style("opacity", 1));
  ctx.play(regions.length, showRegion, regions.map((r) => r.label));
  ctx.onEnter(() => {
    circ.attr("r", 0).transition().duration(dur(ctx, 800)).delay((_k, i) => i * 220).ease(d3.easeBackOut.overshoot(1.2)).attr("r", (k) => k.c.r);
    dots.attr("r", 0).transition().delay((_p, i) => dur(ctx, 800) + i * 14).duration(dur(ctx, 300)).attr("r", 5.5);
    [0, 1, 2].forEach((i) => d3.timeout(() => ctx.sound.pop(i * 2), dur(ctx, i * 220)));
  });
};
export default render;
