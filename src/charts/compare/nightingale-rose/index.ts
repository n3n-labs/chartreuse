import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, legend } from "../../../lib/kit";

type Row = { month: string; army: number; disease: number; wounds: number; other: number; diseaseRate: number; woundsRate: number; otherRate: number };
const CAUSES = [
  { key: "diseaseRate", name: "Preventable disease", ink: 0 },
  { key: "woundsRate", name: "Wounds", ink: 1 },
  { key: "otherRate", name: "Other causes", ink: 3 },
] as const;

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[];
  const years = [d.slice(0, 12), d.slice(12, 24)];
  const W = 600, H = 420, g = ctx.svg(W, H);
  const centres = [[168, 206], [470, 206]];
  const peak = d3.max(d, (r) => Math.max(r.diseaseRate, r.woundsRate, r.otherRate))!;
  // Nightingale drew area, not radius, in proportion to deaths: radius ∝ √rate
  const rad = d3.scaleSqrt().domain([0, peak]).range([0, 158]);
  const step = (Math.PI * 2) / 12;
  const arc = d3.arc<{ i: number; v: number }>().innerRadius(0).outerRadius((w) => rad(w.v)).startAngle((w) => w.i * step).endAngle((w) => (w.i + 1) * step).padAngle(0.006);
  legend(ctx, g, CAUSES.map((c) => c.name), 20, H - 10, 190).select("rect").style("fill", (_n, i) => ctx.ink(CAUSES[i].ink));
  const rose = g.selectAll("g.rose").data(years).join("g").attr("class", "rose").attr("transform", (_y, k) => `translate(${centres[k][0]},${centres[k][1]})`);
  rose.append("text").attr("class", "lab").attr("y", (_y, k) => (k ? 112 : 186)).attr("text-anchor", "middle").style("font-size", "12px").style("font-weight", 700).style("fill", "var(--fg)")
    .text((ys) => `${ys[0].month} – ${ys[11].month}`);
  const wedge = rose.selectAll("g.w").data((ys, k) => ys.map((r, i) => ({ r, i, k }))).join("g").attr("class", "w");
  // three overlaid layers per month, the biggest at the back so each stays visible
  const layer = wedge.selectAll("path").data((w) => CAUSES.map((c) => ({ i: w.i, k: w.k, v: w.r[c.key], c })).sort((a, b) => b.v - a.v)).join("path")
    .attr("d", arc as any).style("fill", (q) => ctx.ink(q.c.ink)).style("fill-opacity", (q) => (q.c.key === "diseaseRate" ? 0.78 : 0.92)).style("stroke", "var(--surface)").attr("stroke-width", 0.8);
  // month labels just outside each wedge
  wedge.append("text").attr("class", "v").attr("text-anchor", "middle").attr("dy", "0.35em").style("font-size", "9px").style("fill", "var(--muted)")
    .attr("transform", (w) => { const a = (w.i + 0.5) * step, rr = Math.max(rad(Math.max(w.r.diseaseRate, w.r.woundsRate, w.r.otherRate)), 34) + 11; return `translate(${Math.sin(a) * rr},${-Math.cos(a) * rr})`; })
    .text((w) => w.r.month.slice(0, 3));
  // the turning point: the Sanitary Commission arrived in March 1855
  g.append("text").attr("class", "lab").attr("x", centres[1][0]).attr("y", 62).attr("text-anchor", "middle").style("font-size", "11px").style("fill", "var(--fg)").text("after the Sanitary Commission's");
  g.append("text").attr("class", "lab").attr("x", centres[1][0]).attr("y", 76).attr("text-anchor", "middle").style("font-size", "11px").style("fill", "var(--fg)").text("clean-up began in March 1855 ↓");
  const info = (w: { r: Row; i: number; k: number }) => ({ label: w.r.month, value: `${Math.round(w.r.diseaseRate)} per 1,000 a year died of disease`, note: `wounds ${Math.round(w.r.woundsRate)} · other ${Math.round(w.r.otherRate)} · ${w.r.disease + w.r.wounds + w.r.other} deaths in an army of ${d3.format(",")(w.r.army)}` });
  const flat = wedge.data();
  bind(ctx, wedge, info, (w) => w.i);
  wedge.on("pointerenter.f", function () { wedge.style("opacity", 0.3); d3.select(this).style("opacity", 1); }).on("pointerleave.f", () => wedge.style("opacity", 1));
  ctx.play(flat.length, (i) => { wedge.style("opacity", (_w, j) => (j === i ? 1 : 0.25)); ctx.detail(info(flat[i])); }, flat.map((w) => w.r.month));
  const tot = d3.sum(d, (r) => r.disease), all = d3.sum(d, (r) => r.disease + r.wounds + r.other);
  ctx.detail({ label: "April 1854 – March 1856", value: `${Math.round((tot / all) * 100)}% of deaths were from disease`, note: `${d3.format(",")(tot)} of ${d3.format(",")(all)}` });
  ctx.onEnter(() => {
    // wedges open clockwise, month by month, like a clock hand sweeping
    layer.attr("d", (q) => arc({ i: q.i, v: 0 })!).transition().duration(dur(ctx, 600)).delay((q) => (q.k * 12 + q.i) * 80).ease(d3.easeCubicOut).attrTween("d", (q) => { const f = d3.interpolateNumber(0, q.v); return (t) => arc({ i: q.i, v: f(t) })!; });
    ctx.sound.whoosh();
  });
};
export default render;
