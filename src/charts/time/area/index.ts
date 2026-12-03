import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { axisX, gridY, dur, num, hint, fillH, fillRow } from "../../../lib/kit";

type Row = { year: number; gw: number };

const render: ChartRender = (ctx) => {
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide drawing
  const d = ctx.data as Row[], f = num(ctx, "gw");
  const W = narrow ? 340 : 600, H = fillH(ctx, W, 330), L = 44, R = 20, T = 56, B = 30, g = ctx.svg(W, H);
  const x = d3.scaleLinear().domain(d3.extent(d, (r) => r.year) as [number, number]).range([L, W - R]);
  const y = d3.scaleLinear().domain([0, d3.max(d, (r) => r.gw)!]).nice().range([H - B, T]);
  gridY(g, y, L, W - L - R, 4, f.short);
  axisX(g, x, H - B + 4, 6, (v) => `${v}`);
  g.append("text").attr("x", L - 6).attr("y", T - 12).attr("text-anchor", "end").style("font-size", "10px").text(f.word);
  const area = (k: number) => d3.area<Row>().x((r) => x(r.year)).y0(y(0)).y1((r) => y(0) + (y(r.gw) - y(0)) * k).curve(d3.curveMonotoneX);
  const fill = g.append("path").datum(d).attr("d", area(1)(d)).style("fill", ctx.ink(0)).style("opacity", 0.28);
  const edge = g.append("path").datum(d).attr("d", area(1).lineY1()(d)).style("fill", "none").style("stroke", ctx.ink(0)).attr("stroke-width", 2.5);
  // the headline number, typed by code
  const last = d[d.length - 1], ten = d.find((r) => r.year === hint(ctx, "compareYear")) ?? d.find((r) => r.gw > 0) ?? d[0];
  const big = g.append("text").attr("class", "big").attr("x", L + 6).attr("y", T - 22).style("font-size", "30px").text(f(last.gw));
  g.append("text").attr("class", "lab").attr("x", L + 6).attr("y", T - 4).style("font-size", "12px").text(ten.gw > 0 && ten !== last ? `in ${last.year}, ${d3.format(",.2~r")(last.gw / ten.gw)} times the ${f(ten.gw)} of ${ten.year}` : `in ${last.year}`);
  // hover: a reader that snaps to the nearest year
  const hov = g.append("g").style("pointer-events", "none").style("opacity", 0);
  hov.append("line").attr("y1", T).attr("y2", H - B).style("stroke", "var(--fg)").style("opacity", 0.3);
  hov.append("circle").attr("r", 6).style("fill", ctx.ink(0)).style("stroke", "var(--surface)").attr("stroke-width", 2);
  const ht = hov.append("text").attr("class", "v").style("font-size", "12px");
  let cur = -1;
  // glide: Play steps move the reader and the fill's edge smoothly instead of jumping a year at a time
  const show = (i: number, e?: Event, glide = 0) => {
    const r = d[i], px = x(r.year), py = y(r.gw), prev = d[i - 1];
    const mv = <S extends d3.Selection<any, any, any, any>>(s: S) => (glide ? s.transition("step").duration(glide).ease(d3.easeCubicInOut) : s.interrupt("step")) as unknown as S;
    hov.style("opacity", 1); mv(hov.select("line")).attr("x1", px).attr("x2", px); mv(hov.select("circle")).attr("cx", px).attr("cy", py);
    mv(ht).attr("x", px + (px > W - 140 ? -10 : 10)).attr("y", Math.max(T + 10, py - 10)); ht.attr("text-anchor", px > W - 140 ? "end" : "start").text(`${r.year}: ${f(r.gw)}`);
    const x2 = prev ? `${(r.gw / prev.gw).toFixed(2)}× the year before` : "";
    ctx.detail({ label: `${r.year}`, value: f(r.gw), note: x2 });
    if (e) { ctx.tip.show(`${r.year}<br><b>${f(r.gw)}</b>${x2 ? `<br>${x2}` : ""}`, e); }
    if (i !== cur) { cur = i; ctx.sound.pop(Math.round((r.gw / last.gw) * 8)); }
  };
  g.append("rect").attr("x", L).attr("y", T).attr("width", W - L - R).attr("height", H - B - T).style("fill", "transparent").style("cursor", "pointer")
    .on("pointermove pointerdown", (e: PointerEvent) => { const yr = Math.round(x.invert(d3.pointer(e, g.node())[0])); const i = d.findIndex((r) => r.year === yr); if (i >= 0) show(i, e); })
    .on("pointerleave", () => { hov.style("opacity", 0); ctx.tip.hide(); cur = -1; });
  // Play: the area fills year by year
  const clipId = `area-clip-${Math.random().toString(36).slice(2, 8)}`;
  const clipR = g.append("clipPath").attr("id", clipId).append("rect").attr("x", 0).attr("y", 0).attr("height", H).attr("width", W);
  fill.attr("clip-path", `url(#${clipId})`); edge.attr("clip-path", `url(#${clipId})`);
  ctx.play(d.length, (i) => { const t = dur(ctx, 600); clipR.transition("step").duration(t).ease(d3.easeCubicInOut).attr("width", x(d[i].year) + 1); show(i, undefined, t); }, d.map((r) => String(r.year)));
  ctx.onEnter(() => {
    const t = dur(ctx, 1300);
    fill.attr("d", area(0)(d)).transition().duration(t).ease(d3.easeCubicOut).attr("d", area(1)(d));
    edge.attr("d", area(0).lineY1()(d)).transition().duration(t).ease(d3.easeCubicOut).attr("d", area(1).lineY1()(d));
    const n = { v: 0 }; d3.select(n as any).transition().duration(t).tween("count", () => (k: number) => big.text(f(last.gw * k)));
  });
};
export default render;
