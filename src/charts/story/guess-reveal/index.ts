import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, gridY, dur } from "../../../lib/kit";

type Row = { year: number; solar: number };

const render: ChartRender = (ctx) => {
  const d = (ctx.data as Row[]).slice().sort((a, b) => a.year - b.year);
  const CUT = 2012, known = d.filter((r) => r.year <= CUT), hidden = d.filter((r) => r.year >= CUT), last = d[d.length - 1];
  const W = 600, H = 360, L = 44, R = 70, T = 30, B = 34, g = ctx.svg(W, H);
  const x = d3.scaleLinear().domain([d[0].year, last.year]).range([L, W - R]);
  const y = d3.scaleLinear().domain([0, 20]).range([H - B, T]);
  gridY(g, y, L, W - L - R, 4, (v) => `${v}%`);
  axisX(g, x, H - B + 6, 6, (v) => `${v}`);
  // the area to draw in
  const zone = g.append("rect").attr("x", x(CUT)).attr("y", T).attr("width", x(last.year) - x(CUT)).attr("height", H - B - T).style("fill", ctx.ink(1)).style("opacity", 0.07).attr("rx", 6);
  const hint = g.append("text").attr("class", "lab").attr("x", (x(CUT) + x(last.year)) / 2).attr("y", T + 26).attr("text-anchor", "middle").style("font-size", "13px").style("fill", ctx.ink(1)).style("pointer-events", "none").text("Draw your guess here");
  const line = d3.line<Row>().x((r) => x(r.year)).y((r) => y(r.solar));
  const kp = g.append("path").attr("d", line(known)).style("fill", "none").style("stroke", "var(--fg)").attr("stroke-width", 3).attr("stroke-linecap", "round");
  const k0 = known[known.length - 1];
  g.append("circle").attr("cx", x(k0.year)).attr("cy", y(k0.solar)).attr("r", 5).style("fill", "var(--fg)");
  g.append("text").attr("class", "v").attr("x", x(k0.year) - 8).attr("y", y(k0.solar) - 12).attr("text-anchor", "end").style("font-size", "11px").text(`${k0.year}: ${k0.solar}%`);
  // your guess
  const guess = new Map<number, number>(); guess.set(CUT, k0.solar);
  const gap = g.append("path").style("pointer-events", "none").style("fill", ctx.ink(1)).style("opacity", 0);
  const gp = g.append("path").style("pointer-events", "none").style("fill", "none").style("stroke", ctx.ink(1)).attr("stroke-width", 3).attr("stroke-dasharray", "2 6").attr("stroke-linecap", "round");
  const gLab = g.append("text").attr("class", "v").style("font-size", "11px").style("fill", ctx.ink(1));
  const real = g.append("path").attr("d", line(hidden)).style("fill", "none").style("stroke", ctx.ink(0)).attr("stroke-width", 3.5).attr("stroke-linecap", "round").style("opacity", 0).style("pointer-events", "none");
  const rDots = g.append("g").selectAll("circle").data(hidden.slice(1)).join("circle").attr("cx", (r) => x(r.year)).attr("cy", (r) => y(r.solar)).attr("r", 4).style("fill", ctx.ink(0)).style("opacity", 0).style("pointer-events", "none");
  const rLab = g.append("text").attr("class", "v").attr("x", x(last.year) + 8).attr("y", y(last.solar) + 4).style("font-size", "12px").style("fill", ctx.ink(0)).style("font-weight", 700).style("opacity", 0).text(`${last.solar}%`);
  bind(ctx, rDots, (r) => ({ label: `${r.year}`, value: `${r.solar}% of electricity from solar`, note: guess.has(r.year) ? `your guess: ${guess.get(r.year)!.toFixed(1)}%` : undefined }), (r) => r.year % 8);
  const years = hidden.map((r) => r.year);
  const pts = () => years.filter((yr) => guess.has(yr)).map((yr) => ({ year: yr, solar: guess.get(yr)! }));
  const drawGuess = () => { const p = pts(); gp.attr("d", p.length > 1 ? line(p) : null);
    const e = p[p.length - 1]; if (p.length > 1) gLab.attr("x", x(e.year) + 8).attr("y", y(e.solar) + 4).text(`you: ${e.solar.toFixed(1)}%`); };
  let revealed = false, prev: number | null = null;
  const at = (e: PointerEvent) => { const [px, py] = d3.pointer(e, g.node()); const yr = Math.round(x.invert(Math.max(x(CUT + 1), Math.min(x(last.year), px)))); const v = Math.max(0, Math.min(20, y.invert(py))); return { yr, v }; };
  const paint = (e: PointerEvent) => { if (revealed) return; const { yr, v } = at(e);
    // fill every year between the last painted year and this one, so fast drags leave no holes
    const from = prev ?? yr, a = Math.min(from, yr), b = Math.max(from, yr), v0 = guess.get(from) ?? v;
    for (let k = a; k <= b; k++) guess.set(k, b === a ? v : v0 + ((k - from) / (yr - from)) * (v - v0));
    prev = yr; hint.style("opacity", 0); drawGuess(); ctx.sound.tick(); };
  let down = false;
  zone.style("cursor", "crosshair").style("touch-action", "none")
    .on("pointerdown", (e: PointerEvent) => { down = true; prev = null; (e.target as Element).setPointerCapture?.(e.pointerId); paint(e); })
    .on("pointermove", (e: PointerEvent) => { if (down) paint(e); })
    .on("pointerup pointercancel", () => { down = false; prev = null; });
  const reveal = () => {
    if (revealed) return; revealed = true; ctx.sound.chime(); zone.style("cursor", null);
    const len = (real.node() as SVGPathElement).getTotalLength();
    real.style("opacity", 1).attr("stroke-dasharray", `${len} ${len}`).attr("stroke-dashoffset", len).transition().duration(dur(ctx, 1400)).ease(d3.easeCubicInOut).attr("stroke-dashoffset", 0);
    rDots.style("pointer-events", null).transition().delay((_r, i) => dur(ctx, (i / hidden.length) * 1400)).duration(dur(ctx, 200)).style("opacity", 1);
    rLab.transition().delay(dur(ctx, 1400)).duration(dur(ctx, 300)).style("opacity", 1);
    const p = pts();
    if (p.length > 1) {
      const both = p.map((q) => ({ year: q.year, g: q.solar, r: d.find((r) => r.year === q.year)!.solar }));
      gap.attr("d", d3.area<any>().x((q) => x(q.year)).y0((q) => y(q.g)).y1((q) => y(q.r))(both)).transition().delay(dur(ctx, 1400)).duration(dur(ctx, 400)).style("opacity", 0.18);
      const e = p[p.length - 1], r = d.find((q) => q.year === e.year)!;
      ctx.detail({ label: `${e.year}: your guess ${e.solar.toFixed(1)}%`, value: `Real: ${r.solar}%`, note: Math.abs(e.solar - r.solar) < 1.5 ? "Close: within 1.5 points" : e.solar < r.solar ? "Solar grew faster than you drew" : "You drew more solar than there is" });
    } else ctx.detail({ label: `${last.year}`, value: `${last.solar}% of the world's electricity`, note: `up from ${k0.solar}% in ${CUT}` });
  };
  ctx.button("Show me", reveal);
  ctx.button("Try again", () => { revealed = false; guess.clear(); guess.set(CUT, k0.solar); gp.attr("d", null); gLab.text(""); gap.style("opacity", 0); real.interrupt().style("opacity", 0); rDots.interrupt().style("opacity", 0).style("pointer-events", "none"); rLab.interrupt().style("opacity", 0); hint.style("opacity", 1); zone.style("cursor", "crosshair"); ctx.detail(null); });
  ctx.onEnter(() => { const len = (kp.node() as SVGPathElement).getTotalLength(); kp.attr("stroke-dasharray", `${len} ${len}`).attr("stroke-dashoffset", len).transition().duration(dur(ctx, 900)).attr("stroke-dashoffset", 0);
    hint.style("opacity", 0).transition().delay(dur(ctx, 900)).duration(dur(ctx, 400)).style("opacity", 1); });
};
export default render;
