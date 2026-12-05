import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, fillH } from "../../../lib/kit";

type Row = { hour: number; weekday: number; weekend: number };

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[];
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide clock, hours every six, the note on two lines
  const W = narrow ? 340 : 600, r1 = narrow ? 128 : 210, r0 = narrow ? 40 : 58, cy = narrow ? r1 + 36 : 262, H = narrow ? Math.max(cy + r1 + 100, fillH(ctx, 340, 0, 640)) : 544, cx = W / 2, g = ctx.svg(W, H);
  const max = d3.max(d, (r) => Math.max(r.weekday, r.weekend))!;
  const r = d3.scaleLinear().domain([0, max]).range([r0, r1]);
  const a = (h: number) => (h / 24) * Math.PI * 2; // midnight UTC at the top
  const f = num(ctx, "weekday");
  // face: rings at nice steps of the data, ticks for hours
  const rings = d3.ticks(0, max, 3).filter((v) => v > 0 && v <= max * 1.02);
  g.append("g").selectAll("circle").data(rings).join("circle").attr("cx", cx).attr("cy", cy).attr("r", (v) => r(v)).style("fill", "none").style("stroke", "var(--grid)");
  g.append("g").selectAll("text").data(rings).join("text").attr("class", "v").attr("x", cx + 4).attr("y", (v) => cy - r(v) + 12).style("font-size", "9px").style("fill", "var(--muted)").text((v) => f.short(v));
  const hours = g.append("g").selectAll("g").data(d3.range(24)).join("g");
  hours.append("text").attr("class", "v").attr("x", (h) => cx + Math.sin(a(h)) * (r1 + 22)).attr("y", (h) => cy - Math.cos(a(h)) * (r1 + 22) + 4).attr("text-anchor", "middle")
    .style("font-size", (h) => (h % 6 === 0 ? "12px" : "9px")).style("font-weight", (h) => (h % 6 === 0 ? 700 : 400)).style("fill", (h) => (h % 6 === 0 ? "var(--fg)" : "var(--muted)")).text((h) => (h % (narrow ? 6 : 3) === 0 ? `${String(h).padStart(2, "0")}:00` : "·"));
  // weekday bars, one wedge per hour
  const arc = d3.arc<Row>().innerRadius(r0).outerRadius((q) => r(q.weekday)).startAngle((q) => a(q.hour) + 0.02).endAngle((q) => a(q.hour + 1) - 0.02).cornerRadius(3);
  const peak = d.reduce((m, q) => (q.weekday > m.weekday ? q : m)), low = d.reduce((m, q) => (q.weekday < m.weekday ? q : m));
  const bars = g.append("g").attr("transform", `translate(${cx},${cy})`).selectAll("path").data(d).join("path").attr("d", arc).style("fill", ctx.ink(0)).style("opacity", (q) => (q === peak ? 1 : 0.72));
  // weekend as a line around the bars
  const wk = d3.lineRadial<Row>().angle((q) => a(q.hour + 0.5)).radius((q) => r(q.weekend)).curve(d3.curveCardinalClosed);
  const ring = g.append("path").attr("transform", `translate(${cx},${cy})`).attr("d", wk(d)).style("fill", "none").style("stroke", ctx.ink(1)).attr("stroke-width", 2.5).style("pointer-events", "none");
  const per100 = (v: number) => `${Math.round((v / peak.weekday) * 100)} for every 100 in the busiest hour`;
  bind(ctx, bars, (q) => ({ label: `${String(q.hour).padStart(2, "0")}:00 to ${String((q.hour + 1) % 24).padStart(2, "0")}:00 UTC`, value: `${f(q.weekday)} an hour on weekdays`, note: `${f(q.weekend)} at weekends; ${per100(q.weekday)}` }), (q) => Math.floor(q.hour / 3));
  // centre: the busiest hour, typed by code
  g.append("text").attr("class", "big").attr("x", cx).attr("y", cy + 2).attr("text-anchor", "middle").style("font-size", "26px").text(`${String(peak.hour).padStart(2, "0")}:00`);
  g.append("text").attr("x", cx).attr("y", cy + 18).attr("text-anchor", "middle").style("font-size", "10px").text("busiest hour, UTC");
  // a clock hand that Play sweeps round
  const hand = g.append("line").attr("x1", cx).attr("y1", cy).style("stroke", "var(--fg)").attr("stroke-width", 2).attr("stroke-linecap", "round").style("opacity", 0).style("pointer-events", "none");
  const setHand = (h: number) => hand.style("opacity", 0.8).attr("x2", cx + Math.sin(a(h + 0.5)) * (r1 + 6)).attr("y2", cy - Math.cos(a(h + 0.5)) * (r1 + 6));
  // key
  const k = g.append("g").attr("transform", `translate(16,${H - (narrow ? 52 : 34)})`);
  k.append("rect").attr("width", 12).attr("height", 12).attr("rx", 3).attr("y", -10).style("fill", ctx.ink(0));
  k.append("text").attr("class", "lab").attr("x", 18).style("font-size", "11px").text("weekdays (bars)");
  k.append("line").attr("x1", 130).attr("x2", 150).attr("y1", -4).attr("y2", -4).style("stroke", ctx.ink(1)).attr("stroke-width", 2.5);
  k.append("text").attr("class", "lab").attr("x", 156).style("font-size", "11px").text("weekends (line)");
  if (narrow) { g.append("text").attr("x", 16).attr("y", H - 24).style("font-size", "11px").text(`Quietest: ${String(low.hour).padStart(2, "0")}:00 UTC on weekdays,`);
    g.append("text").attr("x", 16).attr("y", H - 8).style("font-size", "11px").text(`${per100(low.weekday)}`); }
  else g.append("text").attr("x", 16).attr("y", H - 8).style("font-size", "10px").text(`Quietest: ${String(low.hour).padStart(2, "0")}:00 UTC, ${per100(low.weekday)} on weekdays.`);
  ctx.play(24, (h) => { setHand(h); bars.style("opacity", (q) => (q.hour === h ? 1 : 0.35)); const q = d[h]; ctx.detail({ label: `${String(h).padStart(2, "0")}:00 UTC`, value: `${f(q.weekday)} an hour`, note: `weekends: ${f(q.weekend)}` }); }, d.map((q) => `${String(q.hour).padStart(2, "0")}:00`));
  ctx.onEnter(() => {
    bars.attr("d", (q) => arc({ ...q, weekday: 0 })).transition().delay((q) => q.hour * dur(ctx, 45)).duration(dur(ctx, 600)).ease(d3.easeBackOut.overshoot(1.2))
      .attrTween("d", (q) => { const v = d3.interpolateNumber(0, q.weekday); return (t) => arc({ ...q, weekday: v(t) }) ?? ""; }); // grow the value, not the path text: blending arc flags past 1 makes invalid paths
    const n = (ring.node() as SVGPathElement).getTotalLength();
    ring.attr("stroke-dasharray", `${n} ${n}`).attr("stroke-dashoffset", n).transition().delay(dur(ctx, 900)).duration(dur(ctx, 1200)).ease(d3.easeCubicInOut).attr("stroke-dashoffset", 0).on("end", () => ring.attr("stroke-dasharray", null));
  });
};
export default render;
