import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, gridY, dur, num, domainFor, hint } from "../../../lib/kit";

type Data = { years: number[]; series: { name: string; values: (number | null)[] }[] };

// Push labels apart so none overlap (ys sorted top to bottom, at least `gap` apart, inside lo..hi).
const dodge = (ys: number[], gap: number, lo: number, hi: number) => {
  const o = ys.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y);
  for (let k = 1; k < o.length; k++) o[k].y = Math.max(o[k].y, o[k - 1].y + gap);
  if (o.length && o[o.length - 1].y > hi) { o[o.length - 1].y = hi; for (let k = o.length - 2; k >= 0; k--) o[k].y = Math.min(o[k].y, o[k + 1].y - gap); }
  o.forEach((p) => (p.y = Math.max(lo, p.y)));
  const r: number[] = []; o.forEach((p) => (r[p.i] = p.y)); return r;
};

const render: ChartRender = (ctx) => {
  const { years, series } = ctx.data as Data;
  // phones (docs/mobile.md): a 340-wide drawing, as tall as a portrait video frame allows
  const W = ctx.width < 520 ? 340 : 600, H = ctx.width < 520 && ctx.height ? Math.round(Math.max(350, Math.min(620, (ctx.height * W) / ctx.width - 4))) : 350, L = 34, R = 104, T = 18, B = 30, g = ctx.svg(W, H);
  const x = d3.scaleLinear().domain(d3.extent(years) as [number, number]).range([L, W - R]);
  const f = num(ctx, "values");
  const y = d3.scaleLinear().domain(domainFor(ctx, series.flatMap((s) => s.values.filter((v): v is number => v != null)), "values")).range([H - B, T]);
  gridY(g, y, L, W - R - L, 4, (v) => f.short(v));
  axisX(g, x, H - B + 4, 7, (v) => `${v}`);
  // an optional reference line from meta.hints (the example: 100 per 100 people, "one per person"), drawn only while the field
  // keeps the unit the hint was written for and the value is inside the axis
  const ref = hint<number>(ctx, "refLine"), refLabel = hint<string>(ctx, "refLabel"), refUnit = hint<string>(ctx, "refUnit");
  if (ref != null && (!refUnit || refUnit === f.unit) && ref >= y.domain()[0] && ref <= y.domain()[1]) {
    g.append("line").attr("x1", L).attr("x2", W - R).attr("y1", y(ref)).attr("y2", y(ref)).style("stroke", "var(--muted)").attr("stroke-dasharray", "3 4");
    if (refLabel) g.append("text").attr("x", L + 4).attr("y", y(ref) - 6).style("font-size", "10px").text(refLabel);
  }
  const line = d3.line<number | null>().defined((v) => v != null).x((_v, i) => x(years[i])).y((v) => y(v!)).curve(d3.curveMonotoneX);
  // where the source skips years, a faint dashed bridge joins the known points (nothing is filled in)
  // only across the gaps: a bridge under the whole line strays from the curve on steep bends and shows as stray dots
  const bridges = (s: Data["series"][number]) => { const pts = s.values.map((v, i) => (v == null ? null : [x(years[i]), y(v)] as [number, number])); let d = "", prev: [number, number] | null = null, gap = false;
    for (const p of pts) { if (!p) { gap = !!prev; continue; } if (gap && prev) d += `M${prev[0]},${prev[1]}L${p[0]},${p[1]}`; prev = p; gap = false; } return d; };
  g.append("g").selectAll("path").data(series).join("path").attr("d", bridges).style("fill", "none").style("stroke", (_s, i) => ctx.ink(i)).attr("stroke-width", 1.5).attr("stroke-dasharray", "2 4").style("opacity", 0.7);
  const paths = g.append("g").selectAll("path").data(series).join("path").attr("d", (s) => line(s.values)).style("fill", "none").style("stroke", (_s, i) => ctx.ink(i)).attr("stroke-width", (s) => (s.name === "World" ? 3.5 : 2.2)).attr("stroke-linecap", "round");
  bind(ctx, paths, (s) => ({ label: s.name, value: `${f(s.values[s.values.length - 1]!)} in ${years[years.length - 1]}`, note: `${f(s.values.find((v) => v != null)!)} in ${years[0]}` }), (s) => series.indexOf(s));
  // end labels, dodged
  const last = series.map((s) => y(s.values[s.values.length - 1] ?? 0));
  const ly = dodge(last, 14, T, H - B);
  const ends = g.append("g").selectAll("g").data(series).join("g").attr("transform", (_s, i) => `translate(${W - R + 8},${ly[i]})`);
  ends.append("circle").attr("cx", -8).attr("cy", (_s, i) => last[i] - ly[i]).attr("r", 3.5).style("fill", (_s, i) => ctx.ink(i));
  ends.append("text").attr("class", "lab").attr("x", 2).attr("y", 4).style("font-size", "11px").style("font-weight", (s) => (s.name === "World" ? 700 : 400)).text((s) => s.name);
  // crosshair: a line, a dot per series and a readout card
  const ch = g.append("g").style("pointer-events", "none").style("opacity", 0);
  ch.append("line").attr("y1", T).attr("y2", H - B).style("stroke", "var(--fg)").style("opacity", 0.35);
  const dots = ch.selectAll("circle").data(series).join("circle").attr("r", 4.5).style("fill", (_s, i) => ctx.ink(i)).style("stroke", "var(--surface)").attr("stroke-width", 2);
  const card = ch.append("g");
  const cardBg = card.append("rect").attr("rx", 8).style("fill", "var(--surface)").style("stroke", "var(--line)");
  const cardYear = card.append("text").attr("class", "v").attr("x", 10).attr("y", 18).style("font-size", "12px").style("font-weight", 700);
  const rows = card.selectAll("g.row").data(series).join("g").attr("class", "row");
  rows.append("rect").attr("width", 8).attr("height", 8).attr("rx", 2).attr("x", 10).attr("y", -8).style("fill", (_s, i) => ctx.ink(i));
  const rowName = rows.append("text").attr("class", "lab").attr("x", 24).style("font-size", "11px");
  const rowVal = rows.append("text").attr("class", "v").attr("x", 146).attr("text-anchor", "end").style("font-size", "11px");
  cardBg.attr("width", 156).attr("height", 30 + series.length * 16);
  let cur = -1;
  const at = (i: number, sound = true) => {
    if (i === cur) return; cur = i; const yr = years[i], px = x(yr);
    ch.style("opacity", 1); ch.select("line").attr("x1", px).attr("x2", px);
    dots.attr("cx", px).attr("cy", (s) => (s.values[i] == null ? -99 : y(s.values[i]!))).style("opacity", (s) => (s.values[i] == null ? 0 : 1));
    const order = series.map((s, k) => ({ s, k })).sort((a, b) => (b.s.values[i] ?? -1) - (a.s.values[i] ?? -1));
    rows.attr("transform", (s) => `translate(0,${38 + order.findIndex((o) => o.s === s) * 16})`);
    rowName.text((s) => s.name); rowVal.text((s) => (s.values[i] == null ? "–" : f.short(s.values[i]!)));
    cardYear.text(`${yr}`);
    const cx = px + 14 + 156 > W - R ? px - 14 - 156 : px + 14; card.attr("transform", `translate(${cx},${T})`);
    const top = order[0];
    ctx.detail({ label: `${yr}`, value: `${top.s.name}: ${top.s.values[i] == null ? "–" : f(top.s.values[i]!)}`, note: `${series[0].name}: ${series[0].values[i] == null ? "–" : f(series[0].values[i]!)}` });
    if (sound) ctx.sound.tick();
  };
  const idx = (px: number) => Math.max(0, Math.min(years.length - 1, Math.round(x.invert(px) - years[0])));
  g.append("rect").attr("x", L).attr("y", T).attr("width", W - R - L).attr("height", H - B - T).style("fill", "transparent").style("cursor", "crosshair")
    .on("pointermove pointerdown", (e: PointerEvent) => at(idx(d3.pointer(e, g.node())[0])))
    .on("pointerleave", () => { ch.style("opacity", 0); cur = -1; });
  paths.raise().on("pointermove.ch", (e: PointerEvent) => at(idx(d3.pointer(e, g.node())[0])));
  ctx.onEnter(() => {
    paths.each(function (_s, i) { const p = this as SVGPathElement, n = p.getTotalLength();
      d3.select(p).attr("stroke-dasharray", `${n} ${n}`).attr("stroke-dashoffset", n).transition().duration(dur(ctx, 1400)).delay(i * 120).ease(d3.easeCubicInOut).attr("stroke-dashoffset", 0).on("end", () => d3.select(p).attr("stroke-dasharray", null)); });
    ends.style("opacity", 0).transition().delay((_s, i) => dur(ctx, 1300) + i * 120).duration(dur(ctx, 300)).style("opacity", 1);
  });
};
export default render;
