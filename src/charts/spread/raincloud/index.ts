import * as d3 from "d3";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, axisX, dur, num, domainFor, fillRow, hint } from "../../../lib/kit";

type Row = { country: string; continent: string; years: number };
type Data = { year: number; rows: Row[] };

// groups come from the data: the hinted order first (the example's colours), new ones after in data order;
// past `max` the smallest fold into "Other"
const groupsOf = <R,>(rows: R[], key: (r: R) => string, known: string[] = [], max = 8) => {
  const by = d3.group(rows, key), names = [...known.filter((k) => by.has(k)), ...[...by.keys()].filter((k) => !known.includes(k))];
  const keep = new Set([...names].sort((a, b) => by.get(b)!.length - by.get(a)!.length).slice(0, names.length > max ? max - 1 : max));
  const out = names.filter((c) => keep.has(c)).map((c, ci) => ({ c, ci, v: by.get(c)! }));
  return names.length > max ? [...out, { c: "Other", ci: max, v: names.filter((c) => !keep.has(c)).flatMap((c) => by.get(c)!) }] : out;
};
const inkOf = (ctx: Ctx, i: number) => (i < 6 ? ctx.ink(i) : ctx.rest); // six inks, then the resting colour
const fit = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s); // long names cut to the label column
const rng = (s: number) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)), ((s ^= s >>> 16) >>> 0) / 4294967296);
const kde = (vals: number[], grid: number[], bw: number) => grid.map((t) => [t, d3.mean(vals, (v) => Math.exp(-0.5 * ((t - v) / bw) ** 2))! / (bw * Math.sqrt(2 * Math.PI))] as [number, number]);

const render: ChartRender = (ctx) => {
  const { year } = ctx.data as Data, rows = (ctx.data as Data).rows.filter((r) => r.continent != null && Number.isFinite(r.years));
  const f = num(ctx, "years"), dom = domainFor(ctx, rows.map((r) => r.years), "years", { zero: false }), span = dom[1] - dom[0];
  // density grid a little past the axis, bandwidth in proportion to the range (1.8 years for the example)
  const grid = d3.range(0, 171).map((i) => dom[0] - span * 0.05 + (span * 1.1 * i) / 170), bw = span * 0.047;
  const G0 = groupsOf(rows, (r) => String(r.continent), hint<string[]>(ctx, "groups")).map(({ c, ci, v: v0 }) => {
    const v = [...v0].sort((a, b) => a.years - b.years), s = v.map((r) => r.years);
    return { c, ci, v, med: d3.median(s)!, q1: d3.quantile(s, 0.25)!, q3: d3.quantile(s, 0.75)!, dens: kde(s, grid, bw) };
  }).sort((a, b) => b.med - a.med);
  const narrow = ctx.width < 520; // phones (docs/mobile.md): 340 wide, each continent's name and median above its cloud, full width
  const W = narrow ? 340 : 600, L = narrow ? 8 : 112, R = narrow ? 10 : 18, T = narrow ? 24 : 20, band = narrow ? fillRow(ctx, 340, G0.length, 50, 92, 130) : 76, H = T + G0.length * band + 26, g = ctx.svg(W, H), rnd = rng(5);
  const x = d3.scaleLinear().domain(dom).range([L, W - R]);
  const h = d3.scaleLinear().domain([0, d3.max(G0, (d) => d3.max(d.dens, (p) => p[1]))!]).range([0, narrow ? 30 : 34]);
  axisX(g, x, H - 18, 8, (v) => f.short(v));
  // the field's own description (from meta) names the axis
  g.append("text").attr("class", "lab").attr("x", W - R).attr("y", 10).attr("text-anchor", "end").style("font-size", "10px").text((f.field as { description?: string } | undefined)?.description ?? String(year));
  const G = g.selectAll("g.c").data(G0).join("g").attr("class", "c").attr("transform", (_d, i) => `translate(0,${T + i * band + (narrow ? 54 : 40)})`);
  G.append("text").attr("class", "lab").attr("y", narrow ? -38 : -4).style("font-weight", 600).text((d) => (narrow ? d.c : fit(d.c, 19)));
  G.append("text").attr("class", "v").attr("x", narrow ? W - R : 0).attr("y", narrow ? -38 : 10).attr("text-anchor", narrow ? "end" : "start").style("font-size", "10px").style("fill", "var(--muted)").text((d) => `median ${f.short(d.med)}`);
  // the cloud: half a violin above the line
  const cloudD = (k: number) => (d: (typeof G0)[number]) => d3.area<[number, number]>().curve(d3.curveBasis).x((p) => x(p[0])).y0(0).y1((p) => -h(p[1]) * k)(d.dens.filter((p) => p[0] >= dom[0] && p[0] <= dom[1]))!;
  const cloud = G.append("path").attr("d", cloudD(1)).style("fill", (d) => inkOf(ctx, d.ci)).style("fill-opacity", 0.55).style("stroke", (d) => inkOf(ctx, d.ci)).attr("stroke-width", 1.2);
  // the umbrella: a thin box with the median
  G.append("rect").attr("x", (d) => x(d.q1)).attr("width", (d) => x(d.q3) - x(d.q1)).attr("y", 2).attr("height", 6).attr("rx", 3).style("fill", "var(--fg)").style("opacity", 0.8);
  G.append("circle").attr("cx", (d) => x(d.med)).attr("cy", 5).attr("r", 4).style("fill", "var(--surface)").style("stroke", "var(--fg)").attr("stroke-width", 1.5);
  // the rain: one drop per country, jittered below
  const drops = G.selectAll("circle.r").data((d) => d.v.map((r) => ({ r, d, j: 14 + rnd() * 16 }))).join("circle").attr("class", "r")
    .attr("cx", (p) => x(p.r.years)).attr("cy", (p) => p.j).attr("r", 2.6).style("fill", (p) => inkOf(ctx, p.d.ci)).style("fill-opacity", 0.85);
  bind(ctx, drops, (p) => ({ label: p.r.country, value: f(p.r.years), note: year != null ? `${p.d.c}, ${year}` : p.d.c }), (p) => p.d.ci);
  const info = (d: (typeof G0)[number]) => ({ label: d.c, value: `median ${f(d.med)}`, note: `${d.v.length} ${hint<string>(ctx, "noun") ?? "values"}, ${d.v[0].country} ${f.short(d.v[0].years)} to ${d.v[d.v.length - 1].country} ${f.short(d.v[d.v.length - 1].years)}` });
  bind(ctx, cloud, info, (d) => d.ci);
  let tm: ReturnType<typeof setTimeout> | undefined;
  ctx.onEnter(() => {
    cloud.attr("d", cloudD(0)).transition().duration(dur(ctx, 700)).delay((_d, i) => i * 100).ease(d3.easeCubicOut).attr("d", cloudD(1));
    drops.attr("cy", -6).style("opacity", 0).transition().duration(dur(ctx, 600)).delay(() => 500 + rnd() * 900).ease(d3.easeQuadIn).attr("cy", (p) => p.j).style("opacity", 1);
    tm = setTimeout(() => ctx.sound.whoosh(), dur(ctx, 500));
  });
  return () => clearTimeout(tm);
};
export default render;
