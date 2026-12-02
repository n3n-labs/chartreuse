import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Row = { country: string; pm25: number };
type Data = { year: number; rows: Row[] };

// WHO 2021 air quality guideline for PM2.5 (annual mean) and its four interim targets, µg/m³
const GUIDE = 5;
const BANDS = [
  { from: 0, to: 5, name: "Meets the WHO guideline" },
  { from: 5, to: 10, name: "Interim target 4 (10)" },
  { from: 10, to: 15, name: "Interim target 3 (15)" },
  { from: 15, to: 25, name: "Interim target 2 (25)" },
  { from: 25, to: 35, name: "Interim target 1 (35)" },
  { from: 35, to: 75, name: "Above every WHO target" },
];

const render: ChartRender = (ctx) => {
  const { rows, year } = ctx.data as Data;
  const d = rows.slice().sort((a, b) => a.pm25 - b.pm25);
  const RH = 26, top = 58, L = 112, R = 40, W = ctx.width < 520 ? 340 : 600, // phones (docs/mobile.md): a 340-wide drawing
    H = top + d.length * RH + 26, g = ctx.svg(W, H);
  const x = d3.scaleLinear().domain([0, 75]).range([L, W - R]);
  const band = (v: number) => BANDS.findIndex((b) => v >= b.from && v < b.to);
  // band key along the top: shade steps darker as the air gets dirtier
  const op = (i: number) => 0.05 + i * 0.075;
  BANDS.forEach((b, i) => {
    g.append("rect").attr("x", x(b.from)).attr("width", x(b.to) - x(b.from) - 1).attr("y", 24).attr("height", 6).style("fill", ctx.ink(1)).style("opacity", op(i) + 0.15);
    if (b.to < 75) g.append("text").attr("class", "v").attr("x", x(b.to)).attr("y", 18).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text(b.to);
  });
  g.append("text").attr("class", "lab").attr("x", L - 10).attr("y", 30).attr("text-anchor", "end").style("font-size", "11px").style("fill", "var(--muted)").text("µg/m³");
  g.append("text").attr("class", "lab").attr("x", x(GUIDE) + 2).attr("y", 46).style("font-size", "11px").style("fill", ctx.ink(2)).style("font-weight", 700).text("WHO guideline");
  const row = g.selectAll("g.r").data(d).join("g").attr("class", "r").attr("transform", (_r, i) => `translate(0,${top + i * RH})`);
  // qualitative bands behind each bar
  row.selectAll("rect.q").data(BANDS).join("rect").attr("class", "q").attr("x", (b) => x(b.from)).attr("width", (b) => x(b.to) - x(b.from)).attr("y", 2).attr("height", RH - 4)
    .style("fill", ctx.ink(1)).style("opacity", (_b, i) => op(i));
  row.append("text").attr("class", "lab").attr("x", L - 10).attr("y", RH / 2 + 4).attr("text-anchor", "end").style("font-size", "12px")
    .style("font-weight", (r) => (r.country === "World" ? 700 : 400)).text((r) => r.country);
  // the measure: a dark bar, thinner than the band
  const bar = row.append("rect").attr("x", L).attr("y", RH / 2 - 4).attr("height", 8).attr("rx", 2).attr("width", (r) => x(r.pm25) - L).style("fill", "var(--fg)");
  // the target: the WHO guideline, a tall tick through every row
  row.append("line").attr("x1", x(GUIDE)).attr("x2", x(GUIDE)).attr("y1", 1).attr("y2", RH - 1).style("stroke", ctx.ink(2)).attr("stroke-width", 3);
  const val = row.append("text").attr("class", "v").attr("x", (r) => x(r.pm25) + 6).attr("y", RH / 2 + 4).style("font-size", "11px").text((r) => r.pm25.toFixed(1));
  // the times-over-guideline note, only where there is room
  row.filter((r) => r.pm25 > GUIDE * 2).append("text").attr("class", "lab").attr("x", (r) => x(r.pm25) + 36).attr("y", RH / 2 + 4).style("font-size", "10px").style("fill", "var(--muted)")
    .text((r) => `${(r.pm25 / GUIDE).toFixed(0)}×`);
  const info = (r: Row) => ({ label: r.country, value: `${r.pm25} µg/m³ of PM2.5`, note: r.pm25 <= GUIDE ? "within the WHO guideline" : `${(r.pm25 / GUIDE).toFixed(1)}× the WHO guideline · ${BANDS[band(r.pm25)].name}` });
  bind(ctx, row, info, (r) => d.indexOf(r));
  row.on("pointerenter.f", function () { row.style("opacity", 0.35); d3.select(this).style("opacity", 1); }).on("pointerleave.f", () => row.style("opacity", 1));
  ctx.play(d.length, (i) => { row.style("opacity", (_r, j) => (j === i ? 1 : 0.3)); ctx.detail(info(d[i])); }, d.map((r) => r.country));
  ctx.detail({ label: `Mean exposure, ${year}`, value: "WHO guideline: 5 µg/m³", note: "hover a row" });
  ctx.onEnter(() => {
    bar.attr("width", 0).transition().duration(dur(ctx, 900)).delay((_r, i) => i * 60).ease(d3.easeCubicOut).attr("width", (r) => x(r.pm25) - L);
    val.style("opacity", 0).transition().duration(300).delay((_r, i) => i * 60 + 700).style("opacity", 1);
  });
};
export default render;
