import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, dur } from "../../../lib/kit";

type Row = { year: number; transistors: number };

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[];
  const W = ctx.width < 520 ? 340 : 600, // phones (docs/mobile.md): a 340-wide drawing
    H = 350, L = 58, R = 24, T = 40, B = 30, g = ctx.svg(W, H);
  // least-squares fit of log2(transistors) on year: the slope gives the doubling time
  const mx = d3.mean(d, (r) => r.year)!, my = d3.mean(d, (r) => Math.log2(r.transistors))!;
  const slope = d3.sum(d, (r) => (r.year - mx) * (Math.log2(r.transistors) - my)) / d3.sum(d, (r) => (r.year - mx) ** 2);
  const fit = (yr: number) => 2 ** (my + slope * (yr - mx));
  const x = d3.scaleLinear().domain([1970, 2022]).range([L, W - R]);
  const yLog = d3.scaleLog().domain([1000, 1e11]).range([H - B, T]);
  const yLin = d3.scaleLinear().domain([0, 6e10]).range([H - B, T]);
  let log = true;
  const y = () => (log ? yLog : yLin);
  axisX(g, x, H - B + 4, 6, (v) => `${v}`);
  const grid = g.append("g");
  const short = (v: number) => (v >= 1e9 ? `${v / 1e9} bn` : v >= 1e6 ? `${v / 1e6} m` : v >= 1e3 ? `${v / 1e3}k` : `${v}`);
  const drawGrid = (t: number) => {
    const ticks = log ? [1e3, 1e5, 1e7, 1e9, 1e11] : [0, 2e10, 4e10, 6e10];
    const s = grid.selectAll<SVGGElement, number>("g").data(ticks, (v) => `${log}${v}`);
    s.exit().transition().duration(t).style("opacity", 0).remove();
    const e = s.enter().append("g").style("opacity", 0);
    e.append("line").attr("x1", L).attr("x2", W - R).style("stroke", "var(--grid)");
    e.append("text").attr("class", "v").attr("x", L - 8).attr("dy", 4).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text((v) => short(v));
    e.attr("transform", (v) => `translate(0,${y()(Math.max(v, log ? 1000 : 0))})`).transition().duration(t).style("opacity", 1);
  };
  drawGrid(0);
  const line = () => d3.line<Row>().x((r) => x(r.year)).y((r) => y()(r.transistors));
  const trend = g.append("path").style("fill", "none").style("stroke", ctx.ink(1)).attr("stroke-width", 1.5).attr("stroke-dasharray", "5 5");
  const trendData = d3.range(1971, 2022, 0.5).map((yr) => ({ year: yr, transistors: fit(yr) }));
  const path = g.append("path").style("fill", "none").style("stroke", ctx.ink(0)).attr("stroke-width", 2.4).attr("stroke-linejoin", "round");
  const dots = g.selectAll("circle").data(d).join("circle").attr("r", 4).style("fill", ctx.ink(0)).style("stroke", "var(--surface)").attr("stroke-width", 1.5);
  bind(ctx, dots, (r) => ({ label: `${r.year}`, value: `${ctx.fmt(r.transistors)} transistors`, note: `the trend line says ${ctx.fmt(fit(r.year))}` }), (r) => Math.round(Math.log10(r.transistors)));
  const note = g.append("text").attr("class", "lab").attr("x", L + 8).attr("y", T - 18).style("font-size", "13px").style("font-weight", 700);
  const sub = g.append("text").attr("x", L + 8).attr("y", T - 4).style("font-size", "10px");
  const layout = (t: number) => {
    path.transition().duration(t).ease(d3.easeCubicInOut).attr("d", line()(d));
    trend.transition().duration(t).ease(d3.easeCubicInOut).attr("d", line()(trendData.filter((r) => log || r.transistors < 6.5e10)));
    dots.transition().duration(t).ease(d3.easeCubicInOut).attr("cx", (r) => x(r.year)).attr("cy", (r) => y()(r.transistors));
    note.text(ctx.width < 520 ? (log ? `Doubles about every ${slope ? (1 / slope).toFixed(1) : "–"} years` : "Linear: the doubling hides") : log ? `Doubling about every ${slope ? (1 / slope).toFixed(1) : "–"} years: a straight line on a log scale` : `On a linear scale, fifty years of doubling hide in the corner`);
    sub.text(log ? "each gridline is 100 times the one below" : `everything before ${d.find((r) => yLin(r.transistors) < H - B - 3)?.year ?? "2000"} sits on the floor`);
  };
  layout(0);
  const bLog = ctx.button("Log scale", () => { if (log) return; log = true; sync(); }, true);
  const bLin = ctx.button("Linear scale", () => { if (!log) return; log = false; sync(); }, false);
  const sync = () => { bLog.setAttribute("aria-pressed", String(log)); bLin.setAttribute("aria-pressed", String(!log)); ctx.sound.whoosh(); drawGrid(dur(ctx, 700)); layout(dur(ctx, 900)); };
  ctx.play(d.length, (i) => { dots.attr("r", (_r, j) => (j === i ? 7 : 4)); const r = d[i]; ctx.detail({ label: `${r.year}`, value: `${ctx.fmt(r.transistors)} transistors`, note: `${ctx.fmt(r.transistors / d[0].transistors)} times the 1971 chip` }); }, d.map((r) => String(r.year)));
  ctx.onEnter(() => {
    const n = (path.node() as SVGPathElement).getTotalLength();
    path.attr("stroke-dasharray", `${n} ${n}`).attr("stroke-dashoffset", n).transition().duration(dur(ctx, 1500)).ease(d3.easeCubicInOut).attr("stroke-dashoffset", 0).on("end", () => path.attr("stroke-dasharray", null));
    dots.style("opacity", 0).transition().delay((r) => dur(ctx, 1500) * ((r.year - 1971) / 50)).duration(dur(ctx, 200)).style("opacity", 1);
    trend.style("opacity", 0).transition().delay(dur(ctx, 1500)).duration(dur(ctx, 500)).style("opacity", 1);
  });
};
export default render;
