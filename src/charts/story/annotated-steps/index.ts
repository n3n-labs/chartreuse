import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, dur } from "../../../lib/kit";

type Row = { year: number; cost: number };
const usd = (v: number) => (v >= 10 ? `$${v.toFixed(0)}` : v >= 1 ? `$${v.toFixed(2)}` : `${Math.round(v * 100)}¢`);

const render: ChartRender = (ctx) => {
  const d = (ctx.data as Row[]).slice().sort((a, b) => a.year - b.year), at = (y: number) => d.find((r) => r.year === y)!;
  const first = d[0], last = d[d.length - 1], tenth = d.find((r) => r.cost <= first.cost / 10)!;
  const a8 = at(2008), b12 = at(2012), r04 = at(2004), r07 = at(2007);
  const caps = [
    { from: first.year, to: first.year + 1, head: `${first.year}: ${usd(first.cost)} a watt`, text: `The first year on record: one watt of panel costs ${usd(first.cost)} in today's money.` },
    { from: first.year, to: tenth.year, head: `${tenth.year}: down 90%`, text: `${tenth.year - first.year} years in, the price is ${usd(tenth.cost)}: a tenth of where it started.` },
    { from: r04.year, to: r07.year, head: "A rare rise", text: `Between ${r04.year} and ${r07.year} the price climbs, from ${usd(r04.cost)} to ${usd(r07.cost)}.` },
    { from: a8.year, to: b12.year, head: "The big drop", text: `${usd(a8.cost)} in ${a8.year}, ${usd(b12.cost)} in ${b12.year}: ${Math.round((1 - b12.cost / a8.cost) * 100)}% off in four years.` },
    { from: last.year - 1, to: last.year, head: `${last.year}: ${usd(last.cost)} a watt`, text: `About ${d3.format(",")(Math.round(first.cost / last.cost / 100) * 100)} times cheaper than in ${first.year}.` },
  ];
  const W = 600, H = 350, L = 48, R = 20, T = 14, B = 110, g = ctx.svg(W, H);
  const x = d3.scaleLinear().domain([first.year, last.year]).range([L, W - R]);
  const y = d3.scaleLog().domain([0.1, 200]).range([H - B, T]);
  [0.1, 1, 10, 100].forEach((v) => {
    g.append("line").attr("x1", L).attr("x2", W - R).attr("y1", y(v)).attr("y2", y(v)).style("stroke", "var(--grid)");
    g.append("text").attr("class", "v").attr("x", L - 6).attr("y", y(v) + 4).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text(usd(v));
  });
  axisX(g, x, H - B + 4, 6, (v) => `${v}`);
  const band = g.append("rect").attr("y", T).attr("height", H - B - T).attr("rx", 6).style("fill", ctx.ink(0)).style("opacity", 0.1);
  const line = d3.line<Row>().x((r) => x(r.year)).y((r) => y(r.cost));
  const base = g.append("path").attr("d", line(d)).style("fill", "none").style("stroke", ctx.rest).attr("stroke-width", 2.5);
  const hl = g.append("path").style("fill", "none").style("stroke", ctx.ink(0)).attr("stroke-width", 4).attr("stroke-linecap", "round");
  const pts = g.append("g").selectAll("circle").data(d).join("circle").attr("cx", (r) => x(r.year)).attr("cy", (r) => y(r.cost)).attr("r", 3).style("fill", ctx.rest);
  bind(ctx, pts, (r) => ({ label: `${r.year}`, value: `${usd(r.cost)} per watt`, note: "2024 dollars" }), (r) => (r.year - first.year) % 8);
  const spot = g.append("circle").attr("r", 7).style("fill", ctx.ink(0)).style("stroke", "var(--surface)").attr("stroke-width", 2.5).style("pointer-events", "none");
  // the caption panel under the axis
  const CY = H - B + 34;
  g.append("rect").attr("x", 0).attr("y", CY).attr("width", W).attr("height", 70).attr("rx", 12).style("fill", "var(--hl)");
  const cap = g.append("g").attr("transform", `translate(16,${CY + 26})`);
  const capN = cap.append("text").attr("class", "v").style("font-size", "11px").style("fill", "var(--muted)");
  const capH = cap.append("text").attr("class", "lab").attr("x", 44).style("font-size", "15px").style("font-weight", 700).style("fill", "var(--fg)");
  const capT = cap.append("text").attr("class", "lab").attr("y", 24).style("font-size", "13px");
  let cur = 0;
  const show = (i: number, quiet = false) => {
    cur = (i + caps.length) % caps.length;
    const c = caps[cur], seg = d.filter((r) => r.year >= c.from && r.year <= c.to), t = dur(ctx, 650), end = seg[seg.length - 1];
    band.transition().duration(t).ease(d3.easeCubicInOut).attr("x", x(c.from) - 8).attr("width", x(c.to) - x(c.from) + 16);
    hl.transition().duration(t).attr("d", line(seg)!);
    spot.transition().duration(t).ease(d3.easeCubicInOut).attr("cx", x(end.year)).attr("cy", y(end.cost));
    pts.style("fill", (r) => (r.year >= c.from && r.year <= c.to ? ctx.ink(0) : ctx.rest));
    capN.text(`${cur + 1} / ${caps.length}`); capH.text(c.head); capT.text(c.text);
    if (ctx.reduced) cap.attr("opacity", 1);
    else cap.attr("opacity", 0).attr("transform", `translate(40,${CY + 26})`).transition().duration(350).attr("opacity", 1).attr("transform", `translate(16,${CY + 26})`);
    if (!quiet) { ctx.sound.tick(); ctx.detail({ label: c.head, value: `${usd(end.cost)} per watt in ${end.year}`, note: c.text }); }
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
