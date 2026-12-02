import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Row = { year: number; ppm: number };

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[];
  // phones (docs/mobile.md): a 340-wide drawing, a smaller headline, the "since" line under the badge
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, H = 330, g = ctx.svg(W, H);
  const by = narrow ? 86 : 118, cy = narrow ? 114 : 148, gy = narrow ? 128 : 166;
  const first = d[0];
  let cur = d.length - 1;
  // the headline number
  const big = g.append("text").attr("class", "big").attr("x", 24).attr("y", by).style("font-size", narrow ? "76px" : "112px").style("letter-spacing", "-0.03em");
  const unit = g.append("text").attr("class", "lab").attr("y", by).style("font-size", "20px").style("font-weight", 600).style("fill", "var(--fg)").text("ppm");
  const cap = g.append("text").attr("class", "lab").attr("x", 28).attr("y", cy).style("font-size", "13px");
  // the change badge: the black stat badge with a drawn arrow (ctx.note.badge), popping in once the count lands
  const badge = ctx.note.badge("", "", { layout: "row", x: 28, y: gy, anchor: "start", size: 14, delay: dur(ctx, 1500) });
  const since = g.append("text").attr("class", "lab").attr("y", narrow ? gy + 58 : 185).style("font-size", "12px").style("fill", "var(--muted)");
  // a sparkline of every year since 1959 underneath, for context
  const sx = d3.scaleLinear().domain([first.year, d[d.length - 1].year]).range([28, W - 28]);
  const sy = d3.scaleLinear().domain([d3.min(d, (r) => r.ppm)! - 4, d3.max(d, (r) => r.ppm)! + 4]).range([H - 18, narrow ? 236 : 222]);
  const area = g.append("path").datum(d).attr("d", d3.area<Row>().x((r) => sx(r.year)).y0(H - 18).y1((r) => sy(r.ppm)).curve(d3.curveMonotoneX)).style("fill", ctx.ink(1)).style("opacity", 0.12);
  const line = g.append("path").datum(d).attr("d", d3.line<Row>().x((r) => sx(r.year)).y((r) => sy(r.ppm)).curve(d3.curveMonotoneX)).style("fill", "none").style("stroke", ctx.ink(1)).attr("stroke-width", 2);
  [first, d[d.length - 1]].forEach((r, i) => g.append("text").attr("class", "v").attr("x", sx(r.year)).attr("y", H - 4).attr("text-anchor", i ? "end" : "start").style("font-size", "10px").style("fill", "var(--muted)").text(r.year));
  g.append("text").attr("class", "v").attr("x", sx(first.year) + 4).attr("y", sy(first.ppm) - 8).style("font-size", "10px").style("fill", "var(--muted)").text(`${first.ppm}`);
  const dot = g.append("circle").attr("r", 5).style("fill", ctx.ink(1)).style("stroke", "var(--surface)").attr("stroke-width", 2);
  // hit targets: one thin column per year
  const hit = g.selectAll("rect.h").data(d).join("rect").attr("class", "h").attr("x", (r) => sx(r.year) - (sx(1) - sx(0)) / 2).attr("width", sx(1) - sx(0)).attr("y", narrow ? 226 : 210).attr("height", H - (narrow ? 226 : 210)).style("fill", "transparent");
  const set = (i: number, count = 0) => {
    cur = i; const r = d[i], prev = d[i - 1];
    const write = (v: number) => { big.text(v.toFixed(2)); unit.attr("x", 24 + (big.node() as SVGTextElement).getComputedTextLength() + 8); };
    if (count) big.transition().duration(count).ease(d3.easeCubicOut).tween("text", () => { const f = d3.interpolateNumber(first.ppm, r.ppm); return (t) => write(f(t)); });
    else write(r.ppm);
    cap.text(narrow ? `CO₂ in the air at Mauna Loa, ${r.year}` : `carbon dioxide in the air at Mauna Loa, ${r.year} average`);
    const ch = prev ? r.ppm - prev.ppm : 0;
    badge.set(prev ? `${ch >= 0 ? "+" : ""}${ch.toFixed(2)}` : "first", prev ? `ppm on ${prev.year}` : "full year", prev ? (ch >= 0 ? "up" : "down") : null);
    since.attr("x", narrow ? 28 : 28 + badge.width() + 12).text(`+${(r.ppm - first.ppm).toFixed(0)} ppm since ${first.year}`);
    dot.attr("cx", sx(r.year)).attr("cy", sy(r.ppm));
  };
  set(cur);
  bind(ctx, hit, (r) => ({ label: String(r.year), value: `${r.ppm} ppm`, note: `${(r.ppm - first.ppm >= 0 ? "+" : "")}${(r.ppm - first.ppm).toFixed(1)} since ${first.year}` }), (r) => d.indexOf(r) % 12);
  hit.on("pointerenter.s", (_e, r) => set(d.indexOf(r))).on("pointerleave.s", () => set(d.length - 1));
  ctx.play(d.length, (i) => { set(i); ctx.detail({ label: String(d[i].year), value: `${d[i].ppm} ppm` }); }, d.map((r) => String(r.year)));
  ctx.onEnter(() => {
    // count up from 1959's level while the line draws itself across the years
    set(d.length - 1, dur(ctx, 1600));
    const L = (line.node() as SVGPathElement).getTotalLength();
    line.attr("stroke-dasharray", `${L} ${L}`).attr("stroke-dashoffset", L).transition().duration(dur(ctx, 1600)).ease(d3.easeCubicOut).attr("stroke-dashoffset", 0).on("end", () => { line.attr("stroke-dasharray", null); ctx.sound.chime(); });
    area.style("opacity", 0).transition().delay(dur(ctx, 900)).duration(dur(ctx, 700)).style("opacity", 0.12);
  });
};
export default render;
