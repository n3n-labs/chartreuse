import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num } from "../../../lib/kit";

type Row = { level: string; km3: number; note?: string };

const render: ChartRender = (ctx) => {
  const d = (ctx.data as Row[]).slice().sort((a, b) => b.km3 - a.km3);
  // phones (docs/mobile.md): the ball centred on a 340-wide drawing, the names in a list under it, the magnifier under the list
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, avail = narrow && ctx.height ? (ctx.height * W) / ctx.width - 8 : Infinity;
  const d0 = (ctx.data as Row[]).map((v) => v.km3).sort((a, b) => b - a), nB = d0.filter((v) => Math.cbrt(v / d0[0]) * 150 > 8.5).length; // a short frame (9:16) gets a smaller ball
  const Rmax = narrow ? Math.max(96, Math.min(150, (avail - 246 - (nB - 1) * 34) / 2)) : 176, cx = narrow ? W / 2 : 190, floor = narrow ? 2 * Rmax + 30 : 380;
  const nf = d3.format(","), f = num(ctx, "km3");
  // each store gathered into one ball: diameter grows with the cube root of volume. When the unit is a cubic length (km³, m³)
  // the ball's width reads in that length; otherwise only the volume is printed.
  const lenUnit = /³$/.test(f.unit) ? f.unit.replace(/³$/, "") : "";
  const diam = (v: number) => Math.cbrt((6 * v) / Math.PI); // in lenUnit
  const wide = (v: number) => (lenUnit ? `a ball ${nf(Math.round(diam(v)))} ${lenUnit} wide` : f(v));
  const r = (v: number) => (Rmax * diam(v)) / diam(d[0].km3), cut = narrow ? (8.5 * Rmax) / 150 : 10;
  const nBig = d.filter((v) => r(v.km3) > cut).length, mR = narrow ? 64 : 80, LY0 = floor + 28;
  const my = narrow ? LY0 + (nBig - 1) * 34 + 30 + mR : floor - mR - 8, H = narrow ? my + mR + 30 : 410, g = ctx.svg(W, H);
  const shade = (i: number) => `color-mix(in oklab, ${ctx.ink(0)} ${Math.round(22 + (i / (d.length - 1)) * 78)}%, var(--surface))`;
  g.append("line").attr("x1", 6).attr("x2", W - 6).attr("y1", floor).attr("y2", floor).style("stroke", "var(--line)");
  const C = g.append("g").selectAll("circle").data(d).join("circle").attr("cx", cx).attr("cy", (v) => floor - r(v.km3)).attr("r", (v) => r(v.km3)).style("fill", (_v, i) => shade(i)).style("stroke", "var(--surface)").attr("stroke-width", 1);
  // labels for the balls big enough to point at, on the left panel
  const big = d.filter((v) => r(v.km3) > cut);
  const ly = d3.range(big.length).map((i) => (narrow ? LY0 + (i - 1) * 34 : 40 + i * 42));
  const lx = narrow ? 4 : cx + Rmax + 10;
  const lab = g.append("g").selectAll("g").data(big).join("g");
  if (!narrow) lab.append("path").attr("d", (v, i) => { const tx = cx + 8, ty = floor - 2 * r(v.km3); return i === 0 ? "" : `M${tx},${ty}C${tx + 60},${ty} ${cx + Rmax - 40},${ly[i] - 4} ${cx + Rmax + 6},${ly[i] - 4}`; }).style("fill", "none").style("stroke", "var(--muted)").attr("stroke-width", 0.8);
  if (narrow) lab.filter((_v, i) => i > 0).append("rect").attr("x", lx).attr("y", (_v, i) => ly[i + 1] - 10).attr("width", 10).attr("height", 10).attr("rx", 5).style("fill", (v) => shade(d.indexOf(v)));
  lab.append("text").attr("class", "lab").attr("x", (_v, i) => (i === 0 ? cx : lx + (narrow ? 16 : 0))).attr("y", (_v, i) => (i === 0 ? floor - 2 * Rmax + 22 : ly[i])).attr("text-anchor", (_v, i) => (i === 0 ? "middle" : "start")).style("font-weight", 700).style("font-size", "11.5px")
    .style("fill", (_v, i) => (i === 0 ? "var(--fg)" : null)).text((v) => v.level);
  lab.append("text").attr("class", "v").attr("x", (_v, i) => (i === 0 ? cx : lx + (narrow ? 16 : 0))).attr("y", (_v, i) => (i === 0 ? floor - 2 * Rmax + 37 : ly[i] + 14)).attr("text-anchor", (_v, i) => (i === 0 ? "middle" : "start")).style("font-size", "10.5px")
    .style("fill", (_v, i) => (i === 0 ? "var(--fg)" : null)).text((v) => wide(v.km3));
  // a magnifier for the smallest balls, ten times closer
  const Z = narrow ? (9 * 150) / Rmax : 10, mx = narrow ? W / 2 : 482;
  const small = d.filter((v) => r(v.km3) <= cut);
  const mid = `nc-${Math.round(Math.random() * 1e9)}`;
  g.append("clipPath").attr("id", mid).append("circle").attr("cx", mx).attr("cy", my).attr("r", mR);
  g.append("circle").attr("cx", mx).attr("cy", my).attr("r", mR).style("fill", "var(--hl)");
  const mfloor = my + mR - 10;
  const M = g.append("g").attr("clip-path", `url(#${mid})`).selectAll("circle").data(small).join("circle").attr("cx", mx - 24).attr("cy", (v) => mfloor - r(v.km3) * Z).attr("r", (v) => r(v.km3) * Z)
    .style("fill", (v) => shade(d.indexOf(v))).style("stroke", "var(--surface)").attr("stroke-width", 1);
  g.append("circle").attr("cx", mx).attr("cy", my).attr("r", mR).style("fill", "none").style("stroke", "var(--fg-2)").attr("stroke-width", 2);
  g.append("line").attr("x1", mx + mR * 0.7).attr("y1", my + mR * 0.7).attr("x2", mx + mR * 0.7 + 22).attr("y2", my + mR * 0.7 + 22).style("stroke", "var(--fg-2)").attr("stroke-width", 5).attr("stroke-linecap", "round");
  g.append("text").attr("class", "lab").attr("x", mx).attr("y", my - mR - 8).attr("text-anchor", "middle").style("font-size", "11px").style("font-weight", 700).text(`the smallest, ${Z}× closer`);
  const mlab = g.append("g").selectAll("g").data(small).join("g").attr("transform", (v, i) => `translate(${mx - 24 + r(v.km3) * Z + 6},${mfloor - 2 * r(v.km3) * Z + 10 + i * 4})`);
  mlab.append("text").attr("class", "lab").style("font-size", "10.5px").style("font-weight", 700).style("paint-order", "stroke").style("stroke", "var(--hl)").style("stroke-width", "3px").text((v) => v.level);
  mlab.append("text").attr("class", "v").attr("y", 12).style("font-size", "10px").style("paint-order", "stroke").style("stroke", "var(--hl)").style("stroke-width", "3px").text((v) => (lenUnit ? `${nf(Math.round(diam(v.km3)))} ${lenUnit}` : f.short(v.km3)));
  // a dashed pointer from the magnifier to where the small balls sit
  if (!narrow) g.append("path").attr("d", `M${cx + 4},${floor - 6}C${cx + 120},${floor + 4} ${mx - mR - 40},${floor} ${mx - mR + 4},${my + 30}`).style("fill", "none").style("stroke", "var(--muted)").attr("stroke-dasharray", "2 4");

  const info = (v: Row) => ({ label: v.level, value: f(v.km3), note: v === d[0] ? (lenUnit ? wide(v.km3) : undefined) : `${lenUnit ? wide(v.km3) + " · " : ""}1/${nf(Math.round(d[0].km3 / v.km3))} of ${d[0].level.charAt(0).toLowerCase() + d[0].level.slice(1)}` });
  bind(ctx, C, info, (v) => d.indexOf(v));
  bind(ctx, M, info, (v) => d.indexOf(v));
  ctx.play(d.length, (i) => { C.style("opacity", (_v, j) => (j === i ? 1 : 0.3)); M.style("opacity", (v) => (d.indexOf(v) === i ? 1 : 0.3)); ctx.detail(info(d[i])); }, d.map((v) => v.level));
  // the balls grow from the floor, biggest first, then the magnifier focuses
  ctx.onEnter(() => {
    C.attr("r", 0).attr("cy", floor).transition().delay((_v, i) => i * 220).duration(dur(ctx, 800)).ease(d3.easeBackOut.overshoot(1.2)).attr("r", (v) => r(v.km3)).attr("cy", (v) => floor - r(v.km3)).on("start", (_v, i) => ctx.sound.plink(0.3 + i * 0.1));
    M.attr("r", 0).attr("cy", mfloor).transition().delay(dur(ctx, 1600)).duration(dur(ctx, 700)).ease(d3.easeCubicOut).attr("r", (v) => r(v.km3) * Z).attr("cy", (v) => mfloor - r(v.km3) * Z);
  });
};
export default render;
