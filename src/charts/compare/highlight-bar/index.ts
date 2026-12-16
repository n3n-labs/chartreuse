import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, domainFor, hint, fillRow, clip } from "../../../lib/kit";

type Row = { country: string; kg: number };

const SHORT: Record<string, string> = { "United States": "US", "United Kingdom": "UK", "Saudi Arabia": "Saudi Ar.", "South Africa": "S. Africa", "South Korea": "S. Korea" };

const render: ChartRender = (ctx) => {
  const d = (ctx.data as Row[]).slice().sort((a, b) => b.kg - a.kg);
  if (ctx.width < 520) return phone(ctx, d);
  const W = 600, H = 340, L = 34, R = 8, top = 24, base = H - 64, g = ctx.svg(W, H);
  const x = d3.scaleBand<string>().domain(d.map((r) => r.country)).range([L, W - R]).padding(0.22);
  const nf = num(ctx, "kg"), dom = domainFor(ctx, d.map((r) => r.kg), "kg");
  const y = d3.scaleLinear().domain(dom).range([base, top]);
  // the one bar in colour: the hint's item, or the smallest when there is no hint (or it isn't in the data)
  const FOCUS = d.find((r) => r.country === hint<string>(ctx, "focus"))?.country ?? d[d.length - 1].country;
  const isF = (r: Row) => r.country === FOCUS;
  const f = d.find(isF)!, lowest = f === d[d.length - 1], highest = f === d[0];
  y.ticks(5).forEach((t) => {
    g.append("line").attr("x1", L).attr("x2", W - R).attr("y1", y(t)).attr("y2", y(t)).style("stroke", "var(--grid)").attr("stroke-dasharray", t ? "2 4" : "none");
    g.append("text").attr("class", "v").attr("x", L - 6).attr("y", y(t) + 3).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text(nf.short(t));
  });
  const axisName = (nf.field as { description?: string } | undefined)?.description || nf.word;
  if (axisName) g.append("text").attr("class", "lab").attr("x", L).attr("y", 12).style("font-size", "10px").style("fill", "var(--muted)").text(axisName);
  const col = g.selectAll("g.c").data(d).join("g").attr("class", "c").attr("transform", (r) => `translate(${x(r.country)},0)`);
  col.append("rect").attr("x", -x.step() * 0.11).attr("width", x.step()).attr("y", top).attr("height", base - top + 50).style("fill", "transparent");
  const bar = col.append("rect").attr("width", x.bandwidth()).attr("rx", 3).attr("y", (r) => y(r.kg)).attr("height", (r) => base - y(r.kg)).style("fill", (r) => (isF(r) ? ctx.ink(1) : ctx.rest));
  // names, angled so all 19 fit; the focus in bold and colour
  col.append("text").attr("class", "lab").attr("transform", `translate(${x.bandwidth() / 2},${base + 10}) rotate(-45)`).attr("text-anchor", "end").attr("dy", "0.35em").style("font-size", "11px")
    .style("font-weight", (r) => (isF(r) ? 700 : 400)).style("fill", (r) => (isF(r) ? ctx.ink(1) : null)).text((r) => clip(SHORT[r.country] ?? r.country, d.length <= 8 ? 20 : 12)) // few bars: room for longer names.call((t) => t.filter(function () { return (this as SVGTextElement).textContent!.endsWith("…"); }).append("title").text((r) => r.country));
  col.filter(isF).append("text").attr("class", "v").attr("x", x.bandwidth() / 2).attr("y", (r) => y(r.kg) - 6).attr("text-anchor", "middle").style("font-size", "12px").style("font-weight", 700).text((r) => nf.short(r.kg));
  col.filter((r) => r === d[0]).append("text").attr("class", "v").attr("x", x.bandwidth() / 2).attr("y", (r) => y(r.kg) - 6).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text((r) => nf.short(r.kg));
  // the annotation: a curved arrow from a note down to the one bar that matters
  const fx = x(FOCUS)! + x.bandwidth() / 2, fy = y(f.kg) - 22;
  const note = g.append("g");
  const left = fx > 260, nx = left ? fx - 120 : fx + 120, ny = Math.min(y(dom[1] * 0.83), fy - 40), anchor = left ? "end" : "start";
  const ratio = f.kg > 0 ? d[0].kg / f.kg : 0;
  note.append("text").attr("class", "lab").attr("x", nx).attr("y", ny).attr("text-anchor", anchor).style("font-size", "12px").style("font-weight", 700).style("fill", "var(--fg)").text(nf(f.kg));
  if (!highest && ratio >= 1.5) note.append("text").attr("class", "lab").attr("x", nx).attr("y", ny + 16).attr("text-anchor", anchor).style("font-size", "11px").text(`${SHORT[d[0].country] ?? d[0].country} has ${ratio.toFixed(0)}× as much`);
  const sx = left ? nx + 6 : nx - 6, cx = left ? nx + 80 : nx - 80;
  const arrow = note.append("path").attr("d", `M${sx},${ny - 4} C${cx},${ny - 30} ${fx - 10},${fy - 50} ${fx},${fy}`).style("fill", "none").style("stroke", ctx.ink(1)).attr("stroke-width", 1.6);
  note.append("path").attr("d", `M${fx - 5},${fy - 7} L${fx},${fy} L${fx + 5},${fy - 7}`).style("fill", "none").style("stroke", ctx.ink(1)).attr("stroke-width", 1.6);
  const info = (r: Row) => ({ label: r.country, value: nf(r.kg), note: isF(r) ? (lowest ? "the lowest here" : highest ? "the highest here" : undefined) : f.kg ? `${(r.kg / f.kg).toFixed(r.kg / f.kg < 10 ? 1 : 0)}× ${FOCUS}` : undefined });
  bind(ctx, col, info, (r) => d.indexOf(r));
  col.on("pointerenter.f", function () { col.style("opacity", 0.4); d3.select(this).style("opacity", 1); }).on("pointerleave.f", () => col.style("opacity", 1));
  ctx.detail(info(f));
  ctx.onEnter(() => {
    // the grey bars rise together, then the one in colour, then the note draws on
    const T = dur(ctx, 700);
    bar.attr("y", base).attr("height", 0).transition().duration(T).delay((r, i) => (isF(r) ? T + 500 : i * 25)).ease(d3.easeCubicOut).attr("y", (r) => y(r.kg)).attr("height", (r) => base - y(r.kg));
    // the colour change is its own named transition, so it runs beside the growth instead of cancelling it (an unnamed one
    // left the focus bar at zero size)
    bar.filter(isF).style("fill", ctx.rest).transition("ink").delay(T + 500).duration(dur(ctx, 400)).style("fill", ctx.ink(1)).on("start", () => ctx.sound.chime());
    const AL = (arrow.node() as SVGPathElement).getTotalLength();
    note.style("opacity", 0).transition().delay(T + 900).duration(300).style("opacity", 1);
    arrow.attr("stroke-dasharray", `${AL} ${AL}`).attr("stroke-dashoffset", AL).transition().delay(T + 900).duration(dur(ctx, 600)).attr("stroke-dashoffset", 0);
  });
};

