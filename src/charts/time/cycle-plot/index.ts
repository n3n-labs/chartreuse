import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, gridY, dur, num, hint, clip, domainFor, fillH } from "../../../lib/kit";

type Pt = { year: number; extent: number };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const render: ChartRender = (ctx) => {
  // one list per period, in data order: a list of lists (named by hints.periods, else month names for twelve, else 1..N) or an object keyed by period name
  const raw = ctx.data as Pt[][] | Record<string, Pt[]>, keys = Array.isArray(raw) ? null : Object.keys(raw), months = keys ? keys.map((k) => (raw as Record<string, Pt[]>)[k]) : (raw as Pt[][]);
  const N = months.length, hp = hint<string[] | string>(ctx, "periods"), hl = typeof hp === "string" ? hp.split(",") : hp, pn = hint<string>(ctx, "period") ?? "period";
  const PL = d3.range(N).map((i) => keys?.[i] ?? (hl?.[i] != null ? `${hl[i]}`.trim() : N === 12 ? MONTHS[i] : `${i + 1}`));
  const f = num(ctx, "extent"), yd = domainFor(ctx, months.flat().map((p) => p.extent), "extent", { zero: false });
  const L = Math.max(34, 10 + 6 * d3.max(d3.scaleLinear().domain(yd).ticks(5), (v) => f.short(v).length)!);
  const narrow = ctx.width < 520; // phones (docs/mobile.md): rows of up to six panels (two of six months), each row with its own axis, the footer on two lines
  const NR = Math.max(1, Math.ceil(N / (narrow ? 6 : 12))), PER = Math.ceil(N / NR), W = narrow ? 340 : 600, R = 6, T = 30, Bp = narrow ? 44 : 62, foot = narrow ? 36 : 0;
  const PH = narrow ? Math.max(150, (fillH(ctx, 340, 520) - T - foot - NR * Bp - (NR - 1) * 10) / NR) : 390 - 62 - 30, B = Bp, H = T + NR * (PH + Bp) + (NR - 1) * 10 + foot, g = ctx.svg(W, H);
  const off = (r: number) => r * (PH + Bp + 10), pw = (W - L - R) / PER, pad = 4;
  const y0 = d3.min(months.flat(), (p) => p.year)!, y1 = d3.max(months.flat(), (p) => p.year)!;
  const y = d3.scaleLinear().domain(yd).range([T + PH, T]);
  d3.range(NR).forEach((r) => gridY(g.append("g").attr("transform", `translate(0,${off(r)})`), y, L, W - L - R, narrow ? 4 : 5, f.short));
  g.append("text").attr("x", 2).attr("y", T - 14).style("font-size", "10px").text(f.word);
  // first ten years against the last ten, per month
  const change = months.map((m) => { const a = d3.mean(m.slice(0, 10), (p) => p.extent)!, b = d3.mean(m.slice(-10), (p) => p.extent)!; return { a, b, pct: a ? (b - a) / Math.abs(a) : 0 }; });
  const sg = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${f.short(Math.abs(v))}`;
  const peak = d3.maxIndex(months, (m) => d3.mean(m, (p) => p.extent) ?? -Infinity);
  const worst = change.indexOf(change.reduce((w, c) => (c.pct < w.pct ? c : w)));
  const P = g.selectAll("g.m").data(months.map((m, i) => ({ m, i }))).join("g").attr("class", "m").attr("transform", (q) => `translate(${L + (q.i % PER) * pw},${off(Math.floor(q.i / PER))})`);
  const x = d3.scaleLinear().domain([y0, y1]).range([pad, pw - pad]);
  P.append("rect").attr("x", 1).attr("width", pw - 2).attr("y", T - 4).attr("height", PH + 8).attr("rx", 4).style("fill", (q) => (q.i === worst ? ctx.ink(1) : "transparent")).style("opacity", 0.08);
  const mean = P.append("line").attr("x1", pad).attr("x2", pw - pad).attr("y1", (q) => y(d3.mean(q.m, (p) => p.extent)!)).attr("y2", (q) => y(d3.mean(q.m, (p) => p.extent)!)).style("stroke", "var(--muted)").attr("stroke-width", 1.5).attr("stroke-dasharray", "2 2");
  const lines = P.append("path").attr("d", (q) => d3.line<Pt>().x((p) => x(p.year)).y((p) => y(p.extent))(q.m)).style("fill", "none").style("stroke", (q) => (q.i === worst ? ctx.ink(1) : ctx.ink(0))).attr("stroke-width", 1.8).attr("stroke-linejoin", "round");
  P.append("text").attr("class", "lab").attr("x", pw / 2).attr("y", T + PH + 18).attr("text-anchor", "middle").style("font-size", "11px").style("font-weight", (q) => (q.i === worst ? 800 : 500)).text((q) => clip(PL[q.i], Math.max(2, Math.floor(pw / 6.5))));
  P.append("text").attr("class", "v").attr("x", pw / 2).attr("y", T + PH + 34).attr("text-anchor", "middle").style("font-size", "10px").style("fill", (q) => (q.i === worst ? ctx.ink(1) : "var(--muted)")).style("font-weight", (q) => (q.i === worst ? 700 : 400)).text((q) => sg(change[q.i].b - change[q.i].a));
  if (narrow) { g.append("text").attr("x", 2).attr("y", H - 22).style("font-size", "11px").text(`${y0}–${y1}. Under each ${pn}: last 10 years`);
    g.append("text").attr("x", 2).attr("y", H - 6).style("font-size", "11px").text("against the first 10. Dashed: the average."); }
  else g.append("text").attr("x", L).attr("y", H - 6).style("font-size", "10px").text(`Panels run ${y0} to ${y1}. Under each ${pn}: last ten years against the first ten. Dashed: the ${pn}'s average.`);
  // every year is a dot you can hover, hidden until hovered or played
  const dots = P.selectAll("circle").data((q) => q.m.map((p) => ({ ...p, i: q.i }))).join("circle").attr("cx", (p) => x(p.year)).attr("cy", (p) => y(p.extent)).attr("r", 2.2).style("fill", (p) => (p.i === worst ? ctx.ink(1) : ctx.ink(0))).style("opacity", 0.0);
  const hit = P.selectAll("rect.hit").data((q) => q.m.map((p) => ({ ...p, i: q.i }))).join("rect").attr("class", "hit").attr("x", (p) => x(p.year) - (pw - 2 * pad) / q2(months) / 2).attr("width", (pw - 2 * pad) / q2(months)).attr("y", T).attr("height", PH).style("fill", "transparent");
  bind(ctx, hit, (p) => ({ label: `${clip(PL[p.i], 24)} ${p.year}`, value: f(p.extent), note: `${clip(PL[p.i], 24)} average: ${f(d3.mean(months[p.i], (q) => q.extent)!)}` }), (p) => Math.floor((p.i * 12) / N));
  // linked hover: the hovered month's dot is full; the same year in the other months shows quietly, for comparison
  hit.on("pointerenter.d", (_e, p) => dots.style("opacity", (q) => (q.year !== p.year ? 0 : q.i === p.i ? 1 : 0.35)).attr("r", (q) => (q.year === p.year && q.i === p.i ? 4 : 2.2))).on("pointerleave.d", () => dots.style("opacity", 0));
  ctx.onEnter(() => {
    lines.each(function (_q, i) { const p = this as SVGPathElement, n = p.getTotalLength();
      d3.select(p).attr("stroke-dasharray", `${n} ${n}`).attr("stroke-dashoffset", n).transition().delay(i * dur(ctx, 90)).duration(dur(ctx, 700)).ease(d3.easeCubicOut).attr("stroke-dashoffset", 0).on("end", () => d3.select(p).attr("stroke-dasharray", null)); });
    mean.style("opacity", 0).transition().delay(dur(ctx, 1600)).duration(dur(ctx, 400)).style("opacity", 1);
  });
};
// how many years a panel holds (for the hover strips)
const q2 = (months: Pt[][]) => d3.max(months, (m) => m.length)!;
export default render;
