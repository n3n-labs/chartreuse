import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, clip, dur, num, domainFor, fillRow, hint } from "../../../lib/kit";

type Row = { date: string; value: number; lo: number; hi: number; observer: string; group?: string };

type Ref = { observer: string; date?: string; label?: string };

const render: ChartRender = (ctx) => {
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide drawing
  const rows = (ctx.data as Row[]).slice().sort((a, b) => b.date.localeCompare(a.date));
  // groups from the data: those in hints.groups first, in that order (the example's colours), then the rest as they appear
  const order = hint<string[]>(ctx, "groups") ?? [], seen = [...new Set(rows.map((r) => r.group ?? ""))];
  const GROUPS = [...order.filter((s) => seen.includes(s)), ...seen.filter((s) => !order.includes(s))];
  const gi = (r: Row) => GROUPS.indexOf(r.group ?? ""), inkOf = (i: number) => (i < 6 ? ctx.ink(i) : ctx.rest);
  // the key: six groups, then "other"; on phones two to a row, on wide four; no key for a single unnamed group
  const keys = GROUPS.length > 6 ? [...GROUPS.slice(0, 6), "other"] : GROUPS.length === 1 && !GROUPS[0] ? [] : GROUPS, per = narrow ? 2 : 4, kr = Math.ceil(keys.length / per);
  const unitOwn = narrow && keys.length % 2 === 0; // phones: the unit sits right of the last key row when that row has one key, else below
  const W = narrow ? 340 : 600, L = narrow ? 38 : 168, R = 18, T = (narrow ? 70 : 64) + Math.max(0, kr - (narrow ? 2 : 1)) * 17 + (unitOwn && kr >= 2 ? 17 : 0), rh = narrow ? fillRow(ctx, 340, rows.length, T + 30, 15, 19) : 13, H = T + rows.length * rh + 30, g = ctx.svg(W, H);
  const f = num(ctx, "value"), dom = domainFor(ctx, rows.flatMap((r) => [r.lo, r.hi]), "value", { zero: false });
  const x = d3.scaleLinear().domain(dom).range([L, W - R]);
  axisX(g, x, H - 18, 6, (v) => f.short(v));
  g.append("text").attr("class", "lab").attr("x", narrow ? W - R : 0).attr("y", narrow ? 14 + (unitOwn ? kr : kr - 1) * 17 : H - 6).attr("text-anchor", narrow ? "end" : "start").style("font-size", "10px").text(`${f.word || f.unit} →`);
  const K = g.append("g").attr("class", "cr-legend").selectAll("g").data(keys).join("g").attr("transform", (_k, i) => `translate(${(i % per) * 130},${14 + Math.floor(i / per) * 17})`);
  K.append("rect").attr("width", 10).attr("height", 10).attr("rx", 3).attr("y", -9).style("fill", (_k, i) => inkOf(i));
  K.append("text").attr("class", "lab").attr("x", 15).text((k) => clip(k, 18));
  // reference bands from hints.references ([{ observer, date?, label? }]): the rows they match, at most two, lower value labelled left
  const refHint = hint<Ref[]>(ctx, "references") ?? [];
  const refs = refHint.map((h) => ({ h, r: rows.find((r) => r.observer === h.observer && (!h.date || r.date.startsWith(String(h.date)))) })).filter((d): d is { h: Ref; r: Row } => !!d.r).slice(0, 2)
    .sort((a, b) => a.r.value - b.r.value).map((d, k) => ({ r: d.r, gi: gi(d.r), side: k, t: `${d.h.label ?? `${d.r.observer} ${d.r.date.slice(0, 4)}`}: ${f.short(d.r.value)}` }));
  const rb = g.append("g").selectAll("g").data(refs).join("g");
  rb.append("rect").attr("x", (d) => x(d.r.lo)).attr("width", (d) => x(d.r.hi) - x(d.r.lo)).attr("y", T - 8).attr("height", rows.length * rh + 8).style("fill", (d) => inkOf(d.gi)).style("opacity", 0.13);
  rb.append("text").attr("class", "lab").attr("x", (d) => (narrow ? (d.side ? W - R : x(d.r.lo)) : d.side ? x(d.r.hi) + 4 : x(d.r.lo) - 4)).attr("y", (d) => (narrow ? T - 22 + d.side * 14 : T - 14)).attr("text-anchor", (d) => (narrow ? (d.side ? "end" : "start") : d.side ? "start" : "end")).style("font-size", "11px").style("fill", (d) => inkOf(d.gi)).style("font-weight", 600).text((d) => d.t);
  const R0 = g.selectAll("g.m").data(rows).join("g").attr("class", "m").attr("transform", (_r, i) => `translate(0,${T + i * rh + rh / 2})`);
  R0.append("rect").attr("x", 0).attr("width", W).attr("y", -rh / 2).attr("height", rh).style("fill", "transparent");
  // phones: only the year beside each bar; tap a row (or Play) for who measured it
  if (narrow) R0.append("text").attr("class", "v").attr("x", 0).attr("y", 4).style("font-size", "11px").style("fill", "var(--muted)").text((r) => r.date.slice(0, 4));
  else R0.append("text").attr("class", "lab").attr("x", 0).attr("y", 3.5).style("font-size", "9.5px").text((r) => `${r.date.slice(0, 4)} ${clip(r.observer, 26)}`);
  const bar = R0.append("line").attr("x1", (r) => x(r.lo)).attr("x2", (r) => x(r.hi)).style("stroke", (r) => inkOf(gi(r))).attr("stroke-width", 2).attr("stroke-linecap", "round");
  R0.append("circle").attr("cx", (r) => x(r.value)).attr("r", 3.4).style("fill", (r) => inkOf(gi(r))).style("stroke", "var(--surface)").attr("stroke-width", 1);
  const info = (r: Row) => ({ label: `${r.observer} (${r.date})`, value: f(r.value), note: `${r.group}; range ${f.short(r.lo)} to ${f.short(r.hi)}` });
  const since = d3.min(rows, (r) => r.date.slice(0, 4));
  bind(ctx, R0, info, gi);
  ctx.onEnter(() => bar.attr("x1", (r) => x(r.value)).attr("x2", (r) => x(r.value)).transition().duration(dur(ctx, 700)).delay((_r, i) => (rows.length - i) * 25).ease(d3.easeCubicOut)
    .attr("x1", (r) => x(r.lo)).attr("x2", (r) => x(r.hi)).on("end", (_r, i) => (i === 0 ? ctx.sound.chime() : undefined)));
};
export default render;
