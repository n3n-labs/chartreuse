import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num } from "../../../lib/kit";

type Row = { country: string; code: string; gdp: number };
type Data = { year: number; rows: Row[] };

const PICK = ["NGA", "IND", "BRA", "CHN", "JPN", "GBR", "DEU", "USA"];
const BANDS = [[0, 10], [10, 25], [25, 50], [50, 75], [75, 90], [90, 100]];
// values print with the field's unit (USD for the example)

const render: ChartRender = (ctx) => {
  const { year, rows } = ctx.data as Data;
  const s = rows.slice().sort((a, b) => a.gdp - b.gdp), v = s.map((r) => r.gdp), n = v.length;
  const pct = (g: number) => (d3.bisectLeft(v, g) / n) * 100;
  const f = num(ctx, "gdp"), usd = (x: number) => f(x), above = (g: number) => `above ${d3.bisectLeft(v, g)} of ${n} countries`;
  const narrow = ctx.width < 520; // phones (docs/mobile.md): 340 wide, labels on more rows, the summary on short lines
  const W = narrow ? 340 : 600, H = narrow ? 314 : 250, L = narrow ? 12 : 20, R = narrow ? 12 : 20, y0 = narrow ? 100 : 110, sh = narrow ? 64 : 44, g = ctx.svg(W, H);
  const lo2 = (i: number) => (narrow && i % 2 ? 30 : 0); // band labels alternate between two rows on phones
  // a log scale padded around the data (about $1,000 to $180,000 for the example); values must be above zero
  const pos = v.filter((d) => d > 0), lo = (pos[0] ?? 1) * 0.85, hi = (pos[pos.length - 1] ?? 10) * 1.2;
  const x = d3.scaleLog().domain([lo, hi]).range([L, W - R]).clamp(true);
  // percentile bands, shaded from light (lowest tenth) to dark (highest tenth)
  const q = (p: number) => (p === 0 ? lo : p === 100 ? hi : d3.quantile(v, p / 100)!);
  const bands = g.append("g").selectAll("g").data(BANDS).join("g");
  bands.append("rect").attr("x", (b) => x(q(b[0]))).attr("width", (b) => x(q(b[1])) - x(q(b[0]))).attr("y", y0).attr("height", sh).style("fill", ctx.ink(0)).style("opacity", (_b, i) => 0.1 + i * 0.12);
  bands.append("text").attr("class", "v").attr("x", (b) => x(q(b[1]))).attr("y", (_b, i) => y0 + sh + 14 + lo2(i)).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)")
    .text((b) => (b[1] < 100 ? `P${b[1]}` : ""));
  bands.append("text").attr("class", "v").attr("x", (b) => x(q(b[1]))).attr("y", (_b, i) => y0 + sh + 27 + lo2(i)).attr("text-anchor", "middle").style("font-size", "10px")
    .text((b) => (b[1] < 100 ? f.short(q(b[1])) : ""));
  // one tick per country
  const tick = g.append("g").selectAll("line").data(s).join("line").attr("x1", (r) => x(r.gdp)).attr("x2", (r) => x(r.gdp)).attr("y1", y0 + 4).attr("y2", y0 + sh - 4)
    .style("stroke", "var(--fg)").style("opacity", 0.55).attr("stroke-width", 1.2);
  bind(ctx, tick, (r) => ({ label: r.country, value: usd(r.gdp), note: above(r.gdp) }), (r) => Math.floor(pct(r.gdp) / 10));
  // the picked countries, labels staggered above in three rows so they never collide
  const picks = s.filter((r) => (narrow ? ["NGA", "BRA", "JPN", "USA"] : PICK).includes(r.code)); // phones: four, far enough apart to label
  const lab = g.append("g").selectAll("g").data(picks).join("g").attr("transform", (r) => `translate(${x(r.gdp)},0)`);
  const row = (i: number) => (narrow ? [16, 50][i % 2] : [18, 46, 74][i % 3]);
  lab.append("line").attr("y1", (_r, i) => row(i) + 20).attr("y2", y0 + sh - 2).style("stroke", ctx.ink(3)).attr("stroke-width", 2);
  lab.append("circle").attr("cy", y0 + sh / 2).attr("r", 4).style("fill", ctx.ink(3)).style("stroke", "var(--surface)").attr("stroke-width", 1.5);
  lab.append("text").attr("class", "lab").attr("y", (_r, i) => row(i)).attr("text-anchor", (r) => (narrow && x(r.gdp) < 44 ? "start" : narrow && x(r.gdp) > W - 44 ? "end" : "middle")).style("font-size", "11px").style("font-weight", 600).text((r) => (r.code === "USA" ? "US" : r.code === "GBR" ? "UK" : r.country));
  lab.append("text").attr("class", "v").attr("y", (_r, i) => row(i) + 13).attr("text-anchor", (r) => (narrow && x(r.gdp) < 44 ? "start" : narrow && x(r.gdp) > W - 44 ? "end" : "middle")).style("font-size", "10px").text((r) => `P${Math.round(pct(r.gdp))}`);
  bind(ctx, lab, (r) => ({ label: r.country, value: usd(r.gdp), note: above(r.gdp) }), (_r) => 6);
  const med = d3.median(v)!;
  if (narrow) [`${n} countries · median ${usd(med)}`, `lowest ${usd(v[0])} · highest ${usd(v[n - 1])}`].forEach((t, i) => g.append("text").attr("class", "lab").attr("x", L).attr("y", H - 62 + i * 16).style("font-size", "11px").text(t));
  else g.append("text").attr("class", "lab").attr("x", L).attr("y", H - 30).style("font-size", "11px").text(`${n} countries · median ${usd(med)} · lowest ${usd(v[0])} · highest ${usd(v[n - 1])}`);
  // the field's own description (from meta), then the year
  const desc = (f.field as { description?: string } | undefined)?.description;
  if (desc) g.append("text").attr("class", "lab").attr("x", L).attr("y", narrow ? H - 24 : H - 14).style("font-size", "10px").style("fill", "var(--muted)").text(desc);
  g.append("text").attr("class", "lab").attr("x", narrow ? L : W - R).attr("y", narrow ? H - 4 : H - 14).attr("text-anchor", narrow ? "start" : "end").style("font-size", "10px").style("fill", "var(--muted)").text(`${year}, log scale`);
  ctx.play(picks.length, (i) => { lab.style("opacity", (_r, j) => (j === i ? 1 : 0.2)); const r = picks[i]; ctx.detail({ label: r.country, value: usd(r.gdp), note: `percentile ${Math.round(pct(r.gdp))}` }); ctx.sound.tick(); }, picks.map((r) => r.country));
  ctx.onEnter(() => {
    tick.attr("y1", y0 + sh / 2).attr("y2", y0 + sh / 2).transition().duration(dur(ctx, 500)).delay((_r, i) => i * 5).attr("y1", y0 + 4).attr("y2", y0 + sh - 4);
    lab.style("opacity", 0).transition().delay((_r, i) => dur(ctx, 1100) + i * 120).duration(dur(ctx, 300)).style("opacity", 1).on("start", (_r, i) => ctx.sound.pop(i));
  });
};
export default render;