// phones (docs/mobile.md): horizontal bars, names in a short column at the left, every bar's value at its end; the one bar
// in colour carries the comparison the desktop arrow points at. Rows fill the height they are given.
function phone(ctx: Parameters<ChartRender>[0], d: Row[]) {
  const nf = num(ctx, "kg"), dom = domainFor(ctx, d.map((r) => r.kg), "kg");
  const FOCUS = d.find((r) => r.country === hint<string>(ctx, "focus"))?.country ?? d[d.length - 1].country, isF = (r: Row) => r.country === FOCUS, f = d.find(isF)!;
  // the name column fits the longest name (up to about 22 characters), so "OpenAI staff" isn't clipped
  const longest = d3.max(d, (r) => (SHORT[r.country] ?? r.country).length) ?? 10;
  const W = 340, top = 24, L = Math.round(Math.max(76, Math.min(140, longest * 6.1 + 12))), R = 44, RH = fillRow(ctx, W, d.length, top + 8, 19, 40), H = top + d.length * RH + 6, g = ctx.svg(W, H);
  const x = d3.scaleLinear().domain(dom).range([L, W - R]), bh = Math.max(9, RH * 0.62);
  const axisName = (nf.field as { description?: string } | undefined)?.description || nf.word;
  if (axisName) g.append("text").attr("class", "lab").attr("x", 2).attr("y", 13).style("font-size", "11px").style("fill", "var(--muted)").text(axisName.length > 46 ? axisName.slice(0, 45) + "…" : axisName);
  const row = g.selectAll("g.r").data(d).join("g").attr("class", "r").attr("transform", (_r, i) => `translate(0,${top + i * RH})`);
  row.append("rect").attr("width", W).attr("height", RH).style("fill", "transparent");
  row.append("text").attr("class", "lab").attr("x", L - 6).attr("y", RH / 2 + 4).attr("text-anchor", "end").style("font-size", "11px").style("font-weight", (r) => (isF(r) ? 700 : 400)).style("fill", (r) => (isF(r) ? ctx.ink(1) : null)).text((r) => clip(SHORT[r.country] ?? r.country, Math.floor((L - 10) / 5.9))).call((t) => t.filter(function () { return (this as SVGTextElement).textContent!.endsWith("…"); }).append("title").text((r) => r.country));
  const bar = row.append("rect").attr("x", L).attr("y", (RH - bh) / 2).attr("height", bh).attr("rx", 3).attr("width", (r) => Math.max(1, x(r.kg) - L)).style("fill", (r) => (isF(r) ? ctx.ink(1) : ctx.rest));
  row.append("text").attr("class", "v").attr("x", (r) => x(r.kg) + 4).attr("y", RH / 2 + 4).style("font-size", "11px").style("font-weight", (r) => (isF(r) ? 700 : 400)).style("fill", (r) => (isF(r) ? "var(--fg)" : "var(--muted)")).text((r) => nf.short(r.kg));
  const ratio = f.kg > 0 ? d[0].kg / f.kg : 0;
  if (f !== d[0] && ratio >= 1.5) row.filter(isF).append("text").attr("class", "lab").attr("x", (r) => x(r.kg) + 40).attr("y", RH / 2 + 4).style("font-size", "11px").style("fill", ctx.ink(1)).text(`← ${SHORT[d[0].country] ?? d[0].country} has ${ratio.toFixed(0)}×`);
  const info = (r: Row) => ({ label: r.country, value: nf(r.kg), note: isF(r) ? undefined : f.kg ? `${(r.kg / f.kg).toFixed(r.kg / f.kg < 10 ? 1 : 0)}× ${FOCUS}` : undefined });
  bind(ctx, row, info, (r) => d.indexOf(r));
  row.on("pointerenter.f", function () { row.style("opacity", 0.4); d3.select(this).style("opacity", 1); }).on("pointerleave.f", () => row.style("opacity", 1));
  ctx.detail(info(f));
  ctx.onEnter(() => {
    const T = dur(ctx, 700);
    bar.attr("width", 0).transition().duration(T).delay((r, i) => (isF(r) ? T + 500 : i * 25)).ease(d3.easeCubicOut).attr("width", (r) => Math.max(1, x(r.kg) - L));
    // the colour change is its own named transition, so it runs beside the growth instead of cancelling it (an unnamed one
    // left the focus bar at zero size)
    bar.filter(isF).style("fill", ctx.rest).transition("ink").delay(T + 500).duration(dur(ctx, 400)).style("fill", ctx.ink(1)).on("start", () => ctx.sound.chime());
  });
}
export default render;
