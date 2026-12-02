import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, gridY, dur, num, hint } from "../../../lib/kit";

type Data = { from: string; to: string; magnitudes: number[] };

const render: ChartRender = (ctx) => {
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide drawing
  const { magnitudes: m } = ctx.data as Data;
  const f = num(ctx, "magnitudes");
  const W = narrow ? 340 : 600, H = 330, L = 44, R = 16, T = 40, B = 34, g = ctx.svg(W, H);
  // about 50 bars across the data (0.1 of magnitude for the example), centred on round values
  const [lo, hi] = d3.extent(m) as [number, number], bw = d3.tickStep(lo, hi, 50) || 1;
  const x0 = Math.round(lo / bw) * bw - bw / 2, x1 = Math.round(hi / bw) * bw + bw / 2, nb = Math.round((x1 - x0) / bw);
  const x = d3.scaleLinear().domain([x0, x1]).range([L, W - R]);
  const bins = d3.bin().domain([x0, x1]).thresholds(d3.range(1, nb).map((i) => x0 + i * bw))(m);
  const y = d3.scaleLinear().domain([0, d3.max(bins, (b) => b.length)!]).nice().range([H - B, T]);
  const med = d3.median(m)!, n = m.length;
  gridY(g, y, L, W - L - R, 4);
  axisX(g, x, H - B, 6, (v) => f.short(v));
  // each interval between whole ticks is a band; alternate the shade so the steps read
  const tk = x.ticks(6), edges = [x0, ...tk.filter((t) => t > x0 && t < x1), x1];
  const mid = (b: d3.Bin<number, number>) => (b.x0! + b.x1!) / 2;
  const bandOf = (v: number) => Math.max(0, d3.bisectRight(edges, v) - 1);
  const band = (b: d3.Bin<number, number>) => bandOf(mid(b));
  // the example's "magnitude 5 or more" call-out, only when that threshold falls inside the data
  const th = hint<number>(ctx, "threshold"), hasTh = th != null && th > lo && th <= hi;
  const bar = g.append("g").selectAll("rect").data(bins).join("rect")
    .attr("x", (b) => x(b.x0!) + 0.5).attr("width", (b) => Math.max(1, x(b.x1!) - x(b.x0!) - 1)).attr("rx", 1.5)
    .attr("y", (b) => y(b.length)).attr("height", (b) => y(0) - y(b.length))
    .style("fill", (b) => (hasTh && mid(b) >= th! ? ctx.ink(3) : ctx.ink(0))).style("opacity", (b) => (band(b) % 2 ? 0.72 : 1));
  // the median
  const mx = x(med), mk = g.append("g");
  mk.append("line").attr("x1", mx).attr("x2", mx).attr("y1", T - 14).attr("y2", H - B).style("stroke", "var(--fg)").attr("stroke-dasharray", "3 3");
  mk.append("text").attr("class", "lab").attr("x", mx + 6).attr("y", T - 4).style("font-size", "12px").style("font-weight", 600).text(`median ${f.short(med)}`);
  mk.append("text").attr("class", "lab").attr("x", mx + 6).attr("y", T + 10).style("font-size", "11px").text("half on each side");
  if (hasTh) {
    const big = m.filter((v) => v >= th!).length, bx = Math.min(x(th! + (hi - th!) * 0.2), W - R - 150);
    g.append("text").attr("class", "big").attr("x", bx).attr("y", y(0) - 70).style("font-size", "26px").style("fill", ctx.ink(3)).text(String(big));
    g.append("text").attr("class", "lab").attr("x", bx).attr("y", y(0) - 54).style("font-size", "11px").text(`reached ${f.short(th!)} or more`);
  }
  g.append("text").attr("class", "lab").attr("x", L).attr("y", 12).style("font-size", "11px").text(`${ctx.fmt(n)} in all · one bar per ${f(bw)}`);
  bind(ctx, bar, (b) => ({ label: `${f.short(b.x0!)} to ${f(b.x1!)}`, value: `${b.length} of ${ctx.fmt(n)}`, note: `${b.length ? Math.max(1, Math.round((b.length / n) * 1000)) : 0} in every 1,000` }), (b) => band(b));
  // Play: one band between whole ticks at a time
  const steps = d3.range(edges.length - 1);
  const stepLab = (k: number) => `${f.short(edges[k])} to ${f.short(edges[k + 1])}`;
  ctx.play(steps.length, (i) => {
    const c = m.filter((v) => bandOf(v) === i).length;
    bar.style("opacity", (b) => (band(b) === i ? 1 : 0.18));
    ctx.detail({ label: stepLab(i), value: `${c} of ${ctx.fmt(n)}`, });
    ctx.sound.tick();
  }, steps.map(stepLab));
  ctx.onEnter(() => {
    bar.attr("y", y(0)).attr("height", 0).transition().duration(dur(ctx, 700)).delay((_b, i) => i * 14).ease(d3.easeCubicOut)
      .attr("y", (b) => y(b.length)).attr("height", (b) => y(0) - y(b.length));
    mk.style("opacity", 0).transition().delay(dur(ctx, 900)).duration(dur(ctx, 400)).style("opacity", 1).on("start", () => ctx.sound.chime());
  });
};
export default render;
