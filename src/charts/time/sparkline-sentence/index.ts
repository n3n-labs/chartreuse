import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type S = { name: string; values: (number | null)[] };
type Data = { years: number[]; series: S[] };

const render: ChartRender = (ctx) => {
  const { years, series } = ctx.data as Data;
  const by = (n: string) => series.find((s) => s.name === n)!;
  const first = (s: S) => s.values.find((v) => v != null)!, last = (s: S) => s.values[s.values.length - 1]!;
  const max = d3.max(series, (s) => d3.max(s.values, (v) => v ?? 0))!;
  // every spark shares one scale, so their heights compare
  const sw = 72, sh = 20, x = d3.scaleLinear().domain([0, years.length - 1]).range([2, sw - 4]), y = d3.scaleLinear().domain([0, max]).range([sh - 2, 2]);
  const colour = (s: S) => (s.name === "World" ? "var(--fg)" : ctx.ink(series.filter((q) => q.name !== "World").indexOf(s)));
  const wrap = d3.select(ctx.el).append("div").style("max-width", "560px").style("margin", "8px auto 4px").style("line-height", "2.05").style("font-size", "17px").style("color", "var(--fg-2)");
  const sparks: d3.Selection<SVGSVGElement, S, null, undefined>[] = [];
  const spark = (p: d3.Selection<HTMLElement, unknown, null, undefined>, s: S) => {
    const sp = p.append("span").datum(s).style("display", "inline-block").style("vertical-align", "-4px").style("margin", "0 1px 0 5px").style("white-space", "nowrap");
    const svg = sp.append("svg").datum(s).attr("viewBox", `0 0 ${sw} ${sh}`).attr("width", sw).attr("height", sh).style("overflow", "visible");
    svg.append("line").attr("x1", 0).attr("x2", sw - 2).attr("y1", sh - 1).attr("y2", sh - 1).style("stroke", "var(--grid)");
    svg.append("path").attr("class", "sl").attr("d", d3.line<number | null>().defined((v) => v != null).x((_v, i) => x(i)).y((v) => y(v!))(s.values)).style("fill", "none").style("stroke", colour(s)).attr("stroke-width", 1.8).attr("stroke-linecap", "round").attr("stroke-linejoin", "round");
    svg.append("circle").attr("cx", x(years.length - 1)).attr("cy", y(last(s))).attr("r", 2.6).style("fill", colour(s));
    sparks.push(svg as any);
    bind(ctx, sp, () => ({ label: `${s.name}: solar's share of electricity`, value: `${first(s)}% in ${years[0]} → ${last(s)}% in ${years[years.length - 1]}`, note: `peak year-on-year rise: ${d3.max(s.values.slice(1), (v, i) => (v ?? 0) - (s.values[i] ?? 0))!.toFixed(1)} points` }), () => series.indexOf(s));
  };
  const b = (p: d3.Selection<HTMLElement, unknown, null, undefined>, t: string) => p.append("b").style("color", "var(--fg)").style("font-weight", 700).text(t);
  const t = (p: d3.Selection<HTMLElement, unknown, null, undefined>, s: string) => p.append("span").text(s);
  const W = by("World"), C = by("Chile"), A = by("Australia"), N = by("Netherlands"), CN = by("China"), I = by("India"), U = by("United States");
  const y0 = years[0], y1 = years[years.length - 1];
  // the paragraph, one sentence per span so Play can light them in turn
  const sentences: d3.Selection<HTMLElement, unknown, null, undefined>[] = [];
  const sent = () => { const s = wrap.append("span").style("transition", "opacity .3s") as any; sentences.push(s); return s as d3.Selection<HTMLElement, unknown, null, undefined>; };
  let s = sent(); t(s, `In ${y0}, solar made `); b(s, `${first(W)}%`); t(s, " of the world's electricity"); spark(s, W); t(s, `. By ${y1} it made `); b(s, `${last(W)}%`); t(s, ". ");
  s = sent(); t(s, "Chile went furthest, from "); b(s, `${first(C)}%`); t(s, " to "); b(s, `${last(C)}%`); spark(s, C); t(s, ". ");
  s = sent(); t(s, "Australia"); spark(s, A); t(s, " and the Netherlands"); spark(s, N); t(s, ` both reached `); b(s, `${last(A) === last(N) ? last(A) : `${last(A)}% and ${last(N)}`}%`); t(s, ". ");
  s = sent(); t(s, "China"); spark(s, CN); t(s, " made "); b(s, `${last(CN)}%`); t(s, ", India"); spark(s, I); b(s, `${last(I)}%`); t(s, " and the United States"); spark(s, U); b(s, `${last(U)}%`); t(s, ".");
  wrap.append("div").style("font-size", "11px").style("line-height", "1.4").style("color", "var(--muted)").style("margin-top", "10px").text(`Each word-sized line runs ${y0} to ${y1} on the same scale, 0 to ${Math.ceil(max)}%.`);
  ctx.play(sentences.length, (i) => { sentences.forEach((q, j) => q.style("opacity", j === i ? "1" : "0.3")); ctx.sound.chime(); ctx.detail({ label: `Sentence ${i + 1} of ${sentences.length}`, value: (sentences[i].node() as HTMLElement).textContent ?? "" }); }, sentences.map((_q, i) => `${i + 1}`));
  ctx.onEnter(() => sparks.forEach((sv, i) => { const p = sv.select<SVGPathElement>("path.sl"), n = p.node()!.getTotalLength();
    p.attr("stroke-dasharray", `${n} ${n}`).attr("stroke-dashoffset", n).transition().delay(i * 220).duration(dur(ctx, 700)).ease(d3.easeCubicOut).attr("stroke-dashoffset", 0).on("end", () => { p.attr("stroke-dasharray", null); ctx.sound.plink(1 + i); });
    sv.select("circle").attr("r", 0).transition().delay(i * 220 + dur(ctx, 700)).duration(dur(ctx, 200)).attr("r", 2.6); }));
};
export default render;
