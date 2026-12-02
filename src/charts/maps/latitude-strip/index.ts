import * as d3 from "d3";
import { feature } from "topojson-client";
import land110 from "world-atlas/land-110m.json";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num } from "../../../lib/kit";

type Q = [number, number, number]; // lon, lat, magnitude
const band = (lat: number) => Math.floor(lat / 5) * 5;
const ns = (b: number) => (b >= 0 ? `${b}–${b + 5}°N` : b + 5 > 0 ? `${-b}°S–${b + 5}°N` : `${-(b + 5)}–${-b}°S`);

const render: ChartRender = (ctx) => {
  const q = ctx.data as Q[], W = 600, MW = 452, H = Math.ceil(MW * 0.487) + 10, g = ctx.svg(W, H + 26);
  const proj = d3.geoEqualEarth().rotate([-160, 0]).fitExtent([[2, 4], [MW - 2, H - 4]], { type: "Sphere" } as any), path = d3.geoPath(proj);
  g.append("path").attr("d", path({ type: "Sphere" } as any)!).style("fill", "var(--hl)").style("stroke", "var(--line)");
  g.append("path").attr("d", path(feature(land110 as any, (land110 as any).objects.land) as any)!).style("fill", ctx.rest).style("opacity", 0.55);
  // dot sizes from the data's own range (as magnitudes 5 to 8.8 did); words from the field's unit
  const f = num(ctx, "[2]"), isMag = f.unit === "magnitude", [m0, m1] = d3.extent(q, (d) => d[2]) as [number, number], u = (m: number) => ((m - m0) / (m1 - m0 || 1)) * 3.8;
  const pts = q.map(([lon, lat, m]) => { const [x, y] = proj([lon, lat])!; return { x, y, m, b: band(lat) }; });
  const dots = g.append("g").style("pointer-events", "none").selectAll("circle").data(pts).join("circle").attr("cx", (p) => p.x).attr("cy", (p) => p.y).attr("r", (p) => 0.8 + u(p.m) * 0.9)
    .style("fill", ctx.ink(1)).style("fill-opacity", 0.45);
  // the strip: every 5° band, sitting exactly at that band's height on the map
  const bands = d3.range(-90, 90, 5).map((b) => ({ b, n: pts.filter((p) => p.b === b).length, y0: proj([160, b + 5])![1], y1: proj([160, b])![1] })).filter((s) => s.y1 - s.y0 > 0.5);
  const SX = MW + 14, x = d3.scaleLinear().domain([0, d3.max(bands, (s) => s.n)!]).range([0, W - SX - 34]);
  // faint guides from the map edge to the strip, every 30°
  [-60, -30, 0, 30, 60].forEach((lat) => { const y = proj([160, lat])![1];
    g.append("line").attr("x1", proj([-20.5, lat])![0]).attr("x2", W).attr("y1", y).attr("y2", y).style("stroke", "var(--grid)").attr("stroke-dasharray", "2 3").style("pointer-events", "none");
    g.append("text").attr("class", "v").attr("x", W).attr("y", y - 3).attr("text-anchor", "end").style("font-size", "9px").style("fill", "var(--muted)").text(lat ? `${Math.abs(lat)}°${lat > 0 ? "N" : "S"}` : "equator"); });
  const bars = g.append("g").selectAll("rect").data(bands).join("rect").attr("x", SX).attr("y", (s) => s.y0 + 0.4).attr("height", (s) => Math.max(0.4, s.y1 - s.y0 - 0.8)).attr("width", (s) => x(s.n)).attr("rx", 1.5)
    .style("fill", ctx.ink(1));
  const peak = bands.reduce((a, b) => (b.n > a.n ? b : a));
  g.append("text").attr("class", "v").attr("x", SX + x(peak.n) + 4).attr("y", (peak.y0 + peak.y1) / 2 + 4).style("font-size", "10.5px").text(peak.n);
  g.append("text").attr("class", "lab").attr("x", W).attr("y", H + 18).attr("text-anchor", "end").style("font-size", "10.5px").style("font-weight", 600).text(isMag ? "quakes per 5°" : "points per 5°");
  const info = (s: (typeof bands)[number]) => ({ label: ns(s.b), value: isMag ? `${s.n} quakes of M${m0}+` : `${s.n} points`, note: isMag ? `${(s.n / q.length * 100).toFixed(1)}% of all ${d3.format(",")(q.length)}` : `${s.n} of all ${d3.format(",")(q.length)}` });
  // hovering a band lights its row of quakes on the map
  const hit = g.append("g").selectAll("rect").data(bands).join("rect").attr("x", 0).attr("width", W).attr("y", (s) => s.y0).attr("height", (s) => s.y1 - s.y0).style("fill", "transparent");
  bind(ctx, hit, info, (s) => Math.min(5, Math.floor(s.n / 60)));
  const light = (b: number | null) => { dots.style("fill", (p) => (b == null || p.b === b ? ctx.ink(1) : ctx.rest)).style("fill-opacity", (p) => (b == null ? 0.45 : p.b === b ? 0.9 : 0.25)); bars.style("fill", (s) => (b == null || s.b === b ? ctx.ink(1) : ctx.rest)); };
  hit.on("pointerenter.l", (_e, s) => light(s.b)).on("pointerleave.l", () => light(null));
  g.append("text").attr("class", "v").attr("x", 4).attr("y", H + 18).style("font-size", "11px").text(isMag ? `${d3.format(",")(q.length)} earthquakes of magnitude ${m0} or more; dot size by magnitude` : `${d3.format(",")(q.length)} points; dot size by ${f.word || "value"}`);
  const busiest = bands.slice().sort((a, b) => b.n - a.n).slice(0, 6);
  ctx.play(busiest.length, (i) => { light(busiest[i].b); ctx.detail(info(busiest[i])); }, busiest.map((s) => ns(s.b)));
  ctx.onEnter(() => {
    // quakes land on the map, then slide sideways into the strip's tally
    dots.style("opacity", 0).transition().delay((_p, i) => (i / pts.length) * dur(ctx, 900)).duration(dur(ctx, 250)).style("opacity", 1);
    bars.attr("width", 0).transition().delay((_s, i) => dur(ctx, 900) + i * dur(ctx, 25)).duration(dur(ctx, 500)).ease(d3.easeCubicOut).attr("width", (s) => x(s.n));
    d3.timeout(() => ctx.sound.play(bands.map((s) => s.n)), dur(ctx, 900));
  });
};
export default render;
