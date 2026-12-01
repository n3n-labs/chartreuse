import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Row = { year: number; india: number; china: number };
const SIDES = [{ key: "india", name: "India" }, { key: "china", name: "China" }] as const;

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[];
  const W = 600, H = 380, cy = 190, cx = [160, 440], g = ctx.svg(W, H);
  const max = d3.max(d, (r) => Math.max(r.india, r.china))!;
  const r = d3.scaleSqrt().domain([0, max]).range([0, 118]); // area ∝ people
  const cross = d.find((q, i) => i > 0 && q.india > q.china && d[i - 1].india <= d[i - 1].china);
  let cur = d.length - 1;
  const yearT = g.append("text").attr("class", "big").attr("x", W / 2).attr("y", 44).attr("text-anchor", "middle").style("font-size", "34px");
  g.append("text").attr("class", "lab").attr("x", W / 2).attr("y", 64).attr("text-anchor", "middle").style("font-size", "11px").style("fill", "var(--muted)").text("circle area = people");
  // a quiet "vs" between the two
  g.append("text").attr("class", "lab").attr("x", W / 2).attr("y", cy + 6).attr("text-anchor", "middle").style("font-size", "16px").style("font-style", "italic").style("fill", "var(--muted)").text("vs");
  const side = g.selectAll("g.s").data(SIDES).join("g").attr("class", "s").attr("transform", (_s, i) => `translate(${cx[i]},${cy})`);
  // a faint ring at the largest size either ever reached, for scale
  side.append("circle").attr("r", (s) => r(d3.max(d, (q) => q[s.key])!)).style("fill", "none").style("stroke", "var(--grid)").attr("stroke-dasharray", "3 4");
  const disc = side.append("circle").style("fill", (_s, i) => ctx.ink(i)).style("stroke", "var(--surface)").attr("stroke-width", 2);
  side.append("text").attr("class", "lab").attr("y", -140).attr("text-anchor", "middle").style("font-size", "15px").style("font-weight", 700).style("fill", "var(--fg)").text((s) => s.name);
  const num = side.append("text").attr("class", "v").attr("y", 152).attr("text-anchor", "middle").style("font-size", "18px");
  // the winner's badge: a small ribbon with the margin
  const badge = side.append("g").attr("class", "badge");
  badge.append("rect").attr("x", -62).attr("y", -12).attr("width", 124).attr("height", 24).attr("rx", 12).style("fill", "var(--fg)");
  const badgeT = badge.append("text").attr("class", "lab").attr("y", 4).attr("text-anchor", "middle").style("font-size", "11px").style("font-weight", 700).style("fill", "var(--surface)");
  const show = (i: number, T = 0) => {
    const q = d[i], win = q.india >= q.china ? 0 : 1, margin = Math.abs(q.india - q.china);
    yearT.text(q.year);
    const tr = (s: any) => (T ? s.transition().duration(T).ease(d3.easeCubicOut) : s);
    tr(disc).attr("r", (s: any) => r(q[s.key as "india"])).style("opacity", (_s: any, j: number) => (j === win ? 1 : 0.45));
    num.text((s) => `${(q[s.key] / 1e9).toFixed(3)} bn`).style("fill", (_s, j) => (j === win ? "var(--fg)" : "var(--muted)"));
    badge.style("opacity", (_s, j) => (j === win ? 1 : 0)).attr("transform", (s) => `translate(0,${-r(q[s.key]) - 2})`);
    badgeT.text(`+${Math.round(margin / 1e6)} million`);
  };
  show(cur);
  const info = (s: (typeof SIDES)[number]) => { const q = d[cur], other = s.key === "india" ? q.china : q.india, v = q[s.key]; return { label: `${s.name}, ${q.year}`, value: `${ctx.fmt(v)} people`, note: `${v >= other ? "more" : "fewer"} than ${s.key === "india" ? "China" : "India"} by ${ctx.fmt(Math.abs(v - other))}` }; };
  bind(ctx, side, info, (_s) => 0);
  ctx.play(d.length, (i) => { cur = i; show(i, dur(ctx, 160)); ctx.detail(info(SIDES[d[i].india >= d[i].china ? 0 : 1])); if (cross && d[i].year === cross.year) ctx.sound.chime(); }, d.map((q) => String(q.year)));
  if (cross) ctx.detail({ label: "India passed China", value: String(cross.year), note: "by World Bank estimates; press Play to watch" });
  ctx.onEnter(() => {
    // both start as dots and swell to today's size; the numbers count up
    disc.attr("r", 0).transition().duration(dur(ctx, 1100)).delay((_s, i) => i * 150).ease(d3.easeBackOut.overshoot(1.2)).attr("r", (s) => r(d[cur][s.key]));
    num.transition().duration(dur(ctx, 1100)).delay((_s, i) => i * 150).tween("text", function (s) { const f = d3.interpolateNumber(0, d[cur][s.key]), el = this as SVGTextElement; return (t) => { el.textContent = `${(f(t) / 1e9).toFixed(3)} bn`; }; });
    badge.style("opacity", 0).transition().duration(300).delay(dur(ctx, 1300)).style("opacity", (_s, j) => (j === (d[cur].india >= d[cur].china ? 0 : 1) ? 1 : 0)).on("end", (_s, j) => { if (j === 0) ctx.sound.chime(); });
  });
};
export default render;
