import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, legend, num, domainFor, fillH, fillRow, clip } from "../../../lib/kit";

type Row = { country: string; women: number; men: number };

const render: ChartRender = (ctx) => {
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide drawing
  const d = (ctx.data as Row[]).slice();
  // the two values' names (women / men in the example) from meta.hints.sides, as they read mid-sentence; the legend capitalises them
  const hs = (ctx.meta.hints ?? {}) as Record<string, any>, sv = typeof hs.sides === "string" ? hs.sides.split(/\s*;\s*/) : Array.isArray(hs.sides) ? hs.sides : [];
  const S = [String(sv[0] ?? "A"), String(sv[1] ?? "B")], cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  const gap = (r: Row) => r.women - r.men;
  const f = num(ctx, "women"), sg = (v: number) => `${v >= 0 ? "+" : "−"}${f.short(Math.abs(v))}`;
  const R = Math.max(58, (d3.max(d, (r) => sg(gap(r)).length) ?? 0) * 6.6 + 14); // room for the gap column
  const RH = fillRow(ctx, narrow ? 340 : 600, d.length, 72, 28), top = 46, L = 112, W = narrow ? 340 : 600, H = top + d.length * RH + 26, g = ctx.svg(W, H);
  const x = d3.scaleLinear().domain(domainFor(ctx, d.flatMap((r) => [r.women, r.men]), "women", { zero: false })).range([L, W - R]);
  legend(ctx, g, S.map(cap), L, 14, Math.max(90, Math.min(160, d3.max(S, (t) => t.length * 7.4 + 30)!)));
  g.append("text").attr("class", "lab").attr("x", W - 4).attr("y", 14).attr("text-anchor", "end").style("font-size", "11px").style("fill", "var(--muted)").text(`gap${f.word ? ", " + f.word : ""}`);
  // ticks along the bottom, Economist style: numbers only, no frame
  // as many as fit side by side: fewer when the numbers are long (percent signs, thousands)
  const tw = (n: number) => d3.max(x.ticks(n), (t) => f.short(t).length * 6 + 6)! * x.ticks(n).length, room = W - R - L;
  x.ticks(tw(8) <= room ? 8 : Math.max(2, Math.floor((8 * room) / tw(8)))).forEach((t) => g.append("text").attr("class", "v").attr("x", x(t)).attr("y", H - 6).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text(f.short(t)));
  const order = (by: "gap" | "women") => d.slice().sort((a, b) => (by === "gap" ? gap(b) - gap(a) : b.women - a.women));
  let sorted = order("gap");
  const yOf = (r: Row) => top + sorted.indexOf(r) * RH;
  const row = g.selectAll("g.r").data(d).join("g").attr("class", "r").attr("transform", (r) => `translate(0,${yOf(r)})`);
  row.append("line").attr("x1", L).attr("x2", W - R).style("stroke", "var(--grid)").attr("stroke-width", 1);
  row.append("text").attr("class", "lab").attr("x", L - 10).attr("y", 4).attr("text-anchor", "end").style("font-size", "12px").text((r) => clip(r.country, Math.floor((L - 14) / 6.4))).call((t) => t.filter(function () { return (this as SVGTextElement).textContent!.endsWith("…"); }).append("title").text((r) => r.country));
  const link = row.append("line").attr("x1", (r) => x(r.men)).attr("x2", (r) => x(r.women)).style("stroke", ctx.rest).attr("stroke-width", 3);
  const men = row.append("circle").attr("cx", (r) => x(r.men)).attr("r", 6).style("fill", ctx.ink(1)).style("stroke", "var(--surface)").attr("stroke-width", 1.5);
  const women = row.append("circle").attr("cx", (r) => x(r.women)).attr("r", 6).style("fill", ctx.ink(0)).style("stroke", "var(--surface)").attr("stroke-width", 1.5);
  row.append("text").attr("class", "v").attr("x", W - 4).attr("y", 4).attr("text-anchor", "end").style("font-size", "11px").text((r) => sg(gap(r)));
  const info = (r: Row) => ({ label: r.country, value: `${cap(S[0])} ${f.short(r.women)} · ${cap(S[1])} ${f(r.men)}`, note: `${S[0]} ${gap(r) >= 0 ? "ahead" : "behind"} by ${f(Math.abs(gap(r)))}` });
  bind(ctx, row, info, (r) => sorted.indexOf(r));
  row.on("pointerenter.f", function () { row.style("opacity", 0.35); d3.select(this).style("opacity", 1); }).on("pointerleave.f", () => row.style("opacity", 1));
  // re-sort: rows glide to their new places
  const resort = (by: "gap" | "women") => { sorted = order(by); row.transition().duration(dur(ctx, 700)).delay((r) => sorted.indexOf(r) * 25).ease(d3.easeCubicInOut).attr("transform", (r) => `translate(0,${yOf(r)})`); ctx.sound.whoosh(); };
  const bGap = ctx.button("Sort by gap", () => { resort("gap"); bGap.setAttribute("aria-pressed", "true"); bW.setAttribute("aria-pressed", "false"); }, true);
  const bW = ctx.button(`Sort by ${S[0]}`, () => { resort("women"); bW.setAttribute("aria-pressed", "true"); bGap.setAttribute("aria-pressed", "false"); }, false);
  ctx.onEnter(() => {
    // both dots start together at the midpoint and part to show the gap
    const mid = (r: Row) => x((r.men + r.women) / 2);
    const t = (s: any, k: keyof Row) => s.attr("cx", mid).transition().duration(dur(ctx, 900)).delay((r: Row) => sorted.indexOf(r) * 60).ease(d3.easeCubicOut).attr("cx", (r: Row) => x(r[k] as number));
    t(men, "men"); t(women, "women");
    link.attr("x1", mid).attr("x2", mid).transition().duration(dur(ctx, 900)).delay((r) => sorted.indexOf(r) * 60).ease(d3.easeCubicOut).attr("x1", (r) => x(r.men)).attr("x2", (r) => x(r.women));
  });
};
export default render;
