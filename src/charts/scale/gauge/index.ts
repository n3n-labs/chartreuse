import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, domainFor, dur, fillH, hint, num } from "../../../lib/kit";

type Row = { year: number; reading: number };
type Span = { a: Row; b: Row; per: number; i: number };

const render: ChartRender = (ctx) => {
  const f = num(ctx, "reading"), d = [...new Map((ctx.data as Row[]).map((r) => [r.year, r])).values()].sort((a, b) => a.year - b.year);
  if (!d.length) throw new Error("No readings, so there is nothing to draw");
  const first = d[0], last = d[d.length - 1], vs = d.map((r) => r.reading), lo = d3.min(vs)!, hi = d3.max(vs)!;
  // the dial's ends: hints.range when every reading fits it, 0 to 100 for shares, else round numbers from the data (from zero
  // unless the readings sit close together far above it)
  const ask = hint<number[]>(ctx, "range"), [min, max] = ask && ask[0] <= lo && ask[1] >= hi ? ask : domainFor(ctx, vs, "reading", { whole: true, zero: d.length < 2 || lo < hi / 2 });
  // the pieces of the dial: hints.bands ([350, 400], or [{ to: 350, label: "…" }]); without them, round numbers only label it
  const bands = (hint<(number | { to: number; label?: string })[]>(ctx, "bands") ?? []).map((b) => (typeof b === "number" ? { to: b, label: "" } : { to: b.to, label: b.label ?? "" })).filter((b) => b.to > min && b.to <= max).sort((a, b) => a.to - b.to);
  const inner = bands.map((b) => b.to).filter((v) => v < max), stops = [min, ...inner, max], nums = inner.length ? stops : d3.ticks(min, max, 4).filter((v) => v >= min && v <= max);

  // how fast the reading moved, in up to six equal stretches of the readings
  const n = d.length - 1, k = Math.min(6, Math.floor(n / 2)), spans: Span[] = k < 3 ? [] : d3.range(k).map((i) => { const a = d[Math.round((i * n) / k)], b = d[Math.round(((i + 1) * n) / k)]; return { a, b, per: (b.reading - a.reading) / (b.year - a.year), i }; });
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, R = narrow ? 114 : 136, side = spans.length > 0, H = narrow ? (side ? fillH(ctx, W, 480, 620) : 300) : 310, cx = side && !narrow ? 180 : W / 2, cy = narrow ? 154 : 178;
  const g = ctx.svg(W, H), TURN = (2 * Math.PI) / 3, ang = d3.scaleLinear().domain([min, max]).range([-TURN, TURN]).clamp(true), at = (v: number, r: number): [number, number] => [Math.sin(ang(v)) * r, -Math.cos(ang(v)) * r];
  const D = g.append("g").attr("transform", `translate(${cx},${cy})`), T = 12, arc = (a: number, b: number) => d3.arc()({ innerRadius: R - T, outerRadius: R, startAngle: Math.min(a, b), endAngle: Math.max(a, b) } as d3.DefaultArcObject)!;

  // the dial, split where one band ends and the next begins
  const track = D.selectAll("path.track").data(stops.slice(1).map((to, i) => ({ from: stops[i], to, label: bands.find((b) => b.to === to)?.label ?? "" }))).join("path").attr("class", "track")
    .attr("d", (s, i) => arc(ang(s.from) + (i ? 0.012 : 0), ang(s.to) - (i < stops.length - 2 ? 0.012 : 0))).style("fill", ctx.rest).style("opacity", 0.55);
  const passed = (v: number) => (first.reading < v ? d.find((r) => r.reading >= v) : undefined);
  bind(ctx, track, (s) => ({ label: s.label || "On the dial", value: `${f.short(s.from)} to ${f(s.to)}`, note: passed(s.to) ? `passed in ${passed(s.to)!.year}` : s.to >= last.reading && s.from < last.reading ? `the ${last.year} reading is here` : undefined }), () => 1);
  // what changed: from the first reading to the latest
  const sweep = D.append("path").attr("d", arc(ang(first.reading), ang(last.reading))).style("fill", ctx.ink(0)).style("pointer-events", "none");
  D.append("g").selectAll("text").data(nums).join("text").attr("class", "v").attr("x", (v) => at(v, R - T - 17)[0]).attr("y", (v) => at(v, R - T - 17)[1] + 4).attr("text-anchor", "middle").style("font-size", "11px").style("fill", "var(--muted)").text((v) => f.short(v));

  // every earlier reading leaves a tick outside the dial: the further apart they stand, the faster it moved
  const ticks = D.append("g").selectAll<SVGGElement, Row>("g").data(d).join("g").attr("transform", (r) => `rotate(${(ang(r.reading) * 180) / Math.PI})`);
  ticks.append("line").attr("y1", -R - 4).attr("y2", (r) => -R - (r === first || r === last ? 14 : 10)).style("stroke", (r) => (r === last ? ctx.ink(0) : "var(--muted)")).attr("stroke-width", (r) => (r === last ? 2.4 : 1.1)).attr("stroke-linecap", "round").style("opacity", (r) => (r === first || r === last ? 1 : 0.65));
  ticks.append("rect").attr("x", -3).attr("width", 6).attr("y", -R - 16).attr("height", 14).style("fill", "transparent");
  const pts = f.format === "percent", sg = (v: number, full = false) => `${v < 0 ? "−" : "+"}${pts ? f.short(Math.abs(v)).replace(/%$/, "") + " pts" : (full ? f : f.short)(Math.abs(v))}`;
  bind(ctx, ticks, (r) => { const j = d.indexOf(r); return { label: `${r.year}`, value: f(r.reading), note: j ? `${sg(r.reading - d[j - 1].reading, true)} since ${d[j - 1].year}` : "the first reading" }; }, (r) => d.indexOf(r) % 8);
  const ends = last === first ? [last] : [first, last], far = Math.abs(ang(last.reading) - ang(first.reading)) > 0.3;
  D.append("g").selectAll("text").data(far ? ends : [last]).join("text").attr("class", "v").each(function (r) { const [px, py] = at(r.reading, R + 22); d3.select(this).attr("x", px).attr("y", py + 4).attr("text-anchor", Math.abs(px) < 20 ? "middle" : px < 0 ? "end" : "start"); })
    .style("font-size", "12px").style("font-weight", (r) => (r === last ? 700 : 500)).style("fill", (r) => (r === last ? ctx.ink(0) : "var(--muted)")).text((r) => r.year);

  // the needle, and the number it reads
  const needle = D.append("g").attr("transform", `rotate(${(ang(last.reading) * 180) / Math.PI})`).style("pointer-events", "none");
  needle.append("path").attr("d", `M-3.2,0L-0.6,${-(R - T - 32)}L0.6,${-(R - T - 32)}L3.2,0Z`).style("fill", ctx.ink(0));
  D.append("circle").attr("r", 7).style("fill", ctx.ink(0));
  const big = D.append("text").attr("class", "big").attr("text-anchor", "middle").attr("y", R * 0.62).style("font-size", "42px").style("fill", ctx.ink(0)).text(f.short(last.reading));
  const yr = D.append("text").attr("class", "lab").attr("text-anchor", "middle").attr("y", R * 0.62 + 20).style("font-size", "12px");
  const cap = (y: number) => `${f.word ? `${f.word}, ` : ""}${y}`; yr.text(cap(last.year));
  const point = (v: number) => { const a = ang(v); needle.attr("transform", `rotate(${(a * 180) / Math.PI})`); sweep.attr("d", arc(ang(first.reading), a)); big.text(f.short(v)); };

  // the pace beside the dial
    const tone = (s: Span) => (s.i === spans.length - 1 ? ctx.ink(0) : ctx.rest);
  const px = narrow ? 18 : 378, pw = narrow ? 304 : 204, pt = narrow ? 296 : 92, pb = narrow ? H - 26 : 248;
  const by = d3.scaleLinear().domain([Math.min(0, d3.min(spans, (s) => s.per) ?? 0), Math.max(0, d3.max(spans, (s) => s.per) ?? 1) || 1]).range([spans.some((s) => s.per < 0) ? pb - 16 : pb, pt + 14]);
  const barY = (s: Span) => Math.min(by(0), by(s.per)), barH = (s: Span) => Math.max(1, Math.abs(by(s.per) - by(0)));
  if (side) {
    const bx = d3.scaleBand<number>().domain(d3.range(spans.length)).range([px, px + pw]).paddingInner(0.26).paddingOuter(0.13);
    g.append("text").attr("class", "lab").attr("x", px + 2).attr("y", pt - 18).style("font-size", "12px").style("font-weight", 600).text(`Average change a year${f.word ? `, ${f.word}` : ""}`);
    const B = g.append("g").selectAll<SVGGElement, Span>("g").data(spans).join("g").attr("transform", (s) => `translate(${bx(s.i)},0)`);
    B.append("rect").attr("class", "pace").attr("width", bx.bandwidth()).attr("rx", 3).attr("y", barY).attr("height", barH).style("fill", tone);
    B.append("text").attr("class", "v").attr("x", bx.bandwidth() / 2).attr("y", (s) => (s.per < 0 ? barY(s) + barH(s) + 14 : barY(s) - 6)).attr("text-anchor", "middle").style("font-size", "11px").style("fill", (s) => (s.i === spans.length - 1 ? ctx.ink(0) : "var(--muted)")).text((s) => `${s.per < 0 ? "−" : s.per > 0 ? "+" : ""}${Math.abs(s.per) >= 100 ? d3.format(".3~s")(Math.abs(s.per)) : d3.format(".2~r")(Math.abs(s.per))}`);
    // the years stand between the bars: each bar covers the stretch from one to the next
    g.append("g").selectAll("text").data([...spans.map((s) => s.a.year), last.year]).join("text").attr("class", "v").attr("x", (_y, i) => px + (i * pw) / spans.length).attr("y", pb + 18).attr("text-anchor", "middle").style("font-size", "11px").style("fill", "var(--muted)").text((y) => y);
    bind(ctx, B, (s) => ({ label: `${s.a.year} to ${s.b.year}`, value: `${sg(s.per, true)} a year`, note: `${f.short(s.a.reading)} → ${f(s.b.reading)}` }), (s) => s.i);
    // phones: the ticks are thinner than a finger, so Play moves the needle through the same stretches
    if (narrow) ctx.play(spans.length, (i) => {
      const s = spans[i], end = i === spans.length - 1; d3.select(needle.node()).interrupt("in"); point(s.b.reading); yr.text(cap(s.b.year));
      B.style("opacity", (q) => (q.i <= i ? 1 : 0.3)); ctx.detail({ label: `${s.a.year} to ${s.b.year}`, value: `${sg(s.per, true)} a year`, note: `${f.short(s.a.reading)} → ${f(s.b.reading)}` });
      if (end && spans.length > 2) ctx.sound.reveal();
    }, spans.map((s) => `${s.b.year}`));
  }

  ctx.onEnter(() => {
    // the needle passes each reading in turn, the same time for each year, so it visibly speeds up or slows down as the readings did
    const ms = dur(ctx, d.length > 1 ? 2400 : 900), years = last.year - first.year, v = d.length > 1 ? d3.scaleLinear().domain(d.map((r) => (r.year - first.year) / years)).range(vs) : d3.scaleLinear().domain([0, 1]).range([min, last.reading]);
    const frac = (y: number) => (years ? (y - first.year) / years : 1);
    point(v(0)); yr.text(cap(first.year));
    needle.transition("in").duration(ms).ease(d3.easeLinear).tween("read", () => (t: number) => { point(v(t)); yr.text(cap(Math.round(first.year + t * years))); }).on("end", () => { point(last.reading); yr.text(cap(last.year)); ctx.sound.reveal(); });
    ticks.style("opacity", 0).transition().duration(dur(ctx, 120)).delay((r) => ms * frac(r.year)).style("opacity", 1);
    g.selectAll<SVGRectElement, Span>("rect.pace").attr("y", by(0)).attr("height", 0).transition().duration(dur(ctx, 380)).delay((s) => ms * frac(s.b.year) * 0.9).ease(d3.easeCubicOut).attr("y", barY).attr("height", barH);
  });
};
export default render;
