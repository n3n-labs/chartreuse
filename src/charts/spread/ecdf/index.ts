import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, gridY, dur, num, domainFor, hint, fillH } from "../../../lib/kit";

type Row = { year: number; country: string; share: number };
type Data = { years: number[]; rows: Row[] };

const render: ChartRender = (ctx) => {
  const { years, rows } = ctx.data as Data;
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide drawing that fills the height it is given
  const W = narrow ? 340 : 600, H = narrow ? fillH(ctx, 340, 380) : 340, L = 44, R = narrow ? 46 : 60, T = 24, B = 30, g = ctx.svg(W, H);
  const f = num(ctx, "share"), dom = domainFor(ctx, rows.map((r) => r.share), "share", { whole: true });
  const x = d3.scaleLinear().domain(dom).range([L, W - R]), span = dom[1] - dom[0], step = span / 20;
  const y = d3.scaleLinear().domain([0, 1]).range([H - B, T]);
  gridY(g, y, L, W - L - R, 4, (v) => `${Math.round(v * 100)}%`);
  axisX(g, x, H - B, 5, (v) => f.short(v));
  g.append("text").attr("class", "lab").attr("x", L).attr("y", 12).style("font-size", "11px").text("share of countries at or below →");
  g.append("text").attr("class", "lab").attr("x", W - R).attr("y", H - B - 8).attr("text-anchor", "end").style("font-size", "11px").text(`${f.word || (f.field as { description?: string } | undefined)?.description || ""} →`);
  const series = years.map((yr, i) => {
    const v = rows.filter((r) => r.year === yr).map((r) => r.share).sort((a, b) => a - b), n = v.length;
    const pts: [number, number][] = [[dom[0], 0]]; v.forEach((s, k) => { pts.push([s, k / n], [s, (k + 1) / n]); }); pts.push([dom[1], 1]);
    return { yr, i, v, n, pts, below: (t: number) => d3.bisectLeft(v, t) / n }; // share strictly under t
  });
  const ink = (i: number) => (i === series.length - 1 ? ctx.ink(0) : i === 0 ? ctx.rest : ctx.ink(1));
  const path = g.selectAll("path.e").data(series).join("path").attr("class", "e").attr("d", (s) => d3.line()(s.pts.map(([a, b]) => [x(a), y(b)]))!)
    .style("fill", "none").style("stroke", (s) => ink(s.i)).attr("stroke-width", (s) => (s.i === series.length - 1 ? 3 : 2));
  g.selectAll("text.yl").data(series).join("text").attr("class", "v").attr("x", W - R + 6).style("font-size", "12px").style("fill", (s) => ink(s.i)).style("font-weight", 600)
    .attr("y", (s) => y(1) + 4 + s.i * (narrow ? 17 : 14)).text((s) => `${s.yr}`);
  // the reading line starts at the example's halfway mark (half the people online) while the field is a percentage, else at the overall median
  const h0 = hint<number>(ctx, "cut"), cut0 = h0 != null && f.format === "percent" && h0 >= dom[0] && h0 <= dom[1] ? h0 : d3.median(rows, (r) => r.share)!;
  const cut = g.append("g");
  const cl = cut.append("line").attr("y1", T).attr("y2", H - B).style("stroke", "var(--fg)").attr("stroke-dasharray", "3 3");
  const marks = cut.selectAll("g").data(series).join("g");
  marks.append("circle").attr("r", 4.5).style("fill", (s) => ink(s.i)).style("stroke", "var(--surface)").attr("stroke-width", 1.5);
  const mt = marks.append("text").attr("class", "v").attr("x", 8).attr("y", 4).style("font-size", "11px");
  const setCut = (t: number) => {
    cl.attr("x1", x(t)).attr("x2", x(t));
    marks.attr("transform", (s) => `translate(${x(t)},${y(s.below(t))})`);
    const right = t > dom[0] + span * 0.8;
    mt.text((s) => `${Math.round(s.below(t) * 100)}%`).attr("x", right ? -8 : 8).attr("text-anchor", right ? "end" : "start");
  };
  setCut(cut0);
  const hot = g.insert("rect", ":first-child").attr("x", L).attr("y", T).attr("width", W - L - R).attr("height", H - T - B).style("fill", "transparent");
  const read = (t: number) => ({ label: `Countries under ${f(t)}`, value: series.map((s) => `${s.yr}: ${Math.round(s.below(t) * 100)}%`).join(" · ") });
  let cur = cut0;
  bind(ctx, hot, () => read(cur));
  hot.on("pointermove.cut", (e: PointerEvent) => { const t = Math.max(dom[0], Math.min(dom[1], x.invert(d3.pointer(e)[0]))); if (Math.floor(t / step) !== Math.floor(cur / step)) ctx.sound.tick(); cur = t; setCut(t); ctx.detail(read(t)); });
  bind(ctx, path, (s) => ({ label: `${s.yr}`, value: `median country ${f(d3.median(s.v)!)}`, note: `${s.n} countries; ${Math.round(s.below(cut0) * 100)}% under ${f(cut0)}` }), (s) => s.i * 3);
  ctx.play(series.length, (i) => { path.style("opacity", (s) => (s.i === i ? 1 : 0.2)); const s = series[i]; ctx.detail({ label: `${s.yr}`, value: `${Math.round(s.below(cut0) * 100)}% of countries under ${f(cut0)}`, note: `median country ${f(d3.median(s.v)!)}` }); }, years.map(String));
  ctx.onEnter(() => {
    path.each(function (_s, i) { const n = this as SVGPathElement, len = n.getTotalLength();
      d3.select(n).attr("stroke-dasharray", `${len} ${len}`).attr("stroke-dashoffset", len).transition().delay(i * 350).duration(dur(ctx, 1200)).ease(d3.easeCubicInOut).attr("stroke-dashoffset", 0).on("end", () => d3.select(n).attr("stroke-dasharray", null)).on("start", () => ctx.sound.whoosh()); });
    cut.style("opacity", 0).transition().delay(dur(ctx, 1900)).duration(dur(ctx, 400)).style("opacity", 1);
  });
};
export default render;
