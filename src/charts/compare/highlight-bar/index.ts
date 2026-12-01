import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Row = { country: string; kg: number };

const FOCUS = "India";
const SHORT: Record<string, string> = { "United States": "US", "United Kingdom": "UK", "Saudi Arabia": "Saudi Ar.", "South Africa": "S. Africa", "South Korea": "S. Korea" };

const render: ChartRender = (ctx) => {
  const d = (ctx.data as Row[]).slice().sort((a, b) => b.kg - a.kg);
  const W = 600, H = 340, L = 34, R = 8, top = 24, base = H - 64, g = ctx.svg(W, H);
  const x = d3.scaleBand<string>().domain(d.map((r) => r.country)).range([L, W - R]).padding(0.22);
  const y = d3.scaleLinear().domain([0, 130]).range([base, top]);
  const isF = (r: Row) => r.country === FOCUS;
  const f = d.find(isF)!;
  y.ticks(5).forEach((t) => {
    g.append("line").attr("x1", L).attr("x2", W - R).attr("y1", y(t)).attr("y2", y(t)).style("stroke", "var(--grid)").attr("stroke-dasharray", t ? "2 4" : "none");
    g.append("text").attr("class", "v").attr("x", L - 6).attr("y", y(t) + 3).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text(t);
  });
  g.append("text").attr("class", "lab").attr("x", L).attr("y", 12).style("font-size", "10px").style("fill", "var(--muted)").text("kg per person per year");
  const col = g.selectAll("g.c").data(d).join("g").attr("class", "c").attr("transform", (r) => `translate(${x(r.country)},0)`);
  col.append("rect").attr("x", -x.step() * 0.11).attr("width", x.step()).attr("y", top).attr("height", base - top + 50).style("fill", "transparent");
  const bar = col.append("rect").attr("width", x.bandwidth()).attr("rx", 3).attr("y", (r) => y(r.kg)).attr("height", (r) => base - y(r.kg)).style("fill", (r) => (isF(r) ? ctx.ink(1) : ctx.rest));
  // names, angled so all 19 fit; the focus in bold and colour
  col.append("text").attr("class", "lab").attr("transform", `translate(${x.bandwidth() / 2},${base + 10}) rotate(-45)`).attr("text-anchor", "end").attr("dy", "0.35em").style("font-size", "11px")
    .style("font-weight", (r) => (isF(r) ? 700 : 400)).style("fill", (r) => (isF(r) ? ctx.ink(1) : null)).text((r) => SHORT[r.country] ?? r.country);
  col.filter(isF).append("text").attr("class", "v").attr("x", x.bandwidth() / 2).attr("y", (r) => y(r.kg) - 6).attr("text-anchor", "middle").style("font-size", "12px").style("font-weight", 700).text((r) => r.kg);
  col.filter((r) => r === d[0]).append("text").attr("class", "v").attr("x", x.bandwidth() / 2).attr("y", (r) => y(r.kg) - 6).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text((r) => r.kg);
  // the annotation: a curved arrow from a note down to the one bar that matters
  const fx = x(FOCUS)! + x.bandwidth() / 2, fy = y(f.kg) - 22;
  const note = g.append("g");
  const nx = fx - 120, ny = y(108);
  note.append("text").attr("class", "lab").attr("x", nx).attr("y", ny).attr("text-anchor", "end").style("font-size", "12px").style("font-weight", 700).style("fill", "var(--fg)").text(`${f.kg} kg a year`);
  note.append("text").attr("class", "lab").attr("x", nx).attr("y", ny + 16).attr("text-anchor", "end").style("font-size", "11px").text(`about ${Math.round((f.kg * 1000) / 52)} g a week, a ${Math.round(d[0].kg / f.kg)}th of the US`);
  const arrow = note.append("path").attr("d", `M${nx + 6},${ny - 4} C${nx + 80},${ny - 30} ${fx - 10},${fy - 50} ${fx},${fy}`).style("fill", "none").style("stroke", ctx.ink(1)).attr("stroke-width", 1.6);
  note.append("path").attr("d", `M${fx - 5},${fy - 7} L${fx},${fy} L${fx + 5},${fy - 7}`).style("fill", "none").style("stroke", ctx.ink(1)).attr("stroke-width", 1.6);
  const info = (r: Row) => ({ label: r.country, value: `${r.kg} kg of meat per person a year`, note: isF(r) ? "the lowest in the G20" : `${(r.kg / f.kg).toFixed(0)}× India` });
  bind(ctx, col, info, (r) => d.indexOf(r));
  col.on("pointerenter.f", function () { col.style("opacity", 0.4); d3.select(this).style("opacity", 1); }).on("pointerleave.f", () => col.style("opacity", 1));
  ctx.play(d.length, (i) => { col.style("opacity", (_r, j) => (j === i ? 1 : 0.3)); ctx.detail(info(d[i])); }, d.map((r) => r.country));
  ctx.detail(info(f));
  ctx.onEnter(() => {
    // the grey bars rise together, then the one in colour, then the note draws on
    const T = dur(ctx, 700);
    bar.attr("y", base).attr("height", 0).transition().duration(T).delay((r, i) => (isF(r) ? T + 500 : i * 25)).ease(d3.easeCubicOut).attr("y", (r) => y(r.kg)).attr("height", (r) => base - y(r.kg));
    bar.filter(isF).style("fill", ctx.rest).transition().delay(T + 500).duration(400).style("fill", ctx.ink(1)).on("start", () => ctx.sound.chime());
    const AL = (arrow.node() as SVGPathElement).getTotalLength();
    note.style("opacity", 0).transition().delay(T + 900).duration(300).style("opacity", 1);
    arrow.attr("stroke-dasharray", `${AL} ${AL}`).attr("stroke-dashoffset", AL).transition().delay(T + 900).duration(dur(ctx, 600)).attr("stroke-dashoffset", 0);
  });
};
export default render;
