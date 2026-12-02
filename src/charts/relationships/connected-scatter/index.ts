import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, domainFor, hint, fillH } from "../../../lib/kit";

type Row = { year: number; ppm: number; anomaly: number };

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[];
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide drawing that fills the height it is given
  const W = narrow ? 340 : 600, H = narrow ? fillH(ctx, 340, 440) : 420, M = { t: 34, r: 24, b: 40, l: 44 }, g = ctx.svg(W, H);
  const fx = num(ctx, "ppm"), fy = num(ctx, "anomaly");
  const x = d3.scaleLinear().domain(domainFor(ctx, d.map((r) => r.ppm), "ppm", { zero: false })).range([M.l, W - M.r]);
  const y = d3.scaleLinear().domain(domainFor(ctx, d.map((r) => r.anomaly), "anomaly")).range([H - M.b, M.t]);
  const yt = y.ticks(4), sign = (v: number) => (v > 0 && y.domain()[0] < 0 ? "+" : "");
  g.append("g").selectAll("line").data(yt).join("line").attr("x1", M.l).attr("x2", W - M.r).attr("y1", (v) => y(v)).attr("y2", (v) => y(v)).style("stroke", "var(--grid)");
  g.append("g").selectAll("text").data(yt).join("text").attr("class", "v").attr("x", M.l - 6).attr("y", (v) => y(v) + 3).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text((v) => sign(v) + fy.short(v));
  g.append("g").selectAll("text").data(x.ticks(narrow ? 4 : 6)).join("text").attr("class", "v").attr("x", (v) => x(v)).attr("y", H - M.b + 16).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text((v) => fx.short(v));
  // axis names from the fields' descriptions (arrows apart, so the words are the meta's own)
  g.append("text").attr("x", W - M.r).attr("y", H - 4).attr("text-anchor", "end").style("font-size", "11px").text("→");
  g.append("text").attr("x", W - M.r - 14).attr("y", H - 4).attr("text-anchor", "end").style("font-size", "11px").text(((fx.field as { description?: string } | undefined)?.description || fx.word || "ppm").split(narrow ? ", " : "|")[0]);
  g.append("text").attr("x", 6).attr("y", M.t - 14).style("font-size", "11px").text("↑");
  g.append("text").attr("x", 18).attr("y", M.t - 14).style("font-size", "11px").text(((fy.field as { description?: string } | undefined)?.description || fy.word || "anomaly").split(narrow ? ", " : "|")[0]);
  // a reference level from meta (the Paris Agreement's 1.5 °C in the example), drawn only inside the data's range
  const ref = hint(ctx, "yRef"), refLab = hint<string>(ctx, "yRefLabel"), refUnit = hint<string>(ctx, "yRefUnit");
  if (ref != null && (refUnit == null || refUnit === fy.unit) && ref >= y.domain()[0] && ref <= y.domain()[1]) {
    g.append("line").attr("x1", M.l).attr("x2", W - M.r).attr("y1", y(ref)).attr("y2", y(ref)).style("stroke", ctx.ink(1)).attr("stroke-dasharray", "4 4");
    g.append("text").attr("x", M.l + 6).attr("y", y(ref) - 6).style("font-size", "10.5px").style("fill", ctx.ink(1)).text(refLab ? `${fy(ref)}, ${refLab}` : fy(ref));
  }
  // the path, its colour deepening with time via a stepped opacity per segment
  const segs = d3.pairs(d);
  const path = g.append("g").selectAll("line").data(segs).join("line").attr("x1", (s) => x(s[0].ppm)).attr("y1", (s) => y(s[0].anomaly)).attr("x2", (s) => x(s[1].ppm)).attr("y2", (s) => y(s[1].anomaly))
    .style("stroke", ctx.ink(0)).style("stroke-opacity", (_s, i) => 0.3 + (0.7 * i) / segs.length).attr("stroke-width", 2).attr("stroke-linecap", "round");
  const dots = g.append("g").selectAll("circle").data(d).join("circle").attr("cx", (r) => x(r.ppm)).attr("cy", (r) => y(r.anomaly)).attr("r", (r) => (r.year % 10 === 0 || r === d[d.length - 1] ? (narrow ? 5.5 : 4.5) : narrow ? 3.4 : 2.6))
    .style("fill", (r) => (r.year % 10 === 0 || r === d[d.length - 1] ? ctx.ink(0) : "var(--surface)")).style("stroke", ctx.ink(0)).attr("stroke-width", 1.2);
  const info = (r: Row) => ({ label: String(r.year), value: `${fx(r.ppm)} · ${sign(r.anomaly)}${fy(r.anomaly)}`, note: r.year > d[0].year ? `${r.ppm >= d[0].ppm ? "+" : ""}${fx(r.ppm - d[0].ppm)} since ${d[0].year}` : "the first full year measured" });
  bind(ctx, dots, info, (r) => Math.round(((r.year - d[0].year) / (d.length - 1)) * 5));
  // decade labels, alternating sides of the path so they never sit on it
  const lab = d.filter((r) => r.year % 10 === 0 || r === d[0] || r === d[d.length - 1]);
  const yl = g.append("g").style("pointer-events", "none").selectAll("text").data(lab).join("text").attr("class", "v").attr("x", (r) => x(r.ppm) + (r === d[d.length - 1] ? -8 : 0)).attr("y", (r, i) => y(r.anomaly) + (r === d[d.length - 1] ? 20 : i % 2 ? 18 : -10))
    .attr("text-anchor", (r) => (r === d[d.length - 1] ? "end" : "middle")).style("font-size", "11px").style("font-weight", 600).style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", 3).text((r) => r.year);
  // a cursor for Play
  const cur = g.append("circle").attr("r", 9).style("fill", "none").style("stroke", ctx.ink(1)).attr("stroke-width", 2).style("opacity", 0).style("pointer-events", "none");
  ctx.play(d.length, (i) => {
    const r = d[i]; cur.style("opacity", 1).transition().duration(dur(ctx, 180)).attr("cx", x(r.ppm)).attr("cy", y(r.anomaly));
    path.style("stroke-opacity", (_s, j) => (j < i ? 0.3 + (0.7 * j) / segs.length : 0.06)); dots.style("opacity", (_r, j) => (j <= i ? 1 : 0.15));
    ctx.detail(info(r));
  }, d.map((r) => String(r.year)));
  ctx.button("Hear the warming", () => ctx.sound.play(d.map((r) => r.anomaly)));
  ctx.onEnter(() => {
    const t = dur(ctx, 2600), step = t / segs.length;
    path.style("opacity", 0).transition().delay((_s, i) => i * step).duration(Math.max(1, step)).style("opacity", 1);
    dots.style("opacity", 0).transition().delay((_r, i) => i * step).duration(dur(ctx, 200)).style("opacity", 1);
    yl.style("opacity", 0).transition().delay((r) => d.indexOf(r) * step).duration(dur(ctx, 300)).style("opacity", 1);
  });
};
export default render;
