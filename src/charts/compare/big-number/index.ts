import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint, fillH } from "../../../lib/kit";

type Row = { year: number; ppm: number };

const render: ChartRender = (ctx) => {
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide drawing
  const d = ctx.data as Row[];
  const W = narrow ? 340 : 600, H = fillH(ctx, W, 330), g = ctx.svg(W, H), by = narrow ? 86 : 118, cy = narrow ? 114 : 148; // phones: a smaller headline
  const first = d[0], f = num(ctx, "ppm"), gy = narrow ? 128 : 166; // phones: the "since" line under the badge
  // the headline keeps five significant digits (424.61); huge or symbol-led values use the field's own short form
  const head = (v: number) => (Math.abs(v) < 1e6 && f.format !== "currency" ? d3.format(",.5r")(v) + (f.format === "percent" ? "%" : "") : f.short(v));
  const sgn = (v: number) => (v >= 0 ? "+" : "") + f.short(v);
  let cur = d.length - 1;
  // the headline number
  const big = g.append("text").attr("class", "big").attr("x", 24).attr("y", by).style("font-size", narrow ? "76px" : "112px").style("letter-spacing", "-0.03em");
  const unit = g.append("text").attr("class", "lab").attr("y", by).style("font-size", "20px").style("font-weight", 600).style("fill", "var(--fg)").text(f.word || (f.format === "percent" || f.format === "currency" ? "" : f.unit));
  const cap = g.append("text").attr("class", "lab").attr("x", 28).attr("y", cy).style("font-size", "13px");
  // the change badge: the black stat badge with a drawn arrow (ctx.note.badge), popping in once the count lands
  const badge = ctx.note.badge("", "", { layout: "row", x: 28, y: gy, anchor: "start", size: 14, delay: dur(ctx, 1500) });
  const since = g.append("text").attr("class", "lab").attr("y", narrow ? gy + 58 : 185).style("font-size", "12px").style("fill", "var(--muted)");
  // a sparkline of every year since 1959 underneath, for context
  const sx = d3.scaleLinear().domain([first.year, d[d.length - 1].year]).range([28, W - 28]);
  const [lo, hi] = d3.extent(d, (r) => r.ppm) as [number, number], pad = (hi - lo) * 0.036 || Math.abs(hi) * 0.05 || 1;
  const sy = d3.scaleLinear().domain([lo - pad, hi + pad]).range([H - 18, narrow ? 236 : 222]);
  const area = g.append("path").datum(d).attr("d", d3.area<Row>().x((r) => sx(r.year)).y0(H - 18).y1((r) => sy(r.ppm)).curve(d3.curveMonotoneX)).style("fill", ctx.ink(1)).style("opacity", 0.12);
  const line = g.append("path").datum(d).attr("d", d3.line<Row>().x((r) => sx(r.year)).y((r) => sy(r.ppm)).curve(d3.curveMonotoneX)).style("fill", "none").style("stroke", ctx.ink(1)).attr("stroke-width", 2);
  [first, d[d.length - 1]].forEach((r, i) => g.append("text").attr("class", "v").attr("x", sx(r.year)).attr("y", H - 4).attr("text-anchor", i ? "end" : "start").style("font-size", "10px").style("fill", "var(--muted)").text(r.year));
  g.append("text").attr("class", "v").attr("x", sx(first.year) + 4).attr("y", sy(first.ppm) - 8).style("font-size", "10px").style("fill", "var(--muted)").text(f.short(first.ppm));
  const dot = g.append("circle").attr("r", 5).style("fill", ctx.ink(1)).style("stroke", "var(--surface)").attr("stroke-width", 2);
  // hit targets: one thin column per year
  const hit = g.selectAll("rect.h").data(d).join("rect").attr("class", "h").attr("x", (r) => sx(r.year) - (sx(1) - sx(0)) / 2).attr("width", sx(1) - sx(0)).attr("y", narrow ? 226 : 210).attr("height", H - (narrow ? 226 : 210)).style("fill", "transparent");
  const set = (i: number, count = 0) => {
    cur = i; const r = d[i], prev = d[i - 1];
    const write = (v: number) => { big.text(head(v)); unit.attr("x", 24 + (big.node() as SVGTextElement).getComputedTextLength() + 8); };
    if (count) big.transition().duration(count).ease(d3.easeCubicOut).tween("text", () => { const f = d3.interpolateNumber(first.ppm, r.ppm); return (t) => write(f(t)); });
    else write(r.ppm);
    const capT = (hint<string>(ctx, "caption") ?? "{year}").replace("{year}", String(r.year));
    cap.text(narrow && capT.length > 38 ? capT.replace(/^carbon dioxide/, "CO₂").replace(/ average$/, "") : capT); // phones: a shorter caption
    const ch = prev ? r.ppm - prev.ppm : 0;
    badge.set(prev ? sgn(ch) : "first", prev ? `${f.word ? f.word + " " : ""}on ${prev.year}` : "full year", prev ? (ch >= 0 ? "up" : "down") : null);
    since.attr("x", narrow ? 28 : 28 + badge.width() + 12).text(`${sgn(r.ppm - first.ppm)}${f.word ? " " + f.word : ""} since ${first.year}`);
    dot.attr("cx", sx(r.year)).attr("cy", sy(r.ppm));
  };
  set(cur);
  bind(ctx, hit, (r) => ({ label: String(r.year), value: f(r.ppm), note: `${sgn(r.ppm - first.ppm)} since ${first.year}` }), (r) => d.indexOf(r) % 12);
  hit.on("pointerenter.s", (_e, r) => set(d.indexOf(r))).on("pointerleave.s", () => set(d.length - 1));
  ctx.play(d.length, (i) => { set(i); ctx.detail({ label: String(d[i].year), value: f(d[i].ppm) }); }, d.map((r) => String(r.year)));
  ctx.onEnter(() => {
    // count up from 1959's level while the line draws itself across the years
    set(d.length - 1, dur(ctx, 1600));
    const L = (line.node() as SVGPathElement).getTotalLength();
    line.attr("stroke-dasharray", `${L} ${L}`).attr("stroke-dashoffset", L).transition().duration(dur(ctx, 1600)).ease(d3.easeCubicOut).attr("stroke-dashoffset", 0).on("end", () => { line.attr("stroke-dasharray", null); ctx.sound.chime(); });
    area.style("opacity", 0).transition().delay(dur(ctx, 900)).duration(dur(ctx, 700)).style("opacity", 0.12);
  });
};
export default render;
