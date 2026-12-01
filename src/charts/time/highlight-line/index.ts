import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, gridY, dur } from "../../../lib/kit";

type Data = { years: number[]; series: { name: string; values: (number | null)[] }[] };

const render: ChartRender = (ctx) => {
  const { years, series } = ctx.data as Data;
  const W = 600, H = 350, L = 30, R = 120, T = 20, B = 30, g = ctx.svg(W, H);
  const x = d3.scaleLinear().domain(d3.extent(years) as [number, number]).range([L, W - R]);
  const y = d3.scaleLinear().domain([0, 8]).range([H - B, T]);
  gridY(g, y, L, W - L - R, 4);
  axisX(g, x, H - B + 4, 7, (v) => `${v}`);
  // replacement level: about 2.1 children per woman keeps a population steady
  g.append("line").attr("x1", L).attr("x2", W - R).attr("y1", y(2.1)).attr("y2", y(2.1)).style("stroke", "var(--muted)").attr("stroke-dasharray", "3 4");
  g.append("text").attr("x", L + 4).attr("y", y(2.1) - 5).style("font-size", "10px").text("2.1, replacement level");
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
  let focus = series.find((s) => s.name === "South Korea")!;
  const setFocus = (s: Data["series"][number], t = 0) => {
    focus = s;
    fPath.datum(s.values).transition().duration(t).attr("d", line(s.values));
    const i0 = s.values.findIndex((v) => v != null), v0 = s.values[i0]!, v1 = lastV(s);
    fStart.attr("x", x(years[i0])).attr("y", y(v0) - 10).text(v0.toFixed(1));
    fEnd.attr("x", W - R - 4).attr("y", y(v1) + (v1 < 1.4 ? 18 : -10)).attr("text-anchor", "end").text(v1.toFixed(2));
    fName.attr("x", W - R + 8).attr("y", y(v1) + 4).text(s.name);
    // grey end labels only where they fit: never on top of the focus or each other (the rest read on hover)
    const taken = [y(v1)];
    ends.style("opacity", (o) => { if (o === s) return 0; const oy = y(lastV(o)); if (taken.some((t) => Math.abs(t - oy) < 11)) return 0; taken.push(oy); return 0.8; });
    paths.style("opacity", (o) => (o === s ? 0 : 1));
  };
  setFocus(focus);
  const info = (s: Data["series"][number]) => { const i0 = s.values.findIndex((v) => v != null); return { label: s.name, value: `${s.values[i0]} → ${lastV(s)} children per woman`, note: `${years[i0]} to ${years[years.length - 1]}` }; };
  bind(ctx, hits, info, (s) => series.indexOf(s) % 8);
  hits.on("pointerenter.f", (_e, s) => { if (s !== focus) { paths.filter((o) => o === s).style("stroke", "var(--fg)").attr("stroke-width", 2.4); } }).on("pointerleave.f", () => paths.style("stroke", ctx.rest).attr("stroke-width", 1.6))
    .on("click.f", (_e, s) => { setFocus(s, dur(ctx, 500)); ctx.sound.chime(); syncButtons(); });
  const pick = ["South Korea", "Niger", "India", "Iran", "United States", "World"];
  const btns = pick.map((n) => ctx.button(n, () => { setFocus(series.find((s) => s.name === n)!, dur(ctx, 500)); ctx.detail(info(focus)); syncButtons(); }, n === focus.name));
  const syncButtons = () => btns.forEach((b, i) => b.setAttribute("aria-pressed", String(pick[i] === focus.name)));
  ctx.play(years.length, (j) => { const v = focus.values[j]; fDot.style("opacity", v == null ? 0 : 1).attr("cx", x(years[j])).attr("cy", v == null ? -99 : y(v)); ctx.detail({ label: `${focus.name}, ${years[j]}`, value: v == null ? "no data" : `${v} children per woman` }); }, years.map(String));
  ctx.onEnter(() => {
    const p = fPath.node() as SVGPathElement, n = p.getTotalLength();
    fPath.attr("stroke-dasharray", `${n} ${n}`).attr("stroke-dashoffset", n).transition().delay(dur(ctx, 300)).duration(dur(ctx, 1600)).ease(d3.easeCubicInOut).attr("stroke-dashoffset", 0).on("end", () => fPath.attr("stroke-dasharray", null));
    paths.style("opacity", 0).transition().duration(dur(ctx, 500)).style("opacity", (o) => (o === focus ? 0 : 1));
    fEnd.style("opacity", 0).transition().delay(dur(ctx, 1800)).duration(dur(ctx, 300)).style("opacity", 1);
  });
};
export default render;
