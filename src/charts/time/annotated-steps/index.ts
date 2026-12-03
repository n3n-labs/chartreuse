import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, dur, num, fillH } from "../../../lib/kit";

type Row = { year: number; cost: number };

const render: ChartRender = (ctx) => {
  const d = (ctx.data as Row[]).slice().sort((a, b) => a.year - b.year), f = num(ctx, "cost");
  const first = d[0], last = d[d.length - 1], down = last.cost <= first.cost;
  // "times lower/higher" between two values, rounded so big ratios read as round numbers
  const times = (a: number, b: number) => { const r = Math.max(a, b) / Math.min(a, b); return r >= 1000 ? d3.format(",")(Math.round(r / 100) * 100) : r >= 20 ? d3.format(",")(Math.round(r)) : r.toFixed(1); };
  const moreLess = down ? "lower" : "higher";
  // the moments come from the data: a tenth (or ten times) of the start, the longest run against the trend, the steepest stretch
  const tenth = d.find((r) => (down ? r.cost <= first.cost / 10 : r.cost >= first.cost * 10));
  let run = { a: -1, b: -1 };
  for (let i = 1, s0 = -1; i < d.length; i++) {
    const against = down ? d[i].cost > d[i - 1].cost : d[i].cost < d[i - 1].cost;
    if (against) { if (s0 < 0) s0 = i - 1; if (i - s0 > run.b - run.a) run = { a: s0, b: i }; } else s0 = -1;
  }
  const K = Math.min(4, d.length - 1);
  let big = { a: 0, b: K, r: 0 };
  for (let i = 0; i + K < d.length; i++) { const p = d[i].cost, q = d[i + K].cost, r = down ? p / q : q / p; if (p > 0 && q > 0 && r > big.r) big = { a: i, b: i + K, r }; }
  const caps: { from: number; to: number; head: string; text: string }[] = [
    { from: first.year, to: first.year + 1, head: `${first.year}: ${f(first.cost)}`, text: `The first year on record: ${f(first.cost)}.` },
  ];
  if (tenth) caps.push({ from: first.year, to: tenth.year, head: `${tenth.year}: ${down ? "a tenth of the start" : "ten times the start"}`, text: `${tenth.year - first.year} years in, it is ${f(tenth.cost)}: ${down ? "a tenth of" : "ten times"} where it started.` });
  if (run.a >= 0) { const p = d[run.a], q = d[run.b]; caps.push({ from: p.year, to: q.year, head: down ? "A rare rise" : "A rare fall", text: `Between ${p.year} and ${q.year} it ${down ? "climbs" : "falls"}, from ${f(p.cost)} to ${f(q.cost)}.` }); }
  if (big.r > 1) { const p = d[big.a], q = d[big.b]; caps.push({ from: p.year, to: q.year, head: down ? "The big drop" : "The big jump", text: `${f(p.cost)} in ${p.year}, ${f(q.cost)} in ${q.year}: ${times(p.cost, q.cost)} times ${moreLess} in ${q.year - p.year} years.` }); }
  caps.push({ from: last.year - 1, to: last.year, head: `${last.year}: ${f(last.cost)}`, text: `About ${times(first.cost, last.cost)} times ${moreLess} than in ${first.year}.` });
  caps.sort((a, b) => a.to - b.to || a.from - b.from);
  const narrow = ctx.width < 520; // phones (docs/mobile.md): 340 wide, the caption wraps to two lines, the plot fills the height
  const W = narrow ? 340 : 600, H = narrow ? fillH(ctx, 340, 400) : 350, L = narrow ? 40 : 48, R = narrow ? 12 : 20, T = 14, B = narrow ? 128 : 110, g = ctx.svg(W, H);
  const x = d3.scaleLinear().domain([first.year, last.year]).range([L, W - R]);
  // log scale over the data, with a little room; gridlines at the powers of ten inside it
  const pos = d.map((r) => r.cost).filter((v) => v > 0), lo = (d3.min(pos) ?? 1) / 1.6, hi = (d3.max(pos) ?? 10) * 1.6;
  const y = d3.scaleLog().domain([lo, hi]).range([H - B, T]).clamp(true);
  d3.range(Math.ceil(Math.log10(lo)), Math.floor(Math.log10(hi)) + 1).map((e) => 10 ** e).forEach((v) => {
    g.append("line").attr("x1", L).attr("x2", W - R).attr("y1", y(v)).attr("y2", y(v)).style("stroke", "var(--grid)");
    g.append("text").attr("class", "v").attr("x", L - 6).attr("y", y(v) + 4).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text(f.short(v));
  });
  axisX(g, x, H - B + 4, 6, (v) => `${v}`);
  const band = g.append("rect").attr("y", T).attr("height", H - B - T).attr("rx", 6).style("fill", ctx.ink(0)).style("opacity", 0.1);
  const line = d3.line<Row>().x((r) => x(r.year)).y((r) => y(r.cost));
  const base = g.append("path").attr("d", line(d)).style("fill", "none").style("stroke", ctx.rest).attr("stroke-width", 2.5);
  // the bright stretch is the whole line, dashed so only the caption's years show: moving it glides the dash (no
  // reshaping of a path between stretches of different lengths, which wobbled)
  const hl = g.append("path").attr("d", line(d)).style("fill", "none").style("stroke", ctx.ink(0)).attr("stroke-width", 4).attr("stroke-linecap", "round");
  const pts = g.append("g").selectAll("circle").data(d).join("circle").attr("cx", (r) => x(r.year)).attr("cy", (r) => y(r.cost)).attr("r", 3).style("fill", ctx.rest);
  bind(ctx, pts, (r) => ({ label: `${r.year}`, value: f(r.cost) }), (r) => (r.year - first.year) % 8);
  const spot = g.append("circle").attr("r", 7).style("fill", ctx.ink(0)).style("stroke", "var(--surface)").attr("stroke-width", 2.5).style("pointer-events", "none");
  // the caption panel under the axis
  const CY = H - B + 34;
  g.append("rect").attr("x", 0).attr("y", CY).attr("width", W).attr("height", narrow ? 92 : 70).attr("rx", 12).style("fill", "var(--hl)");
  const cap = g.append("g").attr("transform", `translate(16,${CY + 26})`);
  const capN = cap.append("text").attr("class", "v").style("font-size", "11px").style("fill", "var(--muted)");
  const capH = cap.append("text").attr("class", "lab").attr("x", 44).style("font-size", "15px").style("font-weight", 700).style("fill", "var(--fg)");
  const capT = cap.append("text").attr("class", "lab").attr("y", 24).style("font-size", "13px");
  const at: number[] = []; d.forEach((r, i) => at.push(i ? at[i - 1] + Math.hypot(x(r.year) - x(d[i - 1].year), y(r.cost) - y(d[i - 1].cost)) : 0));
  const total = at[at.length - 1] || 1, lenAt = (yr: number) => at[Math.max(0, d.findIndex((r) => r.year >= yr))] ?? total;
  let span = [0, 0], cur = 0;
  const show = (i: number, quiet = false) => {
    cur = (i + caps.length) % caps.length;
    const c = caps[cur], seg = d.filter((r) => r.year >= c.from && r.year <= c.to), t = dur(ctx, 650), end = seg[seg.length - 1];
    band.transition().duration(t).ease(d3.easeCubicInOut).attr("x", x(c.from) - 8).attr("width", x(c.to) - x(c.from) + 16);
    const a1 = lenAt(seg[0].year), b1 = lenAt(end.year), [a0, b0] = span; span = [a1, b1];
    hl.transition().duration(t).ease(d3.easeCubicInOut)
      .attrTween("stroke-dasharray", () => (u: number) => `${Math.max(0.01, b0 + (b1 - b0) * u - (a0 + (a1 - a0) * u))} ${total * 2}`)
      .attrTween("stroke-dashoffset", () => (u: number) => `${-(a0 + (a1 - a0) * u)}`);
    spot.transition().duration(t).ease(d3.easeCubicInOut).attr("cx", x(end.year)).attr("cy", y(end.cost));
    pts.transition().duration(t).ease(d3.easeCubicInOut).attr("r", (r) => (r.year >= c.from && r.year <= c.to ? 3.5 : 3)).on("end", function (r) { d3.select(this).style("fill", r.year >= c.from && r.year <= c.to ? ctx.ink(0) : ctx.rest); });
    capN.text(`${cur + 1} / ${caps.length}`); capH.text(c.head);
    if (narrow) { // two lines of at most ~44 characters (a local helper: the caption is the only wrapped text)
      const w = c.text.split(" "), a: string[] = []; let k = 0; while (k < w.length && [...a, w[k]].join(" ").length <= 44) a.push(w[k++]);
      capT.text(null); capT.append("tspan").attr("x", 0).text(a.join(" ")); capT.append("tspan").attr("x", 0).attr("dy", 17).text(w.slice(k).join(" "));
    } else capT.text(c.text);
    if (ctx.reduced) cap.attr("opacity", 1);
    else cap.attr("opacity", 0).attr("transform", `translate(40,${CY + 26})`).transition().duration(350).attr("opacity", 1).attr("transform", `translate(16,${CY + 26})`);
    if (!quiet) { ctx.sound.tick(); ctx.detail({ label: c.head, value: `${f(end.cost)} in ${end.year}`, note: c.text }); }
  };
  ctx.button("‹ Previous", () => show(cur - 1));
  ctx.button("Next ›", () => show(cur + 1));
  ctx.play(caps.length, (i) => show(i, true), caps.map((c) => c.head));
  show(0, true);
  ctx.onEnter(() => {
    const len = (base.node() as SVGPathElement).getTotalLength();
    base.attr("stroke-dasharray", `${len} ${len}`).attr("stroke-dashoffset", len).transition().duration(dur(ctx, 1200)).ease(d3.easeCubicInOut).attr("stroke-dashoffset", 0).on("end", () => base.attr("stroke-dasharray", null));
  });
};
export default render;
