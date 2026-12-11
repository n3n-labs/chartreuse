import * as d3 from "d3";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, axisX, dur, num, domainFor, hint, fillH, fillRow } from "../../../lib/kit";

type Row = { country: string; continent: string; share: number };
type Data = { year: number; rows: Row[] };

// groups come from the data: the hinted order first (the example's colours), new ones after in data order;
// past `max` the smallest fold into "Other"
const groupsOf = <R,>(rows: R[], key: (r: R) => string, known: string[] = [], max = 12) => {
  const by = d3.group(rows, key), names = [...known.filter((k) => by.has(k)), ...[...by.keys()].filter((k) => !known.includes(k))];
  const keep = new Set([...names].sort((a, b) => by.get(b)!.length - by.get(a)!.length).slice(0, names.length > max ? max - 1 : max));
  const out = names.filter((c) => keep.has(c)).map((c, ci) => ({ c, ci, v: by.get(c)! }));
  return names.length > max ? [...out, { c: "Other", ci: max, v: names.filter((c) => !keep.has(c)).flatMap((c) => by.get(c)!) }] : out;
};
const inkOf = (ctx: Ctx, i: number) => (i < 6 ? ctx.ink(i) : ctx.rest); // six inks, then the resting colour
const fit = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s); // long names cut to the label column

const render: ChartRender = (ctx) => {
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide drawing
  const rows = (ctx.data as Data).rows.filter((r) => r.continent != null && Number.isFinite(r.share));
  const noun = hint<string>(ctx, "noun") ?? "values";
  // five numbers per group; whiskers reach the furthest point within 1.5 box-lengths, the rest are outliers
  const groups = groupsOf(rows, (r) => String(r.continent), hint<string[]>(ctx, "groups")).map(({ c, ci, v: v0 }) => {
    const v = [...v0].sort((a, b) => a.share - b.share), s = v.map((r) => r.share);
    const q1 = d3.quantile(s, 0.25)!, q2 = d3.quantile(s, 0.5)!, q3 = d3.quantile(s, 0.75)!, k = 1.5 * (q3 - q1);
    const inn = v.filter((r) => r.share >= q1 - k && r.share <= q3 + k);
    return { c, ci, n: v.length, q1, q2, q3, lo: inn[0].share, hi: inn[inn.length - 1].share, out: v.filter((r) => !inn.includes(r)) };
  }).sort((a, b) => b.q2 - a.q2);
  const W = narrow ? 340 : 600, row = fillRow(ctx, narrow ? 340 : 600, groups.length, 60, 50), T = 30, L = 120, R = 22, H = T + groups.length * row + 30, g = ctx.svg(W, H);
  const f = num(ctx, "share"), dom = domainFor(ctx, rows.map((r) => r.share), "share", { whole: true });
  const x = d3.scaleLinear().domain(dom).range([L, W - R]);
  const ticks = f.format === "percent" && dom[0] === 0 && dom[1] === 100 ? [0, 25, 50, 75, 100] : x.ticks(5);
  axisX(g, x, H - 22, 5, (v) => f.short(v));
  g.append("g").selectAll("line").data(ticks).join("line").attr("x1", (v) => x(v)).attr("x2", (v) => x(v)).attr("y1", T - 10).attr("y2", H - 32).style("stroke", "var(--grid)");
  // a reference line from the example (half the people online), only while the field is still a percentage
  const ref = hint<number>(ctx, "refLine"), refLab = hint<string>(ctx, "refLabel");
  if (ref != null && f.format === "percent" && ref >= dom[0] && ref <= dom[1] && refLab) g.append("text").attr("class", "lab").attr("x", x(ref)).attr("y", 12).attr("text-anchor", "middle").style("font-size", "11px").text(refLab);
  const G = g.selectAll("g.b").data(groups).join("g").attr("class", "b").attr("transform", (_d, i) => `translate(0,${T + i * row + row / 2})`);
  G.append("text").attr("class", "lab").attr("x", 0).attr("y", 4).style("font-weight", 600).text((d) => fit(d.c, 20));
  G.append("text").attr("class", "v").attr("x", 0).attr("y", 18).style("font-size", "10px").style("fill", "var(--muted)").text((d) => `${d.n} ${noun}`);
  const whisk = G.append("line").attr("x1", (d) => x(d.lo)).attr("x2", (d) => x(d.hi)).style("stroke", (d) => inkOf(ctx, d.ci)).attr("stroke-width", 1.5);
  G.selectAll("line.cap").data((d) => [d.lo, d.hi].map((v) => ({ v, d }))).join("line").attr("class", "cap").attr("x1", (e) => x(e.v)).attr("x2", (e) => x(e.v)).attr("y1", -6).attr("y2", 6).style("stroke", (e) => inkOf(ctx, e.d.ci)).attr("stroke-width", 1.5);
  const box = G.append("rect").attr("x", (d) => x(d.q1)).attr("width", (d) => x(d.q3) - x(d.q1)).attr("y", -13).attr("height", 26).attr("rx", 5)
    .style("fill", (d) => inkOf(ctx, d.ci)).style("fill-opacity", 0.22).style("stroke", (d) => inkOf(ctx, d.ci)).attr("stroke-width", 1.5);
  const medl = G.append("line").attr("x1", (d) => x(d.q2)).attr("x2", (d) => x(d.q2)).attr("y1", -13).attr("y2", 13).style("stroke", (d) => inkOf(ctx, d.ci)).attr("stroke-width", 3.5).attr("stroke-linecap", "round");
  G.append("text").attr("class", "v").attr("x", (d) => x(d.q2)).attr("y", -17).attr("text-anchor", "middle").style("font-size", "10px").text((d) => f.short(d.q2));
  const out = G.selectAll("circle").data((d) => d.out.map((r) => ({ r, d }))).join("circle").attr("cx", (e) => x(e.r.share)).attr("r", 3.5)
    .style("fill", "var(--surface)").style("stroke", (e) => inkOf(ctx, e.d.ci)).attr("stroke-width", 1.5);
  bind(ctx, out, (e) => ({ label: e.r.country, value: f(e.r.share), note: `an outlier in ${e.d.c}` }), (e) => e.d.ci);
  const info = (d: (typeof groups)[number]) => ({ label: d.c, value: `median ${f(d.q2)}`, note: `middle half ${f.short(d.q1)}–${f.short(d.q3)}, whiskers ${f.short(d.lo)}–${f.short(d.hi)}` });
  bind(ctx, box, info, (d) => d.ci);
  ctx.onEnter(() => {
    const t = (i: number) => d3.transition().duration(dur(ctx, 800)).delay(i * 110).ease(d3.easeCubicOut);
    box.attr("x", (d) => x(d.q2)).attr("width", 0).each(function (d, i) { d3.select(this).transition(t(i) as any).attr("x", x(d.q1)).attr("width", x(d.q3) - x(d.q1)); });
    whisk.attr("x1", (d) => x(d.q2)).attr("x2", (d) => x(d.q2)).each(function (d, i) { d3.select(this).transition(t(i) as any).attr("x1", x(d.lo)).attr("x2", x(d.hi)); });
    medl.style("opacity", 0).transition().delay((_d, i) => i * 110).duration(dur(ctx, 300)).style("opacity", 1);
    out.style("opacity", 0).transition().delay(dur(ctx, 1200)).duration(dur(ctx, 400)).style("opacity", 1);
  });
};
export default render;
