import * as d3 from "d3";
import { feature } from "topojson-client";
import land110 from "world-atlas/land-110m.json";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Q = { place: string; mag: number; date: string; lon: number; lat: number; depth: number };
// Energy released, joules (Gutenberg–Richter: log10 E = 1.5 M + 4.8)
const energy = (m: number) => 10 ** (1.5 * m + 4.8);

const render: ChartRender = (ctx) => {
  const q = (ctx.data as Q[]).slice().sort((a, b) => b.mag - a.mag), W = 600, H = 296, narrow = ctx.width < 520, g = ctx.svg(W, H + (narrow ? 92 : 66)).append("g").attr("transform", "translate(0,26)"); // headroom for the giant circle
  const proj = d3.geoEqualEarth().rotate([-150, 0]).fitExtent([[4, 4], [W - 4, H - 4]], { type: "Sphere" } as any), path = d3.geoPath(proj);
  g.append("path").attr("d", path({ type: "Sphere" } as any)!).style("fill", "var(--hl)").style("stroke", "var(--line)");
  g.append("path").attr("d", path(feature(land110 as any, (land110 as any).objects.land) as any)!).style("fill", ctx.rest).style("opacity", 0.6);
  const total = d3.sum(q, (d) => energy(d.mag)), maxE = energy(q[0].mag);
  let by: "energy" | "mag" = "energy";
  const rE = d3.scaleSqrt().domain([0, maxE]).range([0, 62]), rM = d3.scaleLinear().domain([6.5, 8.8]).range([4, 16]);
  const rad = (d: Q) => (by === "energy" ? Math.max(1.6, rE(energy(d.mag))) : rM(d.mag));
  const pts = q.map((d) => { const [x, y] = proj([d.lon, d.lat])!; return { ...d, x, y }; });
  const dots = g.append("g").selectAll("circle").data(pts).join("circle").attr("cx", (d) => d.x).attr("cy", (d) => d.y).attr("r", rad)
    .style("fill", (d) => (d === pts[0] ? ctx.ink(3) : ctx.ink(1))).style("fill-opacity", 0.55).style("stroke", (d) => (d === pts[0] ? ctx.ink(3) : ctx.ink(1))).attr("stroke-width", 1);
  const info = (d: Q) => ({ label: d.place, value: `magnitude ${d.mag}`, note: `${d.date}; ${(energy(d.mag) / total * 100).toFixed(d.mag > 7 ? 1 : 2)}% of the energy of all ${q.length}` });
  bind(ctx, dots, info, (d) => Math.min(5, Math.round((d.mag - 6.5) * 2)));
  // name the giant, and the deadly Myanmar quake, on the map
  const named = [pts[0], pts.find((p) => /Mandalay/.test(p.place))!];
  const lab = g.append("g").style("pointer-events", "none").selectAll("text").data(named).join("text").attr("class", "lab")
    .attr("x", (d, i) => (i ? d.x - 12 : d.x + rE(maxE) + 6)).attr("y", (d, i) => (i ? d.y + 22 : d.y + 4)).attr("text-anchor", (_d, i) => (i ? "end" : "start")).style("font-size", "11px").style("font-weight", 600)
    .style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", 3).text((d, i) => (i ? `Myanmar M${d.mag}` : `Kamchatka M${d.mag}`));
  const share = g.append("text").attr("class", "v").attr("x", 8).attr("y", H + 26).style("font-size", "11px");
  // phones (docs/mobile.md): the note on two short lines
  const foot = () => { const t = by === "energy" ? [`Circle area is energy released.`, `Kamchatka alone: ${(maxE / total * 100).toFixed(0)}% of all ${q.length} quakes of M6.5+`] : ["Circle size by magnitude:", "the log scale hides how much bigger the giant was"];
    if (!narrow) { share.text(t.join(" ")); return; }
    share.text(null); t.forEach((s, i) => share.append("tspan").attr("x", 8).attr("dy", i ? 24 : 0).text(i && by === "energy" ? `Kamchatka: ${(maxE / total * 100).toFixed(0)}% of ${q.length} M6.5+ quakes` : i ? "log scale hides the giant's size" : s)); };
  foot();
  const set = (m: typeof by) => { by = m; dots.transition().duration(dur(ctx, 700)).ease(d3.easeCubicInOut).attr("r", rad); foot(); ctx.sound.whoosh(); };
  const b1 = ctx.button("Size by energy", (b) => { set("energy"); b.setAttribute("aria-pressed", "true"); b2.setAttribute("aria-pressed", "false"); }, true);
  const b2 = ctx.button("Size by magnitude", (b) => { set("mag"); b.setAttribute("aria-pressed", "true"); b1.setAttribute("aria-pressed", "false"); }, false);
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
