import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint } from "../../../lib/kit";

type Dec = { decade: number | string; births: number; deaths: number; projectedYears?: number };
type Data = { unit?: string; lastEstimate?: number; decades: Dec[] };

const render: ChartRender = (ctx) => {
  const D = ctx.data as Data, Ds = D.decades, W = 600, H = 440, Rr = W - 8, mid = 214, g = ctx.svg(W, H);
  const m = d3.max(Ds, (d) => Math.max(d.births, d.deaths))!, y = d3.scaleLinear().domain([0, m]).range([0, 170]).nice();
  const f = num(ctx, "births"), bn = f.short, tk = y.ticks(3).filter((t) => t > 0);
  const L = Math.max(52, 14 + 6.2 * d3.max(tk, (t) => bn(t).length)!); // room for the widest gridline label
  const x = d3.scaleBand<number | string>().domain(Ds.map((d) => d.decade)).range([L, Rr]).paddingInner(0.28).paddingOuter(0.1);
  const H_ = (k: string, d: string) => hint<string>(ctx, k) ?? d;
  const inV = H_("inWord", "in"), outV = H_("outWord", "out"), inN = H_("inNoun", "in"), outN = H_("outNoun", "out");
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  // periods from the data: any labels in order; their length from hints.periodYears, else the gaps between numeric labels (10 for decades)
  const nums = Ds.map((d) => +d.decade), numeric = nums.every((v) => Number.isFinite(v)), gaps = numeric ? d3.pairs(nums, (a, b) => b - a).filter((v) => v > 0) : [];
  const per = hint<number>(ctx, "periodYears") ?? (gaps.length ? d3.median(gaps)! : 1), dec = numeric && per === 10 && nums.every((v) => v % 10 === 0);
  const lab = (d: Dec) => (dec ? `${d.decade}s` : String(d.decade)), the = dec ? "the " : "", pf = (d: Dec) => Math.min(1, (d.projectedYears ?? 0) / per); // share of the period projected
  // the projection is shaded behind
  const p0 = Ds.find((d) => pf(d) > 0), px = p0 ? x(p0.decade)! + x.bandwidth() * (1 - pf(p0)) : Rr;
  if (p0) g.append("rect").attr("x", px).attr("y", 20).attr("width", Rr - px).attr("height", H - 56).style("fill", "var(--grid)").style("opacity", 0.55);
  const pl = D.lastEstimate != null ? `${H_("projection", "projected")} after ${D.lastEstimate}` : H_("projection", "projected"), pIn = Rr - px > pl.length * 6 + 8; // a narrow shade takes its label right-aligned
  if (p0) g.append("text").attr("class", "lab").attr("x", pIn ? px + 6 : Rr).attr("text-anchor", pIn ? "start" : "end").attr("y", 34).style("font-size", "11px").style("fill", "var(--muted)").text(pl);
  // gridlines at nice steps of the data, both ways
  [...tk.map((t) => -t), ...tk].forEach((v) => { const yy = mid - Math.sign(v) * y(Math.abs(v));
    g.append("line").attr("x1", L).attr("x2", Rr).attr("y1", yy).attr("y2", yy).style("stroke", "var(--grid)");
    g.append("text").attr("class", "v").attr("x", L - 6).attr("y", yy + 3).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text(bn(Math.abs(v))); });
  const col = g.selectAll("g.d").data(Ds).join("g").attr("class", "d");
  const bIn = col.append("rect").attr("x", (d) => x(d.decade)!).attr("width", x.bandwidth()).attr("y", (d) => mid - y(d.births)).attr("height", (d) => y(d.births)).attr("rx", 3).style("fill", ctx.ink(0)).style("opacity", (d) => (pf(d) > 0.5 ? 0.6 : 1));
  const bOut = col.append("rect").attr("x", (d) => x(d.decade)!).attr("width", x.bandwidth()).attr("y", mid).attr("height", (d) => y(d.deaths)).attr("rx", 3).style("fill", ctx.ink(3)).style("opacity", (d) => (pf(d) > 0.5 ? 0.6 : 1));
  g.append("line").attr("x1", L).attr("x2", Rr).attr("y1", mid).attr("y2", mid).style("stroke", "var(--fg-2)");
  g.append("text").attr("class", "lab").attr("x", L).attr("y", 14).style("font-weight", 700).style("fill", ctx.ink(0)).text(`▲ ${cap(inV)}`);
  g.append("text").attr("class", "lab").attr("x", L).attr("y", H - 26).style("font-weight", 700).style("fill", ctx.ink(3)).text(`▼ ${cap(outV)}`);
  // net change: the line that crosses zero
  const net = d3.line<Dec>().x((d) => x(d.decade)! + x.bandwidth() / 2).y((d) => mid - y(Math.abs(d.births - d.deaths)) * Math.sign(d.births - d.deaths)).curve(d3.curveMonotoneX);
  const netPath = g.append("path").datum(Ds).attr("d", net).style("fill", "none").style("stroke", "var(--fg)").attr("stroke-width", 2).attr("stroke-dasharray", "1 4").attr("stroke-linecap", "round");
  const netDot = col.append("circle").attr("cx", (d) => x(d.decade)! + x.bandwidth() / 2).attr("cy", (d) => mid - y(Math.abs(d.births - d.deaths)) * Math.sign(d.births - d.deaths)).attr("r", 3.5).style("fill", "var(--fg)").style("stroke", "var(--surface)").attr("stroke-width", 1.5);
  // two notes: the peak and the crossing
  const peak = Ds.reduce((a, b) => (b.births - b.deaths > a.births - a.deaths ? b : a)), cross = Ds.find((d) => d.deaths > d.births);
  const note = (d: Dec, text: string, dy: number) => { const cx = x(d.decade)! + x.bandwidth() / 2, cy = mid - y(Math.abs(d.births - d.deaths)) * Math.sign(d.births - d.deaths);
    const ty = dy < 0 ? 30 : cy + dy;
    g.append("line").attr("x1", cx).attr("x2", cx).attr("y1", dy < 0 ? cy - 6 : cy + 6).attr("y2", dy < 0 ? ty + 4 : ty - 12).style("stroke", "var(--fg-2)").style("opacity", 0.6);
    g.append("text").attr("class", "lab").attr("x", cx).attr("y", ty).attr("text-anchor", "middle").style("font-size", "11px").style("font-weight", 600).style("paint-order", "stroke").style("stroke", "var(--surface)").attr("stroke-width", 4).text(text); };
  note(peak, `+${bn(peak.births - peak.deaths)} in ${the}${lab(peak)}`, -72);
  if (cross) note(cross, `more ${outN} than ${inN}`, 64);
  g.append("text").attr("class", "lab").attr("x", Rr).attr("y", H - 26).attr("text-anchor", "end").style("font-size", "11px").style("fill", "var(--muted)").text("··· net change");
  // period labels under the chart: every one that fits, else every other or fewer
  const every = Math.max(Ds.length > 8 ? 2 : 1, Math.ceil((d3.max(Ds, (d) => lab(d).length)! * 6.2 + 6) / x.step()));
  g.append("g").selectAll("text").data(Ds).join("text").attr("class", "v").attr("x", (d) => x(d.decade)! + x.bandwidth() / 2).attr("y", H - 8).attr("text-anchor", "middle").style("font-size", "10px").text((d, i) => (i % every === 0 ? lab(d) : ""));

  const info = (d: Dec) => ({ label: `${lab(d)}${pf(d) >= 1 ? " (projected)" : pf(d) ? " (partly projected)" : ""}`, value: `${bn(d.births)} ${inV}, ${bn(d.deaths)} ${outV}${f.word ? " (" + f.word + ")" : ""}`, note: `net ${d.births >= d.deaths ? "+" : "−"}${f(Math.abs(d.births - d.deaths))}` });
  bind(ctx, col, info, (d) => Ds.indexOf(d) % 6);
  col.on("pointerenter.f", function () { col.style("opacity", 0.35); d3.select(this).style("opacity", 1); }).on("pointerleave.f", () => col.style("opacity", 1));

  ctx.onEnter(() => {
    bIn.attr("y", mid).attr("height", 0).transition().duration(dur(ctx, 600)).delay((_d, i) => i * 60).ease(d3.easeCubicOut).attr("y", (d) => mid - y(d.births)).attr("height", (d) => y(d.births));
    bOut.attr("height", 0).transition().duration(dur(ctx, 600)).delay((_d, i) => 200 + i * 60).ease(d3.easeCubicOut).attr("height", (d) => y(d.deaths));
    netPath.style("opacity", 0).transition().delay(dur(ctx, 1300)).duration(dur(ctx, 500)).style("opacity", 1); netDot.style("opacity", 0).transition().delay((_d, i) => dur(ctx, 1300 + i * 40)).style("opacity", 1);
    ctx.sound.whoosh(); });
};
export default render;
