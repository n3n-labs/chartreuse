import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, domainFor, fillH, hint , edge } from "../../../lib/kit";

type Row = { country: string; continent: string; gdp: number; meat: number };

// 1-3-10 ticks across a log scale's domain (every other one when crowded)
const logTicks = (s: d3.ScaleContinuousNumeric<number, number>) => { const [a, b] = s.domain(), t = d3.range(Math.floor(Math.log10(a)), Math.ceil(Math.log10(b)) + 1).flatMap((e) => [10 ** e, 3 * 10 ** e]).filter((v) => v >= a && v <= b); return t.length > 7 ? t.filter((_v, i) => i % 2 === 0) : t; };
const desc = (f: { field?: unknown }, k: string) => (f.field as { description?: string } | undefined)?.description || k;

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
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide drawing that fills the height it is given
  // ts: how much the core's 11 px text floor (src/lib/textfit.ts) grows text on a phone narrower than the drawing; fs(n) is the
  // size an n-unit label shows at in drawing units. Phones put r and its line in a band above the plot (inside it they sat on
  // the top dots and under the callout's arrow), and size the names' boxes by fs
  const ts = narrow ? Math.max(1, 340 / ctx.width) : 1, fs = (n: number) => (narrow ? Math.max(n, 11 * ts) : n);
  const bY = 34, sY = bY + fs(11) * 1.3 + 4, aY = sY + fs(11) * 1.5 + 4;
  const W = narrow ? 340 : 600, H = narrow ? Math.round(fillH(ctx, 340, 440) + aY - 20) : 420, M = { t: narrow ? aY + 14 : 34, r: 16, b: 40, l: 40 }, g = ctx.svg(W, H);
  const fx = num(ctx, "gdp"), fy = num(ctx, "meat");
  const xs = d.map((r) => r.gdp).filter((v) => v > 0), x = d3.scaleLog().domain([d3.min(xs)! / 1.3, d3.max(xs)! * 1.3]).range([M.l, W - M.r]);
  const y = d3.scaleLinear().domain(domainFor(ctx, d.map((r) => r.meat), "meat")).range([H - M.b, M.t]);
  const yt = y.ticks(4);
  g.append("g").selectAll("line").data(yt).join("line").attr("x1", M.l).attr("x2", W - M.r).attr("y1", (v) => y(v)).attr("y2", (v) => y(v)).style("stroke", "var(--grid)");
  g.append("g").selectAll("text").data(yt).join("text").attr("class", "v").attr("x", M.l - 6).attr("y", (v) => y(v) + 3).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text((v) => fy.short(v));
  g.append("g").selectAll("text").data(logTicks(x)).join("text").attr("class", "v").attr("x", (v) => x(v)).attr("y", H - M.b + 16).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text((v) => fx.short(v));
  // axis names from the fields' descriptions (arrows apart, so the words are the meta's own)
  g.append("text").attr("x", W - M.r).attr("y", H - 4).attr("text-anchor", "end").style("font-size", "11px").text("(log) →");
  g.append("text").attr("x", W - M.r - 48).attr("y", H - 4).attr("text-anchor", "end").style("font-size", "11px").text(narrow ? desc(fx, "gdp").split(", ")[0] : desc(fx, "gdp"));
  g.append("text").attr("x", 6).attr("y", M.t - 14).style("font-size", "11px").text("↑");
  g.append("text").attr("x", 18).attr("y", M.t - 14).style("font-size", "11px").text(narrow ? desc(fy, "meat").split(", ")[0] : desc(fy, "meat"));
  const yv = (r: Row) => y(r.meat), yf = (r: Row) => y(f.at(r.gdp)), res = (r: Row) => r.meat - f.at(r.gdp);
  // residual sticks (hidden until toggled)
  const sticks = g.append("g").selectAll("line").data(d).join("line").attr("x1", (r) => x(r.gdp)).attr("x2", (r) => x(r.gdp)).attr("y1", yf).attr("y2", yf)
    .style("stroke", (r) => (r.meat > f.at(r.gdp) ? ctx.ink(0) : ctx.ink(2))).style("stroke-opacity", 0.55).attr("stroke-width", 1.2);
  const dots = g.append("g").selectAll("circle").data(d).join("circle").attr("cx", (r) => x(r.gdp)).attr("cy", yv).attr("r", narrow ? 5.2 : 4.2)
    .style("fill", ctx.ink(0)).style("fill-opacity", 0.55).style("stroke", edge).attr("stroke-width", 0.8);
  // the fitted line, and a big r
  const x1 = x.domain()[1], x0 = Math.max(x.domain()[0], 10 ** (-f.a / f.b)); // start where the fit crosses zero
  const line = g.append("line").attr("x1", x(x0)).attr("x2", x(x1)).attr("y1", y(f.at(x0))).attr("y2", y(f.at(x1))).style("stroke", ctx.ink(1)).attr("stroke-width", 3).attr("stroke-linecap", "round");
  const badge = g.append("g").attr("transform", narrow ? `translate(6,${bY})` : `translate(${M.l + 10},${M.t + 26})`);
  badge.append("text").attr("class", "big").style("font-size", "30px").text(`r = ${f.r.toFixed(2)}`);
  badge.append("text").attr("y", narrow ? sY - bY : 18).style("font-size", "11px").text(`each 10× along the x axis ≈ ${f.b >= 0 ? "+" : "−"}${fy(Math.abs(f.b))}`);
  bind(ctx, dots, (r) => ({ label: r.country, value: fy(r.meat), note: `${fy(Math.abs(res(r)))} ${res(r) > 0 ? "above" : "below"} the trend at ${fx(r.gdp)}` }), (r) => (res(r) > 0 ? 4 : 1));
  dots.on("pointerenter.k", function (_e, r) { d3.select(this).raise().style("fill-opacity", 1).attr("r", 6.5); sticks.filter((s) => s === r).attr("y2", yv); })
    .on("pointerleave.k", function (_e, r) { d3.select(this).style("fill-opacity", 0.55).attr("r", narrow ? 5.2 : 4.2); if (!shown) sticks.filter((s) => s === r).attr("y2", yf); });
  // callouts, left or right of the dot: the names in hints.callouts when the data has three of them, else the largest gaps to the trend
  type B = { x: number; y: number; w: number; h: number };
  const boxes: B[] = [narrow ? { x: 0, y: 0, w: W, h: M.t - 4 } : { x: M.l, y: M.t, w: 230, h: 46 }], labs: { r: Row; x: number; y: number; a: string }[] = [];
  const named = (hint<string[]>(ctx, "callouts") ?? []).map((c) => d.find((k) => k.country === c)).filter((k): k is Row => !!k);
  const picks = named.length >= 3 ? named : d.slice().sort((a, b) => Math.abs(res(b)) - Math.abs(res(a))).slice(0, 9);
  for (const r of narrow ? picks.slice(0, 5) : picks) {
    const k = fs(10.5) / 10.5, px = x(r.gdp), py = yv(r), w = r.country.length * 6.1 * k + 4, lh = 12 * k;
    for (const [dx, dy0, a] of [[8, 4, "start"], [-8, 4, "end"], [0, -9, "middle"], [0, 17, "middle"], [8, 14, "start"], [-8, 14, "end"]] as const) {
      const dy = narrow && dy0 > 10 ? dy0 + lh - 12 : dy0, b = { x: a === "start" ? px + dx : a === "end" ? px + dx - w : px - w / 2, y: py + dy - 10 * k, w, h: lh };
      if (b.x < 0 || b.x + w > W || b.y + lh > H - M.b + 4 || boxes.some((o) => b.x < o.x + o.w && o.x < b.x + b.w && b.y < o.y + o.h && o.y < b.y + b.h)) continue;
      boxes.push(b); labs.push({ r, x: px + dx, y: py + dy, a }); break;
    }
  }
  const lab = g.append("g").style("pointer-events", "none").selectAll("text").data(labs).join("text").attr("class", "lab").attr("x", (l) => l.x).attr("y", (l) => l.y)
    .attr("text-anchor", (l) => l.a).style("font-size", "10.5px").style("font-weight", 600).style("paint-order", "stroke").style("stroke", edge).style("stroke-width", 3).text((l) => l.r.country);
  let shown = false;
  ctx.button("Show gaps to the trend", (bt) => { shown = !shown; bt.setAttribute("aria-pressed", String(shown)); sticks.transition().duration(dur(ctx, 500)).attr("y2", shown ? yv : yf); }, false);
  const order = d.slice().sort((a, b) => res(b) - res(a)), steps = [...order.slice(0, 4), ...order.slice(-4).reverse()];
  ctx.onEnter(() => {
    dots.style("opacity", 0).transition().duration(dur(ctx, 500)).delay((_r, i) => i * 3).style("opacity", 1);
    line.attr("x2", x(x0)).attr("y2", y(f.at(x0))).transition().delay(dur(ctx, 700)).duration(dur(ctx, 900)).ease(d3.easeCubicInOut).attr("x2", x(x1)).attr("y2", y(f.at(x1)));
    badge.style("opacity", 0).transition().delay(dur(ctx, 1500)).duration(dur(ctx, 400)).style("opacity", 1);
    d3.timeout(() => ctx.sound.chime(), dur(ctx, 1500));
  });
};
export default render;
