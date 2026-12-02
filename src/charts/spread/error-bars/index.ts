import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, legend, clip, dur, num, domainFor, fillRow } from "../../../lib/kit";

type Row = { date: string; value: number; lo: number; hi: number; observer: string; group: string };

const GROUPS = ["Early universe", "Distance ladder", "Other methods"];

const render: ChartRender = (ctx) => {
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide drawing
  const rows = (ctx.data as Row[]).slice().sort((a, b) => b.date.localeCompare(a.date));
  const W = narrow ? 340 : 600, L = narrow ? 38 : 168, R = 18, T = narrow ? 70 : 64, rh = narrow ? fillRow(ctx, 340, rows.length, 100, 15, 19) : 13, H = T + rows.length * rh + 30, g = ctx.svg(W, H);
  const f = num(ctx, "value"), dom = domainFor(ctx, rows.flatMap((r) => [r.lo, r.hi]), "value", { zero: false });
  const x = d3.scaleLinear().domain(dom).range([L, W - R]);
  axisX(g, x, H - 18, 6, (v) => f.short(v));
  g.append("text").attr("class", "lab").attr("x", narrow ? W - R : 0).attr("y", narrow ? 31 : H - 6).attr("text-anchor", narrow ? "end" : "start").style("font-size", "10px").text(`${f.word || f.unit} →`);
  if (narrow) { legend(ctx, g.append("g"), GROUPS.slice(0, 2), 0, 14, 130); const o = g.append("g").attr("transform", "translate(0,31)"); o.append("rect").attr("width", 10).attr("height", 10).attr("rx", 3).attr("y", -9).style("fill", ctx.ink(2)); o.append("text").attr("class", "lab").attr("x", 15).text(GROUPS[2]); }
  else legend(ctx, g.append("g"), GROUPS, 0, 14, 130);
  // the two headline measurements as reference bands
  const planck = rows.find((r) => /Planck/.test(r.observer) && r.date.startsWith("2018"))!, shoes = rows.find((r) => r.observer === "SH0ES")!;
  const refs = [{ r: planck, gi: 0, t: `Planck 2018: ${planck && f.short(planck.value)}` }, { r: shoes, gi: 1, t: `SH0ES 2021: ${shoes && f.short(shoes.value)}` }].filter((d) => d.r);
  const rb = g.append("g").selectAll("g").data(refs).join("g");
  rb.append("rect").attr("x", (d) => x(d.r.lo)).attr("width", (d) => x(d.r.hi) - x(d.r.lo)).attr("y", T - 8).attr("height", rows.length * rh + 8).style("fill", (d) => ctx.ink(d.gi)).style("opacity", 0.13);
  rb.append("text").attr("class", "lab").attr("x", (d) => (narrow ? (d.gi ? W - R : x(d.r.lo)) : d.gi ? x(d.r.hi) + 4 : x(d.r.lo) - 4)).attr("y", (d) => (narrow ? T - 22 + d.gi * 14 : T - 14)).attr("text-anchor", (d) => (narrow ? (d.gi ? "end" : "start") : d.gi ? "start" : "end")).style("font-size", "11px").style("fill", (d) => ctx.ink(d.gi)).style("font-weight", 600).text((d) => d.t);
  const R0 = g.selectAll("g.m").data(rows).join("g").attr("class", "m").attr("transform", (_r, i) => `translate(0,${T + i * rh + rh / 2})`);
  R0.append("rect").attr("x", 0).attr("width", W).attr("y", -rh / 2).attr("height", rh).style("fill", "transparent");
  // phones: only the year beside each bar; tap a row (or Play) for who measured it
  if (narrow) R0.append("text").attr("class", "v").attr("x", 0).attr("y", 4).style("font-size", "11px").style("fill", "var(--muted)").text((r) => r.date.slice(0, 4));
  else R0.append("text").attr("class", "lab").attr("x", 0).attr("y", 3.5).style("font-size", "9.5px").text((r) => `${r.date.slice(0, 4)} ${clip(r.observer, 26)}`);
  const bar = R0.append("line").attr("x1", (r) => x(r.lo)).attr("x2", (r) => x(r.hi)).style("stroke", (r) => ctx.ink(GROUPS.indexOf(r.group))).attr("stroke-width", 2).attr("stroke-linecap", "round");
  R0.append("circle").attr("cx", (r) => x(r.value)).attr("r", 3.4).style("fill", (r) => ctx.ink(GROUPS.indexOf(r.group))).style("stroke", "var(--surface)").attr("stroke-width", 1);
  const info = (r: Row) => ({ label: `${r.observer} (${r.date})`, value: f(r.value), note: `${r.group}; range ${f.short(r.lo)} to ${f.short(r.hi)}` });
  const since = d3.min(rows, (r) => r.date.slice(0, 4));
  bind(ctx, R0, info, (r) => GROUPS.indexOf(r.group));
  ctx.play(GROUPS.length, (i) => {
    R0.style("opacity", (r) => (r.group === GROUPS[i] ? 1 : 0.15)); const v = rows.filter((r) => r.group === GROUPS[i]);
    ctx.detail({ label: GROUPS[i], value: `median ${f(d3.median(v, (r) => r.value)!)}`, note: `${v.length} measurements since ${since}` });
  }, GROUPS);
  ctx.onEnter(() => bar.attr("x1", (r) => x(r.value)).attr("x2", (r) => x(r.value)).transition().duration(dur(ctx, 700)).delay((_r, i) => (rows.length - i) * 25).ease(d3.easeCubicOut)
    .attr("x1", (r) => x(r.lo)).attr("x2", (r) => x(r.hi)).on("end", (_r, i) => (i === 0 ? ctx.sound.chime() : undefined)));
};
export default render;
