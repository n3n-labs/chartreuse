import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, gridY, dur, num, domainFor, fillH } from "../../../lib/kit";

type Row = { label: string; value: number };

// Standard normal CDF, using the erf approximation in Abramowitz–Stegun 7.1.26.
// Bisection gives stable inverse quantiles without a statistics dependency.
function normalCDF(z: number) {
  const x = Math.abs(z) / Math.SQRT2, t = 1 / (1 + 0.3275911 * x);
  const erf = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return (1 + (z < 0 ? -erf : erf)) / 2;
}
function normalQuantile(p: number) {
  let lo = -8, hi = 8;
  for (let i = 0; i < 55; i++) { const mid = (lo + hi) / 2; if (normalCDF(mid) < p) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}

const render: ChartRender = (ctx) => {
  const narrow = ctx.width < 520, W = narrow ? 340 : 600;
  const H = fillH(ctx, W, narrow ? 360 : 340), L = narrow ? 58 : 70, R = 20, T = 58, B = 58;
  const g = ctx.svg(W, H), f = num(ctx, "value"), textSize = Math.max(12, 11 * W / ctx.width);
  const rows = (ctx.data as Row[]).slice().sort((a, b) => a.value - b.value), n = rows.length;
  if (n < 2) {
    g.append("text").attr("class", "lab").attr("x", W / 2).attr("y", H / 2).attr("text-anchor", "middle")
      .style("font-size", "14px").text("At least two observations needed");
    return;
  }
  // Filliben plotting positions, as documented by NIST. Keep ties as distinct observations.
  const last = Math.pow(0.5, 1 / n);
  const points = rows.map((r, i) => ({ ...r, order: i + 1, z: normalQuantile(i === 0 ? 1 - last : i === n - 1 ? last : (i + 1 - 0.3175) / (n + 0.365)) }));
  const q1 = d3.quantileSorted(rows.map((r) => r.value), 0.25)!, q3 = d3.quantileSorted(rows.map((r) => r.value), 0.75)!;
  const zq = normalQuantile(0.75), slope = (q3 - q1) / (2 * zq), intercept = (q1 + q3) / 2;
  const xd = d3.extent(points, (p) => p.z) as [number, number];
  const x = d3.scaleLinear().domain([xd[0] - 0.15, xd[1] + 0.15]).range([L, W - R]);
  const lineValue = (z: number) => intercept + slope * z;
  const ends = xd.map(lineValue);
  const y = d3.scaleLinear().domain(domainFor(ctx, [...rows.map((r) => r.value), ...ends], "value", { zero: false })).range([H - B, T]);
  gridY(g, y, L, W - L - R, 4, (v) => f.short(v));
  axisX(g, x, H - B, narrow ? 3 : 5, (v) => d3.format(".1f")(v));
  g.selectAll(".axis text, .gridl text").style("font-size", `${textSize}px`);
  g.append("text").attr("class", "lab").attr("x", 0).attr("y", 16).style("font-size", `${textSize}px`)
    .text(f.unit ? `Observed (${f.unit})` : "Observed value");
  g.append("line").attr("x1", L).attr("x2", L + 22).attr("y1", 35).attr("y2", 35).style("stroke", ctx.rest).attr("stroke-width", 2).attr("stroke-dasharray", "5 4");
  g.append("text").attr("class", "lab").attr("x", L + 30).attr("y", 39).style("font-size", `${textSize}px`)
    .text(q1 === q3 ? "Quartile spread is zero" : "Line through quartiles");
  g.append("text").attr("class", "lab").attr("x", (L + W - R) / 2).attr("y", H - 10).attr("text-anchor", "middle")
    .style("font-size", `${textSize}px`).text("Normal quantile (σ)");
  const reference = g.append("line").attr("x1", x(xd[0])).attr("x2", x(xd[1])).attr("y1", y(ends[0])).attr("y2", y(ends[1]))
    .style("stroke", ctx.rest).attr("stroke-width", 2).attr("stroke-dasharray", "5 4");
  bind(ctx, reference, () => ({ label: "Quartile reference", value: `${f(q1)} → ${f(q3)}`, note: "Joins the sample quartiles at the normal quartiles; no confidence band" }));
  const marks = g.selectAll("g.observation").data(points).join("g").attr("class", "observation")
    .attr("transform", (p) => `translate(${x(p.z)},${y(p.value)})`);
  marks.append("circle").attr("r", 6).style("fill", ctx.ink(0)).style("stroke", "var(--surface)").attr("stroke-width", 1.5);
  // Transparent hit areas keep every dot tappable without inflating its encoded position.
  marks.append("circle").attr("r", 13).style("fill", "transparent");
  bind(ctx, marks, (p) => ({ label: p.label, value: f(p.value), note: `Order ${p.order} of ${n}; normal quantile ${p.z.toFixed(3)} σ` }), (p) => p.order - 1);
  ctx.onEnter(() => {
    ctx.sound.appear();
    marks.style("opacity", 0.2).transition().duration(dur(ctx, 650)).style("opacity", 1);
  });
  return () => { marks.interrupt(); };
};
export default render;
