import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, dur } from "../../../lib/kit";

type Row = { region: string; y1950: number; y2023: number };

const render: ChartRender = (ctx) => {
  const d = (ctx.data as Row[]).slice().sort((a, b) => b.y2023 - b.y1950 - (a.y2023 - a.y1950));
  // phones (docs/mobile.md): a 340-wide drawing with each region's name above its line
  const narrow = ctx.width < 520, RH = narrow ? 54 : 40, top = narrow ? 40 : 26;
  const W = narrow ? 340 : 600, H = top + 18 + d.length * RH, L = narrow ? 12 : 200, g = ctx.svg(W, H);
  const x = d3.scaleLinear().domain([30, 85]).range([L + (narrow ? 8 : 0), W - (narrow ? 60 : 24)]);
  axisX(g, x, H - 14, narrow ? 4 : 6, (v) => `${v}`);
  const row = g.selectAll("g.r").data(d).join("g").attr("class", "r").attr("transform", (_r, i) => `translate(0,${top + i * RH})`);
  row.append("text").attr("class", "lab").attr("x", narrow ? L : 0).attr("y", narrow ? -16 : 4).text((r) => r.region);
  const line = row.append("line").attr("x1", (r) => x(r.y1950)).attr("x2", (r) => x(r.y2023)).style("stroke", ctx.rest).attr("stroke-width", 4).attr("stroke-linecap", "round");
  row.append("circle").attr("cx", (r) => x(r.y1950)).attr("r", 7).style("fill", "var(--surface)").style("stroke", "var(--muted)").attr("stroke-width", 2);
  const end = row.append("circle").attr("cx", (r) => x(r.y2023)).attr("r", 8).style("fill", ctx.ink(0));
  const gain = row.append("text").attr("class", "v").attr("x", (r) => x(r.y2023) + 12).attr("y", 4).text((r) => `+${(r.y2023 - r.y1950).toFixed(1)}`);
  // the biggest gain (rows are sorted by gain): a highlighter swipe behind its number, after the dots have moved
  ctx.note.highlight(gain.filter((_r, i) => i === 0), { ink: 0, delay: dur(ctx, 1200) });
  bind(ctx, row, (r) => ({ label: r.region, value: `${r.y1950} → ${r.y2023} years`, note: `+${(r.y2023 - r.y1950).toFixed(1)} years` }), (r) => d.indexOf(r));
  // Play: light one region at a time
  ctx.play(d.length, (i) => { row.style("opacity", (_r, j) => (j === i ? 1 : 0.3)); const r = d[i]; ctx.detail({ label: r.region, value: `${r.y1950} → ${r.y2023} years`, note: `+${(r.y2023 - r.y1950).toFixed(1)} years` }); }, d.map((r) => r.region));
  ctx.onEnter(() => {
    end.attr("cx", (r) => x(r.y1950)).transition().duration(dur(ctx, 1100)).delay((_r, i) => i * 90).ease(d3.easeCubicInOut).attr("cx", (r) => x(r.y2023));
    line.attr("x2", (r) => x(r.y1950)).transition().duration(dur(ctx, 1100)).delay((_r, i) => i * 90).ease(d3.easeCubicInOut).attr("x2", (r) => x(r.y2023));
  });
};
export default render;
