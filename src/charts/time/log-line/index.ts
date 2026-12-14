import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, dur, num, domainFor, fillH , edge } from "../../../lib/kit";

type Row = { year: number; transistors: number };

const render: ChartRender = (ctx) => {
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide drawing
  const d = ctx.data as Row[];
  // phones: the site keeps text at 11 CSS px or more, so the headline pair above the plot is sized in drawing units
  // (11.5 px × 340 / the drawn width) and the plot's top margin makes room for both lines
  const k = narrow ? Math.max(1, 340 / Math.max(200, ctx.width)) : 1, noteFs = narrow ? Math.max(13, 12 * k) : 13, subFs = narrow ? Math.max(10, 11.5 * k) : 10;
  const noteY = narrow ? noteFs : 22, subY = narrow ? noteY + subFs + 3 : 36;
  const W = narrow ? 340 : 600, T = narrow ? Math.round(subY + subFs * 0.4 + 8) : 40, H = narrow ? fillH(ctx, W, 310 + T) : 350, R = 24, B = 30, g = ctx.svg(W, H);
  // least-squares fit of log2(transistors) on year: the slope gives the doubling time
  const mx = d3.mean(d, (r) => r.year)!, my = d3.mean(d, (r) => Math.log2(r.transistors))!;
  const slope = d3.sum(d, (r) => (r.year - mx) * (Math.log2(r.transistors) - my)) / d3.sum(d, (r) => (r.year - mx) ** 2);
  const fit = (yr: number) => 2 ** (my + slope * (yr - mx));
  const f = num(ctx, "transistors"), [y0, y1] = d3.extent(d, (r) => r.year) as [number, number];
  // log axis: whole powers of ten around the data, a gridline every one or two of them
  const [vMin, vMax] = d3.extent(d, (r) => r.transistors) as [number, number];
  const e0 = Math.floor(Math.log10(vMin)), e1 = Math.max(e0 + 1, Math.ceil(Math.log10(vMax))), eStep = e1 - e0 >= 6 ? 2 : 1;
  const linDom = domainFor(ctx, d.map((r) => r.transistors), "transistors");
  // the left margin fits the longest tick label
  const tickFs = narrow ? Math.max(10, 11 * k) : 10;
  const L = Math.max(58, 14 + 0.62 * tickFs * d3.max([...d3.range(e0, e1 + 1, eStep).map((e) => 10 ** e), ...d3.ticks(linDom[0], linDom[1], 3)], (v) => f.short(v).length)!);
  const x = d3.scaleLinear().domain([y0 - 1, y1 + 1]).range([L, W - R]);
  const yLog = d3.scaleLog().domain([10 ** e0, 10 ** e1]).range([H - B, T]);
  const yLin = d3.scaleLinear().domain(linDom).range([H - B, T]);
  const floorLog = 10 ** e0;
  let log = true;
  const y = () => (log ? yLog : yLin);
  axisX(g, x, H - B + 4, 6, (v) => `${v}`);
  const grid = g.append("g");
  const drawGrid = (t: number) => {
    const ticks = log ? d3.range(e0, e1 + 1, eStep).map((e) => 10 ** e) : yLin.ticks(3);
    const s = grid.selectAll<SVGGElement, number>("g").data(ticks, (v) => `${log}${v}`);
    s.exit().transition().duration(t).style("opacity", 0).remove();
    const e = s.enter().append("g").style("opacity", 0);
    e.append("line").attr("x1", L).attr("x2", W - R).style("stroke", "var(--grid)");
    e.append("text").attr("class", "v").attr("x", L - 8).attr("dy", 4).attr("text-anchor", "end").style("font-size", `${tickFs}px`).style("fill", "var(--muted)").text((v) => f.short(v));
    e.attr("transform", (v) => `translate(0,${y()(Math.max(v, log ? floorLog : 0))})`).transition().duration(t).style("opacity", 1);
  };
  drawGrid(0);
  const line = () => d3.line<Row>().x((r) => x(r.year)).y((r) => y()(r.transistors));
  const trend = g.append("path").style("fill", "none").style("stroke", ctx.ink(1)).attr("stroke-width", 1.5).attr("stroke-dasharray", "5 5");
  const trendData = d3.range(y0, y1 + 0.5, 0.5).map((yr) => ({ year: yr, transistors: fit(yr) }));
  const path = g.append("path").style("fill", "none").style("stroke", ctx.ink(0)).attr("stroke-width", 2.4).attr("stroke-linejoin", "round");
  const dots = g.selectAll("circle").data(d).join("circle").attr("r", 4).style("fill", ctx.ink(0)).style("stroke", edge).attr("stroke-width", 1.5);
  bind(ctx, dots, (r) => ({ label: `${r.year}`, value: f(r.transistors), note: `the trend line says ${f.short(fit(r.year))}` }), (r) => Math.round(Math.log10(r.transistors)));
  const note = g.append("text").attr("class", "lab").attr("x", L + 8).attr("y", noteY).style("font-size", `${noteFs}px`).style("font-weight", 700);
  const sub = g.append("text").attr("x", L + 8).attr("y", subY).style("font-size", `${subFs}px`);
  const layout = (t: number) => {
    path.transition().duration(t).ease(d3.easeCubicInOut).attr("d", line()(d));
    trend.transition().duration(t).ease(d3.easeCubicInOut).attr("d", line()(trendData.filter((r) => log || r.transistors < yLin.domain()[1] * 1.08)));
    dots.transition().duration(t).ease(d3.easeCubicInOut).attr("cx", (r) => x(r.year)).attr("cy", (r) => y()(r.transistors));
    note.text(narrow ? (log ? `Doubling every ${slope ? (1 / slope).toFixed(1) : "–"} years` : `Decades of doubling hide low`) : log ? `Doubling about every ${slope ? (1 / slope).toFixed(1) : "–"} years: a straight line on a log scale` : `On a linear scale, fifty years of doubling hide in the corner`);
    sub.text(narrow ? (log ? `each line: ${ctx.fmt(10 ** eStep)}× the one below` : `early years sit on the floor`) : log ? `each gridline is ${ctx.fmt(10 ** eStep)} times the one below` : `everything before ${d.find((r) => yLin(r.transistors) < H - B - 3)?.year ?? y1} sits on the floor`);
  };
  layout(0);
  const bLog = ctx.button("Log scale", () => { if (log) return; log = true; sync(); }, true);
  const bLin = ctx.button("Linear scale", () => { if (!log) return; log = false; sync(); }, false);
  const sync = () => { bLog.setAttribute("aria-pressed", String(log)); bLin.setAttribute("aria-pressed", String(!log)); ctx.sound.whoosh(); drawGrid(dur(ctx, 700)); layout(dur(ctx, 900)); };
  ctx.onEnter(() => {
    const n = (path.node() as SVGPathElement).getTotalLength();
    path.attr("stroke-dasharray", `${n} ${n}`).attr("stroke-dashoffset", n).transition().duration(dur(ctx, 1500)).ease(d3.easeCubicInOut).attr("stroke-dashoffset", 0).on("end", () => path.attr("stroke-dasharray", null));
    dots.style("opacity", 0).transition().delay((r) => dur(ctx, 1500) * ((r.year - y0) / Math.max(1, y1 - y0))).duration(dur(ctx, 200)).style("opacity", 1);
    trend.style("opacity", 0).transition().delay(dur(ctx, 1500)).duration(dur(ctx, 500)).style("opacity", 1);
  });
};
export default render;
