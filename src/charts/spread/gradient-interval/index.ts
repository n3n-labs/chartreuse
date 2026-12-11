import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, gridY, dur, num, domainFor, fillH } from "../../../lib/kit";

type Row = { year: number; anomaly: number; lower: number; upper: number };

// The source gives a 95% range. Read as a normal error (half-width = 1.96 sd), nested bands at
// rising confidence make the band fade out towards its edges: dark where the value is most likely.
const LEVELS = [1.96, 1.64, 1.28, 0.97, 0.67, 0.32];

const render: ChartRender = (ctx) => {
  const rows = ctx.data as Row[];
  const f = num(ctx, "anomaly");
  // signed values with the field's unit: "+1.2°C", "−3 orders"; sg is the number with its symbol only
  const sg = (v: number) => `${v >= 0 ? "+" : "−"}${f.short(Math.abs(v))}`, sgn = (v: number) => `${sg(v)}${f.word ? " " + f.word : ""}`;
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide drawing that fills the height it is given
  const W = narrow ? 340 : 600, H = narrow ? fillH(ctx, 340, 380) : 340, L = 46, R = narrow ? 12 : 20, T = 30, B = 30, g = ctx.svg(W, H);
  const [Y0, Y1] = d3.extent(rows, (r) => r.year) as [number, number];
  const x = d3.scaleLinear().domain([Y0, Y1]).range([L, W - R]);
  const dom = domainFor(ctx, rows.flatMap((r) => [r.lower, r.upper]), "anomaly"), span = dom[1] - dom[0];
  const y = d3.scaleLinear().domain(dom).range([H - B, T]);
  gridY(g, y, L, W - L - R, 5, (v) => (v > 0 ? "+" : "") + f.short(v));
  axisX(g, x, H - B, 7, (v) => `${v}`);
  g.append("line").attr("x1", L).attr("x2", W - R).attr("y1", y(0)).attr("y2", y(0)).style("stroke", "var(--fg)").style("opacity", 0.35);
  const bands = g.append("g");
  const area = (z: number, k = 1) => d3.area<Row>().curve(d3.curveMonotoneX).x((r) => x(r.year))
    .y0((r) => y(r.anomaly - ((r.anomaly - r.lower) / 1.96) * z * k)).y1((r) => y(r.anomaly + ((r.upper - r.anomaly) / 1.96) * z * k))(rows)!;
  const band = bands.selectAll("path").data(LEVELS).join("path").attr("d", (z) => area(z)).style("fill", ctx.ink(3)).style("opacity", 0.16);
  const line = g.append("path").attr("d", d3.line<Row>().curve(d3.curveMonotoneX).x((r) => x(r.year)).y((r) => y(r.anomaly))(rows)!).style("fill", "none").style("stroke", "var(--fg)").attr("stroke-width", 1.4);
  // two call-outs: the widest early range and the warmest year
  const early = rows[0], top = d3.greatest(rows, (r) => r.anomaly)!;
  const ann = g.append("g");
  const ay = y(dom[0] + span * (narrow ? 0.8 : 0.64));
  ann.append("text").attr("class", "lab").attr("x", x(early.year) + 4).attr("y", ay).style("font-size", "11px").text(`${early.year}: ±${f((early.upper - early.lower) / 2)}`);
  ann.append("text").attr("class", "lab").attr("x", x(early.year) + 4).attr("y", ay + (narrow ? 16 : 14)).style("font-size", "11px").text("early on, a wide band");
  ann.append("circle").attr("cx", x(top.year)).attr("cy", y(top.anomaly)).attr("r", 4).style("fill", ctx.ink(3));
  ann.append("text").attr("class", "lab").attr("x", x(top.year) - 8).attr("y", y(top.anomaly) - 2).attr("text-anchor", "end").style("font-size", "11px").style("font-weight", 600).text(`${top.year}: ${sgn(top.anomaly)}`);
  ann.append("text").attr("class", "lab").attr("x", x(top.year) - 8).attr("y", y(top.anomaly) + (narrow ? 14 : 12)).attr("text-anchor", "end").style("font-size", "11px").text(`±${f((top.upper - top.lower) / 2)}`);
  // invisible year columns so every year is readable
  const cw = (x(Y1) - x(Y0)) / rows.length;
  const col = g.append("g").selectAll("rect").data(rows).join("rect").attr("x", (r) => x(r.year) - cw / 2).attr("width", cw).attr("y", T).attr("height", H - T - B).style("fill", "transparent");
  const info = (r: Row) => ({ label: `${r.year}`, value: sgn(r.anomaly), note: `95% range ${sg(r.lower)} to ${sgn(r.upper)}` });
  bind(ctx, col, info, (r) => Math.round(((r.anomaly - dom[0]) / span) * 11));
  const cursor = g.append("circle").attr("r", 4.5).style("fill", "var(--surface)").style("stroke", "var(--fg)").attr("stroke-width", 1.5).style("opacity", 0).style("pointer-events", "none");
  col.on("pointerenter.cur", (_e, r) => cursor.attr("cx", x(r.year)).attr("cy", y(r.anomaly)).style("opacity", 1)).on("pointerleave.cur", () => cursor.style("opacity", 0));
  const steps = [...new Set(d3.range(Y0, Y1 + 1, 25).concat([Y1]))];
  ctx.play(steps.length, (i) => { const r = rows.find((d) => d.year === steps[i])!; cursor.attr("cx", x(r.year)).attr("cy", y(r.anomaly)).style("opacity", 1); ctx.detail(info(r)); ctx.sound.tick(); }, steps.map(String));
  ctx.onEnter(() => {
    const len = (line.node() as SVGPathElement).getTotalLength();
    line.attr("stroke-dasharray", `${len} ${len}`).attr("stroke-dashoffset", len).transition().duration(dur(ctx, 1800)).ease(d3.easeCubicInOut).attr("stroke-dashoffset", 0).on("end", () => line.attr("stroke-dasharray", null));
    band.attr("d", (z) => area(z, 0)).transition().delay(dur(ctx, 900)).duration(dur(ctx, 900)).ease(d3.easeCubicOut).attr("d", (z) => area(z)).on("start", (_z, i) => (i === 0 ? ctx.sound.whoosh() : undefined));
    ann.style("opacity", 0).transition().delay(dur(ctx, 1700)).duration(dur(ctx, 400)).style("opacity", 1);
  });
};
export default render;
