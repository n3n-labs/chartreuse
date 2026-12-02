import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, gridY, dur } from "../../../lib/kit";

type Data = { from: string; to: string; magnitudes: number[] };

const render: ChartRender = (ctx) => {
  const { magnitudes: m } = ctx.data as Data;
  const W = ctx.width < 520 ? 340 : 600, // phones (docs/mobile.md): a 340-wide drawing
    H = 330, L = 44, R = 16, T = 40, B = 34, g = ctx.svg(W, H);
  const x = d3.scaleLinear().domain([2.45, 7.65]).range([L, W - R]);
  const bins = d3.bin().domain([2.45, 7.65]).thresholds(d3.range(2.45, 7.6, 0.1))(m);
  const y = d3.scaleLinear().domain([0, d3.max(bins, (b) => b.length)!]).nice().range([H - B, T]);
  const med = d3.median(m)!, n = m.length;
  gridY(g, y, L, W - L - R, 4);
  axisX(g, x, H - B, 6, (v) => `M${v}`);
  // each whole magnitude is a band; alternate the shade so the steps read
  const mag = (b: d3.Bin<number, number>) => +(b.x0! + 0.05).toFixed(1);
  const band = (b: d3.Bin<number, number>) => Math.floor(mag(b) + 1e-9);
  const bar = g.append("g").selectAll("rect").data(bins).join("rect")
    .attr("x", (b) => x(b.x0!) + 0.5).attr("width", (b) => Math.max(1, x(b.x1!) - x(b.x0!) - 1)).attr("rx", 1.5)
    .attr("y", (b) => y(b.length)).attr("height", (b) => y(0) - y(b.length))
    .style("fill", (b) => (mag(b) >= 5 ? ctx.ink(3) : ctx.ink(0))).style("opacity", (b) => (band(b) % 2 ? 0.72 : 1));
  // the median
  const mx = x(med), mk = g.append("g");
  mk.append("line").attr("x1", mx).attr("x2", mx).attr("y1", T - 14).attr("y2", H - B).style("stroke", "var(--fg)").attr("stroke-dasharray", "3 3");
  mk.append("text").attr("class", "lab").attr("x", mx + 6).attr("y", T - 4).style("font-size", "12px").style("font-weight", 600).text(`median M${med.toFixed(1)}`);
  mk.append("text").attr("class", "lab").attr("x", mx + 6).attr("y", T + 10).style("font-size", "11px").text("half the quakes on each side");
  const big = m.filter((v) => v >= 5).length, bx = x(5.5);
  g.append("text").attr("class", "big").attr("x", bx).attr("y", y(0) - 70).style("font-size", "26px").style("fill", ctx.ink(3)).text(String(big));
  g.append("text").attr("class", "lab").attr("x", bx).attr("y", y(0) - 54).style("font-size", "11px").text("reached magnitude 5 or more");
  g.append("text").attr("class", "lab").attr("x", L).attr("y", 12).style("font-size", "11px").text(`${ctx.fmt(n)} earthquakes · one bar per 0.1 of magnitude`);
  bind(ctx, bar, (b) => ({ label: `Magnitude ${mag(b).toFixed(1)}`, value: `${b.length} earthquakes`, note: `${((b.length / n) * 100).toFixed(1)}% of the month` }), (b) => band(b));
  // Play: one whole magnitude at a time
  const steps = [2, 3, 4, 5, 6, 7];
  ctx.play(steps.length, (i) => {
    const k = steps[i], c = m.filter((v) => Math.floor(v + 1e-9) === k).length;
    bar.style("opacity", (b) => (band(b) === k ? 1 : 0.18));
    ctx.detail({ label: `Magnitude ${k}.0 to ${k}.9`, value: `${c} earthquakes`, note: `${((c / n) * 100).toFixed(1)}% of the month` });
    ctx.sound.tick();
  }, steps.map((k) => (k === 2 ? "M2.5 to 2.9" : `M${k}`)));
  ctx.onEnter(() => {
    bar.attr("y", y(0)).attr("height", 0).transition().duration(dur(ctx, 700)).delay((_b, i) => i * 14).ease(d3.easeCubicOut)
      .attr("y", (b) => y(b.length)).attr("height", (b) => y(0) - y(b.length));
    mk.style("opacity", 0).transition().delay(dur(ctx, 900)).duration(dur(ctx, 400)).style("opacity", 1).on("start", () => ctx.sound.chime());
  });
};
export default render;
