import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, legend, dur } from "../../../lib/kit";

type Row = { name: string; year: number; age: number };

const ERAS = [{ t: "1901–1949", lo: 1901, hi: 1949 }, { t: "1950–1999", lo: 1950, hi: 1999 }, { t: "2000 onwards", lo: 2000, hi: 9999 }];
const era = (y: number) => ERAS.findIndex((e) => y >= e.lo && y <= e.hi);

const render: ChartRender = (ctx) => {
  const rows = (ctx.data as Row[]).slice().sort((a, b) => a.year - b.year);
  const bw = 2, r = 4.6, W = 600, L = 16, R = 16, T = 40;
  const x = d3.scaleLinear().domain([24, 98]).range([L, W - R]);
  // Wilkinson dot plot: one dot per laureate, stacked in 2-year bins, oldest prizes at the bottom of each stack
  const bins = d3.groups(rows, (d) => Math.floor(d.age / bw) * bw);
  const tall = d3.max(bins, (b) => b[1].length)!;
  const H = T + tall * (2 * r + 0.6) + 40, base = H - 34, g = ctx.svg(W, H);
  const dots = bins.flatMap(([b, v]) => v.map((d, k) => ({ ...d, e: era(d.year), cx: x(b + bw / 2), cy: base - r - k * (2 * r + 0.6) })));
  axisX(g, x, base + 12, 8, (v) => `${v}`);
  g.append("text").attr("class", "lab").attr("x", W - R).attr("y", 14).attr("text-anchor", "end").style("font-size", "10px").text("age in the award year →");
  legend(ctx, g.append("g"), ERAS.map((e) => e.t), L, 14, 120);
  const meds = ERAS.map((e, i) => ({ i, t: e.t, m: d3.median(rows.filter((d) => era(d.year) === i), (d) => d.age)! }));
  const mk = g.append("g").selectAll("g").data(meds).join("g").attr("transform", (d) => `translate(${x(d.m)},0)`);
  mk.append("line").attr("y1", T - 6).attr("y2", base).style("stroke", (d) => ctx.ink(d.i)).attr("stroke-dasharray", "3 3").attr("stroke-width", 1.5);
  mk.append("text").attr("class", "v").attr("y", T - 10).attr("text-anchor", "middle").style("font-size", "11px").style("fill", (d) => ctx.ink(d.i)).style("font-weight", 700).text((d) => `${d.m}`);
  const dot = g.append("g").selectAll("circle").data(dots).join("circle").attr("cx", (d) => d.cx).attr("cy", (d) => d.cy).attr("r", r)
    .style("fill", (d) => ctx.ink(d.e)).style("stroke", "var(--surface)").attr("stroke-width", 0.6);
  bind(ctx, dot, (d) => ({ label: d.name, value: `${d.age} years old`, note: `Physics, ${d.year}` }), (d) => d.e * 3);
  ctx.play(ERAS.length, (i) => {
    dot.style("opacity", (d) => (d.e === i ? 1 : 0.12)); mk.style("opacity", (d) => (d.i === i ? 1 : 0.2));
    const v = rows.filter((d) => era(d.year) === i);
    ctx.detail({ label: `Physics laureates, ${ERAS[i].t}`, value: `median age ${meds[i].m}`, note: `${v.length} laureates; youngest ${d3.least(v, (d) => d.age)!.name} (${d3.min(v, (d) => d.age)})` });
  }, ERAS.map((e) => e.t));
  ctx.onEnter(() => {
    dot.attr("cy", (d) => d.cy - 160).style("opacity", 0).transition().duration(dur(ctx, 500)).delay((_d, i) => i * 9).ease(d3.easeBounceOut).attr("cy", (d) => d.cy).style("opacity", 1);
    mk.style("opacity", 0).transition().delay(dur(ctx, 2600)).duration(dur(ctx, 400)).style("opacity", 1).on("start", (_d, i) => (i === 0 ? ctx.sound.chime() : undefined));
  });
};
export default render;
