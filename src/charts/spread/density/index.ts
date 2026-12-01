import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, dur } from "../../../lib/kit";

type Row = { year: number; country: string; years: number };
type Data = { years: number[]; rows: Row[] };

const kde = (vals: number[], grid: number[], bw: number) => grid.map((t) => [t, d3.mean(vals, (v) => Math.exp(-0.5 * ((t - v) / bw) ** 2))! / (bw * Math.sqrt(2 * Math.PI))] as [number, number]);

const render: ChartRender = (ctx) => {
  const { years, rows } = ctx.data as Data;
  const W = 600, H = 320, L = 20, R = 20, T = 66, B = 34, g = ctx.svg(W, H);
  const x = d3.scaleLinear().domain([20, 90]).range([L, W - R]);
  const grid = d3.range(20, 90.25, 0.5);
  const S = years.map((yr, i) => { const v = rows.filter((r) => r.year === yr).map((r) => r.years).sort((a, b) => a - b); return { yr, i, v, med: d3.median(v)!, dens: kde(v, grid, 2.6) }; });
  const y = d3.scaleLinear().domain([0, d3.max(S, (s) => d3.max(s.dens, (p) => p[1]))! * 1.05]).range([H - B, T]);
  axisX(g, x, H - B, 7, (v) => `${v} yrs`);
  const ink = (i: number) => (i === 0 ? ctx.ink(1) : ctx.ink(0));
  const area = (dens: [number, number][]) => d3.area<[number, number]>().curve(d3.curveBasis).x((p) => x(p[0])).y0(H - B).y1((p) => y(p[1]))(dens)!;
  const curve = g.selectAll("path.d").data(S).join("path").attr("class", "d").attr("d", (s) => area(s.dens))
    .style("fill", (s) => ink(s.i)).style("fill-opacity", 0.28).style("stroke", (s) => ink(s.i)).attr("stroke-width", 2);
  // year labels at each curve's peak
  g.selectAll("text.yl").data(S).join("text").attr("class", "v").style("font-size", "13px").style("font-weight", 700).style("fill", (s) => ink(s.i)).attr("text-anchor", "middle")
    .attr("x", (s) => x(d3.greatest(s.dens, (p) => p[1])![0])).attr("y", (s) => y(d3.max(s.dens, (p) => p[1])!) - 8).text((s) => `${s.yr}`);
  bind(ctx, curve, (s) => ({ label: `${s.yr}`, value: `median country ${s.med.toFixed(1)} years`, note: `${s.v.length} countries, from ${s.v[0]} to ${s.v[s.v.length - 1]}` }), (s) => s.i * 4);
  // the movable marker
  const mk = g.append("g").style("cursor", "ew-resize");
  mk.append("line").attr("y1", 22).attr("y2", H - B).style("stroke", "var(--fg)").attr("stroke-width", 1.5);
  mk.append("rect").attr("x", -9).attr("y", H - B - 9).attr("width", 18).attr("height", 18).attr("rx", 9).style("fill", "var(--fg)");
  mk.append("path").attr("d", "M-4,-3 L-7,0 L-4,3 M4,-3 L7,0 L4,3").attr("transform", `translate(0,${H - B})`).style("stroke", "var(--surface)").style("fill", "none").attr("stroke-width", 1.5);
  const mv = mk.append("text").attr("class", "big").attr("y", 16).attr("text-anchor", "middle").style("font-size", "16px");
  const shares = g.append("g");
  const sh = shares.selectAll("text").data(S).join("text").attr("class", "lab").style("font-size", "11px").style("fill", (s) => ink(s.i)).style("font-weight", 600);
  let cur = 65, lastWhole = 65;
  const set = (v: number) => {
    cur = Math.max(30, Math.min(85, v)); const X = x(cur), right = X > W - 170;
    mk.attr("transform", `translate(${X},0)`); mv.text(`${cur.toFixed(0)} years`);
    sh.attr("x", right ? X - 8 : X + 8).attr("text-anchor", right ? "end" : "start").attr("y", (s) => 34 + s.i * 14)
      .text((s) => `${s.yr}: ${Math.round((d3.bisectLeft(s.v, cur) / s.v.length) * 100)}% of countries below`);
    if (Math.round(cur) !== lastWhole) { lastWhole = Math.round(cur); ctx.sound.tick(); }
  };
  set(65);
  const drag = d3.drag<SVGGElement, unknown>().on("drag", (e) => { set(x.invert(e.x)); ctx.detail({ label: `Below ${cur.toFixed(0)} years`, value: S.map((s) => `${s.yr}: ${Math.round((d3.bisectLeft(s.v, cur) / s.v.length) * 100)}%`).join(" · "), note: "share of countries with lower life expectancy" }); });
  mk.call(drag as any);
  g.on("click.marker", (e: MouseEvent) => { if ((e.target as Element).tagName === "svg") set(x.invert(d3.pointer(e)[0])); });
  const stops = [40, 50, 60, 70, 80];
  ctx.play(stops.length, (i) => { set(stops[i]); ctx.detail({ label: `Below ${stops[i]} years`, value: S.map((s) => `${s.yr}: ${Math.round((d3.bisectLeft(s.v, stops[i]) / s.v.length) * 100)}%`).join(" · "), note: "share of countries with lower life expectancy" }); }, stops.map((v) => `${v} yrs`));
  ctx.onEnter(() => {
    const later = curve.filter((s) => s.i === S.length - 1);
    later.attr("d", area(S[0].dens)).transition().delay(dur(ctx, 300)).duration(dur(ctx, 1400)).ease(d3.easeCubicInOut).attr("d", (s) => area(s.dens)).on("start", () => ctx.sound.whoosh());
    d3.transition().delay(dur(ctx, 300)).duration(dur(ctx, 1400)).ease(d3.easeCubicInOut).tween("marker", () => { const i = d3.interpolate(45, 65); return (t: number) => set(i(t)); });
  });
};
export default render;
