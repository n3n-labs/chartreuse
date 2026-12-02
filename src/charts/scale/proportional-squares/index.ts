import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num } from "../../../lib/kit";

type Row = { source: string; twh: number };
const GROUP: Record<string, number> = { Oil: 0, Coal: 0, Gas: 0, Nuclear: 1 }; // the rest are renewables (2)
const GN = ["fossil", "nuclear", "renewable"], INK = [4, 1, 2];

const render: ChartRender = (ctx) => {
  const d = (ctx.data as Row[]).slice().sort((a, b) => b.twh - a.twh), total = d3.sum(d, (r) => r.twh), f = num(ctx, "twh");
  // a part of the total as "34 in 100" (not a %, since the field itself is an amount)
  const in100 = (v: number) => { const p = (v / total) * 100; return `${p >= 10 ? Math.round(p) : p >= 1 ? p.toFixed(1) : p.toFixed(2)} in 100`; };
  // phones (docs/mobile.md): the headline on top of a 340-wide drawing, the squares under it, the labels as a list under them
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, SM = narrow ? 330 : 318, x0 = narrow ? 4 : 10, base = narrow ? SM + 52 : 332, LR = 24;
  const H = narrow ? base + 22 + d.length * LR : 340, g = ctx.svg(W, H);
  const grp = (r: Row) => GROUP[r.source] ?? 2, col = (r: Row) => ctx.ink(INK[grp(r)]);
  // side ∝ √value, so area is the energy; every square shares the bottom-left corner
  const s = d3.scaleSqrt().domain([0, d[0].twh]).range([0, SM]);
  const sq = g.append("g").selectAll("rect").data(d).join("rect").attr("x", x0).attr("y", (r) => base - s(r.twh)).attr("width", (r) => s(r.twh)).attr("height", (r) => s(r.twh))
    .style("fill", col).style("fill-opacity", (r) => (grp(r) ? 0.8 : 0.18)).style("stroke", col).attr("stroke-width", 1.3);
  // labels in a column, joined to each square's top-right corner (corners run down a diagonal, so leaders never cross)
  const lx = narrow ? 4 : 372, top = narrow ? base + 26 : 72, step = narrow ? LR : (base - top - 10) / (d.length - 1);
  if (!narrow) g.append("g").style("pointer-events", "none").selectAll("path").data(d).join("path")
    .attr("d", (r, i) => `M${x0 + s(r.twh)},${base - s(r.twh)}L${lx - 8},${top + i * step}`).style("fill", "none").style("stroke", "var(--muted)").attr("stroke-width", 0.6).attr("stroke-dasharray", "2 2");
  const lab = g.append("g").selectAll("g").data(d).join("g").attr("transform", (_r, i) => `translate(${lx},${top + i * step + 4})`);
  lab.append("rect").attr("width", 9).attr("height", 9).attr("y", -8).attr("rx", 2).style("fill", col);
  lab.append("text").attr("class", "lab").attr("x", 14).style("font-size", "12px").style("font-weight", 600).text((r) => r.source);
  lab.append("text").attr("class", "v").attr("x", narrow ? W - 12 : 222).attr("text-anchor", "end").style("font-size", "10.5px").text((r) => f(r.twh));
  const info = (r: Row) => ({ label: r.source, value: f(r.twh), note: `${in100(r.twh)} of the total; ${GN[grp(r)]}` });
  bind(ctx, sq, info, (r) => Math.min(5, d.indexOf(r)));
  bind(ctx, lab, info, (r) => Math.min(5, d.indexOf(r)));
  const light = (r: Row | null) => { sq.style("stroke-width", (x) => (x === r ? 3 : 1.3)); lab.style("opacity", (x) => (!r || x === r ? 1 : 0.4)); };
  sq.on("pointerenter.l", (_e, r) => light(r)).on("pointerleave.l", () => light(null));
  lab.on("pointerenter.l", (_e, r) => light(r)).on("pointerleave.l", () => light(null));
  // the headline heads the label column
  // the first group's share of the total (oil, coal and gas in the example), or the biggest item's when the group is empty
  const firstG = d.filter((r) => !grp(r) && r.source in GROUP), head = firstG.length ? firstG : [d[0]], part = d3.sum(head, (r) => r.twh);
  const names = head.map((r) => r.source.toLowerCase()), what = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0];
  const bigT = g.append("text").attr("class", "big").attr("x", narrow ? x0 : lx).attr("y", 30).style("font-size", "28px").text(`${Math.round((part / total) * 100)}`);
  const bw = (bigT.node() as SVGTextElement).getComputedTextLength?.() || 34;
  const hx = (narrow ? x0 : lx) + bw + 8, ht = g.append("text").attr("class", "lab").attr("x", hx).attr("y", 28).style("font-size", "11px");
  ht.append("tspan").text("in every 100"); ht.append("tspan").attr("x", hx).attr("dy", 13).text(`from ${what}`);
  const up = d.slice().reverse();
  ctx.play(up.length, (i) => { light(up[i]); ctx.detail(info(up[i])); }, up.map((r) => r.source));
  ctx.onEnter(() => {
    // squares unfold from the shared corner, smallest first
    sq.attr("width", 0).attr("height", 0).attr("y", base).transition().delay((r) => (d.length - 1 - d.indexOf(r)) * dur(ctx, 110)).duration(dur(ctx, 600)).ease(d3.easeCubicOut)
      .attr("width", (r) => s(r.twh)).attr("height", (r) => s(r.twh)).attr("y", (r) => base - s(r.twh));
    d.forEach((_r, i) => d3.timeout(() => ctx.sound.tick(), i * dur(ctx, 110)));
  });
};
export default render;
