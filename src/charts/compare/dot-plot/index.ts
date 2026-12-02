import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, legend, num, domainFor, fillH, fillRow } from "../../../lib/kit";

type Row = { country: string; women: number; men: number };

const render: ChartRender = (ctx) => {
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide drawing
  const d = (ctx.data as Row[]).slice();
  const gap = (r: Row) => r.women - r.men;
  const f = num(ctx, "women"), sg = (v: number) => `${v >= 0 ? "+" : "−"}${f.short(Math.abs(v))}`;
  const R = Math.max(58, (d3.max(d, (r) => sg(gap(r)).length) ?? 0) * 6.6 + 14); // room for the gap column
  const RH = fillRow(ctx, narrow ? 340 : 600, d.length, 72, 28), top = 46, L = 112, W = narrow ? 340 : 600, H = top + d.length * RH + 26, g = ctx.svg(W, H);
  const x = d3.scaleLinear().domain(domainFor(ctx, d.flatMap((r) => [r.women, r.men]), "women", { zero: false })).range([L, W - R]);
  legend(ctx, g, ["Women", "Men"], L, 14, 90);
  g.append("text").attr("class", "lab").attr("x", W - 4).attr("y", 14).attr("text-anchor", "end").style("font-size", "11px").style("fill", "var(--muted)").text(`gap${f.word ? ", " + f.word : ""}`);
  // ticks along the bottom, Economist style: numbers only, no frame
  x.ticks(8).forEach((t) => g.append("text").attr("class", "v").attr("x", x(t)).attr("y", H - 6).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text(f.short(t)));
  const order = (by: "gap" | "women") => d.slice().sort((a, b) => (by === "gap" ? gap(b) - gap(a) : b.women - a.women));
  let sorted = order("gap");
  const yOf = (r: Row) => top + sorted.indexOf(r) * RH;
  const row = g.selectAll("g.r").data(d).join("g").attr("class", "r").attr("transform", (r) => `translate(0,${yOf(r)})`);
  row.append("line").attr("x1", L).attr("x2", W - R).style("stroke", "var(--grid)").attr("stroke-width", 1);
  row.append("text").attr("class", "lab").attr("x", L - 10).attr("y", 4).attr("text-anchor", "end").style("font-size", "12px").text((r) => r.country);
  const link = row.append("line").attr("x1", (r) => x(r.men)).attr("x2", (r) => x(r.women)).style("stroke", ctx.rest).attr("stroke-width", 3);
  const men = row.append("circle").attr("cx", (r) => x(r.men)).attr("r", 6).style("fill", ctx.ink(1)).style("stroke", "var(--surface)").attr("stroke-width", 1.5);
  const women = row.append("circle").attr("cx", (r) => x(r.women)).attr("r", 6).style("fill", ctx.ink(0)).style("stroke", "var(--surface)").attr("stroke-width", 1.5);
  row.append("text").attr("class", "v").attr("x", W - 4).attr("y", 4).attr("text-anchor", "end").style("font-size", "11px").text((r) => sg(gap(r)));
  const info = (r: Row) => ({ label: r.country, value: `Women ${f.short(r.women)} · Men ${f(r.men)}`, note: `women ${gap(r) >= 0 ? "ahead" : "behind"} by ${f(Math.abs(gap(r)))}` });
  bind(ctx, row, info, (r) => sorted.indexOf(r));
  row.on("pointerenter.f", function () { row.style("opacity", 0.35); d3.select(this).style("opacity", 1); }).on("pointerleave.f", () => row.style("opacity", 1));
  // re-sort: rows glide to their new places
  const resort = (by: "gap" | "women") => { sorted = order(by); row.transition().duration(dur(ctx, 700)).delay((r) => sorted.indexOf(r) * 25).ease(d3.easeCubicInOut).attr("transform", (r) => `translate(0,${yOf(r)})`); ctx.sound.whoosh(); };
  const bGap = ctx.button("Sort by gap", () => { resort("gap"); bGap.setAttribute("aria-pressed", "true"); bW.setAttribute("aria-pressed", "false"); }, true);
  const bW = ctx.button("Sort by women", () => { resort("women"); bW.setAttribute("aria-pressed", "true"); bGap.setAttribute("aria-pressed", "false"); }, false);
  ctx.play(d.length, (i) => { const r = sorted[i]; row.style("opacity", (q) => (q === r ? 1 : 0.3)); ctx.detail(info(r)); }, sorted.map((r) => r.country));
  ctx.onEnter(() => {
    // both dots start together at the midpoint and part to show the gap
    const mid = (r: Row) => x((r.men + r.women) / 2);
    const t = (s: any, k: keyof Row) => s.attr("cx", mid).transition().duration(dur(ctx, 900)).delay((r: Row) => sorted.indexOf(r) * 60).ease(d3.easeCubicOut).attr("cx", (r: Row) => x(r[k] as number));
    t(men, "men"); t(women, "women");
    link.attr("x1", mid).attr("x2", mid).transition().duration(dur(ctx, 900)).delay((r) => sorted.indexOf(r) * 60).ease(d3.easeCubicOut).attr("x1", (r) => x(r.men)).attr("x2", (r) => x(r.women));
  });
};
export default render;
