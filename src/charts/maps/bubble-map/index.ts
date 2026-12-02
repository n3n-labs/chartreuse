import * as d3 from "d3";
import { feature } from "topojson-client";
import land110 from "world-atlas/land-110m.json";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint } from "../../../lib/kit";

type Q = { place: string; mag: number; date: string; lon: number; lat: number; depth: number };
// Energy released, joules (Gutenberg–Richter: log10 E = 1.5 M + 4.8)
const energy = (m: number) => 10 ** (1.5 * m + 4.8);
type Callout = { match: string; label: string };

const render: ChartRender = (ctx) => {
  const q = (ctx.data as Q[]).slice().sort((a, b) => b.mag - a.mag), W = 600, H = 296, narrow = ctx.width < 520, g = ctx.svg(W, H + (narrow ? 92 : 66)).append("g").attr("transform", "translate(0,26)"); // headroom for the giant circle
  const proj = d3.geoEqualEarth().rotate([-150, 0]).fitExtent([[4, 4], [W - 4, H - 4]], { type: "Sphere" } as any), path = d3.geoPath(proj);
  g.append("path").attr("d", path({ type: "Sphere" } as any)!).style("fill", "var(--hl)").style("stroke", "var(--line)");
  g.append("path").attr("d", path(feature(land110 as any, (land110 as any).objects.land) as any)!).style("fill", ctx.rest).style("opacity", 0.6);
  // magnitudes are logarithmic, so their area shows energy released; any other amount is drawn as area = value
  const f = num(ctx, "mag"), isMag = f.unit === "magnitude", size = (v: number) => (isMag ? energy(v) : Math.max(0, v));
  const [m0, m1] = d3.extent(q, (d) => d.mag) as [number, number], band = (v: number) => Math.min(5, Math.floor(((v - m0) / (m1 - m0 || 1)) * 5.99));
  const total = d3.sum(q, (d) => size(d.mag)), maxE = size(q[0].mag);
  let by: "energy" | "mag" = "energy";
  const rE = d3.scaleSqrt().domain([0, maxE || 1]).range([0, isMag ? 62 : 22]), rM = d3.scaleLinear().domain(m0 === m1 ? [m0 - 1, m1 + 1] : [m0, m1]).range([4, 16]);
  const rad = (d: Q) => (by === "energy" ? Math.max(1.6, rE(size(d.mag))) : rM(d.mag));
  const mag = (v: number) => (isMag ? `M${v}` : f.short(v));
  const pts = q.map((d) => { const [x, y] = proj([d.lon, d.lat])!; return { ...d, x, y }; });
  // a circle on the map's edge is nudged in just enough to stay whole
  const cx = (d: (typeof pts)[number]) => Math.max(rad(d), Math.min(W - rad(d), d.x));
  const dots = g.append("g").selectAll("circle").data(pts).join("circle").attr("cx", cx).attr("cy", (d) => d.y).attr("r", rad)
    .style("fill", (d) => (d === pts[0] ? ctx.ink(3) : ctx.ink(1))).style("fill-opacity", 0.55).style("stroke", (d) => (d === pts[0] ? ctx.ink(3) : ctx.ink(1))).attr("stroke-width", 1);
  const info = (d: Q) => ({ label: d.place, value: isMag ? `magnitude ${d.mag}` : f(d.mag), note: isMag ? `${d.date}; ${(energy(d.mag) / total * 100).toFixed(d.mag > 7 ? 1 : 2)}% of the energy of all ${q.length}` : `${d.date}; ${f.short(d.mag)} of ${f(total)} in all` });
  bind(ctx, dots, info, (d) => band(d.mag));
  // name the giant, and any callouts the meta asks for (the deadly Myanmar quake), on the map
  const calls = hint<Callout[]>(ctx, "callouts") || [];
  const short = (p: Q) => calls.find((c) => p.place.includes(c.match))?.label ?? p.place.replace(/^\d{4}\s+/, "").split(",")[0];
  const named = [pts[0], ...calls.map((c) => pts.find((p) => p !== pts[0] && p.place.includes(c.match))).filter((p): p is (typeof pts)[number] => !!p).slice(0, 1)];
  const lab = g.append("g").style("pointer-events", "none").selectAll("text").data(named).join("text").attr("class", "lab")
    .attr("x", (d, i) => (i ? d.x - 12 : d.x + rE(maxE) + 6)).attr("y", (d, i) => (i ? d.y + 22 : d.y + 4)).attr("text-anchor", (_d, i) => (i ? "end" : "start")).style("font-size", "11px").style("font-weight", 600)
    .style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", 3).text((d) => `${short(d)} ${mag(d.mag)}`);
  const share = g.append("text").attr("class", "v").attr("x", 8).attr("y", H + 26).style("font-size", "11px");
  const foot = () => share.text(!isMag ? (by === "energy" ? `Circle area is the value. ${short(pts[0])} alone: ${f.short(q[0].mag)} of ${f(total)} across all ${q.length}` : "Circle radius by value: the biggest look smaller than they are")
    : by === "energy" ? `Circle area is energy released. ${short(pts[0])} alone: ${(maxE / total * 100).toFixed(0)}% of all ${q.length} quakes of M${m0}+` : "Circle size by magnitude: the log scale hides how much bigger the giant was");
  // phones (docs/mobile.md): the note on two lines
  const foot2 = () => { foot(); if (!narrow) return; const t = share.text(), k = t.indexOf(" ", t.length / 2); if (k < 0) return;
    share.text(null); [t.slice(0, k), t.slice(k + 1)].forEach((x, n) => share.append("tspan").attr("x", 8).attr("dy", n ? 22 : 0).text(x)); };
  foot2();
  const set = (m: typeof by) => { by = m; dots.transition().duration(dur(ctx, 700)).ease(d3.easeCubicInOut).attr("r", rad).attr("cx", cx); foot2(); ctx.sound.whoosh(); };
  const b1 = ctx.button(isMag ? "Size by energy" : "Size by area", (b) => { set("energy"); b.setAttribute("aria-pressed", "true"); b2.setAttribute("aria-pressed", "false"); }, true);
  const b2 = ctx.button(isMag ? "Size by magnitude" : "Size by radius", (b) => { set("mag"); b.setAttribute("aria-pressed", "true"); b1.setAttribute("aria-pressed", "false"); }, false);
  const byDate = pts.slice().sort((a, b) => a.date.localeCompare(b.date));
  ctx.play(byDate.length, (i) => { dots.style("opacity", (d) => (byDate.indexOf(d) <= i ? 1 : 0.08)); ctx.detail(info(byDate[i])); }, byDate.map((d) => d.date));
  ctx.onEnter(() => {
    // small quakes pop in first; the giant lands last
    dots.attr("r", 0).transition().delay((_d, i) => (q.length - i) * dur(ctx, 28)).duration(dur(ctx, 500)).ease(d3.easeBackOut.overshoot(1.3)).attr("r", rad);
    lab.style("opacity", 0).transition().delay(dur(ctx, 1500)).duration(dur(ctx, 400)).style("opacity", 1);
    d3.timeout(() => ctx.sound.whoosh(), dur(ctx, 1300));
  });
};
export default render;
