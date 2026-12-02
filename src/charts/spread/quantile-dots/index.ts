import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, dur, num, domainFor, fillH } from "../../../lib/kit";

type Data = { from: string; to: string; quakes: number; gapsHours: number[] };

const render: ChartRender = (ctx) => {
  const { gapsHours, quakes, from, to } = ctx.data as Data;
  const f = num(ctx, "gapsHours"), fq = num(ctx, "quakes"), hrs = (h: number) => f(h);
  const days = from && to ? Math.round((+new Date(to) - +new Date(from)) / 864e5) : 0;
  const s = gapsHours.slice().sort((a, b) => a - b);
  // 20 dots: dot k stands at the (k + 0.5)/20 quantile, so each dot is 5% of the waits
  const q = d3.range(20).map((k) => ({ k, v: d3.quantile(s, (k + 0.5) / 20)! }));
  const narrow = ctx.width < 520; // phones (docs/mobile.md): 340 wide, smaller dots, the threshold reading in a fixed spot at the top
  const W = narrow ? 340 : 600, H = narrow ? fillH(ctx, 340, 360) : 300, L = narrow ? 14 : 24, R = narrow ? 14 : 24, base = H - 56, g = ctx.svg(W, H);
  const x = d3.scaleLinear().domain(domainFor(ctx, q.map((d) => d.v * 1.08), "gapsHours")).range([L, W - R]);
  // stack dots into columns of one dot-width (Wilkinson)
  const r = narrow ? 9 : 12, colw = x.invert(L + 2 * r) - x.invert(L); let col = -1, start = -Infinity, h = 0;
  const dots = q.map((d) => { if (d.v >= start + colw) { col++; start = d.v; h = 0; } else h++; return { ...d, cx: x(start + colw / 2), col, cy: base - r - h * (2 * r + 2) }; });
  axisX(g, x, base + 12, 8, (v) => f.short(v));
  g.append("line").attr("x1", L).attr("x2", W - R).attr("y1", base + 2).attr("y2", base + 2).style("stroke", "var(--grid)");
  g.append("text").attr("class", "lab").attr("x", L).attr("y", 16).style("font-size", "11px").text(`${fq(quakes)}${days ? ` in ${days} days` : ""} · each dot is 1 in 20 waits`);
  // a movable threshold: drag or hover anywhere to count the dots to its left
  const thr = g.append("g").style("pointer-events", "none");
  const tl = thr.append("line").attr("y1", narrow ? 82 : 34).attr("y2", base + 2).style("stroke", "var(--fg)").attr("stroke-dasharray", "3 3");
  const tt = thr.append("text").attr("class", "big").attr("y", narrow ? 48 : 52).style("font-size", "22px");
  const ts = thr.append("text").attr("class", "lab").attr("y", narrow ? 70 : 68).style("font-size", "11px");
  const dot = g.append("g").selectAll("circle").data(dots).join("circle").attr("cx", (d) => d.cx).attr("cy", (d) => d.cy).attr("r", r - 1)
    .style("fill", ctx.ink(0)).style("stroke", "var(--surface)").attr("stroke-width", 1.5);
  let last = -1;
  const setT = (v: number) => {
    const k = q.filter((d) => d.v <= v).length, X = x(v), right = X > W - 190;
    tl.attr("x1", X).attr("x2", X);
    tt.attr("x", narrow ? L : right ? X - 8 : X + 8).attr("text-anchor", narrow || !right ? "start" : "end").text(`${k} of 20`);
    ts.attr("x", narrow ? L : right ? X - 8 : X + 8).attr("text-anchor", narrow || !right ? "start" : "end").text(`about ${k} in 20 waits are under ${hrs(v)}`);
    dot.style("fill", (d) => (d.v <= v ? ctx.ink(0) : ctx.rest));
    if (k !== last) { ctx.sound.tick(); last = k; }
  };
  setT(d3.median(s)!);
  g.insert("rect", ":first-child").attr("x", L).attr("y", 24).attr("width", W - L - R).attr("height", base - 22).style("fill", "transparent")
    .on("pointermove", (e: PointerEvent) => setT(Math.max(x.domain()[0], x.invert(d3.pointer(e)[0]))));
  bind(ctx, dot, (d) => ({ label: `Dot ${d.k + 1} of 20`, value: `wait of about ${hrs(d.v)}`, note: `1 in 20 waits is around here` }), (d) => d.k % 12);
  ctx.play(20, (i) => { setT(q[i].v); ctx.detail({ label: `${i + 1} of 20 waits`, value: `under ${hrs(q[i].v)}`, note: `a ${i + 1} in 20 chance the next one comes this soon` }); }, q.map((d) => f.short(d.v)));
  ctx.onEnter(() => dot.attr("cy", -20).style("opacity", 0).transition().duration(dur(ctx, 700)).delay((d) => d.k * 70).ease(d3.easeBounceOut)
    .attr("cy", (d) => d.cy).style("opacity", 1).on("end", (d) => ctx.sound.plink(0.4 + d.k / 40)));
};
export default render;
