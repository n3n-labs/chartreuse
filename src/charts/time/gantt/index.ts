import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint, fillRow } from "../../../lib/kit";

type Ep = { type: string; start: string; end: string; seasons: number; peak: number; ongoing: boolean };
type Data = { last: string; episodes: Ep[] };

const render: ChartRender = (ctx) => {
  const { last, episodes } = ctx.data as Data;
  const P = d3.utcParse("%Y-%m");
  // a season labelled by its middle month runs to the end of that month
  // kinds in order of first appearance: the first in ink 1, the second in ink 0 (El Niño, La Niña in the example)
  const types = [...new Set(episodes.map((e) => e.type))], tInk = (k: number) => ctx.ink(k === 0 ? 1 : k === 1 ? 0 : Math.min(5, k));
  const eps = episodes.map((e, i) => ({ ...e, i, a: P(e.start)!, b: d3.utcMonth.offset(P(e.end)!, 1), k: types.indexOf(e.type) }));
  const f = num(ctx, "peak"), fs = num(ctx, "seasons"), sg = (v: number) => `${v > 0 ? "+" : ""}${f.short(v)}`;
  // the timeline starts at a hinted month (1990 in the example) or January of the first episode's year
  const from = P(hint<string>(ctx, "start") ?? "") ?? d3.utcYear.floor(d3.min(eps, (e) => e.a)!);
  const narrow = ctx.width < 520; // phones (docs/mobile.md): 340 wide, rows fill the height, the share of time on its own line, a year every decade
  const R = narrow ? Math.max(60, 44 + 6.6 * d3.max(eps, (e) => `${sg(e.peak)}${e.ongoing ? " so far" : ""}`.length)!) : Math.max(100, 40 + 6.2 * d3.max(eps, (e) => `${sg(e.peak)}${e.ongoing ? " so far" : ""}`.length)!);
  const T = narrow ? 56 : 42, rowH = narrow ? fillRow(ctx, 340, eps.length, T + 30, 22, 34) : 19, L = narrow ? 56 : 74, H = T + eps.length * rowH + 30, W = narrow ? 340 : 600, g = ctx.svg(W, H);
  const x = d3.scaleUtc().domain([from, d3.utcMonth.offset(P(last)!, 6)]).range([L, W - R]);
  const col = (e: { k: number }) => tInk(e.k);
  // key and share of time
  const months = d3.sum(eps, (e) => d3.utcMonth.count(e.a, e.b)), total = d3.utcMonth.count(from, d3.utcMonth.offset(P(last)!, 1));
  const key = g.append("g").attr("transform", `translate(${narrow ? 6 : L},14)`);
  types.map((t, k) => ({ k, t: hint<string>(ctx, t) ? `${t} (${hint<string>(ctx, t)})` : t })).forEach((k, i) => { key.append("rect").attr("x", i * (narrow ? 150 : 120)).attr("y", -9).attr("width", 12).attr("height", 10).attr("rx", 3).style("fill", col(k)); key.append("text").attr("class", "lab").attr("x", i * (narrow ? 150 : 120) + 17).style("font-size", "11px").text(k.t); });
  key.append("text").attr("class", "v").attr("x", narrow ? 0 : W - L - 8).attr("y", narrow ? 20 : 0).attr("text-anchor", narrow ? "start" : "end").style("font-size", "11px").style("font-weight", 700).text(narrow ? `${months} of ${total} months in an episode` : `${months} of ${total} months since ${from.getUTCFullYear()} in an episode`);
  // years down the page
  const yrs = d3.utcYear.range(from, x.domain()[1]).filter((t) => t.getUTCFullYear() % (narrow ? 10 : 5) === 0);
  g.append("g").selectAll("line").data(yrs).join("line").attr("x1", (t) => x(t)).attr("x2", (t) => x(t)).attr("y1", T - 6).attr("y2", H - 26).style("stroke", "var(--grid)");
  g.append("g").selectAll("text").data(yrs).join("text").attr("class", "v").attr("x", (t) => x(t)).attr("y", H - 10).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text((t) => `${t.getUTCFullYear()}`);
  const rows = g.selectAll("g.r").data(eps).join("g").attr("class", "r").attr("transform", (e) => `translate(0,${T + e.i * rowH})`);
  const yrLab = (e: (typeof eps)[number]) => { const a = e.a.getUTCFullYear(), b = d3.utcMonth.offset(e.b, -1).getUTCFullYear(); return a === b ? `${a}` : `${a}–${String(b).slice(2)}`; };
  rows.append("text").attr("class", "v").attr("x", L - 8).attr("y", rowH / 2 + 3).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--fg-2)").text(yrLab);
  // stronger peaks darker; the top quarter of the range in bold
  const [s0, s1] = d3.extent(eps, (e) => Math.abs(e.peak)) as [number, number], strong = 0.75 * s1;
  const strength = d3.scaleLinear().domain([s0, s1 > s0 ? s1 : s0 + 1]).range([0.45, 1]).clamp(true);
  const bars = rows.append("rect").attr("x", (e) => x(e.a)).attr("y", 3).attr("height", rowH - 6).attr("rx", 4).attr("width", (e) => Math.max(3, x(e.b) - x(e.a)))
    .style("fill", col).style("opacity", (e) => strength(Math.abs(e.peak)));
  // ongoing episodes trail off: the end is not known yet
  rows.filter((e) => e.ongoing).append("path").attr("d", (e) => `M${x(e.b)},${rowH / 2} h26`).style("stroke", (e) => col(e)).attr("stroke-width", 3).attr("stroke-dasharray", "3 3");
  rows.append("text").attr("class", "v").attr("x", (e) => x(e.b) + (e.ongoing ? 32 : 6)).attr("y", rowH / 2 + 3).style("font-size", "10px").style("fill", (e) => (Math.abs(e.peak) >= strong ? "var(--fg)" : "var(--muted)")).style("font-weight", (e) => (Math.abs(e.peak) >= strong ? 700 : 400))
    .text((e) => `${sg(e.peak)}${e.ongoing ? " so far" : ""}`);
  const fm = d3.utcFormat("%b %Y");
  bind(ctx, rows, (e) => ({ label: `${e.type}, ${yrLab(e)}`, value: `${fm(e.a)} to ${e.ongoing ? "now" : fm(d3.utcMonth.offset(e.b, -1))}, ${fs(e.seasons)}`, note: `peak ${e.peak > 0 ? "+" : ""}${f(e.peak)}${e.ongoing ? "; still going in the latest data" : ""}` }), (e) => (e.k === 0 ? 6 : 2 + e.k));
  rows.on("pointerenter.f", function () { rows.style("opacity", 0.35); d3.select(this).style("opacity", 1); }).on("pointerleave.f", () => rows.style("opacity", 1));
  ctx.play(eps.length, (i) => { rows.style("opacity", (e) => (e.i === i ? 1 : e.i < i ? 0.55 : 0.15)); const e = eps[i]; ctx.detail({ label: `${e.type}, ${yrLab(e)}`, value: `${fs(e.seasons)}, peak ${e.peak > 0 ? "+" : ""}${f(e.peak)}` }); }, eps.map(yrLab));
  ctx.onEnter(() => bars.attr("width", 0).transition().delay((e) => e.i * dur(ctx, 55)).duration(dur(ctx, 500)).ease(d3.easeCubicOut).attr("width", (e) => Math.max(3, x(e.b) - x(e.a))));
};
export default render;
