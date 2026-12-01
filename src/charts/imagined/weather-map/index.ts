import * as d3 from "d3";
import { feature } from "topojson-client";
import land110 from "world-atlas/land-110m.json";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Row = { country: string; iso3: string; score: number; lon: number; lat: number };
type Data = { year: number; countries: Row[] };

const render: ChartRender = (ctx) => {
  const { year, countries } = ctx.data as Data;
  const W = 600, H = 330, g = ctx.svg(W, H + 40).style("overflow", "hidden");
  const land = feature(land110 as any, (land110 as any).objects.land) as any;
  const proj = d3.geoEqualEarth().rotate([-10, 0]).fitExtent([[4, 4], [W - 4, H]], { type: "Sphere" } as any);
  const path = d3.geoPath(proj);
  const pts = countries.map((c) => { const [x, y] = proj([c.lon, c.lat])!; return { ...c, x, y }; });
  // the pressure field: a Gaussian-weighted average of nearby countries' scores on a 5px grid; far out at sea it relaxes to the world's middle (5.5)
  const S = 5, gw = Math.ceil(W / S), gh = Math.ceil(H / S), field = new Float64Array(gw * gh), near = new Float64Array(gw * gh), sig2 = 2 * 26 * 26;
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const x = i * S, y = j * S; let num = 0.02 * 5.5, den = 0.02, nd = Infinity;
    for (const p of pts) { const dd = (p.x - x) ** 2 + (p.y - y) ** 2; nd = Math.min(nd, dd); if (dd > sig2 * 9) continue; const w = Math.exp(-dd / sig2); num += w * p.score; den += w; }
    field[j * gw + i] = num / den; near[j * gw + i] = Math.sqrt(nd); }
  const steps = d3.range(2, 8.01, 0.5);
  const iso = d3.contours().size([gw, gh]).thresholds(steps)(Array.from(field));
  const tr = d3.geoPath(d3.geoIdentity().scale(S));
  const clipId = `wx-${Math.round(Math.random() * 1e9)}`;
  g.append("clipPath").attr("id", clipId).append("path").attr("d", path({ type: "Sphere" } as any)!);
  // sea, land, then isobars inside the globe's outline
  g.append("path").attr("d", path({ type: "Sphere" } as any)!).style("fill", "var(--surface)").style("stroke", "var(--line)");
  g.append("path").attr("d", path(land)!).style("fill", "var(--hl)").style("stroke", "var(--line)").attr("stroke-width", 0.6);
  // warm and cool air: stacked soft fills above 6 (blue) and below 4.5 (orange)
  const lows = d3.contours().size([gw, gh]).thresholds(d3.range(-4.5, -1.9, 0.5))(Array.from(field, (v) => -v));
  const wx = g.append("g").attr("clip-path", `url(#${clipId})`);
  wx.append("g").selectAll("path").data(iso.filter((c) => c.value >= 6)).join("path").attr("d", (c) => tr(c as any)).style("fill", ctx.ink(0)).style("fill-opacity", 0.07);
  wx.append("g").selectAll("path").data(lows).join("path").attr("d", (c) => tr(c as any)).style("fill", ctx.ink(1)).style("fill-opacity", 0.07);
  const bars = wx.append("g").selectAll("path").data(iso).join("path").attr("d", (c) => tr(c as any)).style("fill", "none")
    .style("stroke", "var(--fg-2)").attr("stroke-width", (c) => (c.value % 1 === 0 ? 1.1 : 0.6)).style("opacity", (c) => (c.value % 1 === 0 ? 0.75 : 0.4));
  // isobar labels: whole numbers, placed on the line's lowest point
  const isoLab = wx.append("g").style("pointer-events", "none").selectAll("text").data(iso.filter((c) => c.value % 1 === 0 && c.coordinates.length)).join("text")
    .each(function (c) { let best: number[] | null = null; for (const poly of c.coordinates) for (const ring of poly) for (const p of ring) if (p[0] > 8 && p[0] < gw - 8 && p[1] > 6 && p[1] < gh - 6 && near[Math.floor(p[1]) * gw + Math.floor(p[0])] < 40 && (!best || p[1] > best[1])) best = p;
      if (best) d3.select(this).attr("x", best[0] * S).attr("y", best[1] * S + 3); else d3.select(this).remove(); })
    .attr("text-anchor", "middle").style("font-size", "9px").style("font-family", "var(--f-mono)").style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", "3px").text((c) => c.value);
  // highs and lows: the countries that top (or bottom) everything within ~900 km of map
  const R = 90;
  const peaks = (sign: 1 | -1) => pts.filter((p) => sign * (p.score - 5.5) > 0.5 && pts.every((q) => q === p || Math.hypot(q.x - p.x, q.y - p.y) > R || sign * (p.score - q.score) >= 0)).sort((a, b) => sign * (b.score - a.score)).slice(0, 5);
  const marks = [...peaks(1).map((p) => ({ ...p, kind: "H" as const })), ...peaks(-1).map((p) => ({ ...p, kind: "L" as const }))];
  const dots = g.append("g").selectAll("circle").data(pts).join("circle").attr("cx", (p) => p.x).attr("cy", (p) => p.y).attr("r", 2.2).style("fill", "var(--muted)").style("opacity", 0.7);
  const M = g.append("g").selectAll("g").data(marks).join("g").attr("transform", (m) => `translate(${m.x},${m.y})`);
  M.append("circle").attr("r", 12).style("fill", "var(--surface)").style("stroke", (m) => (m.kind === "H" ? ctx.ink(0) : ctx.ink(1))).attr("stroke-width", 2);
  M.append("text").attr("class", "big").attr("text-anchor", "middle").attr("y", 5.5).style("font-size", "15px").style("fill", (m) => (m.kind === "H" ? ctx.ink(0) : ctx.ink(1))).text((m) => m.kind);
  M.append("text").attr("class", "lab").attr("y", (m) => (m.kind === "H" ? -17 : 25)).attr("text-anchor", "middle").style("font-size", "10px").style("font-weight", 600).style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", "3px").text((m) => `${m.country} ${m.score.toFixed(1)}`);
  // key
  const k = g.append("g").attr("transform", `translate(12,${H + 24})`);
  k.append("text").attr("class", "big").style("fill", ctx.ink(0)).style("font-size", "13px").text("H");
  k.append("text").attr("x", 14).style("font-size", "10.5px").text("happiest in its region");
  k.append("text").attr("class", "big").attr("x", 150).style("fill", ctx.ink(1)).style("font-size", "13px").text("L");
  k.append("text").attr("x", 162).style("font-size", "10.5px").text("least happy in its region");
  k.append("text").attr("x", 310).style("font-size", "10.5px").text("isobars every ½ point on a 0–10 ladder");

  const info = (p: Row) => ({ label: p.country, value: `${p.score.toFixed(2)} out of 10`, note: `life satisfaction, ${year}` });
  bind(ctx, dots.attr("r", 3.2), info, (p) => Math.round(p.score));
  bind(ctx, M, (m) => ({ ...info(m), note: `${m.kind === "H" ? "a high" : "a low"}: ${m.kind === "H" ? "above" : "below"} every country within reach · ${year}` }), (m) => (m.kind === "H" ? 5 : 0));
  ctx.play(marks.length, (i) => { M.style("opacity", (_m, j) => (j === i ? 1 : 0.25)); ctx.detail(info(marks[i])); }, marks.map((m) => `${m.kind} · ${m.country}`));
  // the forecast draws in: isobars trace themselves, then the highs and lows land
  ctx.onEnter(() => {
    bars.each(function () { const p = this as SVGPathElement, n = p.getTotalLength(); if (!n) return; d3.select(p).attr("stroke-dasharray", `${n} ${n}`).attr("stroke-dashoffset", n).transition().duration(dur(ctx, 1800)).ease(d3.easeCubicInOut).attr("stroke-dashoffset", 0); });
    isoLab.style("opacity", 0).transition().delay(dur(ctx, 1500)).duration(dur(ctx, 400)).style("opacity", 1);
    M.attr("transform", (m) => `translate(${m.x},${m.y}) scale(0.01)`).transition().delay((_m, i) => dur(ctx, 1700) + i * 110).duration(dur(ctx, 420)).ease(d3.easeBackOut.overshoot(2))
      .attr("transform", (m) => `translate(${m.x},${m.y}) scale(1)`).on("start", (_m, i) => ctx.sound.pop(i));
  });
};
export default render;
