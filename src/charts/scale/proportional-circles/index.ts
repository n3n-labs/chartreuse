import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Body = { body: string; km: number; mass: number };

const render: ChartRender = (ctx) => {
  const d = (ctx.data as Body[]).slice().sort((a, b) => b.km - a.km), earth = d.find((b) => b.body === "Earth")!;
  const W = 600, H = 380, base = H - 14, cx = 196, g = ctx.svg(W, H);
  // true to scale: radius is half the diameter, so each disc's area is the planet's real face
  const r = d3.scaleLinear().domain([0, d[0].km]).range([0, 176]);
  // giants in ink 1, rocky worlds in ink 0, the Moon and Pluto in ink 2
  const kind = (b: Body) => (b.km > 40000 ? 1 : ["Moon", "Pluto"].includes(b.body) ? 2 : 0);
  const disc = g.append("g").selectAll("circle").data(d).join("circle").attr("cx", cx).attr("cy", (b) => base - r(b.km)).attr("r", (b) => r(b.km))
    .style("fill", (b) => ctx.ink(kind(b))).style("fill-opacity", (b) => (b.km > 40000 ? 0.22 : 0.5)).style("stroke", (b) => ctx.ink(kind(b))).attr("stroke-width", 1.2);
  // labels in an even column on the right, joined to each disc's top: tops are in size order, so the leaders never cross
  const top = 18, step = (base - top - 4) / (d.length - 1), lx = 410;
  const lead = g.append("g").style("pointer-events", "none").selectAll("path").data(d).join("path")
    .attr("d", (b, i) => { const y0 = base - 2 * r(b.km), y1 = top + i * step; return `M${cx},${y0}L${cx + 30 + i * 6},${y0}L${lx - 8},${y1}`; })
    .style("fill", "none").style("stroke", "var(--muted)").attr("stroke-width", 0.6).attr("stroke-dasharray", "2 2");
  const lab = g.append("g").selectAll("g").data(d).join("g").attr("transform", (_b, i) => `translate(${lx},${top + i * step + 4})`);
  lab.append("text").attr("class", "lab").style("font-size", "12px").style("font-weight", 600).text((b) => b.body);
  lab.append("text").attr("class", "v").attr("x", 66).style("font-size", "10.5px").text((b) => `${d3.format(",")(b.km)} km`);
  lab.append("text").attr("x", 186).attr("text-anchor", "end").style("font-size", "10.5px").text((b) => (b === earth ? "1 Earth" : `${(b.km / earth.km).toFixed(b.km > earth.km ? 1 : 2)}×`));
  const info = (b: Body) => ({ label: b.body, value: `${d3.format(",")(b.km)} km across`, note: `${(b.km / earth.km).toFixed(2)} Earths wide; ${b.mass} × 10²⁴ kg` });
  bind(ctx, disc, info, (b) => Math.min(5, d.length - 1 - d.indexOf(b)));
  bind(ctx, lab, info, (b) => Math.min(5, d.length - 1 - d.indexOf(b)));
  const light = (b: Body | null) => { disc.style("stroke-width", (x) => (x === b ? 3 : 1.2)); lab.style("opacity", (x) => (!b || x === b ? 1 : 0.4)); };
  disc.on("pointerenter.l", (_e, b) => light(b)).on("pointerleave.l", () => light(null));
  lab.on("pointerenter.l", (_e, b) => light(b)).on("pointerleave.l", () => light(null));
  g.append("line").attr("x1", cx - 186).attr("x2", cx + 186).attr("y1", base).attr("y2", base).style("stroke", "var(--muted)");
  const up = d.slice().reverse();
  ctx.play(up.length, (i) => { disc.style("opacity", (b) => (up.indexOf(b) <= i ? 1 : 0.06)); light(up[i]); ctx.detail(info(up[i])); }, up.map((b) => b.body));
  ctx.onEnter(() => {
    // smallest first: each world inflates from the shared ground point
    disc.attr("r", 0).attr("cy", base).transition().delay((b) => (d.length - 1 - d.indexOf(b)) * dur(ctx, 140)).duration(dur(ctx, 650)).ease(d3.easeBackOut.overshoot(1.1))
      .attr("r", (b) => r(b.km)).attr("cy", (b) => base - r(b.km));
    d.forEach((_b, i) => d3.timeout(() => ctx.sound.pop(Math.min(5, i)), i * dur(ctx, 140)));
  });
};
export default render;
