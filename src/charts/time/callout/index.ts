import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, gridY, dur } from "../../../lib/kit";

type Row = { year: number; anomaly: number };

const render: ChartRender = (ctx) => {
  const d = (ctx.data as Row[]).slice().sort((a, b) => a.year - b.year);
  const top = d.reduce((m, r) => (r.anomaly > m.anomaly ? r : m), d[0]);
  const prev = d.filter((r) => r.year < top.year).reduce((m, r) => (r.anomaly > m.anomaly ? r : m), d[0]);
  const W = 600, H = 360, L = 44, R = 16, T = 20, B = 30, g = ctx.svg(W, H);
  const x = d3.scaleBand<number>().domain(d.map((r) => r.year)).range([L, W - R]).padding(0.18);
  const y = d3.scaleLinear().domain([-0.6, 1.5]).range([H - B, T]);
  gridY(g, y, L, W - L - R, 5, (v) => `${v > 0 ? "+" : ""}${v}°`);
  axisX(g, d3.scaleLinear().domain([d[0].year, d[d.length - 1].year]).range([L + x.bandwidth() / 2, W - R - x.bandwidth() / 2]), H - B + 4, 6, (v) => `${v}`);
  g.append("line").attr("x1", L).attr("x2", W - R).attr("y1", y(0)).attr("y2", y(0)).style("stroke", "var(--muted)").attr("stroke-width", 1);
  const bars = g.append("g").selectAll("rect").data(d).join("rect").attr("x", (r) => x(r.year)!).attr("width", x.bandwidth()).attr("rx", 1)
    .attr("y", (r) => y(Math.max(0, r.anomaly))).attr("height", (r) => Math.abs(y(r.anomaly) - y(0)))
    .style("fill", (r) => (r === top ? ctx.ink(1) : r.anomaly >= 0 ? ctx.ink(1) : ctx.ink(0))).style("opacity", (r) => (r === top ? 1 : 0.45));
  bind(ctx, bars, (r) => ({ label: `${r.year}`, value: `${r.anomaly > 0 ? "+" : ""}${r.anomaly.toFixed(2)} °C`, note: r === top ? "the warmest year on record" : "against the 1951–1980 average" }), (r) => Math.round((r.anomaly + 0.6) * 4));
  // the callout: a note in the empty top-left and a curved arrow to the record bar
  const tx = x(top.year)! + x.bandwidth() / 2, ty = y(top.anomaly) - 4, nx = L + 70, ny = T + 40;
  const note = g.append("g");
  note.append("text").attr("class", "big").attr("x", nx).attr("y", ny).style("font-size", "28px").style("fill", ctx.ink(1)).text(`+${top.anomaly.toFixed(2)} °C`);
  note.append("text").attr("class", "lab").attr("x", nx).attr("y", ny + 22).style("font-size", "13px").style("font-weight", 600).text(`${top.year}, the warmest year on record`);
  note.append("text").attr("class", "lab").attr("x", nx).attr("y", ny + 40).style("font-size", "12px").style("fill", "var(--muted)").text(`beating ${prev.year} (+${prev.anomaly.toFixed(2)} °C)`);
  const sx = nx + 250, sy = ny - 6;
  const path = `M${sx},${sy} C${sx + 120},${sy - 10} ${tx - 10},${ty - 70} ${tx},${ty - 6}`;
  const arrow = g.append("path").attr("d", path).style("fill", "none").style("stroke", "var(--fg)").attr("stroke-width", 1.6).attr("stroke-linecap", "round");
  const head = g.append("path").attr("d", `M${tx - 5},${ty - 14} L${tx},${ty - 5} L${tx + 5},${ty - 14}`).style("fill", "none").style("stroke", "var(--fg)").attr("stroke-width", 1.6).attr("stroke-linejoin", "round");
  const ring = g.append("circle").attr("cx", tx).attr("cy", y(top.anomaly / 2)).attr("r", 0).style("fill", "none").style("stroke", ctx.ink(1)).attr("stroke-width", 2);
  const parts = [note, arrow, head];
  let on = true;
  ctx.button("Callout", (b) => { on = !on; b.setAttribute("aria-pressed", String(on)); parts.forEach((p) => p.transition().duration(dur(ctx, 250)).style("opacity", on ? 1 : 0)); bars.style("opacity", (r) => (r === top || !on ? 1 : 0.45)); }, true);
  ctx.detail({ label: `${top.year}`, value: `+${top.anomaly.toFixed(2)} °C`, note: "the warmest year since 1880" });
  ctx.onEnter(() => {
    bars.attr("y", y(0)).attr("height", 0).transition().duration(dur(ctx, 500)).delay((_r, i) => i * 7).ease(d3.easeCubicOut)
      .attr("y", (r) => y(Math.max(0, r.anomaly))).attr("height", (r) => Math.abs(y(r.anomaly) - y(0)));
    const len = (arrow.node() as SVGPathElement).getTotalLength(), t0 = dur(ctx, 7 * d.length + 300);
    arrow.attr("stroke-dasharray", `${len} ${len}`).attr("stroke-dashoffset", len).transition().delay(t0).duration(dur(ctx, 700)).ease(d3.easeCubicInOut).attr("stroke-dashoffset", 0)
      .on("end", () => { ctx.sound.chime(); ring.attr("r", 4).style("opacity", 1).transition().duration(dur(ctx, 700)).attr("r", 28).style("opacity", 0); });
    head.style("opacity", 0).transition().delay(t0 + dur(ctx, 650)).duration(dur(ctx, 150)).style("opacity", 1);
    note.style("opacity", 0).transition().delay(t0 + dur(ctx, 500)).duration(dur(ctx, 500)).style("opacity", 1);
  });
};
export default render;
