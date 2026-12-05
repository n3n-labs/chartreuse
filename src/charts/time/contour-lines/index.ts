import * as d3 from "d3";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, dur, num, hint, fillH } from "../../../lib/kit";

type Row = { year: number; ppm: number[] };
const MONTHS = "JFMAMJJASOND".split("");
// period names: hints.periods (a list), else month initials when there are twelve, else 1..N
const periods = (ctx: Ctx, n: number) => { const h = hint<string[] | string>(ctx, "periods"), p = typeof h === "string" ? h.split(",") : h;
  return d3.range(n).map((i) => (p?.[i] != null ? `${p[i]}`.trim() : n === 12 ? MONTHS[i] : `${i + 1}`)); };

const render: ChartRender = (ctx) => {
  const D = ctx.data as Row[], N = D.length;
  const narrow = ctx.width < 520; // phones (docs/mobile.md): 340 wide and as tall as the frame allows, a short note, decade labels spaced out
  const W = narrow ? 340 : 600, H = narrow ? fillH(ctx, 340, 560, 760) : 600, xa = narrow ? 50 : 70, xb = narrow ? 262 : 520;
  const lo = d3.min(D, (d) => d3.min(d.ppm))!, hi = d3.max(D, (d) => d3.max(d.ppm))!;
  const f = num(ctx, "ppm"), padY = (hi - lo || Math.abs(hi) || 1) * 0.07;
  const mean = (d: Row) => d3.mean(d.ppm)!;
  // the yearly wiggle is drawn up to three times taller than the value scale, so the ridges read: 3× in the example, less (down to true scale) when the cycle is large against the drift
  const swing = d3.max(D, (d) => d3.max(d.ppm)! - d3.min(d.ppm)!) || 1, AMP = Math.max(1, Math.min(3, Math.floor((0.2 * (hi - lo)) / swing)));
  const drawn = D.flatMap((d) => d.ppm.map((v) => mean(d) + (v - mean(d)) * AMP)); // the scale grows only if a drawn wiggle would leave it
  const y = d3.scaleLinear().domain([Math.min(lo - padY, d3.min(drawn)!), Math.max(hi + padY, d3.max(drawn)!)]).range([H - 46, 34]);
  // any number of periods a line (twelve months in the example)
  const M = d3.max(D, (d) => d.ppm.length) || 1, P = periods(ctx, M);
  const mx = (m: number) => xa + (M > 1 ? m / (M - 1) : 0.5) * (xb - xa);
  // each year a ridge: flat lead-in at its mean, its periods, flat lead-out
  const pts = (d: Row): [number, number][] => [[36, y(mean(d))], [xa - 22, y(mean(d))], ...d.ppm.map((v, m) => [mx(m), y(mean(d) + (v - mean(d)) * AMP)] as [number, number]), [xb + 22, y(mean(d))], [W - 54, y(mean(d))]];
  const line = d3.line().curve(d3.curveBasis);
  const area = (d: Row) => `${line(pts(d))}L${W - 54},${H}L36,${H}Z`;
  const g = ctx.svg(W, H);

  // value scale at right (nice steps inside the data), months at the bottom
  y.ticks(6).filter((v) => v >= lo && v <= hi).forEach((v) => g.append("text").attr("class", "v").attr("x", W).attr("y", y(v) + 3).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text(f(v)));
  const every = Math.max(1, Math.ceil((d3.max(P, (m) => m.length)! * 5.6 + 4) / ((xb - xa) / Math.max(1, M - 1))));
  P.forEach((m, i) => i % every || g.append("text").attr("class", "v").attr("x", mx(i)).attr("y", H - 18).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text(m));
  g.append("text").attr("class", "lab").attr("x", 0).attr("y", 14).style("font-size", "11px").style("fill", "var(--muted)").text(narrow ? `a line per year, oldest at the bottom; wiggle ${AMP > 1 ? `${AMP}× taller` : "to scale"}` : `one line per year at its average, oldest at the bottom; the ${hint<string>(ctx, "wiggle") ?? "wiggle"} is drawn ${AMP > 1 ? `${AMP}× taller` : "to scale"}`);

  // ridges drawn from the top (newest) down, so each older ridge hides what lies behind it
  const order = D.slice().reverse();
  const ridge = g.append("g").selectAll("g").data(order).join("g");
  ridge.append("path").attr("d", area).style("fill", "var(--surface)");
  const stroke = ridge.append("path").attr("d", (d) => line(pts(d))).style("fill", "none")
    .style("stroke", (d) => (d.year === D[N - 1].year ? ctx.ink(1) : d.year % 10 === 0 ? "var(--fg)" : "var(--fg)")).attr("stroke-width", (d) => (d.year === D[N - 1].year ? 2.2 : d.year % 10 === 0 ? 1.5 : 0.9))
    .style("opacity", (d) => (d.year === D[N - 1].year || d.year % 10 === 0 ? 1 : 0.7));
  const hit = ridge.append("path").attr("d", (d) => line(pts(d))).style("fill", "none").style("stroke", "transparent").attr("stroke-width", 7).style("pointer-events", "stroke");
  // decade labels on the left lead-in
  const tagged = D.filter((d) => d.year % 10 === 0 || d.year === D[0].year || d.year === D[N - 1].year).filter((d) => !(d.year % 10 === 0 && D[N - 1].year - d.year < 4 && d.year !== D[N - 1].year) && !(narrow && d.year % 10 === 0 && d.year !== D[0].year && d.year - D[0].year < 4));
  g.append("g").selectAll("text").data(tagged).join("text").attr("class", "v").attr("x", 32).attr("y", (d) => y(mean(d)) + 3).attr("text-anchor", "end").style("font-size", "10px")
    .style("fill", (d) => (d.year === D[N - 1].year ? ctx.ink(1) : "var(--muted)")).style("font-weight", (d) => (d.year === D[N - 1].year ? 700 : 400)).text((d) => d.year);

  const info = (d: Row) => { const a = d3.extent(d.ppm) as [number, number], prev = D[D.indexOf(d) - 1];
    return { label: `${d.year}`, value: `${f(mean(d))} on average`, note: `swings ${f(a[1] - a[0])} over the year${prev ? ` · ${(mean(d) - mean(prev)) >= 0 ? "+" : ""}${f(mean(d) - mean(prev))} on ${prev.year}` : ""}` }; };
  bind(ctx, hit, info, (d) => Math.floor((D.indexOf(d) / N) * 8));
  hit.on("pointerenter.h", function (_e, d) { stroke.filter((s) => s === d).style("stroke", ctx.ink(0)).attr("stroke-width", 2.4).style("opacity", 1); })
    .on("pointerleave.h", function (_e, d) { stroke.filter((s) => s === d).style("stroke", d.year === D[N - 1].year ? ctx.ink(1) : "var(--fg)").attr("stroke-width", d.year === D[N - 1].year ? 2.2 : d.year % 10 === 0 ? 1.5 : 0.9).style("opacity", d.year === D[N - 1].year || d.year % 10 === 0 ? 1 : 0.7); });

  // the ridges rise one year at a time from the first
  ctx.onEnter(() => { ridge.style("opacity", 0).attr("transform", "translate(0,14)").transition().delay((d) => D.indexOf(d) * 38).duration(dur(ctx, 420)).ease(d3.easeCubicOut).style("opacity", 1).attr("transform", "translate(0,0)")
    .on("start", (d) => { if (d.year % 10 === 0) ctx.sound.tick(); }); });
};
export default render;
