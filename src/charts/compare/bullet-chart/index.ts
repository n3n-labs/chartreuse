import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint, domainFor, fillH, fillRow, clip } from "../../../lib/kit";

type Row = { country: string; pm25: number };
type Data = { year: number; rows: Row[] };

type Band = { from: number; to: number; name: string };
type Target = { unit: string; value: number; name: string; bands: Band[] };

const render: ChartRender = (ctx) => {
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide drawing
  const { rows, year } = ctx.data as Data;
  const d = rows.slice().sort((a, b) => a.pm25 - b.pm25);
  const RH = fillRow(ctx, narrow ? 340 : 600, d.length, 84, 26), top = 58, L = 112, R = 40, W = narrow ? 340 : 600, H = top + d.length * RH + 26, g = ctx.svg(W, H);
  const f = num(ctx, "pm25");
  // the target and its bands (the WHO guideline for the example) come from meta.hints, in the hint's own unit: drawn only while
  // the field is still in that unit. Without them, the bands are quiet even steps of the data's own range.
  const tg = hint<Target>(ctx, "target"), T = tg && tg.unit === f.unit ? tg : null, GUIDE = T ? T.value : NaN;
  const hiV = Math.max(d3.max(d, (r) => r.pm25) ?? 0, T ? d3.max(T.bands, (b) => b.to)! : 0);
  const x = d3.scaleLinear().domain(T ? [0, hiV] : domainFor(ctx, d.map((r) => r.pm25), "pm25")).range([L, W - R]);
  const BANDS: Band[] = T ? T.bands : d3.pairs(x.ticks(5)).map(([a, b]) => ({ from: a, to: b, name: `${f.short(a)} to ${f(b)}` }));
  const top0 = x.domain()[1];
  const band = (v: number) => BANDS.findIndex((b) => v >= b.from && v < b.to);
  // band key along the top: shade steps darker as the air gets dirtier
  const op = (i: number) => 0.05 + i * 0.075;
  BANDS.forEach((b, i) => {
    g.append("rect").attr("x", x(b.from)).attr("width", x(b.to) - x(b.from) - 1).attr("y", 24).attr("height", 6).style("fill", ctx.ink(1)).style("opacity", op(i) + 0.15);
    if (b.to < top0) g.append("text").attr("class", "v").attr("x", x(b.to)).attr("y", 18).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text(f.short(b.to));
  });
  g.append("text").attr("class", "lab").attr("x", L - 10).attr("y", 30).attr("text-anchor", "end").style("font-size", "11px").style("fill", "var(--muted)").text(f.word);
  if (T) g.append("text").attr("class", "lab").attr("x", x(GUIDE) + 2).attr("y", 46).style("font-size", "11px").style("fill", ctx.ink(2)).style("font-weight", 700).text(T.name);
  const row = g.selectAll("g.r").data(d).join("g").attr("class", "r").attr("transform", (_r, i) => `translate(0,${top + i * RH})`);
  // qualitative bands behind each bar
  row.selectAll("rect.q").data(BANDS).join("rect").attr("class", "q").attr("x", (b) => x(b.from)).attr("width", (b) => x(b.to) - x(b.from)).attr("y", 2).attr("height", RH - 4)
    .style("fill", ctx.ink(1)).style("opacity", (_b, i) => op(i));
  row.append("text").attr("class", "lab").attr("x", L - 10).attr("y", RH / 2 + 4).attr("text-anchor", "end").style("font-size", "12px")
    .style("font-weight", (r) => (r.country === "World" ? 700 : 400)).text((r) => clip(r.country, Math.floor((L - 14) / 6.4))).call((t) => t.filter(function () { return (this as SVGTextElement).textContent!.endsWith("…"); }).append("title").text((r) => r.country));
  // the measure: a dark bar, thinner than the band
  const bar = row.append("rect").attr("x", L).attr("y", RH / 2 - 4).attr("height", 8).attr("rx", 2).attr("width", (r) => x(r.pm25) - L).style("fill", "var(--fg)");
  // the target: the WHO guideline, a tall tick through every row
  if (T) row.append("line").attr("x1", x(GUIDE)).attr("x2", x(GUIDE)).attr("y1", 1).attr("y2", RH - 1).style("stroke", ctx.ink(2)).attr("stroke-width", 3);
  const val = row.append("text").attr("class", "v").attr("x", (r) => x(r.pm25) + 6).attr("y", RH / 2 + 4).style("font-size", "11px").text((r) => f.short(r.pm25));
  // the times-over-guideline note, only where there is room
  if (T) row.filter((r) => r.pm25 > GUIDE * 2).append("text").attr("class", "lab").attr("x", (r) => x(r.pm25) + 36).attr("y", RH / 2 + 4).style("font-size", "10px").style("fill", "var(--muted)")
    .text((r) => `${(r.pm25 / GUIDE).toFixed(0)}×`);
  const info = (r: Row) => ({ label: r.country, value: f(r.pm25), note: !T ? BANDS[band(r.pm25)]?.name : r.pm25 <= GUIDE ? `within the ${T.name}` : `${(r.pm25 / GUIDE).toFixed(1)}× the ${T.name} · ${BANDS[band(r.pm25)]?.name ?? ""}` });
  bind(ctx, row, info, (r) => d.indexOf(r));
  row.on("pointerenter.f", function () { row.style("opacity", 0.35); d3.select(this).style("opacity", 1); }).on("pointerleave.f", () => row.style("opacity", 1));
  ctx.detail({ label: T ? `Mean exposure, ${year}` : String(year), value: T ? `${T.name}: ${f(GUIDE)}` : `highest ${f(d[d.length - 1].pm25)}`, note: "hover a row" });
  ctx.onEnter(() => {
    bar.attr("width", 0).transition().duration(dur(ctx, 900)).delay((_r, i) => i * 60).ease(d3.easeCubicOut).attr("width", (r) => x(r.pm25) - L);
    val.style("opacity", 0).transition().duration(300).delay((_r, i) => i * 60 + 700).style("opacity", 1);
  });
};
export default render;
