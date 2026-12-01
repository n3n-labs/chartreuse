import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type P = { name: string; fromSun: number };
const LIGHT = 299792.458 * 3600; // km/h, the speed of light

const human = (h: number) => {
  if (h < 1 / 60) return `${Math.max(1, Math.round(h * 3600))} s`;
  if (h < 1) return `${Math.round(h * 60)} min`;
  if (h < 48) return `${h.toFixed(h < 10 ? 1 : 0)} hours`;
  const days = h / 24; if (days < 365) return `${days.toFixed(days < 10 ? 1 : 0)} days`;
  const y = days / 365.25; return y < 10 ? `${y.toFixed(1)} years` : `${d3.format(",")(Math.round(y))} years`;
};
const unit = (h: number) => (h < 1 ? 0 : h < 48 ? 1 : h < 24 * 365 ? 2 : 3);

const render: ChartRender = (ctx) => {
  const raw = ctx.data as P[], earth = raw.find((p) => p.name === "Earth")!.fromSun;
  const d = raw.filter((p) => p.name !== "Earth").map((p) => ({ name: p.name, km: (p.name === "Moon" ? p.fromSun : Math.abs(p.fromSun - earth)) * 1e6 })).sort((a, b) => a.km - b.km);
  const W = 600, RH = 30, T = 70, L = 76, R = 96, H = T + d.length * RH + 30, g = ctx.svg(W, H);
  // time axis: hours, log scale from a second to a million years
  const x = d3.scaleLog().domain([1 / 3600, 24 * 365.25 * 1e6]).range([L, W - R]).clamp(true);
  const ticks = [[1 / 60, "1 min"], [1, "1 h"], [24, "1 day"], [24 * 365.25, "1 yr"], [24 * 365.25 * 100, "100 yr"], [24 * 365.25 * 1e4, "10,000 yr"]] as [number, string][];
  g.append("g").selectAll("line").data(ticks).join("line").attr("x1", (t) => x(t[0])).attr("x2", (t) => x(t[0])).attr("y1", T - 6).attr("y2", H - 24).style("stroke", "var(--grid)");
  g.append("g").selectAll("text").data(ticks).join("text").attr("class", "v").attr("x", (t) => x(t[0])).attr("y", H - 8).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text((t) => t[1]);
  // the sentence with the live number
  const s = g.append("text").attr("class", "lab").attr("x", 0).attr("y", 26).style("font-size", "17px").style("fill", "var(--fg)");
  s.append("tspan").text("If you travel at ");
  const num = s.append("tspan").style("font-weight", 800).style("fill", ctx.ink(1)).style("text-decoration", "underline dotted").style("cursor", "ew-resize").style("touch-action", "none");
  s.append("tspan").text(" km/h,");
  const s2 = g.append("text").attr("class", "lab").attr("x", 0).attr("y", 50).style("font-size", "14px");
  const row = g.selectAll("g.r").data(d).join("g").attr("class", "r").attr("transform", (_p, i) => `translate(0,${T + i * RH})`);
  row.append("text").attr("class", "lab").attr("x", L - 8).attr("y", RH / 2 + 4).attr("text-anchor", "end").style("font-size", "12px").text((p) => p.name);
  const bar = row.append("rect").attr("x", L).attr("y", 6).attr("height", RH - 12).attr("rx", 4).style("fill", (_p, i) => (i === 0 ? ctx.ink(0) : ctx.ink(2)));
  const val = row.append("text").attr("class", "v").attr("y", RH / 2 + 4).style("font-size", "11px");
  let speed = 900, units = d.map(() => -1);
  bind(ctx, row, (p) => ({ label: `Earth to ${p.name}`, value: human(p.km / speed), note: `${d3.format(",")(Math.round(p.km / 1e6 * 10) / 10)} million km at ${d3.format(",")(Math.round(speed))} km/h` }));
  const set = (v: number, quiet = false) => {
    speed = Math.max(1, Math.min(LIGHT, v));
    num.text(speed >= LIGHT * 0.999 ? "the speed of light, 1,079,252,849" : d3.format(",")(Math.round(speed)));
    bar.attr("width", (p) => Math.max(2, x(p.km / speed) - L));
    val.attr("x", (p) => Math.min(W - R + 4, x(p.km / speed) + 6)).text((p) => human(p.km / speed));
    const far = d[d.length - 1]; s2.text(`you reach the Moon in ${human(d[0].km / speed)} and ${far.name} in ${human(far.km / speed)}.`);
    const nu = d.map((p) => unit(p.km / speed)); if (!quiet && nu.some((u, i) => u !== units[i])) ctx.sound.tick(); units = nu;
  };
  // drag the number: right is faster, on a log scale
  let start = 0, sx = 0;
  num.call(d3.drag<SVGTSpanElement, unknown>().on("start", (e) => { start = Math.log10(speed); sx = e.x; }).on("drag", (e) => set(10 ** (start + (e.x - sx) / 60))) as any);
  const go = (to: number, label: string) => { const a = Math.log10(speed), b = Math.log10(to), tw = document.createElement("i");
    d3.select(tw).transition().duration(dur(ctx, 700)).ease(d3.easeCubicInOut).tween("s", () => (t: number) => set(10 ** (a + (b - a) * t))); if (ctx.reduced) set(to);
    ctx.detail({ label, value: `${d3.format(",")(Math.round(to))} km/h`, note: `Neptune in ${human(d[d.length - 1].km / to)}` }); };
  ctx.button("Walk · 5", () => go(5, "Walking pace"));
  ctx.button("Car · 100", () => go(100, "Motorway speed"));
  ctx.button("Airliner · 900", () => go(900, "Airliner cruise"));
  ctx.button("Light", () => go(LIGHT, "The speed of light"));
  set(900, true);
  ctx.onEnter(() => { set(5, true); const tw = document.createElement("i"); d3.select(tw).transition().delay(dur(ctx, 200)).duration(dur(ctx, 1400)).ease(d3.easeCubicInOut).tween("s", () => (t: number) => set(10 ** (Math.log10(5) + (Math.log10(900) - Math.log10(5)) * t), true)); });
};
export default render;
