import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint } from "../../../lib/kit";

type Row = { planet: string; au: number; radius: number; days: number; insolation: number };

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[];
  const fa = num(ctx, "au"), fr = num(ctx, "radius"), fd = num(ctx, "days"), fi = num(ctx, "insolation");
  const star = hint<string>(ctx, "star"), nameOf = (p: Row) => (star ? `${star} ${p.planet}` : p.planet);
  // phones (docs/mobile.md): 340 wide, the system on top, the year table and the key under it
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, cx = narrow ? 170 : 250, cy = narrow ? 168 : 225, TY = narrow ? cy + 150 : 0;
  const H = narrow ? TY + 20 + d.length * 21 + 8 : 450, g = ctx.svg(W, H);
  const rO = d3.scaleLinear().domain([0, d3.max(d, (p) => p.au)!]).range([0, narrow ? 128 : 205]);
  const rP = (r: number) => r * 7.5;
  const warm = (p: Row) => p.insolation > 1;
  // where a planet would get the same sunlight as Earth: between the two planets either side of 1
  const i1 = d.findIndex((p) => p.insolation < 1), a = d[i1 - 1], b = d[i1];
  const earthAu = a && b ? a.au + ((a.insolation - 1) / (a.insolation - b.insolation)) * (b.au - a.au) : null;
  // the star, its glow, the orbits
  [3, 2, 1.3].forEach((k, j) => g.append("circle").attr("cx", cx).attr("cy", cy).attr("r", 10 * k).style("fill", ctx.ink(1)).style("opacity", 0.08 + j * 0.06));
  g.append("circle").attr("cx", cx).attr("cy", cy).attr("r", 9).style("fill", ctx.ink(1));
  const orbit = g.append("g").selectAll("circle").data(d).join("circle").attr("cx", cx).attr("cy", cy).attr("r", (p) => rO(p.au)).style("fill", "none").style("stroke", "var(--line)").attr("stroke-width", 1);
  if (earthAu) {
    g.append("circle").attr("cx", cx).attr("cy", cy).attr("r", rO(earthAu)).style("fill", "none").style("stroke", ctx.ink(2)).attr("stroke-width", 1.5).attr("stroke-dasharray", "4 4");
    g.append("text").attr("x", cx).attr("y", cy - rO(earthAu) - 6).attr("text-anchor", "middle").style("font-size", "10px").style("fill", ctx.ink(2)).style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", "3px").text("Earth's sunlight");
  }
  // planets start spread round their orbits (their real phases are not in the data)
  const P = g.append("g").selectAll("g").data(d).join("g");
  P.append("circle").attr("r", 13).style("fill", "transparent");
  P.append("circle").attr("r", (p) => rP(p.radius)).style("fill", (p) => (warm(p) ? ctx.ink(1) : ctx.ink(0))).style("stroke", "var(--surface)").attr("stroke-width", 1.5);
  P.append("text").attr("class", "lab").attr("y", (p) => -rP(p.radius) - 4).attr("text-anchor", "middle").style("font-weight", 700).style("font-size", "11px").style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", "3px").text((p) => p.planet);
  const place = (t: number) => P.attr("transform", (p, i) => { const ang = -Math.PI / 2 + i * 0.9 + (t / p.days) * Math.PI * 2; return `translate(${cx + Math.cos(ang) * rO(p.au)},${cy + Math.sin(ang) * rO(p.au)})`; });
  place(0);
  // a side table: the year length of each planet, in Earth days
  const T = g.append("g").attr("transform", narrow ? `translate(8,${TY})` : `translate(${W - 128},${cy - 112})`);
  T.append("text").attr("class", "lab").style("font-weight", 700).style("font-size", "11px").text("A year lasts");
  const tr = T.selectAll("g").data(d).join("g").attr("transform", (_p, i) => `translate(0,${20 + i * 21})`);
  tr.append("circle").attr("r", 4).attr("cx", 4).attr("cy", -4).style("fill", (p) => (warm(p) ? ctx.ink(1) : ctx.ink(0)));
  tr.append("text").attr("class", "lab").attr("x", 14).style("font-size", "11px").text((p) => p.planet);
  tr.append("text").attr("class", "v").attr("x", 120).attr("text-anchor", "end").style("font-size", "11px").text((p) => fd(p.days));
  // key
  const KX = narrow ? 180 : W - 128, KY = narrow ? TY + 74 : cy + 100;
  const k = g.append("g").attr("transform", `translate(${KX},${KY})`);
  k.append("circle").attr("cx", 5).attr("r", 5).style("fill", ctx.ink(1)); k.append("text").attr("x", 14).attr("y", 4).style("font-size", "10.5px").text("more light than Earth");
  k.append("circle").attr("cx", 5).attr("cy", 16).attr("r", 5).style("fill", ctx.ink(0)); k.append("text").attr("x", 14).attr("y", 20).style("font-size", "10.5px").text("less light than Earth");
  g.append("circle").attr("cx", KX + 6).attr("cy", KY - 28).attr("r", rP(1)).style("fill", "none").style("stroke", "var(--muted)").attr("stroke-dasharray", "2 2");
  g.append("text").attr("x", KX + 18).attr("y", KY - 24).style("font-size", "10.5px").text("Earth's size");
  if (narrow) ["whole system is " + fa(d3.max(d, (p) => p.au)! * 2) + " across;", "planets are drawn larger than their orbits"].forEach((t, i) => g.append("text").attr("x", 4).attr("y", 14 + i * 14).style("font-size", "11px").text(t));
  else g.append("text").attr("x", 14).attr("y", 18).style("font-size", "10px").text(`whole system is ${fa(d3.max(d, (p) => p.au)! * 2)} across; planets are drawn larger than their orbits`);

  const info = (p: Row) => ({ label: nameOf(p), value: `${fa(p.au)} from its star, ${fr(p.radius)}`, note: `a year of ${fd(p.days)}; sunlight ${fi(p.insolation)}` });
  bind(ctx, P, info, (p) => d.indexOf(p));
  bind(ctx, tr, info, (p) => d.indexOf(p));
  const focus = (i: number | null) => { P.style("opacity", (_p, j) => (i === null || j === i ? 1 : 0.3)); orbit.style("stroke", (_p, j) => (j === i ? "var(--fg-2)" : "var(--line)")); };
  P.on("pointerenter.hl", (_e, p) => focus(d.indexOf(p))).on("pointerleave.hl", () => focus(null));
  ctx.play(d.length, (i) => { focus(i); ctx.detail(info(d[i])); }, d.map(nameOf));
  // the planets orbit at their real relative speeds: planet b's 1.5-day year takes 4 seconds
  let raf = 0, run = true, t = 0, last = 0;
  const loop = (now: number) => { if (run) { t += ((now - last) / 4000) * d[0].days; place(t); } last = now; raf = requestAnimationFrame(loop); };
  ctx.button("Pause orbits", (btn) => { run = !run; btn.textContent = run ? "Pause orbits" : "Play orbits"; ctx.sound.chime(); }, false);
  ctx.onEnter(() => {
    orbit.attr("r", 0).transition().delay((_p, i) => i * 90).duration(dur(ctx, 700)).ease(d3.easeCubicOut).attr("r", (p) => rO(p.au)).on("end", (_p, i) => i === d.length - 1 && ctx.sound.chime());
    if (!ctx.reduced) { last = performance.now(); raf = requestAnimationFrame(loop); }
  });
  return () => cancelAnimationFrame(raf);
};
export default render;
