import * as d3 from "d3";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, dur, num, fillH, clip } from "../../../lib/kit";

type Row = { continent: string } & Record<string, number>;
type Data = { year: number; continents: Row[] };
// the example's parts keep their order (and colours); a buyer's own number keys follow in the data's order (so a last "Other" stays last)
const OLD = ["Coal", "Gas", "Hydro", "Nuclear", "Wind and solar"];
let SRC: string[] = [], OTHER = ""; // this render's parts (set below), and the one that holds the folded tail
const ink = (ctx: Ctx, k: number) => (k < 6 && SRC[k] !== OTHER ? ctx.ink(k) : ctx.rest);

const onInk = (ctx: Ctx, i: number) => { const t = ctx.tokens, fgDark = d3.lab(t.fg).l < d3.lab(t.paper).l; const dark = fgDark ? "var(--fg)" : "var(--paper)", light = fgDark ? "var(--paper)" : "var(--fg)"; return d3.lab((i < 6 && SRC[i] !== OTHER ? t[`ink${i}`] : t.rest) || t.fg).l > 60 ? dark : light; };

const render: ChartRender = (ctx) => {
  const D = ctx.data as Data, year = D.year, f = num(ctx, "Coal"), names: Record<string, string> = (ctx.meta as any).hints?.names ?? {};
  // the parts: every number key of the columns, the example's first; past six the tail folds into one "Other" part (grey)
  SRC = [...new Set(D.continents.flatMap((r) => Object.keys(r).filter((k) => k !== "continent" && typeof r[k] === "number")))].sort((a, b) => (OLD.indexOf(a) + 1 || 99) - (OLD.indexOf(b) + 1 || 99));
  const fold = SRC.length > 6 ? SRC.slice(5) : []; OTHER = fold.length ? " other" : "";
  if (fold.length) SRC = [...SRC.slice(0, 5), OTHER];
  const continents = D.continents.map((r) => { const o: any = { ...r }; if (fold.length) o[OTHER] = d3.sum(fold, (k) => r[k] ?? 0); SRC.forEach((k) => (o[k] = Math.max(0, +o[k] || 0))); return o as Row; });
  const label = (s: string) => (s === OTHER ? "Other" : names[s] ?? s.replace(/([a-z])([A-Z])/g, (_m, a, b) => `${a} ${b.toLowerCase()}`).replace(/[_-]+/g, " ").replace(/^\w/, (c) => c.toUpperCase()));
  const tot = (r: Row) => d3.sum(SRC, (s) => r[s]), world = d3.sum(continents, tot) || 1;
  if (ctx.width < 520) return phone(ctx, year, continents, tot, world, label);
  const W = 600, L = 34, R = W - 6, top = 46, ch = 300, x = d3.scaleLinear().domain([0, world]).range([L, R]);
  // narrow columns' names step down one lane each, so the drawing grows to fit them all
  const lanes = continents.filter((r) => x(tot(r)) - x(0) <= 80).length, H = top + ch + Math.max(96, 64 + 16 * (lanes - 1)), g = ctx.svg(W, H), y = d3.scaleLinear().domain([0, 1]).range([top + ch, top]);
  let a = 0;
  const cols = continents.map((r, i) => { const t = tot(r), c = { r, i, t, x0: a, x1: (a += t) }; return c; });
  type Cell = { c: (typeof cols)[number]; s: string; k: number; y0: number; y1: number };
  const cells: Cell[] = cols.flatMap((c) => { let b = 0; return SRC.map((s, k) => { const v = c.r[s] / (c.t || 1), o = { c, s, k, y0: b, y1: (b += v) }; return o; }); });

  // key
  const kgap = Math.min(94, (R - L) / SRC.length), key = g.append("g").selectAll("g").data(SRC).join("g").attr("transform", (_s, i) => `translate(${L + i * kgap},14)`);
  key.append("rect").attr("width", 10).attr("height", 10).attr("rx", 3).attr("y", -9).style("fill", (_s, i) => ink(ctx, i));
  key.append("text").attr("class", "lab").attr("x", 15).text((s) => clip(label(s), Math.floor((kgap - 15) / 5.6)));
  // share axis
  g.append("g").selectAll("text").data([0, 0.5, 1]).join("text").attr("class", "v").attr("x", L - 6).attr("y", (t) => y(t) + 4).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text((t) => `${t * 100}%`);

  const cell = g.append("g").selectAll("rect").data(cells).join("rect").attr("x", (d) => x(d.c.x0) + 1).attr("width", (d) => Math.max(0.5, x(d.c.x1) - x(d.c.x0) - 2))
    .attr("y", (d) => y(d.y1) + 0.5).attr("height", (d) => Math.max(0, y(d.y0) - y(d.y1) - 1)).style("fill", (d) => ink(ctx, d.k));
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

  const info = (d: Cell) => ({ label: `${d.c.r.continent}: ${label(d.s)}`, value: f(d.c.r[d.s]), note: `${Math.round((d.y1 - d.y0) * 100)}% of ${d.c.r.continent}'s total · ${((d.c.r[d.s] / world) * 100).toFixed(1)}% of all, ${year}` });
  bind(ctx, cell, info, (d) => d.k);
  const focus = (f: (d: Cell) => boolean) => cell.style("opacity", (d) => (f(d) ? 1 : 0.25));
  cell.on("pointerenter.f", (_e, d) => focus((q) => q.k === d.k)).on("pointerleave.f", () => cell.style("opacity", 1));
  key.style("cursor", "pointer").on("pointerenter", (_e, s) => focus((q) => q.s === s)).on("pointerleave", () => cell.style("opacity", 1));

  ctx.onEnter(() => {
    // each column fills upwards, one after another, widest first
    cell.attr("y", y(0)).attr("height", 0).transition().duration(dur(ctx, 520)).delay((d) => d.c.i * 220 + d.k * 70).ease(d3.easeCubicOut)
      .attr("y", (d) => y(d.y1) + 0.5).attr("height", (d) => Math.max(0, y(d.y0) - y(d.y1) - 1)).on("start", (d) => { if (d.k === 0) ctx.sound.tick(); });
    inner.style("opacity", 0).transition().delay((d) => dur(ctx, d.c.i * 220 + 600)).duration(dur(ctx, 300)).style("opacity", 1);
  });
};
// phones (docs/mobile.md): the mekko turned on its side on a 340-wide drawing: one row per continent, as thick as its share of
// the total (at least 16), split by source; the name and its share above each row; the key in two rows of three
function phone(ctx: Ctx, year: number, continents: Row[], tot: (r: Row) => number, world: number, label: (s: string) => string) {
  const f = num(ctx, "Coal"), W = 340, top = 52, gap = 24, n = continents.length;
  const room = fillH(ctx, W, top + n * gap + 300 + 8, 900) - top - n * gap - 8;
  const th = continents.map((r) => Math.max(16, (tot(r) / world) * room));
  const ys: number[] = []; th.reduce((a, t, i) => { ys[i] = a + gap; return a + gap + t; }, top);
  const H = ys[n - 1] + th[n - 1] + 8, g = ctx.svg(W, H), x = d3.scaleLinear().domain([0, 1]).range([0, W]);
  const key = g.append("g").selectAll("g").data(SRC).join("g").attr("transform", (_s, i) => `translate(${(i % 3) * 114},${14 + Math.floor(i / 3) * 20})`);
  key.append("rect").attr("width", 10).attr("height", 10).attr("rx", 3).attr("y", -9).style("fill", (_s, i) => ink(ctx, i));
  key.append("text").attr("class", "lab").attr("x", 15).text((s) => clip(label(s), 17));
  type Cell = { r: Row; i: number; s: string; k: number; x0: number; x1: number };
  const cells: Cell[] = continents.flatMap((r, i) => { let b = 0; const t = tot(r) || 1; return SRC.map((s, k) => ({ r, i, s, k, x0: b, x1: (b += r[s] / t) })); });
  const lab = g.append("g").selectAll("text").data(continents).join("text").attr("class", "lab").attr("x", 0).attr("y", (_r, i) => ys[i] - 6);
  lab.append("tspan").style("font-weight", 600).text((r) => r.continent);
  lab.append("tspan").attr("class", "v").style("fill", "var(--muted)").text((r) => `  ${Math.round((tot(r) / world) * 100)}% of all`);
  const cell = g.append("g").selectAll("rect").data(cells).join("rect").attr("x", (d) => x(d.x0) + 0.5).attr("width", (d) => Math.max(0.5, x(d.x1) - x(d.x0) - 1))
    .attr("y", (d) => ys[d.i]).attr("height", (d) => th[d.i]).style("fill", (d) => ink(ctx, d.k));
  const inner = g.append("g").selectAll("text").data(cells.filter((d) => x(d.x1) - x(d.x0) > 34 && th[d.i] > 18)).join("text").attr("class", "v")
    .attr("x", (d) => (x(d.x0) + x(d.x1)) / 2).attr("y", (d) => ys[d.i] + th[d.i] / 2 + 4).attr("text-anchor", "middle").style("font-size", "11px").style("pointer-events", "none")
    .style("fill", (d) => onInk(ctx, d.k)).text((d) => `${Math.round((d.x1 - d.x0) * 100)}%`);
  const info = (d: Cell) => ({ label: `${d.r.continent}: ${label(d.s)}`, value: f(d.r[d.s]), note: `${Math.round((d.x1 - d.x0) * 100)}% of ${d.r.continent}'s total · ${((d.r[d.s] / world) * 100).toFixed(1)}% of all, ${year}` });
  bind(ctx, cell, info, (d) => d.k);
  const focus = (p: (d: Cell) => boolean) => cell.style("opacity", (d) => (p(d) ? 1 : 0.25));
  cell.on("pointerenter.f", (_e, d) => focus((q) => q.k === d.k)).on("pointerleave.f", () => cell.style("opacity", 1));
  ctx.onEnter(() => {
    cell.attr("width", 0).attr("x", 0).transition().duration(dur(ctx, 520)).delay((d) => d.i * 160 + d.k * 60).ease(d3.easeCubicOut)
      .attr("x", (d) => x(d.x0) + 0.5).attr("width", (d) => Math.max(0.5, x(d.x1) - x(d.x0) - 1)).on("start", (d) => { if (d.k === 0) ctx.sound.tick(); });
    inner.style("opacity", 0).transition().delay((d) => dur(ctx, d.i * 160 + 600)).duration(dur(ctx, 300)).style("opacity", 1);
  });
}
export default render;
