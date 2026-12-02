import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, num, fillRow } from "../../../lib/kit";

type Row = { animal: string; group: string; low: number; high: number };
const render: ChartRender = (ctx) => {
  const D = (ctx.data as Row[]).slice().sort((a, b) => b.high - a.high);
  const GROUPS = Array.from(new Set((ctx.data as Row[]).map((d) => d.group))).slice(0, 6), f = num(ctx, "high"), lead = D[0].animal;
  // phones (docs/mobile.md): a 340-wide drawing, each animal's name above its lane so lanes get the full width, the key
  // wrapping and the caption on two lines; lanes fill the height
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, top = narrow ? 96 : 70, lane = narrow ? fillRow(ctx, W, D.length, top + 34, 44, 80) : 38;
  const H = top + D.length * lane + (narrow ? 34 : 30), x0 = narrow ? 14 : 118, x1 = narrow ? 304 : 560, P = ctx.physics(), mr = (narrow ? 10 : 9) * Math.min(P.size, (lane - 8) / 20); // physics settings (meta.physics): marble size, gravity for the pace
  const x = d3.scaleLinear().domain([0, D[0].high]).range([x0, x1]);
  const g = ctx.svg(W, H);
  const range = (d: Row) => (d.low === d.high ? f(d.high) : `${f.short(d.low)}–${f(d.high)}`);
  const col = (d: Row) => ctx.ink(Math.max(0, GROUPS.indexOf(d.group)));

  // legend and caption
  const key = g.append("g").attr("transform", "translate(0,20)");
  let kx = 0, ky = 0; GROUPS.forEach((t, i) => { const kw = narrow ? t.length * 7 + 22 : 86; if (narrow && kx + kw > W) { kx = 0; ky += 17; } const k = key.append("g").attr("transform", `translate(${kx},${ky})`); kx += kw; k.append("circle").attr("r", 5).attr("cy", -4).style("fill", ctx.ink(i)); k.append("text").attr("class", "lab").attr("x", 9).style("font-size", "11px").text(t); });
  (narrow ? ["Everyone starts together; the picture freezes", `as the ${lead.toLowerCase()} crosses the line.`] : [`Everyone starts together; the picture freezes as the ${lead.toLowerCase()} crosses the line.`])
    .forEach((t, j) => g.append("text").attr("class", "lab").attr("x", 0).attr("y", (narrow ? 58 : 42) + j * 15).style("font-size", "11px").style("fill", "var(--muted)").text(t));

  // finish line: a chequered strip
  const fin = g.append("g").attr("transform", `translate(${x1 + mr + 2},${top - 6})`);
  d3.range(Math.ceil((D.length * lane) / 6)).forEach((j) => [0, 1].forEach((c) => fin.append("rect").attr("x", c * 6).attr("y", j * 6).attr("width", 6).attr("height", 6).style("fill", (j + c) % 2 ? "var(--fg)" : "var(--surface)")));
  g.append("text").attr("class", "lab").attr("x", narrow ? W : x1 + mr + 8).attr("y", top - 12).attr("text-anchor", narrow ? "end" : "middle").style("font-size", narrow ? "11px" : "10px").style("fill", "var(--muted)").text("finish");

  const row = g.selectAll("g.r").data(D).join("g").attr("class", "r").attr("transform", (_d, i) => `translate(0,${narrow ? top + i * lane + lane - mr - 6 : top + i * lane + lane / 2 - 6})`);
  row.append("rect").attr("x", x0 - mr - 3).attr("y", -mr - 3).attr("width", x1 - x0 + 2 * mr + 6).attr("height", 2 * mr + 6).attr("rx", mr + 3).style("fill", "var(--grid)");
  row.append("rect").attr("x", (d) => x(d.low)).attr("y", -2).attr("width", (d) => Math.max(0, x(d.high) - x(d.low))).attr("height", 4).attr("rx", 2).style("fill", col).style("opacity", 0.35);
  row.append("text").attr("class", "lab").attr("x", narrow ? 2 : x0 - mr - 10).attr("y", narrow ? -mr - 8 : 4).attr("text-anchor", narrow ? "start" : "end").style("font-weight", 600).style("font-size", "12px").text((d) => d.animal);
  const trail = row.append("rect").attr("x", x0).attr("y", -1).attr("height", 2).attr("width", (d) => x(d.high) - x0).style("fill", col).style("opacity", 0.5);
  const marble = row.append("g").attr("transform", (d) => `translate(${x(d.high)},0)`);
  marble.append("circle").attr("r", mr).style("fill", col);
  const swirl = marble.append("path").attr("d", `M${-mr + 2},0 C${-mr / 2},${-mr} ${mr / 2},${mr} ${mr - 2},0`).style("fill", "none").style("stroke", "var(--surface)").attr("stroke-width", 2).style("opacity", 0.75).attr("transform", (d) => `rotate(${((x(d.high) - x0) / mr) * 57.3})`);
  marble.append("circle").attr("r", 2.4).attr("cx", -3).attr("cy", -3).style("fill", "var(--surface)").style("opacity", 0.5);
  const val = row.append("text").attr("class", "v").attr("x", (d) => x(d.high) + mr + 5).attr("y", 4).style("font-size", "11px").text((d) => f.short(d.high))
    .attr("text-anchor", (d) => (x(d.high) + mr + 50 > x1 ? "end" : "start")).attr("dx", (d) => (x(d.high) + mr + 50 > x1 ? -2 * mr - 10 : 0));
  g.append("text").attr("class", "lab").attr("x", narrow ? 0 : x1).attr("y", H - 6).attr("text-anchor", narrow ? "start" : "end").style("font-size", "11px").style("fill", "var(--muted)").text(`${f.word ? f.word + "; " : ""}the faint bar is the range reported`);
  const info = (d: Row) => ({ label: d.animal, value: range(d), note: `${d.group} · ${d === D[0] ? "the fastest" : `${f(D[0].high - d.high)} behind the ${lead.toLowerCase()}`}` });
  bind(ctx, row, info, (d) => D.indexOf(d));
  ctx.play(D.length, (i) => { row.style("opacity", (_d, j) => (j === i ? 1 : 0.3)); ctx.detail(info(D[i])); ctx.sound.tick(); }, D.map((d) => d.animal));

  // the race
  const cd = g.append("text").attr("class", "big").attr("x", (x0 + x1) / 2).attr("y", top + (D.length * lane) / 2 + 12).attr("text-anchor", "middle").style("font-size", "56px").style("opacity", 0);
  let raf = 0, timers: number[] = [];
  const pos = (d: Row, u: number) => { const a = 0.15, s = u < a ? (u * u) / (2 * a) : u - a / 2; return x0 + (x(d.high) - x0) * (s / (1 - a / 2)); };
  const race = () => {
    cancelAnimationFrame(raf); timers.forEach(clearTimeout); timers = [];
    marble.attr("transform", `translate(${x0},0)`); swirl.attr("transform", "rotate(0)"); trail.attr("width", 0); val.style("opacity", 0);
    ["3", "2", "1"].forEach((t, i) => timers.push(window.setTimeout(() => { cd.text(t).style("opacity", 0.9).transition().duration(450).style("opacity", 0); ctx.sound.tick(); }, i * 500)));
    timers.push(window.setTimeout(() => { ctx.sound.whoosh(); const t0 = performance.now(), T = 3200 / Math.sqrt(P.gravity);
      const frame = (now: number) => { const u = Math.min(1, (now - t0) / T);
        marble.attr("transform", (d) => `translate(${pos(d, u)},0)`); swirl.attr("transform", (d) => `rotate(${((pos(d, u) - x0) / mr) * 57.3})`); trail.attr("width", (d) => pos(d, u) - x0);
        if (u < 1) raf = requestAnimationFrame(frame); else { val.transition().duration(300).style("opacity", 1); ctx.sound.chime(); ctx.detail(info(D[0])); } };
      raf = requestAnimationFrame(frame); }, 1500));
  };
  ctx.button("Race again", () => { if (!ctx.reduced) race(); });
  ctx.onEnter(race);
  return () => { cancelAnimationFrame(raf); timers.forEach(clearTimeout); };
};
export default render;
