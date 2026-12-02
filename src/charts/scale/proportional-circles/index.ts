import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num } from "../../../lib/kit";

type Body = { body: string; km: number; mass: number };

const render: ChartRender = (ctx) => {
  const d = (ctx.data as Body[]).slice().sort((a, b) => b.km - a.km);
  // sizes are compared with Earth when it is in the data, else with the median item
  const earth = d.find((b) => b.body === "Earth") ?? d[Math.floor(d.length / 2)];
  const fk = num(ctx, "km"), fm = num(ctx, "mass"), giant = d[0].km * 0.28;
  // phones (docs/mobile.md): the discs centred on a 340-wide drawing, the labels as a list under the ground line (no leaders)
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, RM = narrow ? 160 : 176, cx = narrow ? W / 2 : 196, base = narrow ? 2 * RM + 8 : 366, LR = narrow ? 24 : 0;
  const H = narrow ? base + 22 + d.length * LR : 380, g = ctx.svg(W, H);
  // true to scale: radius is half the diameter, so each disc's area is the planet's real face
  const r = d3.scaleLinear().domain([0, d[0].km]).range([0, RM]);
  // giants in ink 1, rocky worlds in ink 0, the Moon and Pluto in ink 2
  const kind = (b: Body) => (b.km > giant ? 1 : ["Moon", "Pluto"].includes(b.body) ? 2 : 0);
  const disc = g.append("g").selectAll("circle").data(d).join("circle").attr("cx", cx).attr("cy", (b) => base - r(b.km)).attr("r", (b) => r(b.km))
    .style("fill", (b) => ctx.ink(kind(b))).style("fill-opacity", (b) => (b.km > giant ? 0.22 : 0.5)).style("stroke", (b) => ctx.ink(kind(b))).attr("stroke-width", 1.2);
  // labels in an even column on the right, joined to each disc's top: tops are in size order, so the leaders never cross
  const top = narrow ? base + 26 : 18, step = narrow ? LR : (base - top - 4) / (d.length - 1), lx = narrow ? 4 : 410;
  if (!narrow) g.append("g").style("pointer-events", "none").selectAll("path").data(d).join("path")
    .attr("d", (b, i) => { const y0 = base - 2 * r(b.km), y1 = top + i * step; return `M${cx},${y0}L${cx + 30 + i * 6},${y0}L${lx - 8},${y1}`; })
    .style("fill", "none").style("stroke", "var(--muted)").attr("stroke-width", 0.6).attr("stroke-dasharray", "2 2");
  const lab = g.append("g").selectAll("g").data(d).join("g").attr("transform", (_b, i) => `translate(${lx},${top + i * step + 4})`);
  lab.append("text").attr("class", "lab").style("font-size", "12px").style("font-weight", 600).text((b) => b.body);
  lab.append("text").attr("class", "v").attr("x", narrow ? 110 : 66).style("font-size", "10.5px").text((b) => fk(b.km));
  lab.append("text").attr("x", narrow ? W - 8 : 186).attr("text-anchor", "end").style("font-size", "10.5px").text((b) => (b === earth ? `1 ${earth.body}` : `${(b.km / earth.km).toFixed(b.km > earth.km ? 1 : 2)}×`));
  const info = (b: Body) => ({ label: b.body, value: `${fk(b.km)} across`, note: `${(b.km / earth.km).toFixed(2)} × ${earth.body}'s width${Number.isFinite(b.mass) ? `; mass ${fm(b.mass)}` : ""}` });
  bind(ctx, disc, info, (b) => Math.min(5, d.length - 1 - d.indexOf(b)));
  bind(ctx, lab, info, (b) => Math.min(5, d.length - 1 - d.indexOf(b)));
  const light = (b: Body | null) => { disc.style("stroke-width", (x) => (x === b ? 3 : 1.2)); lab.style("opacity", (x) => (!b || x === b ? 1 : 0.4)); };
  disc.on("pointerenter.l", (_e, b) => light(b)).on("pointerleave.l", () => light(null));
  lab.on("pointerenter.l", (_e, b) => light(b)).on("pointerleave.l", () => light(null));
  g.append("line").attr("x1", Math.max(0, cx - 186)).attr("x2", Math.min(W, cx + 186)).attr("y1", base).attr("y2", base).style("stroke", "var(--muted)");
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
