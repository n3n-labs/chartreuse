import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Row = { country: string; happiness: number; happinessYear: number; lifeExpectancy: number; lifeYear: number; gdpPerCapita: number; gdpYear: number };

const render: ChartRender = (ctx) => {
  const D = ctx.data as Row[];
  const W = 600, cols = 4, cw = W / cols, chH = 150, top = 64, H = top + Math.ceil(D.length / cols) * chH;
  const FW = d3.scaleLog().domain([1500, 80000]).range([30, 50]).clamp(true);        // face width: GDP per person
  const SM = d3.scaleLinear().domain([1.5, 8]).range([-13, 13]).clamp(true);         // smile: happiness
  const EY = d3.scaleLinear().domain([54, 85]).range([2.6, 8]).clamp(true);          // eyes: life expectancy
  const g = ctx.svg(W, H);
  const usd = (v: number) => `$${d3.format(",")(v)}`;

  const key = g.append("g").attr("transform", "translate(0,16)");
  [["Smile", "happiness (0–10)"], ["Eyes", "life expectancy"], ["Face width", "GDP per person"]].forEach(([a, b], i) => { const t = key.append("text").attr("class", "lab").attr("x", i * 190).style("font-size", "11px");
    t.append("tspan").style("font-weight", 700).text(`${a}: `); t.append("tspan").style("fill", "var(--muted)").text(b); });
  g.append("text").attr("class", "lab").attr("x", 0).attr("y", 34).style("font-size", "11px").style("fill", "var(--muted)").text("A face reads at a glance but not exactly: hover a face for its numbers.");

  const mouth = (d: Row, k = 1) => { const w = FW(d.gdpPerCapita) * 0.5, c = SM(d.happiness) * k; return `M${-w},10 Q0,${10 + c * 1.6} ${w},10`; };
  let order = D.slice().sort((a, b) => b.happiness - a.happiness);
  const at = (d: Row) => { const i = order.indexOf(d); return `translate(${(i % cols) * cw + cw / 2},${top + Math.floor(i / cols) * chH + 58})`; };
  const face = g.selectAll("g.f").data(D).join("g").attr("class", "f").attr("transform", at);
  face.append("ellipse").attr("rx", (d) => FW(d.gdpPerCapita)).attr("ry", 46).style("fill", ctx.ink(0)).style("fill-opacity", 0.16).style("stroke", ctx.ink(0)).attr("stroke-width", 2);
  // brows tilt with the smile, for expression only
  [-1, 1].forEach((k) => face.append("path").attr("d", (d) => { const t = SM(d.happiness) / 13, x = k * FW(d.gdpPerCapita) * 0.38; return `M${x - 7},${-20 + k * t * 2} L${x + 7},${-20 - k * t * 2}`; }).style("stroke", "var(--fg)").attr("stroke-width", 2).attr("stroke-linecap", "round"));
  [-1, 1].forEach((k) => { face.append("circle").attr("cx", (d) => k * FW(d.gdpPerCapita) * 0.38).attr("cy", -8).attr("r", (d) => EY(d.lifeExpectancy) + 1.5).style("fill", "var(--surface)").style("stroke", "var(--fg)").attr("stroke-width", 1.2);
    face.append("circle").attr("cx", (d) => k * FW(d.gdpPerCapita) * 0.38).attr("cy", -8).attr("r", (d) => EY(d.lifeExpectancy) * 0.55).style("fill", "var(--fg)"); });
  face.append("path").attr("d", "M0,-4 L-3,4 L3,4Z").style("fill", "var(--fg)").style("opacity", 0.5);
  const lips = face.append("path").attr("d", (d) => mouth(d)).style("fill", "none").style("stroke", "var(--fg)").attr("stroke-width", 2.4).attr("stroke-linecap", "round");
  face.append("text").attr("class", "lab").attr("text-anchor", "middle").attr("y", 64).style("font-weight", 700).style("font-size", "12px").text((d) => d.country);
  face.append("text").attr("class", "v").attr("text-anchor", "middle").attr("y", 78).style("font-size", "10px").style("fill", "var(--muted)").text((d) => `${d.happiness} · ${d.lifeExpectancy}y · $${Math.round(d.gdpPerCapita / 1000)}k`);
  const info = (d: Row) => ({ label: d.country, value: `happiness ${d.happiness} of 10`, note: `life expectancy ${d.lifeExpectancy} years (${d.lifeYear}) · ${usd(d.gdpPerCapita)} GDP per person, PPP (${d.gdpYear})` });
  bind(ctx, face, info, (d) => order.indexOf(d));

  const sortBy = (k: keyof Row, label: string) => { order = D.slice().sort((a, b) => (b[k] as number) - (a[k] as number)); face.transition().duration(dur(ctx, 700)).ease(d3.easeCubicInOut).attr("transform", at); ctx.sound.whoosh();
    btns.forEach((b) => b.setAttribute("aria-pressed", String(b.textContent === label))); };
  const btns = [ctx.button("Happiest first", () => sortBy("happiness", "Happiest first"), true), ctx.button("Longest lives first", () => sortBy("lifeExpectancy", "Longest lives first"), false), ctx.button("Richest first", () => sortBy("gdpPerCapita", "Richest first"), false)];
  ctx.play(D.length, (i) => { const d = order[i]; face.style("opacity", (f) => (f === d ? 1 : 0.25)); ctx.detail(info(d)); ctx.sound.pop(i); }, order.map((d) => d.country));
  // faces appear straight-faced, then their expressions arrive
  ctx.onEnter(() => { lips.attr("d", (d) => mouth(d, 0)).transition().delay((_d, i) => 300 + order.indexOf(D[i]) * 70).duration(dur(ctx, 700)).ease(d3.easeBackOut).attr("d", (d) => mouth(d)); ctx.sound.chime(); });
};
export default render;
