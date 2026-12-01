import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, dur } from "../../../lib/kit";

type Data = { from: string; to: string; quakes: number; gapsHours: number[] };

const hrs = (h: number) => (h < 1 ? `${Math.round(h * 60)} min` : `${h.toFixed(1)} h`);

const render: ChartRender = (ctx) => {
  const { gapsHours, quakes } = ctx.data as Data;
  const s = gapsHours.slice().sort((a, b) => a - b);
  // 20 dots: dot k stands at the (k + 0.5)/20 quantile, so each dot is 5% of the waits
  const q = d3.range(20).map((k) => ({ k, v: d3.quantile(s, (k + 0.5) / 20)! }));
  const W = 600, H = 300, L = 24, R = 24, base = H - 56, g = ctx.svg(W, H);
  const x = d3.scaleLinear().domain([0, Math.ceil(d3.max(q, (d) => d.v)! + 0.5)]).range([L, W - R]);
  // stack dots into columns of one dot-width (Wilkinson)
  const r = 12, colw = (2 * r) / (x(1) - x(0)); let col = -1, start = -Infinity, h = 0;
  const dots = q.map((d) => { if (d.v >= start + colw) { col++; start = d.v; h = 0; } else h++; return { ...d, cx: x(start + colw / 2), col, cy: base - r - h * (2 * r + 2) }; });
  axisX(g, x, base + 12, 8, (v) => `${v} h`);
  g.append("line").attr("x1", L).attr("x2", W - R).attr("y1", base + 2).attr("y2", base + 2).style("stroke", "var(--grid)");
  g.append("text").attr("class", "lab").attr("x", L).attr("y", 16).style("font-size", "11px").text(`${quakes} quakes of magnitude 4.5+ in 30 days · each dot is 1 in 20 waits`);
  // a movable threshold: drag or hover anywhere to count the dots to its left
  const thr = g.append("g").style("pointer-events", "none");
  const tl = thr.append("line").attr("y1", 34).attr("y2", base + 2).style("stroke", "var(--fg)").attr("stroke-dasharray", "3 3");
  const tt = thr.append("text").attr("class", "big").attr("y", 52).style("font-size", "22px");
  const ts = thr.append("text").attr("class", "lab").attr("y", 68).style("font-size", "11px");
  const dot = g.append("g").selectAll("circle").data(dots).join("circle").attr("cx", (d) => d.cx).attr("cy", (d) => d.cy).attr("r", r - 1)
    .style("fill", ctx.ink(0)).style("stroke", "var(--surface)").attr("stroke-width", 1.5);
  let last = -1;
  const setT = (v: number) => {
    const k = q.filter((d) => d.v <= v).length, X = x(v), right = X > W - 190;
    tl.attr("x1", X).attr("x2", X);
    tt.attr("x", right ? X - 8 : X + 8).attr("text-anchor", right ? "end" : "start").text(`${k} of 20`);
    ts.attr("x", right ? X - 8 : X + 8).attr("text-anchor", right ? "end" : "start").text(`about ${k * 5}% of waits are under ${hrs(v)}`);
    dot.style("fill", (d) => (d.v <= v ? ctx.ink(0) : ctx.rest));
    if (k !== last) { ctx.sound.tick(); last = k; }
  };
  setT(1);
  g.insert("rect", ":first-child").attr("x", L).attr("y", 24).attr("width", W - L - R).attr("height", base - 22).style("fill", "transparent")
    .on("pointermove", (e: PointerEvent) => setT(Math.max(0, x.invert(d3.pointer(e)[0]))));
  bind(ctx, dot, (d) => ({ label: `Dot ${d.k + 1} of 20`, value: `wait of about ${hrs(d.v)}`, note: `${d.k * 5}–${d.k * 5 + 5}% of waits are around here` }), (d) => d.k % 12);
  ctx.play(20, (i) => { setT(q[i].v); ctx.detail({ label: `${i + 1} of 20 waits`, value: `under ${hrs(q[i].v)}`, note: `a ${(i + 1) * 5}% chance the next quake comes this soon` }); }, q.map((d) => hrs(d.v)));
  ctx.onEnter(() => dot.attr("cy", -20).style("opacity", 0).transition().duration(dur(ctx, 700)).delay((d) => d.k * 70).ease(d3.easeBounceOut)
    .attr("cy", (d) => d.cy).style("opacity", 1).on("end", (d) => ctx.sound.plink(0.4 + d.k / 40)));
};
export default render;
