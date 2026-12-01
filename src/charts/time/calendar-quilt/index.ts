import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Day = { date: string; count: number; maxMag: number; place: string };
const MON = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const render: ChartRender = (ctx) => {
  const d = (ctx.data as Day[]).map((r, i) => { const t = new Date(r.date + "T00:00:00Z"); return { ...r, i, m: t.getUTCMonth(), dom: t.getUTCDate(), wd: (t.getUTCDay() + 6) % 7 }; });
  const cols = 4, bw = 150, cell = 19, gap = 2, head = 34, bh = head + 6 * (cell + gap) + 14, top = 46;
  const W = cols * bw, H = top + 3 * bh, g = ctx.svg(W, H);
  const median = d3.median(d, (r) => r.count)!, max = d3.max(d, (r) => r.count)!;
  // shade: one ink, stronger with more quakes; a square-root ramp keeps quiet days visible
  const op = d3.scaleSqrt().domain([0, max]).range([0.08, 1]);
  // legend
  const lg = g.append("g").attr("transform", "translate(8,14)");
  const steps = [5, 10, 20, 40, 80];
  lg.selectAll("rect").data(steps).join("rect").attr("x", (_v, i) => 108 + i * 22).attr("y", -10).attr("width", 18).attr("height", 12).attr("rx", 3).style("fill", ctx.ink(1)).style("opacity", (v) => op(v));
  lg.selectAll("text.k").data(steps).join("text").attr("class", "v k").attr("x", (_v, i) => 117 + i * 22).attr("y", 14).attr("text-anchor", "middle").style("font-size", "9px").style("fill", "var(--muted)").text((v) => `${v}`);
  lg.append("text").attr("y", 0).style("font-size", "10px").text("quakes M4.5+ a day");
  lg.append("text").attr("x", 232).attr("y", 0).style("font-size", "10px").text(`a typical day: ${median}`);
  const blocks = g.selectAll("g.m").data(d3.range(12)).join("g").attr("class", "m").attr("transform", (m) => `translate(${(m % cols) * bw + 6},${top + Math.floor(m / cols) * bh})`);
  blocks.append("text").attr("class", "lab").attr("y", 12).style("font-size", "12px").style("font-weight", 700).text((m) => MON[m]);
  blocks.append("text").attr("class", "v").attr("x", 7 * (cell + gap) - 2).attr("y", 12).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text((m) => `${d3.sum(d.filter((r) => r.m === m), (r) => r.count)}`);
  blocks.selectAll("text.wd").data(["M", "T", "W", "T", "F", "S", "S"]).join("text").attr("class", "wd").attr("x", (_s, i) => i * (cell + gap) + cell / 2).attr("y", 28).attr("text-anchor", "middle").style("font-size", "8px").text((s) => s);
  const weekRow = (r: (typeof d)[number]) => { const first = d.find((q) => q.m === r.m && q.dom === 1)!; return Math.floor((first.wd + r.dom - 1) / 7); };
  const cells = blocks.selectAll("rect.c").data((m) => d.filter((r) => r.m === m)).join("rect").attr("class", "c")
    .attr("x", (r) => r.wd * (cell + gap)).attr("y", (r) => head + weekRow(r) * (cell + gap)).attr("width", cell).attr("height", cell).attr("rx", 4)
    .style("fill", ctx.ink(1)).style("opacity", (r) => op(r.count));
  const fmtDate = (r: Day) => d3.utcFormat("%A %-d %B")(new Date(r.date + "T00:00:00Z"));
  bind(ctx, cells, (r) => ({ label: fmtDate(r), value: `${r.count} earthquakes of M4.5+`, note: r.maxMag ? `strongest M${r.maxMag}: ${r.place}` : "" }), (r) => Math.min(9, Math.round(r.count / 8)));
  // ring and name the three busiest days
  const busiest = d.slice().sort((a, b) => b.count - a.count).slice(0, 3);
  const ring = blocks.selectAll("rect.ring").data((m) => busiest.filter((r) => r.m === m)).join("rect").attr("class", "ring").attr("x", (r) => r.wd * (cell + gap) - 2).attr("y", (r) => head + weekRow(r) * (cell + gap) - 2)
    .attr("width", cell + 4).attr("height", cell + 4).attr("rx", 6).style("fill", "none").style("stroke", "var(--fg)").attr("stroke-width", 1.6).style("pointer-events", "none");
  blocks.selectAll("text.n").data((m) => busiest.filter((r) => r.m === m).slice(0, 1)).join("text").attr("class", "v n").attr("x", (r) => r.wd * (cell + gap) + cell / 2).attr("y", (r) => head + weekRow(r) * (cell + gap) + cell / 2 + 4).attr("text-anchor", "middle")
    .style("font-size", "9px").style("font-weight", 700).style("fill", "var(--surface)").style("pointer-events", "none").text((r) => `${r.count}`);
  const top1 = busiest[0];
  g.append("text").attr("class", "lab").attr("x", W - 8).attr("y", 14).attr("text-anchor", "end").style("font-size", "11px").style("font-weight", 600).text(`Busiest: ${d3.utcFormat("%-d %b")(new Date(top1.date + "T00:00:00Z"))}, ${top1.count} quakes`);
  g.append("text").attr("x", W - 8).attr("y", 28).attr("text-anchor", "end").style("font-size", "10px").text(top1.place.replace(/^.* of /, "near "));
  ctx.play(12, (m) => { blocks.style("opacity", (q) => (q === m ? 1 : 0.25)); const mm = d.filter((r) => r.m === m), b = mm.slice().sort((a, c) => c.count - a.count)[0];
    ctx.detail({ label: MON[m], value: `${d3.sum(mm, (r) => r.count)} earthquakes of M4.5+`, note: `busiest day ${b.dom} ${MON[m]}: ${b.count}` }); }, MON.map((s) => s.slice(0, 3)));
  ctx.onEnter(() => {
    cells.style("opacity", 0).transition().delay((r) => r.i * dur(ctx, 4)).duration(dur(ctx, 300)).style("opacity", (r) => op(r.count));
    ring.style("opacity", 0).transition().delay(dur(ctx, 1700)).duration(dur(ctx, 400)).style("opacity", 1).on("start", (_r, i) => { if (i === 0) ctx.sound.chime(); });
  });
};
export default render;
