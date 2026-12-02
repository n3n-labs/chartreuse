import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, domainFor } from "../../../lib/kit";

type S = { name: string; values: (number | null)[] };
type Data = { years: number[]; series: S[] };

const render: ChartRender = (ctx) => {
  const { years, series } = ctx.data as Data;
  const f = num(ctx, "values");
  const first = (s: S) => s.values.find((v) => v != null)!, last = (s: S) => s.values[s.values.length - 1]!;
  const dom = domainFor(ctx, series.flatMap((s) => s.values.filter((v): v is number => v != null)), "values", { nice: false }), max = dom[1];
  // every spark shares one scale, so their heights compare
  const sw = 72, sh = 20, x = d3.scaleLinear().domain([0, years.length - 1]).range([2, sw - 4]), y = d3.scaleLinear().domain(dom).range([sh - 2, 2]);
  // the series named "World" (else the first) anchors the paragraph in the page's ink; the rest take inks in order
  const W = series.find((s) => s.name === "World") ?? series[0], others = series.filter((s) => s !== W);
  const colour = (s: S) => (s === W ? "var(--fg)" : ctx.ink(others.indexOf(s) % 6));
  const wrap = d3.select(ctx.el).append("div").style("max-width", "560px").style("margin", "8px auto 4px").style("line-height", "2.05").style("font-size", "17px").style("color", "var(--fg-2)");
  const sparks: d3.Selection<SVGSVGElement, S, null, undefined>[] = [];
  const spark = (p: d3.Selection<HTMLElement, unknown, null, undefined>, s: S) => {
    const sp = p.append("span").datum(s).style("display", "inline-block").style("vertical-align", "-4px").style("margin", "0 1px 0 5px").style("white-space", "nowrap");
    const svg = sp.append("svg").datum(s).attr("viewBox", `0 0 ${sw} ${sh}`).attr("width", sw).attr("height", sh).style("overflow", "visible");
    svg.append("line").attr("x1", 0).attr("x2", sw - 2).attr("y1", sh - 1).attr("y2", sh - 1).style("stroke", "var(--grid)");
    svg.append("path").attr("class", "sl").attr("d", d3.line<number | null>().defined((v) => v != null).x((_v, i) => x(i)).y((v) => y(v!))(s.values)).style("fill", "none").style("stroke", colour(s)).attr("stroke-width", 1.8).attr("stroke-linecap", "round").attr("stroke-linejoin", "round");
    svg.append("circle").attr("cx", x(years.length - 1)).attr("cy", y(last(s))).attr("r", 2.6).style("fill", colour(s));
    sparks.push(svg as any);
    const rise = d3.max(s.values.slice(1), (v, i) => (v ?? 0) - (s.values[i] ?? 0)) ?? 0;
    bind(ctx, sp, () => ({ label: s.name, value: `${f.short(first(s))} in ${years[0]} → ${f.short(last(s))} in ${years[years.length - 1]}`, note: `largest rise in one year: ${f.format === "percent" ? `${rise.toFixed(1)} points` : f(rise)}` }), () => series.indexOf(s));
  };
  const b = (p: d3.Selection<HTMLElement, unknown, null, undefined>, t: string) => p.append("b").style("color", "var(--fg)").style("font-weight", 700).text(t);
  // on phones each word is its own span, so no span wraps across lines (a wrapped span's box covers both lines)
  const t = (p: d3.Selection<HTMLElement, unknown, null, undefined>, s: string) => (ctx.width < 520 ? s.split(/(?<= )/).forEach((w) => p.append("span").text(w)) : p.append("span").text(s));
  // the furthest riser, then the others by their latest value (up to five more)
  const C = others.slice().sort((a, b) => last(b) - first(b) - (last(a) - first(a)))[0];
  const rest = others.filter((q) => q !== C).sort((a, b) => last(b) - last(a)), [A, N] = rest, trio = rest.slice(2, 5);
  const y0 = years[0], y1 = years[years.length - 1];
  // the paragraph, one sentence per span so Play can light them in turn
  const sentences: d3.Selection<HTMLElement, unknown, null, undefined>[] = [];
  const narrow = ctx.width < 520; // phones (docs/mobile.md): one sentence per line block, a 12 px footnote
  const sent = () => { const s = wrap.append("span").style("transition", "opacity .3s").style("display", narrow ? "block" : "").style("margin-bottom", narrow ? "6px" : "") as any; sentences.push(s); return s as d3.Selection<HTMLElement, unknown, null, undefined>; };
  const the = (q: S) => (q.name === "World" ? "the world" : q.name), cap = (x: string) => x[0].toUpperCase() + x.slice(1);
  let s = sent(); t(s, `In ${y0}, ${the(W)} stood at `); b(s, f.short(first(W))); spark(s, W); t(s, `. By ${y1} it reached `); b(s, f.short(last(W))); t(s, ". ");
  if (C) { s = sent(); t(s, `${cap(the(C))} went furthest, from `); b(s, f.short(first(C))); t(s, " to "); b(s, f.short(last(C))); spark(s, C); t(s, ". "); }
  if (A && N) { s = sent(); t(s, cap(the(A))); spark(s, A); t(s, ` and ${the(N)}`); spark(s, N); t(s, last(A) === last(N) ? " both reached " : " reached "); b(s, last(A) === last(N) ? f.short(last(A)) : `${f.short(last(A))} and ${f.short(last(N))}`); t(s, ". "); }
  else if (A) { s = sent(); t(s, cap(the(A))); spark(s, A); t(s, " reached "); b(s, f.short(last(A))); t(s, ". "); }
  if (trio.length) { s = sent(); trio.forEach((q, k) => { t(s, k === 0 ? cap(the(q)) : k === trio.length - 1 ? ` and ${the(q)}` : `, ${the(q)}`); spark(s, q); if (k === 0) t(s, " stood at "); b(s, f.short(last(q))); }); t(s, "."); }
  wrap.append("div").style("font-size", narrow ? "12px" : "11px").style("line-height", "1.4").style("color", "var(--muted)").style("margin-top", "10px").text(`Each word-sized line runs ${y0} to ${y1} on the same scale, ${f.short(dom[0])} to ${f.short(max)}.`);
  ctx.play(sentences.length, (i) => { sentences.forEach((q, j) => q.style("opacity", j === i ? "1" : "0.3")); ctx.sound.chime(); ctx.detail({ label: `Sentence ${i + 1} of ${sentences.length}`, value: (sentences[i].node() as HTMLElement).textContent ?? "" }); }, sentences.map((_q, i) => `${i + 1}`));
  ctx.onEnter(() => sparks.forEach((sv, i) => { const p = sv.select<SVGPathElement>("path.sl"), n = p.node()!.getTotalLength();
    p.attr("stroke-dasharray", `${n} ${n}`).attr("stroke-dashoffset", n).transition().delay(i * 220).duration(dur(ctx, 700)).ease(d3.easeCubicOut).attr("stroke-dashoffset", 0).on("end", () => { p.attr("stroke-dasharray", null); ctx.sound.plink(1 + i); });
    sv.select("circle").attr("r", 0).transition().delay(i * 220 + dur(ctx, 700)).duration(dur(ctx, 200)).attr("r", 2.6); }));
};
export default render;
