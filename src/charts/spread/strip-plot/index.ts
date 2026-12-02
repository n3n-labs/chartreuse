import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, dur, num, domainFor, fillH, fillRow } from "../../../lib/kit";

type Row = { country: string; continent: string; share: number };
type Data = { year: number; rows: Row[] };

const CONT = ["Asia", "Europe", "Africa", "North America", "South America", "Oceania"];
// seeded jitter, so the dots sit in the same place on every visit
const rng = (s: number) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)), ((s ^= s >>> 16) >>> 0) / 4294967296);

const render: ChartRender = (ctx) => {
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide drawing
  const { year, rows } = ctx.data as Data;
  const groups = CONT.map((c, ci) => { const v = rows.filter((r) => r.continent === c); return { c, ci, v, med: d3.median(v, (r) => r.share)! }; }).sort((a, b) => b.med - a.med);
  const W = narrow ? 340 : 600, row = fillRow(ctx, narrow ? 340 : 600, groups.length, 60, 52), T = 34, L = 118, R = 20, H = T + groups.length * row + 26, g = ctx.svg(W, H), rnd = rng(11);
  const f = num(ctx, "share"), dom = domainFor(ctx, rows.map((r) => r.share), "share", { whole: true });
  const x = d3.scaleLinear().domain(dom).range([L, W - R]);
  const ticks = f.format === "percent" && dom[0] === 0 && dom[1] === 100 ? [0, 25, 50, 75, 100] : x.ticks(5);
  axisX(g, x, H - 18, 5, (v) => f.short(v));
  g.append("g").selectAll("line").data(ticks).join("line").attr("x1", (v) => x(v)).attr("x2", (v) => x(v)).attr("y1", T - 8).attr("y2", H - 28).style("stroke", "var(--grid)");
  g.append("text").attr("class", "lab").attr("x", L).attr("y", 14).style("font-size", "11px").text(`each dot a country · bar = median · ${year}`);
  const G = g.selectAll("g.s").data(groups).join("g").attr("class", "s").attr("transform", (_d, i) => `translate(0,${T + i * row + row / 2})`);
  G.append("text").attr("class", "lab").attr("y", 4).style("font-weight", 600).text((d) => d.c);
  G.append("text").attr("class", "v").attr("y", 18).style("font-size", "10px").style("fill", "var(--muted)").text((d) => `median ${f.short(d.med)}`);
  const pts = groups.flatMap((d) => d.v.map((r) => ({ r, d, j: (rnd() - 0.5) * (row - 18) })));
  const dot = G.selectAll("circle").data((d) => pts.filter((p) => p.d === d)).join("circle").attr("cx", (p) => x(p.r.share)).attr("cy", (p) => p.j).attr("r", 4)
    .style("fill", (p) => ctx.ink(p.d.ci)).style("fill-opacity", 0.75).style("stroke", "var(--surface)").attr("stroke-width", 0.7);
  const med = G.append("line").attr("x1", (d) => x(d.med)).attr("x2", (d) => x(d.med)).attr("y1", -row / 2 + 6).attr("y2", row / 2 - 6).style("stroke", "var(--fg)").attr("stroke-width", 3).attr("stroke-linecap", "round");
  bind(ctx, dot, (p) => ({ label: p.r.country, value: f(p.r.share), note: `${p.d.c}, ${year}` }), (p) => p.d.ci);
  ctx.play(groups.length, (i) => {
    G.style("opacity", (_d, j) => (j === i ? 1 : 0.25)); const d = groups[i], top = d3.greatest(d.v, (r) => r.share)!;
    ctx.detail({ label: d.c, value: `median ${f(d.med)}`, note: `${d.v.length} countries; highest ${top.country} at ${f(top.share)}` });
  }, groups.map((d) => d.c));
  ctx.onEnter(() => {
    dot.attr("cx", x(Math.max(dom[0], Math.min(dom[1], 0)))).style("opacity", 0).transition().duration(dur(ctx, 900)).delay(() => rnd() * 500).ease(d3.easeCubicOut).attr("cx", (p) => x(p.r.share)).style("opacity", 1);
    med.attr("y1", 0).attr("y2", 0).transition().delay(dur(ctx, 1100)).duration(dur(ctx, 350)).attr("y1", -row / 2 + 6).attr("y2", row / 2 - 6).on("start", (_d, i) => (i === 0 ? ctx.sound.chime() : undefined));
  });
};
export default render;
