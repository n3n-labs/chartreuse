import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, dur, num } from "../../../lib/kit";

type Row = { year: number; transistors: number };

const render: ChartRender = (ctx) => {
  const d = (ctx.data as Row[]).slice().sort((a, b) => a.year - b.year);
  const first = d[0], last = d[d.length - 1];
  const f = num(ctx, "transistors");
  // two milestones from the data: round powers of a thousand it passes (a million and a billion for the example), else powers of
  // ten, else the rows a third and two thirds of the way along
  const pw = (b: number) => d3.range(Math.ceil(Math.log(first.transistors) / Math.log(b) + 1e-9), Math.floor(Math.log(last.transistors) / Math.log(b) + 1e-9) + 1).map((k) => b ** k).filter((v) => v > first.transistors && v <= last.transistors);
  let ms = pw(1000); if (ms.length < 2) ms = pw(10);
  const ths = ms.length >= 2 ? [ms[Math.floor(ms.length / 3)], ms[Math.floor((2 * ms.length) / 3)]] : null;
  const pick = (k: number) => (ths ? d.find((r) => r.transistors >= ths[k])! : d[Math.min(d.length - 1, Math.round(((k + 1) * (d.length - 1)) / 3))]);
  const mil = pick(0), bil = pick(1), passes = (k: number, r: Row) => (ths ? `past ${f.short(ths[k])}` : f.short(r.transistors));
  // least-squares fit of log2(transistors) on year: the doubling time, from the data itself
  const lx = d.map((r) => r.year), ly = d.map((r) => Math.log2(r.transistors)), mx = d3.mean(lx)!, my = d3.mean(ly)!;
  const slope = d3.sum(lx, (x, i) => (x - mx) * (ly[i] - my)) / d3.sum(lx, (x) => (x - mx) ** 2), dbl = 1 / slope;
  const steps = [
    { n: 1, from: first.year, to: first.year, at: first, head: `${first.year}: ${f.short(first.transistors)}`, text: `It starts at ${f(first.transistors)}.` },
    { n: 2, from: first.year, to: mil.year, at: mil, head: `${mil.year}: ${passes(0, mil)}`, text: `${mil.year - first.year} years later it reaches ${f(mil.transistors)}.` },
    { n: 3, from: mil.year, to: bil.year, at: bil, head: `${bil.year}: ${passes(1, bil)}`, text: `${bil.year - mil.year} years on, it is about ${ctx.fmt(+(bil.transistors / mil.transistors).toPrecision(2))} times bigger again.` },
    { n: 4, from: first.year, to: last.year, at: last, head: `${last.year}: ${f.short(last.transistors)}`, text: slope > 0 ? `Across ${last.year - first.year} years it doubled about every ${dbl.toFixed(1)} years.` : `Across ${last.year - first.year} years it fell from ${f.short(first.transistors)} to ${f.short(last.transistors)}.` },
  ];
  // log axis: whole powers of ten around the data, a gridline every one or two of them
  const [vMin, vMax] = d3.extent(d, (r) => r.transistors) as [number, number];
  const e0 = Math.floor(Math.log10(vMin)), e1 = Math.max(e0 + 1, Math.ceil(Math.log10(vMax)));
  const ticks = d3.range(e0, e1 + 1, e1 - e0 >= 6 ? 2 : 1).map((e) => 10 ** e);
  // the left margin fits the longest tick label
  const W = 600, H = 380, L = Math.max(54, 14 + 6.2 * d3.max(ticks, (v) => f.short(v).length)!), R = 20, T = 58, B = 34, g = ctx.svg(W, H);
  const x = d3.scaleLinear().domain([first.year - 1, last.year + 1]).range([L, W - R]);
  const y = d3.scaleLog().domain([10 ** e0, 10 ** e1]).range([H - B, T]);
  const grid = g.append("g").attr("class", "gridl");
  grid.selectAll("line").data(ticks).join("line").attr("x1", L).attr("x2", W - R).attr("y1", y).attr("y2", y);
  g.append("g").selectAll("text").data(ticks).join("text").attr("class", "v").attr("x", L - 8).attr("y", (v) => y(v) + 4).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)")
    .text((v) => f.short(v));
  axisX(g, x, H - B + 6, 6, (v) => `${v}`);
  const line = d3.line<Row>().x((r) => x(r.year)).y((r) => y(r.transistors)).curve(d3.curveMonotoneX);
  const base = g.append("path").datum(d).attr("d", line).style("fill", "none").style("stroke", ctx.rest).attr("stroke-width", 2.5);
  const hl = g.append("path").attr("d", line(d)).style("fill", "none").style("stroke", ctx.ink(0)).attr("stroke-width", 4).attr("stroke-linecap", "round");
  const dots = g.append("g").selectAll("circle").data(d).join("circle").attr("cx", (r) => x(r.year)).attr("cy", (r) => y(r.transistors)).attr("r", 3.5).style("fill", "var(--surface)").style("stroke", ctx.ink(0)).attr("stroke-width", 1.5);
  bind(ctx, dots, (r) => ({ label: `${r.year}`, value: f(r.transistors) }), (r) => d.indexOf(r) % 8);
  // numbered stops on the line
  const stop = g.append("g").selectAll("g").data(steps).join("g").attr("transform", (s) => `translate(${x(s.at.year)},${y(s.at.transistors)})`).style("cursor", "pointer");
  stop.append("circle").attr("r", 11).style("fill", ctx.ink(0)).style("stroke", "var(--surface)").attr("stroke-width", 2);
  stop.append("text").attr("text-anchor", "middle").attr("y", 4).style("font-size", "11px").style("font-weight", 700).style("fill", "var(--surface)").text((s) => s.n);
  // caption box at the top
  const cap = g.append("g").attr("transform", `translate(${L},18)`);
  const capH = cap.append("text").attr("class", "lab").style("font-size", "15px").style("font-weight", 700).style("fill", "var(--fg)");
  const capT = cap.append("text").attr("class", "lab").attr("y", 20).style("font-size", "12px");
  let cur = 3;
  const show = (i: number, quiet = false) => {
    cur = i; const s = steps[i], seg = d.filter((r) => r.year >= s.from && r.year <= s.to);
    hl.transition().duration(dur(ctx, 500)).attr("d", line(seg.length > 1 ? seg : [seg[0], seg[0]])!);
    dots.transition().duration(dur(ctx, 300)).style("opacity", (r) => (r.year >= s.from && r.year <= s.to ? 1 : 0.2));
    stop.transition().duration(dur(ctx, 300)).style("opacity", (_s, j) => (j === i ? 1 : 0.35)).attr("transform", (t, j) => `translate(${x(t.at.year)},${y(t.at.transistors)}) scale(${j === i ? 1.15 : 0.85})`);
    capH.text(`${s.n}. ${s.head}`); capT.text(s.text);
    ctx.detail({ label: `Step ${s.n} of ${steps.length}`, value: s.head, note: s.text });
    if (!quiet) ctx.sound.tick();
  };
  stop.on("click", (_e, s) => show(s.n - 1)).on("pointerenter", (_e, s) => ctx.sound.pop(s.n));
  show(3, true); ctx.detail(null);
  ctx.play(steps.length, (i) => show(i, true), steps.map((s) => `${s.n} · ${s.at.year}`));
  ctx.onEnter(() => {
    const len = (base.node() as SVGPathElement).getTotalLength();
    base.attr("stroke-dasharray", `${len} ${len}`).attr("stroke-dashoffset", len).transition().duration(dur(ctx, 1400)).ease(d3.easeCubicInOut).attr("stroke-dashoffset", 0).on("end", () => base.attr("stroke-dasharray", null));
    hl.style("opacity", 0).transition().delay(dur(ctx, 1300)).duration(dur(ctx, 400)).style("opacity", 1);
    stop.style("opacity", 0).transition().delay((_s, i) => dur(ctx, 300 + i * 300)).duration(dur(ctx, 300)).style("opacity", (_s, j) => (j === cur ? 1 : 0.35));
  });
};
export default render;
