import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, dur, num, domainFor, hint, fillH } from "../../../lib/kit";

type Row = { year: number; country: string; years: number };
type Data = { years: number[]; rows: Row[] };

const kde = (vals: number[], grid: number[], bw: number) => grid.map((t) => [t, d3.mean(vals, (v) => Math.exp(-0.5 * ((t - v) / bw) ** 2))! / (bw * Math.sqrt(2 * Math.PI))] as [number, number]);

const render: ChartRender = (ctx) => {
  const { years, rows } = ctx.data as Data;
  const narrow = ctx.width < 520; // phones (docs/mobile.md): 340 wide, the counts below the marker in two fixed lines at the top
  const W = narrow ? 340 : 600, H = narrow ? fillH(ctx, 340, 340) : 320, L = 20, R = 20, T = narrow ? 84 : 66, B = 34, g = ctx.svg(W, H);
  const f = num(ctx, "years"), dom = domainFor(ctx, rows.map((r) => r.years), "years", { zero: false }), span = dom[1] - dom[0];
  const x = d3.scaleLinear().domain(dom).range([L, W - R]);
  const grid = d3.range(0, 141).map((i) => dom[0] + (span * i) / 140), bw = span * 0.037; // bandwidth in proportion to the range (2.6 years for the example)
  const S = years.map((yr, i) => { const v = rows.filter((r) => r.year === yr).map((r) => r.years).sort((a, b) => a - b); return { yr, i, v, med: d3.median(v)!, dens: kde(v, grid, bw) }; });
  const y = d3.scaleLinear().domain([0, d3.max(S, (s) => d3.max(s.dens, (p) => p[1]))! * 1.05]).range([H - B, T]);
  axisX(g, x, H - B, 7, (v) => f.short(v));
  const ink = (i: number) => (i === 0 ? ctx.ink(1) : ctx.ink(0));
  const area = (dens: [number, number][]) => d3.area<[number, number]>().curve(d3.curveBasis).x((p) => x(p[0])).y0(H - B).y1((p) => y(p[1]))(dens)!;
  const curve = g.selectAll("path.d").data(S).join("path").attr("class", "d").attr("d", (s) => area(s.dens))
    .style("fill", (s) => ink(s.i)).style("fill-opacity", 0.28).style("stroke", (s) => ink(s.i)).attr("stroke-width", 2);
  // year labels at each curve's peak
  g.selectAll("text.yl").data(S).join("text").attr("class", "v").style("font-size", "13px").style("font-weight", 700).style("fill", (s) => ink(s.i)).attr("text-anchor", "middle")
    .attr("x", (s) => x(d3.greatest(s.dens, (p) => p[1])![0])).attr("y", (s) => y(d3.max(s.dens, (p) => p[1])!) - 8).text((s) => `${s.yr}`);
  bind(ctx, curve, (s) => ({ label: `${s.yr}`, value: `median country ${f(s.med)}`, note: `${s.v.length} countries, from ${f.short(s.v[0])} to ${f(s.v[s.v.length - 1])}` }), (s) => s.i * 4);
  // the movable marker
  const mk = g.append("g").style("cursor", "ew-resize");
  mk.append("line").attr("y1", narrow ? 70 : 22).attr("y2", H - B).style("stroke", "var(--fg)").attr("stroke-width", 1.5);
  mk.append("rect").attr("x", -9).attr("y", H - B - 9).attr("width", 18).attr("height", 18).attr("rx", 9).style("fill", "var(--fg)");
  mk.append("path").attr("d", "M-4,-3 L-7,0 L-4,3 M4,-3 L7,0 L4,3").attr("transform", `translate(0,${H - B})`).style("stroke", "var(--surface)").style("fill", "none").attr("stroke-width", 1.5);
  const mv = mk.append("text").attr("class", "big").attr("y", narrow ? 66 : 16).attr("text-anchor", "middle").style("font-size", "16px");
  const shares = g.append("g");
  const sh = shares.selectAll("text").data(S).join("text").attr("class", "lab").style("font-size", "11px").style("fill", (s) => ink(s.i)).style("font-weight", 600);
  // the marker stays within the data; it starts at the example's 65 years when that is inside the data, else at the median
  const [lo, hi] = d3.extent(rows, (r) => r.years) as [number, number], step = span / 70;
  const h0 = hint<number>(ctx, "marker"), start = h0 != null && h0 >= lo && h0 <= hi ? h0 : d3.median(rows, (r) => r.years)!;
  const below = (s: (typeof S)[number], v: number) => `${d3.bisectLeft(s.v, v)} of ${s.v.length}`;
  let cur = start, lastStep = Math.round(start / step);
  const set = (v: number) => {
    cur = Math.max(lo, Math.min(hi, v)); const X = x(cur), right = X > W - 210;
    mk.attr("transform", `translate(${X},0)`); mv.text(f(cur));
    if (narrow) sh.attr("x", L).attr("text-anchor", "start").attr("y", (s) => 44 + s.i * 16);
    else sh.attr("x", right ? X - 8 : X + 8).attr("text-anchor", right ? "end" : "start").attr("y", (s) => 34 + s.i * 14);
    sh
      .text((s) => `${s.yr}: ${below(s, cur)} countries below`);
    if (Math.round(cur / step) !== lastStep) { lastStep = Math.round(cur / step); ctx.sound.tick(); }
  };
  set(start);
  const drag = d3.drag<SVGGElement, unknown>().on("drag", (e) => { set(x.invert(e.x)); ctx.detail({ label: `Below ${f(cur)}`, value: S.map((s) => `${s.yr}: ${below(s, cur)}`).join(" · "), note: "countries with a lower value" }); });
  mk.call(drag as any);
  g.on("click.marker", (e: MouseEvent) => { if ((e.target as Element).tagName === "svg") set(x.invert(d3.pointer(e)[0])); });
  const stops = x.ticks(5).filter((v) => v > lo && v < hi);
  ctx.play(stops.length, (i) => { set(stops[i]); ctx.detail({ label: `Below ${f(stops[i])}`, value: S.map((s) => `${s.yr}: ${below(s, stops[i])}`).join(" · "), note: "countries with a lower value" }); }, stops.map((v) => f.short(v)));
  ctx.onEnter(() => {
    const later = curve.filter((s) => s.i === S.length - 1);
    later.attr("d", area(S[0].dens)).transition().delay(dur(ctx, 300)).duration(dur(ctx, 1400)).ease(d3.easeCubicInOut).attr("d", (s) => area(s.dens)).on("start", () => ctx.sound.whoosh());
    d3.transition().delay(dur(ctx, 300)).duration(dur(ctx, 1400)).ease(d3.easeCubicInOut).tween("marker", () => { const i = d3.interpolate(Math.max(lo, start - span * 0.28), start); return (t: number) => set(i(t)); });
  });
};
export default render;
