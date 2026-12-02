import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, domainFor, hint, fillRow } from "../../../lib/kit";

type Data = { years: number[]; countries: { name: string; values: (number | null)[] }[] };
const SHORT: Record<string, string> = { "Korea, Rep.": "South Korea" };

const render: ChartRender = (ctx) => {
  const { years, countries } = ctx.data as Data;
  const f = num(ctx, "values");
  // optional reference line from meta.hints (the example: 50 %, half the population), only while the field is still percent
  const refV = hint<number>(ctx, "refLine"), ref = refV != null && f.format === "percent" ? refV : undefined, refLabel = hint<string>(ctx, "refLabel");
  const lastOf = (v: (number | null)[]) => { for (let i = v.length - 1; i >= 0; i--) if (v[i] != null) return { i, v: v[i]! }; return { i: 0, v: 0 }; };
  const cs = countries.map((c) => ({ ...c, name: SHORT[c.name] ?? c.name, last: lastOf(c.values), half: ref == null ? undefined : years[c.values.findIndex((v) => v != null && v >= ref)] }))
    .sort((a, b) => b.last.v - a.last.v);
  const narrow = ctx.width < 520; // phones (docs/mobile.md): two columns of 170, panels fill the height, the footer on two lines
  const cols = narrow ? 2 : 3, pw = narrow ? 170 : 200, rowsN = Math.ceil(cs.length / cols), ph = narrow ? fillRow(ctx, 340, rowsN, 44, 112, 170) : 112, W = cols * pw, H = rowsN * ph + (narrow ? 44 : 26), g = ctx.svg(W, H);
  const ix = 10, iw = pw - 30, top = 34, ih = ph - top - 14;
  const x = d3.scaleLinear().domain(d3.extent(years) as [number, number]).range([ix, ix + iw]);
  const y = d3.scaleLinear().domain(domainFor(ctx, countries.flatMap((c) => c.values.filter((v): v is number => v != null)), "values", { whole: true })).range([top + ih, top]);
  const line = d3.line<number | null>().defined((v) => v != null).x((_v, i) => x(years[i])).y((v) => y(v!)).curve(d3.curveMonotoneX);
  const P = g.selectAll("g.p").data(cs).join("g").attr("class", "p").attr("transform", (_c, i) => `translate(${(i % cols) * pw},${Math.floor(i / cols) * ph})`);
  if (ref != null) P.append("line").attr("x1", ix).attr("x2", ix + iw).attr("y1", y(ref)).attr("y2", y(ref)).style("stroke", "var(--grid)").attr("stroke-dasharray", "2 3");
  P.append("line").attr("x1", ix).attr("x2", ix + iw).attr("y1", y(0)).attr("y2", y(0)).style("stroke", "var(--grid)");
  // every other country, faint, for context
  P.each(function (c) { d3.select(this).append("g").selectAll("path").data(cs.filter((o) => o !== c)).join("path").attr("d", (o) => line(o.values)).style("fill", "none").style("stroke", ctx.rest).attr("stroke-width", 1).style("opacity", 0.6); });
  const area = d3.area<number | null>().defined((v) => v != null).x((_v, i) => x(years[i])).y0(y(0)).y1((v) => y(v!)).curve(d3.curveMonotoneX);
  P.append("path").attr("d", (c) => area(c.values)).style("fill", ctx.ink(0)).style("opacity", 0.12);
  const main = P.append("path").attr("d", (c) => line(c.values)).style("fill", "none").style("stroke", ctx.ink(0)).attr("stroke-width", 2.4).attr("stroke-linecap", "round");
  P.append("text").attr("class", "lab").attr("x", ix).attr("y", 16).style("font-size", "12px").style("font-weight", 700).text((c) => c.name);
  P.append("text").attr("class", "v").attr("x", ix + iw + 16).attr("y", 16).attr("text-anchor", "end").style("font-size", "12px").text((c) => f.short(c.last.v));
  P.append("circle").attr("cx", (c) => x(years[c.last.i])).attr("cy", (c) => y(c.last.v)).attr("r", 3).style("fill", ctx.ink(0));
  if (narrow) { g.append("text").attr("x", 10).attr("y", H - 24).style("font-size", "11px").text(`${years[0]} to ${years[years.length - 1]} · scale ${f.short(y.domain()[0])} to ${f.short(y.domain()[1])}`);
    if (ref != null && refLabel) g.append("text").attr("x", 10).attr("y", H - 6).style("font-size", "11px").text(`dashed line: ${refLabel}`); }
  else g.append("text").attr("x", 10).attr("y", H - 6).style("font-size", "10px").text(`${years[0]} to ${years[years.length - 1]}${ref != null && refLabel ? ` · dashed line: ${refLabel}` : ""} · scale ${f.short(y.domain()[0])} to ${f.short(y.domain()[1])}`);
  // a marker that moves in every panel at once
  const mk = P.append("g").style("pointer-events", "none").style("opacity", 0);
  mk.append("line").attr("y1", top).attr("y2", top + ih).style("stroke", "var(--fg)").style("opacity", 0.3);
  mk.append("circle").attr("r", 3.5).style("fill", "var(--surface)").style("stroke", ctx.ink(0)).attr("stroke-width", 2);
  const mt = mk.append("text").attr("class", "v").attr("y", top - 4).attr("text-anchor", "middle").style("font-size", "10px");
  let cur = -1;
  const at = (j: number) => { if (j === cur) return; cur = j; const px = x(years[j]);
    mk.style("opacity", 1).select("line").attr("x1", px).attr("x2", px);
    mk.select("circle").attr("cx", px).attr("cy", (c: any) => (c.values[j] == null ? -99 : y(c.values[j])));
    mt.attr("x", Math.min(ix + iw - 10, Math.max(ix + 12, px))).text((c: any) => (c.values[j] == null ? "" : f.short(c.values[j]))); };
  const hit = P.append("rect").attr("width", pw).attr("height", ph).style("fill", "transparent");
  bind(ctx, hit, (c) => ({ label: c.name, value: cur >= 0 && c.values[cur] != null ? `${f(c.values[cur]!)} in ${years[cur]}` : `${f(c.last.v)} in ${years[c.last.i]}`, note: ref == null ? undefined : c.half ? `reached ${f.short(ref)} in ${c.half}` : `not yet ${f.short(ref)}` }), (_c) => 3);
  hit.on("pointermove.m", (e: PointerEvent) => { const px = d3.pointer(e, (e.currentTarget as SVGRectElement).parentNode as any)[0]; at(Math.max(0, Math.min(years.length - 1, Math.round(x.invert(px) - years[0])))); })
    .on("pointerleave.m", () => { mk.style("opacity", 0); cur = -1; });
  ctx.play(years.length, (j) => { at(j); const on = ref == null ? 0 : cs.filter((c) => (c.values[j] ?? -Infinity) >= ref).length;
    ctx.detail({ label: `${years[j]}`, value: ref == null ? `${cs.filter((c) => c.values[j] != null).length} of ${cs.length} with a value` : `${on} of ${cs.length} at ${f.short(ref)} or more`, note: cs.map((c) => `${c.name} ${c.values[j] == null ? "–" : f.short(c.values[j]!)}`).slice(0, 3).join(", ") }); }, years.map(String));
  ctx.onEnter(() => main.each(function (_c, i) { const p = this as SVGPathElement, n = p.getTotalLength();
    d3.select(p).attr("stroke-dasharray", `${n} ${n}`).attr("stroke-dashoffset", n).transition().duration(dur(ctx, 1100)).delay(i * 70).ease(d3.easeCubicInOut).attr("stroke-dashoffset", 0).on("end", () => d3.select(p).attr("stroke-dasharray", null)); }));
};
export default render;
