import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Data = { years: number[]; countries: { name: string; values: (number | null)[] }[] };
const SHORT: Record<string, string> = { "Korea, Rep.": "South Korea" };

const render: ChartRender = (ctx) => {
  const { years, countries } = ctx.data as Data;
  const lastOf = (v: (number | null)[]) => { for (let i = v.length - 1; i >= 0; i--) if (v[i] != null) return { i, v: v[i]! }; return { i: 0, v: 0 }; };
  const cs = countries.map((c) => ({ ...c, name: SHORT[c.name] ?? c.name, last: lastOf(c.values), half: years[c.values.findIndex((v) => v != null && v >= 50)] }))
    .sort((a, b) => b.last.v - a.last.v);
  const cols = 3, pw = 200, ph = 112, W = cols * pw, rowsN = Math.ceil(cs.length / cols), H = rowsN * ph + 26, g = ctx.svg(W, H);
  const ix = 10, iw = pw - 30, top = 34, ih = ph - top - 14;
  const x = d3.scaleLinear().domain(d3.extent(years) as [number, number]).range([ix, ix + iw]);
  const y = d3.scaleLinear().domain([0, 100]).range([top + ih, top]);
  const line = d3.line<number | null>().defined((v) => v != null).x((_v, i) => x(years[i])).y((v) => y(v!)).curve(d3.curveMonotoneX);
  const P = g.selectAll("g.p").data(cs).join("g").attr("class", "p").attr("transform", (_c, i) => `translate(${(i % cols) * pw},${Math.floor(i / cols) * ph})`);
  P.append("line").attr("x1", ix).attr("x2", ix + iw).attr("y1", y(50)).attr("y2", y(50)).style("stroke", "var(--grid)").attr("stroke-dasharray", "2 3");
  P.append("line").attr("x1", ix).attr("x2", ix + iw).attr("y1", y(0)).attr("y2", y(0)).style("stroke", "var(--grid)");
  // every other country, faint, for context
  P.each(function (c) { d3.select(this).append("g").selectAll("path").data(cs.filter((o) => o !== c)).join("path").attr("d", (o) => line(o.values)).style("fill", "none").style("stroke", ctx.rest).attr("stroke-width", 1).style("opacity", 0.6); });
  const area = d3.area<number | null>().defined((v) => v != null).x((_v, i) => x(years[i])).y0(y(0)).y1((v) => y(v!)).curve(d3.curveMonotoneX);
  P.append("path").attr("d", (c) => area(c.values)).style("fill", ctx.ink(0)).style("opacity", 0.12);
  const main = P.append("path").attr("d", (c) => line(c.values)).style("fill", "none").style("stroke", ctx.ink(0)).attr("stroke-width", 2.4).attr("stroke-linecap", "round");
  P.append("text").attr("class", "lab").attr("x", ix).attr("y", 16).style("font-size", "12px").style("font-weight", 700).text((c) => c.name);
  P.append("text").attr("class", "v").attr("x", ix + iw + 16).attr("y", 16).attr("text-anchor", "end").style("font-size", "12px").text((c) => `${Math.round(c.last.v)}%`);
  P.append("circle").attr("cx", (c) => x(years[c.last.i])).attr("cy", (c) => y(c.last.v)).attr("r", 3).style("fill", ctx.ink(0));
  g.append("text").attr("x", 10).attr("y", H - 6).style("font-size", "10px").text(`${years[0]} to ${years[years.length - 1]} · dashed line: half the population online`);
  // a marker that moves in every panel at once
  const mk = P.append("g").style("pointer-events", "none").style("opacity", 0);
  mk.append("line").attr("y1", top).attr("y2", top + ih).style("stroke", "var(--fg)").style("opacity", 0.3);
  mk.append("circle").attr("r", 3.5).style("fill", "var(--surface)").style("stroke", ctx.ink(0)).attr("stroke-width", 2);
  const mt = mk.append("text").attr("class", "v").attr("y", top - 4).attr("text-anchor", "middle").style("font-size", "10px");
  let cur = -1;
  const at = (j: number) => { if (j === cur) return; cur = j; const px = x(years[j]);
    mk.style("opacity", 1).select("line").attr("x1", px).attr("x2", px);
    mk.select("circle").attr("cx", px).attr("cy", (c: any) => (c.values[j] == null ? -99 : y(c.values[j])));
    mt.attr("x", Math.min(ix + iw - 10, Math.max(ix + 12, px))).text((c: any) => (c.values[j] == null ? "" : `${Math.round(c.values[j])}%`)); };
  const hit = P.append("rect").attr("width", pw).attr("height", ph).style("fill", "transparent");
  bind(ctx, hit, (c) => ({ label: c.name, value: cur >= 0 && c.values[cur] != null ? `${c.values[cur]}% online in ${years[cur]}` : `${c.last.v}% online in ${years[c.last.i]}`, note: c.half ? `passed half in ${c.half}` : "not yet half" }), (_c) => 3);
  hit.on("pointermove.m", (e: PointerEvent) => { const px = d3.pointer(e, (e.currentTarget as SVGRectElement).parentNode as any)[0]; at(Math.max(0, Math.min(years.length - 1, Math.round(x.invert(px) - years[0])))); })
    .on("pointerleave.m", () => { mk.style("opacity", 0); cur = -1; });
  ctx.play(years.length, (j) => { at(j); const on = cs.filter((c) => (c.values[j] ?? 0) >= 50).length; ctx.detail({ label: `${years[j]}`, value: `${on} of ${cs.length} countries more than half online`, note: cs.map((c) => `${c.name} ${c.values[j] == null ? "–" : Math.round(c.values[j]!)}%`).slice(0, 3).join(", ") }); }, years.map(String));
  ctx.onEnter(() => main.each(function (_c, i) { const p = this as SVGPathElement, n = p.getTotalLength();
    d3.select(p).attr("stroke-dasharray", `${n} ${n}`).attr("stroke-dashoffset", n).transition().duration(dur(ctx, 1100)).delay(i * 70).ease(d3.easeCubicInOut).attr("stroke-dashoffset", 0).on("end", () => d3.select(p).attr("stroke-dasharray", null)); }));
};
export default render;
