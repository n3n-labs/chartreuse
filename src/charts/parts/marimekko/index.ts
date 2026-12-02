import * as d3 from "d3";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, dur, num, fillH } from "../../../lib/kit";

const SRC = ["Coal", "Gas", "Hydro", "Nuclear", "Wind and solar", "Other"] as const;
type Row = { continent: string } & Record<(typeof SRC)[number], number>;
type Data = { year: number; continents: Row[] };

const onInk = (ctx: Ctx, i: number) => { const t = ctx.tokens, fgDark = d3.lab(t.fg).l < d3.lab(t.paper).l; const dark = fgDark ? "var(--fg)" : "var(--paper)", light = fgDark ? "var(--paper)" : "var(--fg)"; return d3.lab(t[`ink${i}`] || t.fg).l > 60 ? dark : light; };

const render: ChartRender = (ctx) => {
  const { year, continents } = ctx.data as Data, f = num(ctx, "Coal");
  const tot = (r: Row) => d3.sum(SRC, (s) => r[s]), world = d3.sum(continents, tot);
  if (ctx.width < 520) return phone(ctx, year, continents, tot, world);
  const W = 600, L = 34, R = W - 6, top = 46, ch = 300, H = top + ch + 96, g = ctx.svg(W, H);
  const x = d3.scaleLinear().domain([0, world]).range([L, R]), y = d3.scaleLinear().domain([0, 1]).range([top + ch, top]);
  let a = 0;
  const cols = continents.map((r, i) => { const t = tot(r), c = { r, i, t, x0: a, x1: (a += t) }; return c; });
  type Cell = { c: (typeof cols)[number]; s: (typeof SRC)[number]; k: number; y0: number; y1: number };
  const cells: Cell[] = cols.flatMap((c) => { let b = 0; return SRC.map((s, k) => { const v = c.r[s] / c.t, o = { c, s, k, y0: b, y1: (b += v) }; return o; }); });

  // key
  const key = g.append("g").selectAll("g").data(SRC).join("g").attr("transform", (_s, i) => `translate(${L + i * 94},14)`);
  key.append("rect").attr("width", 10).attr("height", 10).attr("rx", 3).attr("y", -9).style("fill", (_s, i) => ctx.ink(i));
  key.append("text").attr("class", "lab").attr("x", 15).text((s) => s);
  // share axis
  g.append("g").selectAll("text").data([0, 0.5, 1]).join("text").attr("class", "v").attr("x", L - 6).attr("y", (t) => y(t) + 4).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text((t) => `${t * 100}%`);

  const cell = g.append("g").selectAll("rect").data(cells).join("rect").attr("x", (d) => x(d.c.x0) + 1).attr("width", (d) => Math.max(0.5, x(d.c.x1) - x(d.c.x0) - 2))
    .attr("y", (d) => y(d.y1) + 0.5).attr("height", (d) => Math.max(0, y(d.y0) - y(d.y1) - 1)).style("fill", (d) => ctx.ink(d.k));
  // share labels inside cells that are big enough
  const inner = g.append("g").selectAll("text").data(cells.filter((d) => x(d.c.x1) - x(d.c.x0) > 34 && y(d.y0) - y(d.y1) > 16)).join("text").attr("class", "v")
    .attr("x", (d) => (x(d.c.x0) + x(d.c.x1)) / 2).attr("y", (d) => (y(d.y0) + y(d.y1)) / 2 + 4).attr("text-anchor", "middle").style("font-size", "11px").style("pointer-events", "none")
    .style("fill", (d) => onInk(ctx, d.k)).text((d) => `${Math.round((d.y1 - d.y0) * 100)}%`);

  // column names: wide columns get theirs centred; narrow ones step down with a leader so none collide
  let lane = 0;
  const lab = g.append("g").selectAll("g").data(cols).join("g");
  lab.each(function (c) {
    const n = d3.select(this), cx = (x(c.x0) + x(c.x1)) / 2, wide = x(c.x1) - x(c.x0) > 80, ly = top + ch + 18 + (wide ? 0 : 34 + 16 * lane++);
    if (!wide) n.append("line").attr("x1", cx).attr("x2", cx).attr("y1", top + ch + 3).attr("y2", ly - 4).style("stroke", "var(--muted)");
    const t = n.append("text").attr("class", "lab").attr("x", wide ? cx : cx - 5).attr("y", ly + 6).attr("text-anchor", wide ? "middle" : "end");
    t.append("tspan").style("font-weight", 600).text(c.r.continent);
    t.append("tspan").attr("class", "v").attr("x", wide ? cx : null).attr("dy", wide ? 16 : 0).attr("dx", wide ? 0 : 5).style("font-size", "10px").style("fill", "var(--muted)").text(`${Math.round((c.t / world) * 100)}%`);
  });

  const info = (d: Cell) => ({ label: `${d.c.r.continent}: ${d.s}`, value: f(d.c.r[d.s]), note: `${Math.round((d.y1 - d.y0) * 100)}% of ${d.c.r.continent}'s total · ${((d.c.r[d.s] / world) * 100).toFixed(1)}% of all, ${year}` });
  bind(ctx, cell, info, (d) => d.k);
  const focus = (f: (d: Cell) => boolean) => cell.style("opacity", (d) => (f(d) ? 1 : 0.25));
  cell.on("pointerenter.f", (_e, d) => focus((q) => q.k === d.k)).on("pointerleave.f", () => cell.style("opacity", 1));
  key.style("cursor", "pointer").on("pointerenter", (_e, s) => focus((q) => q.s === s)).on("pointerleave", () => cell.style("opacity", 1));
  ctx.play(cols.length, (i) => { focus((q) => q.c.i === i); const c = cols[i]; ctx.detail({ label: c.r.continent, value: f(c.t), note: `${Math.round((c.t / world) * 100)}% of all, ${year}` }); }, cols.map((c) => c.r.continent));

  ctx.onEnter(() => {
    // each column fills upwards, one after another, widest first
    cell.attr("y", y(0)).attr("height", 0).transition().duration(dur(ctx, 520)).delay((d) => d.c.i * 220 + d.k * 70).ease(d3.easeCubicOut)
      .attr("y", (d) => y(d.y1) + 0.5).attr("height", (d) => Math.max(0, y(d.y0) - y(d.y1) - 1)).on("start", (d) => { if (d.k === 0) ctx.sound.tick(); });
    inner.style("opacity", 0).transition().delay((d) => dur(ctx, d.c.i * 220 + 600)).duration(dur(ctx, 300)).style("opacity", 1);
  });
};
// phones (docs/mobile.md): the mekko turned on its side on a 340-wide drawing: one row per continent, as thick as its share of
// the total (at least 16), split by source; the name and its share above each row; the key in two rows of three
function phone(ctx: Ctx, year: number, continents: Row[], tot: (r: Row) => number, world: number) {
  const f = num(ctx, "Coal"), W = 340, top = 52, gap = 24, n = continents.length;
  const room = fillH(ctx, W, top + n * gap + 300 + 8, 900) - top - n * gap - 8;
  const th = continents.map((r) => Math.max(16, (tot(r) / world) * room));
  const ys: number[] = []; th.reduce((a, t, i) => { ys[i] = a + gap; return a + gap + t; }, top);
  const H = ys[n - 1] + th[n - 1] + 8, g = ctx.svg(W, H), x = d3.scaleLinear().domain([0, 1]).range([0, W]);
  const key = g.append("g").selectAll("g").data(SRC).join("g").attr("transform", (_s, i) => `translate(${(i % 3) * 114},${14 + Math.floor(i / 3) * 20})`);
  key.append("rect").attr("width", 10).attr("height", 10).attr("rx", 3).attr("y", -9).style("fill", (_s, i) => ctx.ink(i));
  key.append("text").attr("class", "lab").attr("x", 15).text((s) => s);
  type Cell = { r: Row; i: number; s: (typeof SRC)[number]; k: number; x0: number; x1: number };
  const cells: Cell[] = continents.flatMap((r, i) => { let b = 0; const t = tot(r) || 1; return SRC.map((s, k) => ({ r, i, s, k, x0: b, x1: (b += r[s] / t) })); });
  const lab = g.append("g").selectAll("text").data(continents).join("text").attr("class", "lab").attr("x", 0).attr("y", (_r, i) => ys[i] - 6);
  lab.append("tspan").style("font-weight", 600).text((r) => r.continent);
  lab.append("tspan").attr("class", "v").style("fill", "var(--muted)").text((r) => `  ${Math.round((tot(r) / world) * 100)}% of all`);
  const cell = g.append("g").selectAll("rect").data(cells).join("rect").attr("x", (d) => x(d.x0) + 0.5).attr("width", (d) => Math.max(0.5, x(d.x1) - x(d.x0) - 1))
    .attr("y", (d) => ys[d.i]).attr("height", (d) => th[d.i]).style("fill", (d) => ctx.ink(d.k));
  const inner = g.append("g").selectAll("text").data(cells.filter((d) => x(d.x1) - x(d.x0) > 34 && th[d.i] > 18)).join("text").attr("class", "v")
    .attr("x", (d) => (x(d.x0) + x(d.x1)) / 2).attr("y", (d) => ys[d.i] + th[d.i] / 2 + 4).attr("text-anchor", "middle").style("font-size", "11px").style("pointer-events", "none")
    .style("fill", (d) => onInk(ctx, d.k)).text((d) => `${Math.round((d.x1 - d.x0) * 100)}%`);
  const info = (d: Cell) => ({ label: `${d.r.continent}: ${d.s}`, value: f(d.r[d.s]), note: `${Math.round((d.x1 - d.x0) * 100)}% of ${d.r.continent}'s total · ${((d.r[d.s] / world) * 100).toFixed(1)}% of all, ${year}` });
  bind(ctx, cell, info, (d) => d.k);
  const focus = (p: (d: Cell) => boolean) => cell.style("opacity", (d) => (p(d) ? 1 : 0.25));
  cell.on("pointerenter.f", (_e, d) => focus((q) => q.k === d.k)).on("pointerleave.f", () => cell.style("opacity", 1));
  ctx.play(n, (i) => { focus((q) => q.i === i); const r = continents[i]; ctx.detail({ label: r.continent, value: f(tot(r)), note: `${Math.round((tot(r) / world) * 100)}% of all, ${year}` }); }, continents.map((r) => r.continent));
  ctx.onEnter(() => {
    cell.attr("width", 0).attr("x", 0).transition().duration(dur(ctx, 520)).delay((d) => d.i * 160 + d.k * 60).ease(d3.easeCubicOut)
      .attr("x", (d) => x(d.x0) + 0.5).attr("width", (d) => Math.max(0.5, x(d.x1) - x(d.x0) - 1)).on("start", (d) => { if (d.k === 0) ctx.sound.tick(); });
    inner.style("opacity", 0).transition().delay((d) => dur(ctx, d.i * 160 + 600)).duration(dur(ctx, 300)).style("opacity", 1);
  });
}
export default render;
