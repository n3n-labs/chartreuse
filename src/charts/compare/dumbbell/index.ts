import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, dur, num, hint, domainFor, fillRow } from "../../../lib/kit";

type Row = { region: string; y1950: number; y2023: number };

const render: ChartRender = (ctx) => {
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide drawing
  const d = (ctx.data as Row[]).slice().sort((a, b) => b.y2023 - b.y1950 - (a.y2023 - a.y1950));
  const W = narrow ? 340 : 600, RH = fillRow(ctx, W, d.length, 44, 40), H = 44 + d.length * RH, L = 200, g = ctx.svg(W, H);
  // the two ends' labels (tooltips): hints.from / hints.to, else the year in the field's description, else "start" / "end"
  const side = (h: string, k: string, alt: string) => String(hint<string>(ctx, h) ?? "") || ctx.meta.fields.find((x) => x.name === k)?.description.match(/\b(1[5-9]|20)\d\d\b/)?.[0] || alt;
  const y0 = side("from", "y1950", "start"), y1 = side("to", "y2023", "end");
  // the gap between two percentages is in percentage points, not percent: "+37.4 pts" on the mark, "+37.4 points" in the tooltip
  const f = num(ctx, "y2023"), pct = f.format === "percent", pts = (v: number) => f.short(v).replace(/%$/, "");
  const sg = (v: number) => `${v >= 0 ? "+" : "−"}${pct ? pts(Math.abs(v)) + " pts" : f.short(Math.abs(v))}`;
  const sgf = (v: number) => `${v >= 0 ? "+" : "−"}${pct ? pts(Math.abs(v)) + " points" : f(Math.abs(v))}`;
  const x = d3.scaleLinear().domain(domainFor(ctx, d.flatMap((r) => [r.y1950, r.y2023]), "y2023", { zero: false })).range([L, W - 24 - 7 * Math.max(...d.map((r) => sg(r.y2023 - r.y1950).length))]);
  // as many ticks as fit their labels (about 6px a character) in the plot's width
  const tw = 6 * Math.max(...x.domain().map((v) => f.short(v).length)) + 6;
  axisX(g, x, H - 14, Math.max(2, Math.min(5, Math.floor((x.range()[1] - x.range()[0]) / tw))), (v) => f.short(v));
  const row = g.selectAll("g.r").data(d).join("g").attr("class", "r").attr("transform", (_r, i) => `translate(0,${26 + i * RH})`);
  row.append("text").attr("class", "lab").attr("y", 4).text((r) => r.region);
  const line = row.append("line").attr("x1", (r) => x(r.y1950)).attr("x2", (r) => x(r.y2023)).style("stroke", ctx.rest).attr("stroke-width", 4).attr("stroke-linecap", "round");
  row.append("circle").attr("cx", (r) => x(r.y1950)).attr("r", 7).style("fill", "var(--surface)").style("stroke", "var(--muted)").attr("stroke-width", 2);
  const end = row.append("circle").attr("cx", (r) => x(r.y2023)).attr("r", 8).style("fill", ctx.ink(0));
  const gain = row.append("text").attr("class", "v").attr("x", (r) => x(r.y2023) + 12).attr("y", 4).text((r) => sg(r.y2023 - r.y1950));
  // the biggest gain (rows are sorted by gain): a highlighter swipe behind its number, after the dots have moved
  ctx.note.highlight(gain.filter((_r, i) => i === 0), { ink: 0, delay: dur(ctx, 1200) });
  const info = (r: Row) => ({ label: r.region, value: `${f.short(r.y1950)} → ${f(r.y2023)}`, note: `${sgf(r.y2023 - r.y1950)}, ${y0} to ${y1}` });
  bind(ctx, row, info, (r) => d.indexOf(r));
  // the end dot travels from the start value to the end value
  ctx.onEnter(() => {
    end.attr("cx", (r) => x(r.y1950)).transition().duration(dur(ctx, 1100)).delay((_r, i) => i * 90).ease(d3.easeCubicInOut).attr("cx", (r) => x(r.y2023));
    line.attr("x2", (r) => x(r.y1950)).transition().duration(dur(ctx, 1100)).delay((_r, i) => i * 90).ease(d3.easeCubicInOut).attr("x2", (r) => x(r.y2023));
  });
};
export default render;
