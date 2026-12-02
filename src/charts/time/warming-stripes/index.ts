import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint, fillH } from "../../../lib/kit";

type Row = { year: number; anomaly: number };

const render: ChartRender = (ctx) => {
  const D = ctx.data as Row[], N = D.length;
  const narrow = ctx.width < 520; // phones (docs/mobile.md): 340 wide, stripes fill the height, the notes stacked on their own lines
  const W = narrow ? 340 : 600, H = narrow ? fillH(ctx, 340, 340) : 320, top = 8, sh = narrow ? H - 104 : 236, mid = top + sh / 2;
  const x = d3.scaleBand<number>().domain(D.map((d) => d.year)).range([0, W]);
  const maxAbs = d3.max(D, (d) => Math.abs(d.anomaly))!;
  const op = (a: number) => 0.06 + 0.94 * Math.sqrt(Math.min(1, Math.abs(a) / maxAbs));
  const col = (a: number) => (a < 0 ? ctx.ink(0) : ctx.ink(1));
  const g = ctx.svg(W, H);
  const f = num(ctx, "anomaly"), sv = (v: number) => (v > 0 ? "+" : "") + f(v);
  // the words for the baseline and the ends come from meta.hints (the example: "1951–1980 average", "warmest", "coldest")
  const baseline = hint<string>(ctx, "baseline"), hiW = hint<string>(ctx, "high") ?? "highest", loW = hint<string>(ctx, "low") ?? "lowest";

  // the stripes
  const stripe = g.append("g").selectAll("rect").data(D).join("rect").attr("x", (d) => x(d.year)!).attr("width", x.bandwidth() + 0.6).attr("y", top).attr("height", sh)
    .style("fill", (d) => col(d.anomaly)).style("fill-opacity", (d) => op(d.anomaly));
  // the bars version, hidden until asked for
  const y = d3.scaleLinear().domain([-maxAbs, maxAbs]).range([top + sh - 10, top + 10]);
  const barsG = g.append("g").style("opacity", 0).style("pointer-events", "none");
  barsG.append("rect").attr("x", 0).attr("y", top).attr("width", W).attr("height", sh).style("fill", "var(--surface)").style("opacity", 0.55);
  barsG.selectAll("rect.b").data(D).join("rect").attr("class", "b").attr("x", (d) => x(d.year)! + 0.4).attr("width", Math.max(1, x.bandwidth() - 0.8)).attr("y", (d) => Math.min(y(0), y(d.anomaly))).attr("height", (d) => Math.abs(y(d.anomaly) - y(0))).style("fill", (d) => col(d.anomaly));
  y.ticks(4).forEach((v) => { barsG.append("line").attr("x1", 0).attr("x2", W).attr("y1", y(v)).attr("y2", y(v)).style("stroke", "var(--fg)").style("opacity", v === 0 ? 0.6 : 0.15);
    barsG.append("text").attr("class", "v").attr("x", 4).attr("y", y(v) - 3).style("font-size", "10px").text(`${v > 0 ? "+" : ""}${f.short(v)}`); });

  // years under the stripes
  const ticks = D.filter((d) => d.year % (narrow ? 40 : 20) === 0 || d.year === D[N - 1].year);
  g.selectAll("text.yr").data(ticks).join("text").attr("class", "v").attr("x", (d) => x(d.year)! + x.bandwidth() / 2).attr("y", top + sh + 16).attr("text-anchor", (d, i) => (i === ticks.length - 1 ? "end" : narrow && i === 0 ? "start" : "middle"))
    .attr("dx", (_d, i) => (i === ticks.length - 1 ? x.bandwidth() / 2 : narrow && i === 0 ? -x.bandwidth() / 2 : 0)).style("font-size", "10.5px").style("fill", "var(--muted)").text((d) => d.year).filter((d, i) => i < ticks.length - 1 && D[N - 1].year - d.year < 12).remove();
  // the warmest year, marked
  const hot = d3.greatest(D, (d) => d.anomaly)!;
  g.append("path").attr("d", `M${x(hot.year)! + x.bandwidth() / 2},${top + sh + 22} l-5,9 l10,0Z`).style("fill", ctx.ink(1));
  g.append("text").attr("class", "lab").attr("x", x(hot.year)! + x.bandwidth() / 2).attr("y", top + sh + 46).attr("text-anchor", "end").style("font-size", "11.5px").style("font-weight", 700).text(`${hot.year}, ${hiW}: ${sv(hot.anomaly)}`);
  const cold = d3.least(D, (d) => d.anomaly)!;
  g.append("text").attr("class", "lab").attr("x", 0).attr("y", top + sh + (narrow ? 64 : 46)).style("font-size", "11.5px").style("fill", "var(--muted)").text(`${loW}: ${cold.year}, ${sv(cold.anomaly)}`);
  g.append("text").attr("class", "lab").attr("x", 0).attr("y", top + sh + (narrow ? 82 : 62)).style("font-size", "11px").style("fill", "var(--muted)").text(narrow ? `blue below, orange above ${baseline ? `the ${baseline}` : "zero"}` : baseline ? `compared with the ${baseline}; blue below it, orange above` : "blue below zero, orange above");

  const info = (d: Row) => ({ label: `${d.year}`, value: sv(d.anomaly), note: baseline ? `against the ${baseline}` : undefined });
  bind(ctx, stripe, info, (d) => Math.round(((d.anomaly + maxAbs) / (2 * maxAbs)) * 7));
  const ring = g.append("rect").attr("y", top - 2).attr("height", sh + 4).attr("width", x.bandwidth() + 3).attr("rx", 1.5).style("fill", "none").style("stroke", "var(--fg)").attr("stroke-width", 1.5).style("opacity", 0);
  const labels = D.map((d) => `${d.year}`);
  ctx.play(N, (i) => { const d = D[i]; ring.attr("x", x(d.year)! - 1.5).style("opacity", 1); ctx.detail(info(d)); if (i % 10 === 0) ctx.sound.tick(); }, labels);
  const b = ctx.button("Show the numbers", () => { const on = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", String(on)); barsG.transition().duration(dur(ctx, 400)).style("opacity", on ? 1 : 0); }, false);
  ctx.button("Listen", () => ctx.sound.play(D.map((d) => d.anomaly)));
  ctx.onEnter(() => { stripe.style("opacity", 0).transition().delay((_d, i) => i * 11).duration(dur(ctx, 300)).style("opacity", 1); ctx.sound.whoosh(); });
};
export default render;
