import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, fillH, clip } from "../../../lib/kit";

type Row = { hour: number } & Record<string, number>;
const pretty = (k: string) => k.replace(/[_-]+/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[], N = d.length, H0 = (ctx.meta.hints ?? {}) as Record<string, any>;
  // the two series are the rows' own number keys besides "hour" (weekday bars and a weekend line in the example); names from hints.names
  const [s1, s2] = Object.keys(d[0] ?? {}).filter((k) => k !== "hour" && typeof d[0][k] === "number"), v1 = (q: Row) => q[s1] ?? 0, v2 = (q: Row) => (s2 ? q[s2] ?? 0 : 0);
  const name = (k: string) => H0.names?.[k] ?? pretty(k), on = (k: string) => (H0.on ? `${H0.on} ${name(k)}` : `(${name(k)})`);
  // the cycle is the rows, in order: 24 rows numbered 0 to 23 read as hours of the day; otherwise hints.periods or the row's own hour value
  const clock = N === 24 && d.every((q, i) => +q.hour === i), zone = clock && H0.zone ? ` ${H0.zone}` : "", unitW = H0.period ?? (clock ? "hour" : "period");
  const lab = (i: number) => (Array.isArray(H0.periods) && H0.periods.length === N ? String(H0.periods[i]) : clock ? `${String(i).padStart(2, "0")}:00` : String(d[i].hour ?? i));
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide clock, hours every six, the note on two lines
  const W = narrow ? 340 : 600, r1 = narrow ? Math.min(128, 146 - 18 * Math.max(1, W / ctx.width)) : 210, r0 = narrow ? 40 : 58, cy = narrow ? r1 + 36 : 262, H = narrow ? Math.max(cy + r1 + 100, fillH(ctx, 340, 0, 640)) : 544, cx = W / 2, g = ctx.svg(W, H);
  const max = d3.max(d, (q) => Math.max(v1(q), v2(q)))! || 1;
  const r = d3.scaleLinear().domain([0, max]).range([r0, r1]);
  const a = (h: number) => (h / N) * Math.PI * 2; // the first period (midnight in the example) at the top
  const f = num(ctx, (ctx.meta.fields ?? []).some((x: any) => x.name === s1) ? s1 : "weekday"); // another key reads the first series field's unit (--unit weekday=…)
  // face: rings at nice steps of the data, a label every few periods (every 3 hours, 6 on phones), the quarters in bold
  const rings = d3.ticks(0, max, 3).filter((v) => v > 0 && v <= max * 1.02);
  g.append("g").selectAll("circle").data(rings).join("circle").attr("cx", cx).attr("cy", cy).attr("r", (v) => r(v)).style("fill", "none").style("stroke", "var(--grid)");
  g.append("g").selectAll("text").data(rings).join("text").attr("class", "v").attr("x", cx + 4).attr("y", (v) => cy - r(v) + 12).style("font-size", "9px").style("fill", "var(--muted)").text((v) => f.short(v));
  const every = [1, 2, 3, 4, 6, 8, 12].find((k) => N / k <= (clock ? (narrow ? 4 : 8) : narrow ? 8 : 12)) ?? Math.ceil(N / 8), mid = clock ? 0 : 0.5, major = (h: number) => (N % 4 === 0 ? h % (N / 4) === 0 : h === 0);
  const hours = g.append("g").selectAll("g").data(d3.range(N)).join("g");
  // hours sit on the clock's ticks; other periods at the middle of their wedge
  hours.append("text").attr("class", "v").attr("x", (h) => cx + Math.sin(a(h + mid)) * (r1 + 22)).attr("y", (h) => cy - Math.cos(a(h + mid)) * (r1 + 22) + 4).attr("text-anchor", "middle")
    .style("font-size", (h) => (major(h) ? "12px" : "9px")).style("font-weight", (h) => (major(h) ? 700 : 400)).style("fill", (h) => (major(h) ? "var(--fg)" : "var(--muted)")).text((h) => (h % every === 0 ? clip(lab(h), 9) : "·"));
  // first-series bars, one wedge per period
  const at = new Map(d.map((q, i) => [q, i])), pad = 0.02 * (24 / Math.max(N, 24));
  type P = { q: Row; i: number; v: number };
  const arc = d3.arc<P>().innerRadius(r0).outerRadius((p) => r(p.v)).startAngle((p) => a(p.i) + pad).endAngle((p) => a(p.i + 1) - pad).cornerRadius(3);
  const peak = d.reduce((m, q) => (v1(q) > v1(m) ? q : m)), low = d.reduce((m, q) => (v1(q) < v1(m) ? q : m)), pi = at.get(peak)!, li = at.get(low)!;
  const bars = g.append("g").attr("transform", `translate(${cx},${cy})`).selectAll("path").data(d.map((q, i) => ({ q, i, v: v1(q) }))).join("path").attr("d", arc).style("fill", ctx.ink(0)).style("opacity", (p) => (p.q === peak ? 1 : 0.72));
  // the second series as a line around the bars
  const wk = d3.lineRadial<Row>().angle((q) => a(at.get(q)! + 0.5)).radius((q) => r(v2(q))).curve(d3.curveCardinalClosed);
  const ring = g.append("path").attr("transform", `translate(${cx},${cy})`).attr("d", s2 ? wk(d) : null).style("fill", "none").style("stroke", ctx.ink(1)).attr("stroke-width", 2.5).style("pointer-events", "none");
  const per100 = (v: number) => `${Math.round((v / (v1(peak) || 1)) * 100)} for every 100 in the busiest ${unitW}`;
  const span = (i: number) => (clock ? `${lab(i)} to ${lab((i + 1) % N)}${zone}` : `${lab(i)}${zone}`);
  bind(ctx, bars, ({ q, i }) => ({ label: span(i), value: `${f(v1(q))} ${on(s1)}`, note: `${s2 ? `${f(v2(q))} ${on(s2)}; ` : ""}${per100(v1(q))}` }), (p) => Math.floor((p.i / N) * 8));
  // centre: the busiest period, typed by code
  g.append("text").attr("class", "big").attr("x", cx).attr("y", cy + 2).attr("text-anchor", "middle").style("font-size", "26px").text(clip(lab(pi), 8));
  g.append("text").attr("x", cx).attr("y", cy + 18).attr("text-anchor", "middle").style("font-size", "10px").text(`busiest ${unitW}${zone ? `,${zone}` : ""}`);
  // a clock hand that Play sweeps round
  const hand = g.append("line").attr("x1", cx).attr("y1", cy).style("stroke", "var(--fg)").attr("stroke-width", 2).attr("stroke-linecap", "round").style("opacity", 0).style("pointer-events", "none");
  const setHand = (h: number) => hand.style("opacity", 0.8).attr("x2", cx + Math.sin(a(h + 0.5)) * (r1 + 6)).attr("y2", cy - Math.cos(a(h + 0.5)) * (r1 + 6));
  // key
  const k = g.append("g").attr("transform", `translate(16,${H - (narrow ? 52 : 34)})`), k2 = Math.max(130, 18 + 6.4 * `${name(s1)} (bars)`.length + 16);
  k.append("rect").attr("width", 12).attr("height", 12).attr("rx", 3).attr("y", -10).style("fill", ctx.ink(0));
  k.append("text").attr("class", "lab").attr("x", 18).style("font-size", "11px").text(`${name(s1)} (bars)`);
  if (s2) { k.append("line").attr("x1", k2).attr("x2", k2 + 20).attr("y1", -4).attr("y2", -4).style("stroke", ctx.ink(1)).attr("stroke-width", 2.5);
    k.append("text").attr("class", "lab").attr("x", k2 + 26).style("font-size", "11px").text(`${name(s2)} (line)`); }
  if (narrow) { g.append("text").attr("x", 16).attr("y", H - 24).style("font-size", "11px").text(`Quietest: ${lab(li)}${zone} ${on(s1)},`);
    g.append("text").attr("x", 16).attr("y", H - 8).style("font-size", "11px").text(`${per100(v1(low))}`); }
  else g.append("text").attr("x", 16).attr("y", H - 8).style("font-size", "10px").text(`Quietest: ${lab(li)}${zone}, ${per100(v1(low))} ${on(s1)}.`);
  ctx.play(N, (h) => { setHand(h); bars.style("opacity", (p) => (p.i === h ? 1 : 0.35)); const q = d[h]; ctx.detail({ label: `${lab(h)}${zone}`, value: `${f(v1(q))} ${on(s1)}`, note: s2 ? `${f(v2(q))} ${on(s2)}` : "" }); }, d.map((_q, i) => lab(i)));
  ctx.onEnter(() => {
    bars.attr("d", (p) => arc({ ...p, v: 0 })).transition().delay((p) => p.i * dur(ctx, 45 * Math.min(1, 24 / N))).duration(dur(ctx, 600)).ease(d3.easeBackOut.overshoot(1.2))
      .attrTween("d", (p) => { const v = d3.interpolateNumber(0, p.v); return (t) => arc({ ...p, v: v(t) }) ?? ""; }); // grow the value, not the path text: blending arc flags past 1 makes invalid paths
    if (!s2) return;
    const n = (ring.node() as SVGPathElement).getTotalLength();
    ring.attr("stroke-dasharray", `${n} ${n}`).attr("stroke-dashoffset", n).transition().delay(dur(ctx, 900)).duration(dur(ctx, 1200)).ease(d3.easeCubicInOut).attr("stroke-dashoffset", 0).on("end", () => ring.attr("stroke-dasharray", null));
  });
};
export default render;
