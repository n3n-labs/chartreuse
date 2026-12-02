import * as d3 from "d3";
import { feature } from "topojson-client";
import land110 from "world-atlas/land-110m.json";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, dur, num, fillRow } from "../../../lib/kit";

type Row = { country: string; iso3: string; score: number; lon: number; lat: number };
type Data = { year: number; countries: Row[] };

// phones (docs/mobile.md): a ranked list under the drawing, each name above its bar and the value at the bar's end (a helper kept in this file)
const phoneList = <T,>(ctx: Ctx, g: d3.Selection<any, any, any, any>, rows: T[], o: { y: number; W: number; RH: number; head?: string; name: (r: T) => string; v: (r: T) => number; text: (r: T) => string; fill: (r: T) => string; info: (r: T) => { label: string; value: string; note?: string } }) => {
  const m = d3.max(rows, (r) => Math.abs(o.v(r))) || 1, bw = (r: T) => Math.max(2, (Math.abs(o.v(r)) / m) * (o.W - 74)), L = g.append("g");
  if (o.head) L.append("text").attr("class", "lab").attr("x", 2).attr("y", o.y - 10).style("font-weight", 700).text(o.head);
  const row = L.selectAll("g").data(rows).join("g").attr("transform", (_r, i) => `translate(0,${o.y + i * o.RH})`);
  row.append("rect").attr("width", o.W).attr("height", o.RH).style("fill", "transparent");
  row.append("text").attr("class", "lab").attr("x", 2).attr("y", o.RH * 0.42).style("font-size", "12px").text(o.name);
  row.append("rect").attr("x", 2).attr("y", o.RH * 0.5).attr("height", o.RH * 0.36).attr("rx", 3).attr("width", bw).style("fill", o.fill);
  const inside = (r: T) => bw(r) > o.W - 150; // a long bar carries its value inside its end
  row.append("text").attr("class", "v").attr("x", (r) => (inside(r) ? bw(r) - 4 : bw(r) + 8)).attr("y", o.RH * 0.68 + 4).attr("text-anchor", (r) => (inside(r) ? "end" : "start")).style("fill", (r) => (inside(r) ? "var(--fg)" : null)).style("font-size", "12px").text(o.text);
  bind(ctx, row, o.info, (_r, ) => 0);
  return row;
};
const render: ChartRender = (ctx) => {
  const { year, countries } = ctx.data as Data;
  // phones (docs/mobile.md): the map full width with H and L marks only (no isobar numbers), a two-line key, then the highs and lows as a list
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, H = narrow ? 188 : 330, LT = H + 84, NLmax = 10, RH0 = 34;
  const g = ctx.svg(W, H + 40).style("overflow", "hidden");
  const land = feature(land110 as any, (land110 as any).objects.land) as any;
  const proj = d3.geoEqualEarth().rotate([-10, 0]).fitExtent([[4, 4], [W - 4, H]], { type: "Sphere" } as any);
  const path = d3.geoPath(proj);
  // levels from the data: isobars at nice steps across its range (½ point for the example), the sea relaxes to its median
  const f = num(ctx, "score"), [s0, s1] = d3.extent(countries, (c) => c.score) as [number, number], mid = d3.median(countries, (c) => c.score) ?? 0;
  const steps = d3.ticks(s0, s1, 12), step = steps.length > 1 ? steps[1] - steps[0] : 1;
  const major = (v: number) => Math.abs(v / (2 * step) - Math.round(v / (2 * step))) < 1e-6;
  const pts = countries.map((c) => { const [x, y] = proj([c.lon, c.lat])!; return { ...c, x, y }; });
  // the pressure field: a Gaussian-weighted average of nearby countries' scores on a 5px grid; far out at sea it relaxes to the median
  const S = narrow ? 4 : 5, gw = Math.ceil(W / S), gh = Math.ceil(H / S), field = new Float64Array(gw * gh), near = new Float64Array(gw * gh), sig2 = 2 * (26 * W / 600) ** 2;
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const x = i * S, y = j * S; let sum = 0.02 * mid, den = 0.02, nd = Infinity;
    for (const p of pts) { const dd = (p.x - x) ** 2 + (p.y - y) ** 2; nd = Math.min(nd, dd); if (dd > sig2 * 9) continue; const w = Math.exp(-dd / sig2); sum += w * p.score; den += w; }
    field[j * gw + i] = sum / den; near[j * gw + i] = Math.sqrt(nd); }
  const iso = d3.contours().size([gw, gh]).thresholds(steps)(Array.from(field));
  const tr = d3.geoPath(d3.geoIdentity().scale(S));
  const clipId = `wx-${Math.round(Math.random() * 1e9)}`;
  g.append("clipPath").attr("id", clipId).append("path").attr("d", path({ type: "Sphere" } as any)!);
  // sea, land, then isobars inside the globe's outline
  g.append("path").attr("d", path({ type: "Sphere" } as any)!).style("fill", "var(--surface)").style("stroke", "var(--line)");
  g.append("path").attr("d", path(land)!).style("fill", "var(--hl)").style("stroke", "var(--line)").attr("stroke-width", 0.6);
  // warm and cool air: stacked soft fills from one step above the median (blue) and two below it (orange)
  const lows = d3.contours().size([gw, gh]).thresholds(steps.filter((v) => v <= mid - 2 * step).map((v) => -v).sort(d3.ascending))(Array.from(field, (v) => -v));
  const wx = g.append("g").attr("clip-path", `url(#${clipId})`);
  wx.append("g").selectAll("path").data(iso.filter((c) => c.value >= mid + step)).join("path").attr("d", (c) => tr(c as any)).style("fill", ctx.ink(0)).style("fill-opacity", 0.07);
  wx.append("g").selectAll("path").data(lows).join("path").attr("d", (c) => tr(c as any)).style("fill", ctx.ink(1)).style("fill-opacity", 0.07);
  const bars = wx.append("g").selectAll("path").data(iso).join("path").attr("d", (c) => tr(c as any)).style("fill", "none")
    .style("stroke", "var(--fg-2)").attr("stroke-width", (c) => (major(c.value) ? 1.1 : 0.6)).style("opacity", (c) => (major(c.value) ? 0.75 : 0.4));
  // isobar labels: every other level, placed on the line's lowest point
  const isoLab = wx.append("g").style("pointer-events", "none").selectAll("text").data(narrow ? [] : iso.filter((c) => major(c.value) && c.coordinates.length)).join("text")
    .each(function (c) { let best: number[] | null = null; for (const poly of c.coordinates) for (const ring of poly) for (const p of ring) if (p[0] > 8 && p[0] < gw - 8 && p[1] > 6 && p[1] < gh - 6 && near[Math.floor(p[1]) * gw + Math.floor(p[0])] < 40 && (!best || p[1] > best[1])) best = p;
      if (best) d3.select(this).attr("x", best[0] * S).attr("y", best[1] * S + 3); else d3.select(this).remove(); })
    .attr("text-anchor", "middle").style("font-size", "9px").style("font-family", "var(--f-mono)").style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", "3px").text((c) => f.short(c.value));
  // highs and lows: the countries that top (or bottom) everything within ~900 km of map
  const R = 90 * W / 600;
  const peaks = (sign: 1 | -1) => pts.filter((p) => sign * (p.score - mid) > step && pts.every((q) => q === p || Math.hypot(q.x - p.x, q.y - p.y) > R || sign * (p.score - q.score) >= 0)).sort((a, b) => sign * (b.score - a.score)).slice(0, 5);
  const marks = [...peaks(1).map((p) => ({ ...p, kind: "H" as const })), ...peaks(-1).map((p) => ({ ...p, kind: "L" as const }))];
  const dots = g.append("g").selectAll("circle").data(pts).join("circle").attr("cx", (p) => p.x).attr("cy", (p) => p.y).attr("r", 2.2).style("fill", "var(--muted)").style("opacity", 0.7);
  const M = g.append("g").selectAll("g").data(marks).join("g").attr("transform", (m) => `translate(${m.x},${m.y})`);
  M.append("circle").attr("r", narrow ? 10 : 12).style("fill", "var(--surface)").style("stroke", (m) => (m.kind === "H" ? ctx.ink(0) : ctx.ink(1))).attr("stroke-width", 2);
  M.append("text").attr("class", "big").attr("text-anchor", "middle").attr("y", narrow ? 5 : 5.5).style("font-size", narrow ? "13px" : "15px").style("fill", (m) => (m.kind === "H" ? ctx.ink(0) : ctx.ink(1))).text((m) => m.kind);
  if (!narrow) M.append("text").attr("class", "lab").attr("y", (m) => (m.kind === "H" ? -17 : 25)).attr("text-anchor", "middle").style("font-size", "10px").style("font-weight", 600).style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", "3px").text((m) => `${m.country} ${f.short(m.score)}`);
  // key
  const k = g.append("g").attr("transform", `translate(${narrow ? 2 : 12},${H + 24})`), ks = narrow ? "12px" : "10.5px";
  k.append("text").attr("class", "big").style("fill", ctx.ink(0)).style("font-size", "13px").text("H");
  k.append("text").attr("x", 14).style("font-size", ks).text("highest in its region");
  k.append("text").attr("class", "big").attr("x", narrow ? 170 : 150).style("fill", ctx.ink(1)).style("font-size", "13px").text("L");
  k.append("text").attr("x", narrow ? 182 : 162).style("font-size", ks).text("lowest in its region");
  k.append("text").attr("x", narrow ? 0 : 310).attr("y", narrow ? 22 : 0).style("font-size", ks).text(`isobars every ${f(step)}`);

  const info = (p: Row) => ({ label: p.country, value: f(p.score), note: `${year}` });
  if (narrow) { const NL = Math.min(NLmax, marks.length), RH = fillRow(ctx, W, NL, LT + 6, RH0, 56); g.attr("viewBox", `0 0 ${W} ${LT + NL * RH + 6}`);
    phoneList(ctx, g, marks.slice(0, NL), { y: LT, W, RH, head: "The highs (H) and lows (L)", name: (m) => `${m.kind} · ${m.country}`, v: (m) => m.score - s0 + (s1 - s0) * 0.08, text: (m) => f.short(m.score), fill: (m) => ctx.ink(m.kind === "H" ? 0 : 1), info }); }
  bind(ctx, dots.attr("r", 3.2), info, (p) => Math.round(((p.score - s0) / (s1 - s0 || 1)) * 5));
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
