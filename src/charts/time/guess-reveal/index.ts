import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, gridY, dur, num, domainFor, hint, fillH, fillRow } from "../../../lib/kit";

type Row = { year: number; solar: number };

const render: ChartRender = (ctx) => {
  const d = (ctx.data as Row[]).slice().sort((a, b) => a.year - b.year);
  // the line stops at a hinted year (2012 in the example) or halfway; room above the data to guess higher
  const f = num(ctx, "solar"), hy = hint<number>(ctx, "cut"), CUT = hy != null && d.some((r) => r.year === hy) && hy < d[d.length - 1].year ? hy : d[Math.floor((d.length - 1) / 2)].year, known = d.filter((r) => r.year <= CUT), hidden = d.filter((r) => r.year >= CUT), last = d[d.length - 1];
  const vmax = d3.max(d, (r) => r.solar) ?? 1, dom = domainFor(ctx, [0, vmax * 2.2], "solar");
  if (f.format === "percent" && vmax <= 100) dom[1] = Math.min(dom[1], 100);
  const L = Math.max(44, 12 + 6 * d3.max(d3.scaleLinear().domain(dom).ticks(4), (v) => f.short(v).length)!), tol = (dom[1] - dom[0]) * 0.075;
  const W = 600, H = fillH(ctx, 600, 360), R = 70, T = 30, B = 34, g = ctx.svg(W, H);
  const x = d3.scaleLinear().domain([d[0].year, last.year]).range([L, W - R]);
  const y = d3.scaleLinear().domain(dom).range([H - B, T]);
  gridY(g, y, L, W - L - R, 4, f.short);
  axisX(g, x, H - B + 6, 6, (v) => `${v}`);
  // the area to draw in
  const zone = g.append("rect").attr("x", x(CUT)).attr("y", T).attr("width", x(last.year) - x(CUT)).attr("height", H - B - T).style("fill", ctx.ink(1)).style("opacity", 0.07).attr("rx", 6);
  const hintT = g.append("text").attr("class", "lab").attr("x", (x(CUT) + x(last.year)) / 2).attr("y", T + 26).attr("text-anchor", "middle").style("font-size", "13px").style("fill", ctx.ink(1)).style("pointer-events", "none").text("Draw your guess here");
  const line = d3.line<Row>().x((r) => x(r.year)).y((r) => y(r.solar));
  const kp = g.append("path").attr("d", line(known)).style("fill", "none").style("stroke", "var(--fg)").attr("stroke-width", 3).attr("stroke-linecap", "round");
  const k0 = known[known.length - 1];
  g.append("circle").attr("cx", x(k0.year)).attr("cy", y(k0.solar)).attr("r", 5).style("fill", "var(--fg)");
  g.append("text").attr("class", "v").attr("x", x(k0.year) - 8).attr("y", y(k0.solar) - 12).attr("text-anchor", "end").style("font-size", "11px").text(`${k0.year}: ${f.short(k0.solar)}`);
  // your guess
  const guess = new Map<number, number>(); guess.set(CUT, k0.solar);
  const gap = g.append("path").style("pointer-events", "none").style("fill", ctx.ink(1)).style("opacity", 0);
  const gp = g.append("path").style("pointer-events", "none").style("fill", "none").style("stroke", ctx.ink(1)).attr("stroke-width", 3).attr("stroke-dasharray", "2 6").attr("stroke-linecap", "round");
  const gLab = g.append("text").attr("class", "v").style("font-size", "11px").style("fill", ctx.ink(1));
  const real = g.append("path").attr("d", line(hidden)).style("fill", "none").style("stroke", ctx.ink(0)).attr("stroke-width", 3.5).attr("stroke-linecap", "round").style("opacity", 0).style("pointer-events", "none");
  const rDots = g.append("g").selectAll("circle").data(hidden.slice(1)).join("circle").attr("cx", (r) => x(r.year)).attr("cy", (r) => y(r.solar)).attr("r", 4).style("fill", ctx.ink(0)).style("opacity", 0).style("pointer-events", "none");
  const rLab = g.append("text").attr("class", "v").attr("x", x(last.year) + 8).attr("y", y(last.solar) + 4).style("font-size", "12px").style("fill", ctx.ink(0)).style("font-weight", 700).style("opacity", 0).text(f.short(last.solar));
  bind(ctx, rDots, (r) => ({ label: `${r.year}`, value: f(r.solar), note: guess.has(r.year) ? `your guess: ${f(guess.get(r.year)!)}` : undefined }), (r) => r.year % 8);
  const years = hidden.map((r) => r.year);
  const pts = () => years.filter((yr) => guess.has(yr)).map((yr) => ({ year: yr, solar: guess.get(yr)! }));
  const drawGuess = () => { const p = pts(); gp.attr("d", p.length > 1 ? line(p) : null);
    const e = p[p.length - 1]; if (p.length > 1) gLab.attr("x", x(e.year) + 8).attr("y", y(e.solar) + 4).text(`you: ${f.short(e.solar)}`); };
  let revealed = false, prev: number | null = null;
  const at = (e: PointerEvent) => { const [px, py] = d3.pointer(e, g.node()); const yr = Math.round(x.invert(Math.max(x(CUT + 1), Math.min(x(last.year), px)))); const v = Math.max(dom[0], Math.min(dom[1], y.invert(py))); return { yr, v }; };
  const paint = (e: PointerEvent) => { if (revealed) return; const { yr, v } = at(e);
    // fill every year between the last painted year and this one, so fast drags leave no holes
    const from = prev ?? yr, a = Math.min(from, yr), b = Math.max(from, yr), v0 = guess.get(from) ?? v;
    for (let k = a; k <= b; k++) guess.set(k, b === a ? v : v0 + ((k - from) / (yr - from)) * (v - v0));
    prev = yr; hintT.style("opacity", 0); drawGuess(); ctx.sound.tick(); };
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
      ctx.detail({ label: `${e.year}: your guess ${f.short(e.solar)}`, value: `Real: ${f(r.solar)}`, note: Math.abs(e.solar - r.solar) < tol ? `Close: within ${f(tol)}` : e.solar < r.solar ? "It grew faster than you drew" : "You drew it higher than it went" });
    } else ctx.detail({ label: `${last.year}`, value: f(last.solar), note: `${last.solar >= k0.solar ? "up" : "down"} from ${f.short(k0.solar)} in ${CUT}` });
  };
  const show = ctx.button("Show me", reveal);
  const again = ctx.button("Try again", () => { revealed = false; guess.clear(); guess.set(CUT, k0.solar); gp.attr("d", null); gLab.text(""); gap.style("opacity", 0); real.interrupt().style("opacity", 0); rDots.interrupt().style("opacity", 0).style("pointer-events", "none"); rLab.interrupt().style("opacity", 0); hintT.style("opacity", 1); zone.style("cursor", "crosshair"); ctx.detail(null); });
  // in the drawing, big enough to find (Neha, 11 Dec: "reveal button should be bigger and inside the chart")
  const over = document.createElement("div"); over.className = "cr-in-chart"; ctx.el.style.position = "relative";
  show.classList.add("cr-in-main"); over.append(show, again); ctx.el.appendChild(over);
  ctx.onEnter(() => { const len = (kp.node() as SVGPathElement).getTotalLength(); kp.attr("stroke-dasharray", `${len} ${len}`).attr("stroke-dashoffset", len).transition().duration(dur(ctx, 900)).attr("stroke-dashoffset", 0);
    hintT.style("opacity", 0).transition().delay(dur(ctx, 900)).duration(dur(ctx, 400)).style("opacity", 1); });
};
export default render;
