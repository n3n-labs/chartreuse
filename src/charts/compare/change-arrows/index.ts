import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Row = { country: string; y1970: number; y2023: number };
const REPLACE = 2.1; // children per woman needed to keep a population stable in the long run

const render: ChartRender = (ctx) => {
  const d = (ctx.data as Row[]).slice().sort((a, b) => a.y2023 - b.y2023);
  const RH = 30, top = 50, L = 104, R = 22, W = 600, H = top + d.length * RH + 24, g = ctx.svg(W, H);
  const x = d3.scaleLinear().domain([0, 8]).range([L, W - R]);
  const below = (r: Row) => r.y2023 < REPLACE;
  const col = (r: Row) => (below(r) ? ctx.ink(0) : ctx.ink(1));
  // arrowheads, one per ink
  const uid = Math.random().toString(36).slice(2, 8);
  const defs = g.append("defs");
  [0, 1].forEach((i) => defs.append("marker").attr("id", `ca-${uid}-${i}`).attr("viewBox", "0 0 10 10").attr("refX", 8).attr("refY", 5).attr("markerWidth", 7).attr("markerHeight", 7).attr("orient", "auto-start-reverse")
    .append("path").attr("d", "M0,0 L10,5 L0,10 Z").style("fill", ctx.ink(i)));
  d3.range(0, 9).forEach((t) => {
    g.append("line").attr("x1", x(t)).attr("x2", x(t)).attr("y1", top - 12).attr("y2", H - 20).style("stroke", "var(--grid)").attr("stroke-dasharray", "2 4");
    g.append("text").attr("class", "v").attr("x", x(t)).attr("y", H - 6).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text(t);
  });
  // replacement level, the line that matters
  g.append("line").attr("x1", x(REPLACE)).attr("x2", x(REPLACE)).attr("y1", top - 22).attr("y2", H - 20).style("stroke", "var(--fg)").attr("stroke-width", 1.4).attr("stroke-dasharray", "5 3");
  g.append("text").attr("class", "lab").attr("x", x(REPLACE) + 6).attr("y", top - 26).style("font-size", "11px").style("font-weight", 700).style("fill", "var(--fg)").text("2.1 replacement level");
  g.append("text").attr("class", "lab").attr("x", W - R).attr("y", 14).attr("text-anchor", "end").style("font-size", "11px").style("fill", "var(--muted)").text("children per woman · arrows run 1970 → 2023");
  const row = g.selectAll("g.r").data(d).join("g").attr("class", "r").attr("transform", (_r, i) => `translate(0,${top + i * RH})`);
  row.append("rect").attr("x", 0).attr("width", W).attr("y", 0).attr("height", RH).style("fill", "transparent");
  row.append("text").attr("class", "lab").attr("x", L - 10).attr("y", RH / 2 + 4).attr("text-anchor", "end").style("font-size", "12px").text((r) => r.country);
  row.append("circle").attr("cx", (r) => x(r.y1970)).attr("cy", RH / 2).attr("r", 3.5).style("fill", "var(--surface)").style("stroke", col).attr("stroke-width", 1.5);
  const arrow = row.append("line").attr("y1", RH / 2).attr("y2", RH / 2).attr("x1", (r) => x(r.y1970) - (r.y2023 < r.y1970 ? 4 : -4)).attr("x2", (r) => x(r.y2023))
    .style("stroke", col).attr("stroke-width", 2.5).attr("marker-end", (r) => `url(#ca-${uid}-${below(r) ? 0 : 1})`);
  // the new value sits beyond the arrowhead (left, since all fell); the old one beyond the start
  row.append("text").attr("class", "v").attr("x", (r) => x(r.y2023) - 8).attr("y", RH / 2 + 4).attr("text-anchor", "end").style("font-size", "11px").style("font-weight", 700).style("fill", col).text((r) => r.y2023.toFixed(1));
  row.append("text").attr("class", "v").attr("x", (r) => x(r.y1970) + 8).attr("y", RH / 2 + 4).style("font-size", "10px").style("fill", "var(--muted)").text((r) => r.y1970.toFixed(1));
  const info = (r: Row) => ({ label: r.country, value: `${r.y1970} → ${r.y2023} children per woman`, note: `${r.y2023 < r.y1970 ? "down" : "up"} ${Math.abs(r.y1970 - r.y2023).toFixed(1)} · ${below(r) ? "below" : "above"} replacement level` });
  bind(ctx, row, info, (r) => d.indexOf(r));
  row.on("pointerenter.f", function () { row.style("opacity", 0.35); d3.select(this).style("opacity", 1); }).on("pointerleave.f", () => row.style("opacity", 1));
  ctx.play(d.length, (i) => { row.style("opacity", (_r, j) => (j === i ? 1 : 0.3)); ctx.detail(info(d[i])); }, d.map((r) => r.country));
  const nBelow = d.filter(below).length;
  const n70 = d.filter((r) => r.y1970 < REPLACE).length;
  ctx.detail({ label: `${nBelow} of these ${d.length} countries`, value: "now below replacement level", note: `in 1970, ${n70 === 1 ? "only one was" : `${n70} were`}` });
  ctx.onEnter(() => {
    // arrows shoot from 1970 to 2023
    arrow.attr("x2", (r) => x(r.y1970)).transition().duration(dur(ctx, 1000)).delay((_r, i) => i * 70).ease(d3.easeCubicInOut).attr("x2", (r) => x(r.y2023));
    ctx.sound.whoosh();
  });
};
export default render;
