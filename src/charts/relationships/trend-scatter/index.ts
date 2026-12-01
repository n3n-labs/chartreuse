import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Row = { country: string; continent: string; gdp: number; meat: number };
const CALLOUTS = ["Mongolia", "Tonga", "United States", "Argentina", "India", "Bangladesh", "Sri Lanka", "Japan", "Nigeria"];

// Least squares of y on log10(x), with Pearson's r.
function fit(d: Row[]) {
  const X = d.map((r) => Math.log10(r.gdp)), Y = d.map((r) => r.meat), n = d.length, mx = d3.mean(X)!, my = d3.mean(Y)!;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { sxy += (X[i] - mx) * (Y[i] - my); sxx += (X[i] - mx) ** 2; syy += (Y[i] - my) ** 2; }
  const b = sxy / sxx, a = my - b * mx;
  return { a, b, r: sxy / Math.sqrt(sxx * syy), at: (gdp: number) => a + b * Math.log10(gdp) };
}

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[], f = fit(d);
  const W = 600, H = 420, M = { t: 34, r: 16, b: 40, l: 40 }, g = ctx.svg(W, H);
  const x = d3.scaleLog().domain([700, 150000]).range([M.l, W - M.r]);
  const y = d3.scaleLinear().domain([0, 165]).range([H - M.b, M.t]);
  g.append("g").selectAll("line").data([0, 40, 80, 120, 160]).join("line").attr("x1", M.l).attr("x2", W - M.r).attr("y1", (v) => y(v)).attr("y2", (v) => y(v)).style("stroke", "var(--grid)");
  g.append("g").selectAll("text").data([0, 40, 80, 120, 160]).join("text").attr("class", "v").attr("x", M.l - 6).attr("y", (v) => y(v) + 3).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text((v) => v);
  g.append("g").selectAll("text").data([1000, 3000, 10000, 30000, 100000]).join("text").attr("class", "v").attr("x", (v) => x(v)).attr("y", H - M.b + 16).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text((v) => `$${v / 1000}k`);
  g.append("text").attr("x", W - M.r).attr("y", H - 4).attr("text-anchor", "end").style("font-size", "11px").text("GDP per person, international $ (log) →");
  g.append("text").attr("x", 6).attr("y", M.t - 14).style("font-size", "11px").text("↑ meat supplied per person, kg a year");
  const yv = (r: Row) => y(r.meat), yf = (r: Row) => y(f.at(r.gdp));
  // residual sticks (hidden until toggled)
  const sticks = g.append("g").selectAll("line").data(d).join("line").attr("x1", (r) => x(r.gdp)).attr("x2", (r) => x(r.gdp)).attr("y1", yf).attr("y2", yf)
    .style("stroke", (r) => (r.meat > f.at(r.gdp) ? ctx.ink(0) : ctx.ink(2))).style("stroke-opacity", 0.55).attr("stroke-width", 1.2);
  const dots = g.append("g").selectAll("circle").data(d).join("circle").attr("cx", (r) => x(r.gdp)).attr("cy", yv).attr("r", 4.2)
    .style("fill", ctx.ink(0)).style("fill-opacity", 0.55).style("stroke", "var(--surface)").attr("stroke-width", 0.8);
  // the fitted line, and a big r
  const x1 = x.domain()[1], x0 = Math.max(x.domain()[0], 10 ** (-f.a / f.b)); // start where the fit crosses zero
  const line = g.append("line").attr("x1", x(x0)).attr("x2", x(x1)).attr("y1", y(f.at(x0))).attr("y2", y(f.at(x1))).style("stroke", ctx.ink(1)).attr("stroke-width", 3).attr("stroke-linecap", "round");
  const badge = g.append("g").attr("transform", `translate(${M.l + 10},${M.t + 26})`);
  badge.append("text").attr("class", "big").style("font-size", "30px").text(`r = ${f.r.toFixed(2)}`);
  badge.append("text").attr("y", 18).style("font-size", "11px").text(`each 10× richer ≈ +${f.b.toFixed(0)} kg of meat a year`);
  const res = (r: Row) => r.meat - f.at(r.gdp);
  bind(ctx, dots, (r) => ({ label: r.country, value: `${r.meat} kg a year`, note: `${Math.abs(res(r)).toFixed(0)} kg ${res(r) > 0 ? "above" : "below"} the trend at $${d3.format(",")(r.gdp)}` }), (r) => (res(r) > 0 ? 4 : 1));
  dots.on("pointerenter.k", function (_e, r) { d3.select(this).raise().style("fill-opacity", 1).attr("r", 6.5); sticks.filter((s) => s === r).attr("y2", yv); })
    .on("pointerleave.k", function (_e, r) { d3.select(this).style("fill-opacity", 0.55).attr("r", 4.2); if (!shown) sticks.filter((s) => s === r).attr("y2", yf); });
  // callouts on chosen outliers and anchors, left or right of the dot
  type B = { x: number; y: number; w: number; h: number };
  const boxes: B[] = [{ x: M.l, y: M.t, w: 230, h: 46 }], labs: { r: Row; x: number; y: number; a: string }[] = [];
  for (const r of CALLOUTS.map((c) => d.find((k) => k.country === c)).filter((k): k is Row => !!k)) {
    const px = x(r.gdp), py = yv(r), w = r.country.length * 6.1 + 4;
    for (const [dx, dy, a] of [[8, 4, "start"], [-8, 4, "end"], [0, -9, "middle"], [0, 17, "middle"], [8, 14, "start"], [-8, 14, "end"]] as const) {
      const b = { x: a === "start" ? px + dx : a === "end" ? px + dx - w : px - w / 2, y: py + dy - 10, w, h: 12 };
      if (b.x < 0 || b.x + w > W || b.y + 12 > H - M.b + 4 || boxes.some((o) => b.x < o.x + o.w && o.x < b.x + b.w && b.y < o.y + o.h && o.y < b.y + b.h)) continue;
      boxes.push(b); labs.push({ r, x: px + dx, y: py + dy, a }); break;
    }
  }
  const lab = g.append("g").style("pointer-events", "none").selectAll("text").data(labs).join("text").attr("class", "lab").attr("x", (l) => l.x).attr("y", (l) => l.y)
    .attr("text-anchor", (l) => l.a).style("font-size", "10.5px").style("font-weight", 600).style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", 3).text((l) => l.r.country);
  let shown = false;
  ctx.button("Show gaps to the trend", (bt) => { shown = !shown; bt.setAttribute("aria-pressed", String(shown)); sticks.transition().duration(dur(ctx, 500)).attr("y2", shown ? yv : yf); }, false);
  const order = d.slice().sort((a, b) => res(b) - res(a)), steps = [...order.slice(0, 4), ...order.slice(-4).reverse()];
  ctx.play(steps.length, (i) => { const r = steps[i]; dots.style("opacity", (k) => (k === r ? 1 : 0.25)); ctx.detail({ label: r.country, value: `${r.meat} kg a year`, note: `${Math.abs(res(r)).toFixed(0)} kg ${res(r) > 0 ? "above" : "below"} the trend` }); }, steps.map((r) => r.country));
  ctx.onEnter(() => {
    dots.style("opacity", 0).transition().duration(dur(ctx, 500)).delay((_r, i) => i * 3).style("opacity", 1);
    line.attr("x2", x(x0)).attr("y2", y(f.at(x0))).transition().delay(dur(ctx, 700)).duration(dur(ctx, 900)).ease(d3.easeCubicInOut).attr("x2", x(x1)).attr("y2", y(f.at(x1)));
    badge.style("opacity", 0).transition().delay(dur(ctx, 1500)).duration(dur(ctx, 400)).style("opacity", 1);
    d3.timeout(() => ctx.sound.chime(), dur(ctx, 1500));
  });
};
export default render;
