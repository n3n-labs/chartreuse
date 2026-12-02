import * as d3 from "d3";
import { createNoise2D } from "simplex-noise";
import { feature } from "topojson-client";
import land from "world-atlas/land-110m.json";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num } from "../../../lib/kit";

type Quake = { place: string; mag: number; lon: number; lat: number; depth: number; date: string };
type Data = { year: number; quakes: Quake[] };

const rng = (s: number) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)), ((s ^= s >>> 16) >>> 0) / 4294967296);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const render: ChartRender = (ctx) => {
  const D = ctx.data as Data, Q = D.quakes, rand = rng(42), noise = createNoise2D(rng(8));
  const W = 600, H = 300;
  const proj = d3.geoEquirectangular().scale(W / (2 * Math.PI)).translate([W / 2, H / 2]);
  // sizes from the data's own range (u runs 0 to 2.8, as magnitudes 6 to 8.8 did); words from the field's unit
  const f = num(ctx, "mag"), fd = num(ctx, "depth"), isMag = f.unit === "magnitude", [m0, m1] = d3.extent(Q, (d) => d.mag) as [number, number];
  const u = (m: number) => ((m - m0) / (m1 - m0 || 1)) * 2.8, mag = (m: number) => (isMag ? `M${m}` : f.short(m));
  const q = Q.map((d) => { const [x, y] = proj([d.lon, d.lat])!; return { ...d, x, y, w: 0.3 + u(d.mag) * 0.55, s: 6 + u(d.mag) * 7.5 }; });

  // the field: a gentle noise current, plus a swirl around every quake, wider and stronger for bigger ones
  const field = (x: number, y: number) => { const a = noise(x * 0.0045, y * 0.0045) * Math.PI; let vx = Math.cos(a) * 0.35, vy = Math.sin(a) * 0.35, s = 0;
    for (const k of q) { const dx = x - k.x, dy = y - k.y, d2 = dx * dx + dy * dy; if (d2 > 16 * k.s * k.s) continue; const f = k.w * Math.exp(-d2 / (2 * k.s * k.s)); if (f < 0.002) continue; const d = Math.sqrt(d2) + 0.01; vx += (-dy / d) * f * 2.4 - (dx / d) * f * 0.5; vy += (dx / d) * f * 2.4 - (dy / d) * f * 0.5; s += f; }
    return { a: Math.atan2(vy, vx), s }; };
  // thousands of strokes traced through the field
  const STEPS = 26, LEN = 2.3, paths: { pts: [number, number][]; s: number }[] = [];
  for (let gy = 4; gy < H; gy += 6.2) for (let gx = 4; gx < W; gx += 6.2) { let x = gx + (rand() - 0.5) * 5, y = gy + (rand() - 0.5) * 5, s = 0; const pts: [number, number][] = [[x, y]];
    for (let k = 0; k < STEPS; k++) { const f = field(x, y); s = Math.max(s, f.s); x += Math.cos(f.a) * LEN; y += Math.sin(f.a) * LEN; if (x < 0 || x > W || y < 0 || y > H) break; pts.push([x, y]); }
    paths.push({ pts, s }); }

  ctx.el.style.position = "relative";
  const { g: c } = ctx.canvas(W, H);
  const T = ctx.tokens, landF = feature(land as any, (land as any).objects.land) as any;
  const paint = (upTo: number) => {
    c.clearRect(0, 0, W, H);
    c.fillStyle = T.grid; c.beginPath(); d3.geoPath(proj, c)(landF); c.fill();
    c.lineCap = "round"; c.lineWidth = 0.9;
    for (const p of paths) { const hot = p.s > 0.3; c.strokeStyle = hot ? T.ink1 : T.muted; c.globalAlpha = hot ? Math.min(0.9, 0.25 + p.s * 0.7) : 0.2;
      c.beginPath(); c.moveTo(p.pts[0][0], p.pts[0][1]); for (let k = 1; k < Math.min(p.pts.length, upTo + 1); k++) c.lineTo(p.pts[k][0], p.pts[k][1]); c.stroke(); }
    c.globalAlpha = 1; };
  paint(STEPS);

  // quakes on an SVG layer over the canvas, readable by hover
  const g = ctx.svg(W, H).style("position", "absolute").style("left", "0").style("top", "0");
  const dot = g.append("g").selectAll("circle").data(q.slice().sort((a, b) => a.mag - b.mag)).join("circle").attr("cx", (d) => d.x).attr("cy", (d) => d.y).attr("r", (d) => 1.6 + u(d.mag) * 2.6)
    .style("fill", ctx.ink(1)).style("stroke", "var(--surface)").attr("stroke-width", 1);
  const biggest = d3.greatest(q, (d) => d.mag)!;
  g.append("text").attr("class", "lab").attr("x", biggest.x - 10).attr("y", biggest.y - 12).attr("text-anchor", "end").style("font-size", "11px").style("font-weight", 700).text(`${mag(biggest.mag)}, ${biggest.place.replace(/^\d{4} /, "").replace(" Earthquake", "")}`);
  g.append("text").attr("class", "lab").attr("x", 6).attr("y", H - 8).style("font-size", "10.5px").style("fill", "var(--muted)").text(isMag ? `${Q.length} earthquakes of magnitude ${m0} or more in ${D.year}; bigger dots, bigger quakes` : `${Q.length} points in ${D.year}; bigger dots, bigger values`);
  const info = (d: Quake) => ({ label: d.place, value: isMag ? `Magnitude ${d.mag}` : f(d.mag), note: `${d.date} · ${fd(d.depth)} deep` });
  bind(ctx, dot, info, (d) => Math.min(7, Math.round(u(d.mag) * 3)));
  ctx.play(12, (m) => { dot.style("opacity", (d) => (+d.date.slice(5, 7) === m + 1 ? 1 : 0.12)); const s = Q.filter((d) => +d.date.slice(5, 7) === m + 1); ctx.detail({ label: `${MONTHS[m]} ${D.year}`, value: isMag ? `${s.length} quakes of M${m0}+` : `${s.length} points`, note: s.length ? `largest ${mag(d3.max(s, (d) => d.mag)!)}` : "" }); ctx.sound.tick(); }, MONTHS);

  // the strokes grow along the field when the chart comes into view
  let raf = 0;
  ctx.onEnter(() => { const t0 = performance.now(), T = dur(ctx, 2400); if (!T) return; ctx.sound.whoosh(); dot.style("opacity", 0);
    const frame = (now: number) => { const u = Math.min(1, (now - t0) / T); paint(Math.ceil(d3.easeCubicOut(u) * STEPS));
      if (u < 1) raf = requestAnimationFrame(frame); else dot.transition().delay((_d, i) => i * 6).duration(300).style("opacity", 1).on("end", (_d, i) => { if (i === q.length - 1) ctx.sound.chime(); }); };
    raf = requestAnimationFrame(frame); });
  return () => cancelAnimationFrame(raf);
};
export default render;
