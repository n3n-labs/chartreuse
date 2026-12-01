import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, dur } from "../../../lib/kit";

type Row = { country: string; continent: string; years: number };
type Data = { year: number; rows: Row[] };

const CONT = ["Asia", "Europe", "Africa", "North America", "South America", "Oceania"];
const rng = (s: number) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)), ((s ^= s >>> 16) >>> 0) / 4294967296);
const kde = (vals: number[], grid: number[], bw: number) => grid.map((t) => [t, d3.mean(vals, (v) => Math.exp(-0.5 * ((t - v) / bw) ** 2))! / (bw * Math.sqrt(2 * Math.PI))] as [number, number]);

const render: ChartRender = (ctx) => {
  const { year, rows } = ctx.data as Data;
  const grid = d3.range(48, 90.25, 0.5);
  const G0 = CONT.map((c, ci) => {
    const v = rows.filter((r) => r.continent === c).sort((a, b) => a.years - b.years), s = v.map((r) => r.years);
    return { c, ci, v, med: d3.median(s)!, q1: d3.quantile(s, 0.25)!, q3: d3.quantile(s, 0.75)!, dens: kde(s, grid, 1.8) };
  }).sort((a, b) => b.med - a.med);
  const W = 600, L = 112, R = 18, T = 20, band = 76, H = T + G0.length * band + 26, g = ctx.svg(W, H), rnd = rng(5);
  const x = d3.scaleLinear().domain([50, 88]).range([L, W - R]);
  const h = d3.scaleLinear().domain([0, d3.max(G0, (d) => d3.max(d.dens, (p) => p[1]))!]).range([0, 34]);
  axisX(g, x, H - 18, 8, (v) => `${v}`);
  g.append("text").attr("class", "lab").attr("x", W - R).attr("y", 10).attr("text-anchor", "end").style("font-size", "10px").text(`life expectancy at birth, years, ${year} →`);
  const G = g.selectAll("g.c").data(G0).join("g").attr("class", "c").attr("transform", (_d, i) => `translate(0,${T + i * band + 40})`);
  G.append("text").attr("class", "lab").attr("y", -4).style("font-weight", 600).text((d) => d.c);
  G.append("text").attr("class", "v").attr("y", 10).style("font-size", "10px").style("fill", "var(--muted)").text((d) => `median ${d.med.toFixed(1)}`);
  // the cloud: half a violin above the line
  const cloudD = (k: number) => (d: (typeof G0)[number]) => d3.area<[number, number]>().curve(d3.curveBasis).x((p) => x(p[0])).y0(0).y1((p) => -h(p[1]) * k)(d.dens.filter((p) => p[0] >= 50 && p[0] <= 88))!;
  const cloud = G.append("path").attr("d", cloudD(1)).style("fill", (d) => ctx.ink(d.ci)).style("fill-opacity", 0.55).style("stroke", (d) => ctx.ink(d.ci)).attr("stroke-width", 1.2);
  // the umbrella: a thin box with the median
  G.append("rect").attr("x", (d) => x(d.q1)).attr("width", (d) => x(d.q3) - x(d.q1)).attr("y", 2).attr("height", 6).attr("rx", 3).style("fill", "var(--fg)").style("opacity", 0.8);
  G.append("circle").attr("cx", (d) => x(d.med)).attr("cy", 5).attr("r", 4).style("fill", "var(--surface)").style("stroke", "var(--fg)").attr("stroke-width", 1.5);
  // the rain: one drop per country, jittered below
  const drops = G.selectAll("circle.r").data((d) => d.v.map((r) => ({ r, d, j: 14 + rnd() * 16 }))).join("circle").attr("class", "r")
    .attr("cx", (p) => x(p.r.years)).attr("cy", (p) => p.j).attr("r", 2.6).style("fill", (p) => ctx.ink(p.d.ci)).style("fill-opacity", 0.85);
  bind(ctx, drops, (p) => ({ label: p.r.country, value: `${p.r.years} years`, note: `${p.d.c}, ${year}` }), (p) => p.d.ci);
  const info = (d: (typeof G0)[number]) => ({ label: d.c, value: `median ${d.med.toFixed(1)} years`, note: `${d.v.length} countries, ${d.v[0].country} ${d.v[0].years} to ${d.v[d.v.length - 1].country} ${d.v[d.v.length - 1].years}` });
  bind(ctx, cloud, info, (d) => d.ci);
  ctx.play(G0.length, (i) => { G.style("opacity", (_d, j) => (j === i ? 1 : 0.22)); ctx.detail(info(G0[i])); }, G0.map((d) => d.c));
  let tm: ReturnType<typeof setTimeout> | undefined;
  ctx.onEnter(() => {
    cloud.attr("d", cloudD(0)).transition().duration(dur(ctx, 700)).delay((_d, i) => i * 100).ease(d3.easeCubicOut).attr("d", cloudD(1));
    drops.attr("cy", -6).style("opacity", 0).transition().duration(dur(ctx, 600)).delay(() => 500 + rnd() * 900).ease(d3.easeQuadIn).attr("cy", (p) => p.j).style("opacity", 1);
    tm = setTimeout(() => ctx.sound.whoosh(), dur(ctx, 500));
  });
  return () => clearTimeout(tm);
};
export default render;
