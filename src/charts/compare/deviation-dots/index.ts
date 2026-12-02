import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint } from "../../../lib/kit";

type Row = { year: number; anomaly: number };

const render: ChartRender = (ctx) => {
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide drawing
  const d = ctx.data as Row[];
  const W = narrow ? 340 : 600, H = 340, R = 14, top = 26, bot = H - 26, g = ctx.svg(W, H);
  const f = num(ctx, "anomaly"), sg = (v: number) => `${v > 0 ? "+" : ""}${f.short(v)}`, sgf = (v: number) => `${v > 0 ? "+" : ""}${f(v)}`;
  // the zero line's name (the 1951–1980 average for the example) comes from meta.hints
  const base = hint<string>(ctx, "baseline") ?? "zero";
  const [lo, hi] = d3.extent(d, (r) => r.anomaly) as [number, number], span = Math.max(hi, 0) - Math.min(lo, 0) || 1;
  const y = d3.scaleLinear().domain([Math.min(lo, 0) - span * 0.07, Math.max(hi, 0) + span * 0.1]).range([bot, top]);
  const yt = y.ticks(4).filter((t) => t !== 0), L = Math.max(40, d3.max(yt, (t) => sg(t).length * 5.6 + 10) || 0); // room for the tick labels
  const x = d3.scaleLinear().domain([d[0].year - 1, d[d.length - 1].year + 1]).range([L, W - R]);
  const warm = (r: Row) => r.anomaly > 0;
  const lastCold = d.filter((r) => r.anomaly < 0).pop() ?? d[0];
  const hottest = d.reduce((a, b) => (b.anomaly > a.anomaly ? b : a));
  yt.forEach((t) => {
    g.append("line").attr("x1", L).attr("x2", W - R).attr("y1", y(t)).attr("y2", y(t)).style("stroke", "var(--grid)").attr("stroke-dasharray", "2 4");
    g.append("text").attr("class", "v").attr("x", L - 6).attr("y", y(t) + 3).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text(sg(t));
  });
  // the average line: 1951–1980
  g.append("line").attr("x1", L).attr("x2", W - R).attr("y1", y(0)).attr("y2", y(0)).style("stroke", "var(--fg)").attr("stroke-width", 1.2);
  g.append("text").attr("class", "lab").attr("x", L + 4).attr("y", y(0) - 6).style("font-size", "10.5px").style("fill", "var(--fg)").text(base);
  x.ticks(7).filter((t) => Number.isInteger(t)).forEach((t) => g.append("text").attr("class", "v").attr("x", x(t)).attr("y", H - 8).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text(t));
  // a faint stem ties each dot to the line, so distance from average is the mark
  const stem = g.append("g").selectAll("line").data(d).join("line").attr("x1", (r) => x(r.year)).attr("x2", (r) => x(r.year)).attr("y1", y(0)).attr("y2", (r) => y(r.anomaly))
    .style("stroke", (r) => (warm(r) ? ctx.ink(1) : ctx.ink(0))).style("opacity", 0.3).attr("stroke-width", 1);
  const dot = g.append("g").selectAll("circle").data(d).join("circle").attr("cx", (r) => x(r.year)).attr("cy", (r) => y(r.anomaly)).attr("r", 3)
    .style("fill", (r) => (warm(r) ? ctx.ink(1) : ctx.ink(0)));
  // two notes: the last cool year and the record
  const note = (r: Row, text: string, dx: number, dy: number, anchor: string) => {
    const n = g.append("g").attr("class", "note");
    n.append("line").attr("x1", x(r.year)).attr("y1", y(r.anomaly) + (dy > 0 ? 5 : -5)).attr("x2", x(r.year) + dx * 0.6).attr("y2", y(r.anomaly) + dy * 0.7).style("stroke", "var(--muted)");
    n.append("text").attr("class", "lab").attr("x", x(r.year) + dx).attr("y", y(r.anomaly) + dy).attr("text-anchor", anchor).style("font-size", "11px").style("fill", "var(--fg)").text(text);
    return n;
  };
  const notes = [
    ...(lastCold.anomaly < 0 ? [note(lastCold, `${lastCold.year}: the last year below ${base === "zero" ? "zero" : "average"}`, -8, 34, "end")] : []),
    note(hottest, `${hottest.year}: ${sgf(hottest.anomaly)}, the highest`, -10, -4, "end"),
  ];
  // wide invisible hit columns, one per year
  const hit = g.append("g").selectAll("rect").data(d).join("rect").attr("x", (r) => x(r.year - 0.5)).attr("width", x(1) - x(0)).attr("y", top).attr("height", bot - top).style("fill", "transparent");
  const info = (r: Row) => ({ label: String(r.year), value: sgf(r.anomaly), note: `${r.anomaly > 0 ? "above" : "below"} the ${base}` });
  bind(ctx, hit, info, (r) => Math.round(((r.anomaly - y.domain()[0]) / (y.domain()[1] - y.domain()[0])) * 16));
  hit.on("pointerenter.f", (_e, r) => dot.attr("r", (q) => (q === r ? 6 : 3))).on("pointerleave.f", () => dot.attr("r", 3));
  // Play walks through the decades
  const decades = d3.groups(d, (r) => Math.floor(r.year / 10) * 10);
  ctx.play(decades.length, (i) => {
    const [dec, rs] = decades[i]; const m = d3.mean(rs, (r) => r.anomaly)!;
    dot.style("opacity", (r) => (Math.floor(r.year / 10) * 10 === dec ? 1 : 0.15)); stem.style("opacity", (r) => (Math.floor(r.year / 10) * 10 === dec ? 0.5 : 0.05));
    ctx.sound.play(rs.map((r) => r.anomaly));
    ctx.detail({ label: `${dec}s`, value: `${sgf(m)} on average`, note: `${rs.filter(warm).length} of ${rs.length} years above the line` });
  }, decades.map(([dec]) => `${dec}s`));
  if (lastCold.anomaly < 0) ctx.detail({ label: `Every year after ${lastCold.year}`, value: `above the ${base}`, note: `${d.length - d.indexOf(lastCold) - 1} years in a row` });
  ctx.onEnter(() => {
    // dots fall from the average line to their places, sweeping from 1880 to today
    const T = dur(ctx, 600), per = 14;
    dot.attr("cy", y(0)).transition().duration(T).delay((_r, i) => i * per).ease(d3.easeBackOut.overshoot(2)).attr("cy", (r) => y(r.anomaly));
    stem.attr("y2", y(0)).transition().duration(T).delay((_r, i) => i * per).ease(d3.easeCubicOut).attr("y2", (r) => y(r.anomaly));
    notes.forEach((n) => n.style("opacity", 0).transition().delay(d.length * per + T).duration(400).style("opacity", 1));
    ctx.sound.whoosh();
  });
};
export default render;
