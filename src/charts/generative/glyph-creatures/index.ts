import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Row = { body: string; diameterKm: number; moons: number; dayHours: number; meanTempC: number; distanceFromSunMillionKm: number; rings: boolean };
const KIND: Record<string, number> = { Mercury: 0, Venus: 0, Earth: 0, Mars: 0, Jupiter: 1, Saturn: 1, Uranus: 2, Neptune: 2, Pluto: 3 };
const KINDS = ["Rocky", "Gas giant", "Ice giant", "Dwarf planet"];

const render: ChartRender = (ctx) => {
  const D = ctx.data as Row[];
  const W = 600, cols = 3, cw = W / cols, chH = 176, top = 58, H = top + Math.ceil(D.length / cols) * chH;
  const R = d3.scaleLog().domain([2000, 150000]).range([11, 40]).clamp(true);      // body: diameter
  const LEG = d3.scaleLog().domain([8, 5000]).range([7, 44]).clamp(true);          // legs: length of day
  const g = ctx.svg(W, H);
  const fmt = d3.format(",");

  // the key, read once
  const key = g.append("g").attr("transform", "translate(0,16)");
  [["Body", "diameter"], ["Hairs", "one per moon"], ["Legs", "length of day"], ["Halo", "rings"]].forEach(([a, b], i) => { const t = key.append("text").attr("class", "lab").attr("x", i * 150).style("font-size", "11px");
    t.append("tspan").style("font-weight", 700).text(`${a}: `); t.append("tspan").style("fill", "var(--muted)").text(b); });
  const kk = g.append("g").attr("transform", "translate(0,36)");
  KINDS.forEach((t, i) => { const e = kk.append("g").attr("transform", `translate(${i * 106},0)`); e.append("circle").attr("r", 5).attr("cy", -4).style("fill", ctx.ink(i)); e.append("text").attr("class", "lab").attr("x", 9).style("font-size", "11px").text(t); });

  const cell = g.selectAll("g.c").data(D).join("g").attr("class", "c").attr("transform", (_d, i) => `translate(${(i % cols) * cw + cw / 2},${top + Math.floor(i / cols) * chH + 78})`);
  const crit = cell.append("g").attr("class", "crit");
  crit.each(function (d) {
    const s = d3.select(this), r = R(d.diameterKm), leg = LEG(Math.abs(d.dayHours)), col = ctx.ink(KIND[d.body] ?? 0);
    // legs and feet
    [-1, 1].forEach((k) => { s.append("path").attr("d", `M${k * r * 0.42},${r * 0.8} q${k * 4},${leg * 0.5} ${k * 2},${leg}`).style("fill", "none").style("stroke", col).attr("stroke-width", 3).attr("stroke-linecap", "round");
      s.append("ellipse").attr("cx", k * r * 0.42 + k * 5).attr("cy", r * 0.8 + leg + 1).attr("rx", 5.5).attr("ry", 2.6).style("fill", col); });
    // rings: back half
    if (d.rings) s.append("path").attr("d", `M${-r * 1.55},0 A${r * 1.55},${r * 0.42} 0 0 1 ${r * 1.55},0`).attr("transform", "rotate(-14)").style("fill", "none").style("stroke", col).attr("stroke-width", 2.2).style("opacity", 0.55);
    // fur: one hair per moon
    const n = d.moons, hl = n > 150 ? 7 : n > 50 ? 8 : 9;
    s.append("g").attr("class", "fur").selectAll("line").data(d3.range(n)).join("line")
      .attr("x1", (i) => Math.sin((i / n) * 2 * Math.PI + 0.3) * r).attr("y1", (i) => -Math.cos((i / n) * 2 * Math.PI + 0.3) * r)
      .attr("x2", (i) => Math.sin((i / n) * 2 * Math.PI + 0.3) * (r + hl)).attr("y2", (i) => -Math.cos((i / n) * 2 * Math.PI + 0.3) * (r + hl))
      .style("stroke", col).attr("stroke-width", n > 150 ? 0.8 : 1.4).attr("stroke-linecap", "round");
    s.append("circle").attr("r", r).style("fill", col);
    s.append("circle").attr("r", r * 0.72).attr("cx", -r * 0.12).attr("cy", -r * 0.12).style("fill", "var(--surface)").style("opacity", 0.12);
    // rings: front half
    if (d.rings) s.append("path").attr("d", `M${-r * 1.55},0 A${r * 1.55},${r * 0.42} 0 0 0 ${r * 1.55},0`).attr("transform", "rotate(-14)").style("fill", "none").style("stroke", col).attr("stroke-width", 2.6);
    // face
    const e = Math.max(2.6, r * 0.2), ex = r * 0.34;
    [-1, 1].forEach((k) => { s.append("circle").attr("cx", k * ex).attr("cy", -r * 0.18).attr("r", e).style("fill", "var(--surface)");
      s.append("circle").attr("class", "pupil").attr("cx", k * ex + e * 0.25).attr("cy", -r * 0.15).attr("r", e * 0.5).style("fill", "var(--fg)").style("transform-box", "fill-box").style("transform-origin", "center"); });
    s.append("path").attr("d", `M${-r * 0.22},${r * 0.24} q${r * 0.22},${r * 0.2} ${r * 0.44},0`).style("fill", "none").style("stroke", "var(--surface)").attr("stroke-width", 1.6).attr("stroke-linecap", "round");
  });
  cell.append("text").attr("class", "lab").attr("text-anchor", "middle").attr("y", 74).style("font-weight", 700).style("font-size", "12.5px").text((d) => d.body);
  cell.append("text").attr("class", "v").attr("text-anchor", "middle").attr("y", 89).style("font-size", "10px").style("fill", "var(--muted)")
    .text((d) => `${fmt(d.diameterKm)} km · ${d.moons} ${d.moons === 1 ? "moon" : "moons"} · ${Math.abs(d.dayHours) >= 48 ? `${(Math.abs(d.dayHours) / 24).toFixed(0)} d` : `${Math.abs(d.dayHours)} h`} day`);
  const info = (d: Row) => ({ label: d.body, value: `${fmt(d.diameterKm)} km across · ${d.moons} ${d.moons === 1 ? "moon" : "moons"}`, note: `a day lasts ${fmt(Math.abs(d.dayHours))} hours · ${d.meanTempC}°C on average${d.rings ? " · has rings" : ""}` });
  bind(ctx, cell, info, (d) => D.indexOf(d));
  cell.on("pointerenter.wig", function () { d3.select(this).select(".crit").transition().duration(120).attr("transform", "rotate(-6)").transition().duration(160).attr("transform", "rotate(5)").transition().duration(200).attr("transform", "rotate(0)"); });
  ctx.play(D.length, (i) => { cell.style("opacity", (_d, j) => (j === i ? 1 : 0.25)); ctx.detail(info(D[i])); ctx.sound.pop(i); }, D.map((d) => d.body));

  // a quiet blink now and then
  let blink = 0;
  if (!ctx.reduced) blink = window.setInterval(() => { const c = d3.select(cell.nodes()[Math.floor(Math.random() * D.length)]); c.selectAll(".pupil").transition().duration(90).style("transform", "scaleY(0.1)").transition().duration(120).style("transform", "scaleY(1)"); }, 2600);
  // they hop in, and their fur grows
  ctx.onEnter(() => {
    crit.attr("transform", "translate(0,-40) scale(0.6)").style("opacity", 0).transition().delay((_d, i) => i * 110).duration(dur(ctx, 650)).ease(d3.easeBounceOut).attr("transform", "translate(0,0) scale(1)").style("opacity", 1)
      .on("start", (_d, i) => ctx.sound.pop(i));
    crit.selectAll(".fur").attr("transform", "scale(0.85)").transition().delay(dur(ctx, 900)).duration(dur(ctx, 600)).attr("transform", "scale(1)");
  });
  return () => clearInterval(blink);
};
export default render;
