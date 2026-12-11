import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, gridY, dur, num, domainFor, hint, fillH, motionSound } from "../../../lib/kit";

type Data = { years: number[]; series: { name: string; values: (number | null)[] }[] };

const render: ChartRender = (ctx) => {
  const { years, series } = ctx.data as Data;
  const f = num(ctx, "values"), yd = domainFor(ctx, series.flatMap((s) => s.values.filter((v): v is number => v != null)), "values");
  const L = Math.max(30, 10 + 6 * d3.max(d3.scaleLinear().domain(yd).ticks(4), (v) => f.short(v).length)!);
  const narrow = ctx.width < 520; // phones (docs/mobile.md): 340 wide, end labels spaced for 11 px text, the plot fills the height
  const W = narrow ? 340 : 600, H = narrow ? fillH(ctx, 340, 380) : 350, R = narrow ? 88 : 120, T = 20, B = 30, g = ctx.svg(W, H);
  const x = d3.scaleLinear().domain(d3.extent(years) as [number, number]).range([L, W - R]);
  const y = d3.scaleLinear().domain(yd).range([H - B, T]);
  gridY(g, y, L, W - L - R, 4, f.short);
  axisX(g, x, H - B + 4, 7, (v) => `${v}`);
  // a reference line from hints (the example: 2.1 births per woman, replacement level), only while the field keeps that unit
  const ref = hint<number>(ctx, "reference"), refU = hint<string>(ctx, "referenceUnit");
  if (ref != null && (!refU || refU === f.unit) && ref >= yd[0] && ref <= yd[1]) {
    g.append("line").attr("x1", L).attr("x2", W - R).attr("y1", y(ref)).attr("y2", y(ref)).style("stroke", "var(--muted)").attr("stroke-dasharray", "3 4");
    g.append("text").attr("x", L + 4).attr("y", y(ref) - 5).style("font-size", "10px").text(`${f.short(ref)}${hint<string>(ctx, "referenceLabel") ? `, ${hint<string>(ctx, "referenceLabel")}` : ""}`);
  }
  const line = d3.line<number | null>().defined((v) => v != null).x((_v, i) => x(years[i])).y((v) => y(v!)).curve(d3.curveMonotoneX);
  const paths = g.append("g").selectAll("path").data(series).join("path").attr("d", (s) => line(s.values)).style("fill", "none").style("stroke", ctx.rest).attr("stroke-width", 1.6).attr("stroke-linecap", "round");
  // thick invisible twins make thin lines easy to hover
  const hits = g.append("g").selectAll("path").data(series).join("path").attr("d", (s) => line(s.values)).style("fill", "none").style("stroke", "transparent").attr("stroke-width", 12);
  const lastV = (s: Data["series"][number]) => s.values[s.values.length - 1]!;
  const ends = g.append("g").selectAll("text").data(series).join("text").attr("class", "lab").attr("x", W - R + 8).attr("y", (s) => y(lastV(s)) + 4).style("font-size", "10px").text((s) => s.name);
  // the focused line, drawn on top with its story
  const fg = g.append("g").style("pointer-events", "none");
  const fPath = fg.append("path").style("fill", "none").style("stroke", ctx.ink(0)).attr("stroke-width", 4).attr("stroke-linecap", "round");
  const fStart = fg.append("text").attr("class", "v").style("font-size", "12px").style("font-weight", 700);
  const fEnd = fg.append("text").attr("class", "v").style("font-size", "12px").style("font-weight", 700);
  const fName = fg.append("text").attr("class", "lab").style("font-size", "13px").style("font-weight", 800).style("fill", ctx.ink(0));
  const fDot = fg.append("circle").attr("r", 5).style("fill", ctx.ink(0)).style("stroke", "var(--surface)").attr("stroke-width", 2).style("opacity", 0);
  // the focus and the buttons come from hints (South Korea and five others in the example), else the first series
  let focus = series.find((s) => s.name === hint<string>(ctx, "focus")) ?? series[0];
  const setFocus = (s: Data["series"][number], t = 0) => {
    focus = s;
    fPath.datum(s.values).transition().duration(t).attr("d", line(s.values));
    const i0 = s.values.findIndex((v) => v != null), v0 = s.values[i0]!, v1 = lastV(s);
    fStart.attr("x", x(years[i0])).attr("y", y(v0) - 10).text(f.short(v0));
    fEnd.attr("x", W - R - 4).attr("y", y(v1) + (v1 < yd[0] + 0.175 * (yd[1] - yd[0]) ? 18 : -10)).attr("text-anchor", "end").text(f.short(v1));
    fName.attr("x", W - R + 8).attr("y", y(v1) + 4).text(s.name);
    // grey end labels only where they fit: never on top of the focus or each other (the rest read on hover)
    const taken = [y(v1)];
    ends.style("opacity", (o) => { if (o === s) return 0; const oy = y(lastV(o)); if (taken.some((t) => Math.abs(t - oy) < (narrow ? 15 : 11))) return 0; taken.push(oy); return 0.8; });
    paths.style("opacity", (o) => (o === s ? 0 : 1));
  };
  setFocus(focus);
  const info = (s: Data["series"][number]) => { const i0 = s.values.findIndex((v) => v != null); return { label: s.name, value: `${f.short(s.values[i0]!)} → ${f(lastV(s))}`, note: `${years[i0]} to ${years[years.length - 1]}` }; };
  bind(ctx, hits, info, (s) => series.indexOf(s) % 8);
  hits.on("pointerenter.f", (_e, s) => { if (s !== focus) { paths.filter((o) => o === s).style("stroke", "var(--fg)").attr("stroke-width", 2.4); } }).on("pointerleave.f", () => paths.style("stroke", ctx.rest).attr("stroke-width", 1.6))
    .on("click.f", (_e, s) => { setFocus(s, dur(ctx, 500)); ctx.sound.chime(); syncButtons(); });
  const want = (hint<string>(ctx, "picks") ?? "").split(",").map((n) => n.trim()).filter((n) => series.some((s) => s.name === n));
  const pick = (want.length ? want : [focus.name, ...series.filter((s) => s !== focus).slice(0, 5).map((s) => s.name)]);
  const btns = pick.map((n) => ctx.button(n, () => { setFocus(series.find((s) => s.name === n)!, dur(ctx, 500)); ctx.detail(info(focus)); syncButtons(); }, n === focus.name));
  const syncButtons = () => btns.forEach((b, i) => b.setAttribute("aria-pressed", String(pick[i] === focus.name)));
  ctx.onEnter(() => {
    const p = fPath.node() as SVGPathElement, n = p.getTotalLength();
    fPath.attr("stroke-dasharray", `${n} ${n}`).attr("stroke-dashoffset", n).transition().delay(dur(ctx, 300)).duration(dur(ctx, 1600)).ease(d3.easeCubicInOut).attr("stroke-dashoffset", 0).on("end", () => fPath.attr("stroke-dasharray", null));
    paths.style("opacity", 0).transition().duration(dur(ctx, 500)).style("opacity", (o) => (o === focus ? 0 : 1));
    fEnd.style("opacity", 0).transition().delay(dur(ctx, 1800)).duration(dur(ctx, 300)).style("opacity", 1).on("start", () => ctx.sound.land(0.7, { x: 1 })); // the end value lands
    // a pen drawing the focused line: it starts with the stroke, its pitch follows the line's height under the pen, loudest
    // where the pen moves fastest (cubic in-out), and it lifts as the stroke ends; it pans left to right with the pen
    const vs = focus.values.filter((v): v is number => v != null), lo = d3.min(vs)!, hi = d3.max(vs)!;
    motionSound(ctx, { ms: dur(ctx, 1600), at: dur(ctx, 300), pos: d3.easeCubicInOut, kind: "pen", x: 0.5,
      value: (p) => (vs[Math.round(d3.easeCubicInOut(p) * (vs.length - 1))] - lo) / (hi - lo || 1) });
  });
};
export default render;
