import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint } from "../../../lib/kit";

type Row = { country: string; year: number; women: number };

const render: ChartRender = (ctx) => {
  const d = (ctx.data as Row[]).slice().sort((a, b) => b.women - a.women);
  const W = 600, H = 460, L = 46, R = 10, sea = 170, g = ctx.svg(W, H);
  const x = d3.scaleBand<string>().domain(d.map((r) => r.country)).range([L, W - R]).paddingInner(0.2);
  // the surface: the hint's target (parity, 50%) while the field is a share; for any other unit, the median
  const f = num(ctx, "women"), pct = f.format === "percent", hs = hint(ctx, "surface");
  const useHint = pct && hs != null, TARGET = useHint ? hs : d3.median(d, (r) => r.women) ?? 0;
  const refName = useHint ? hint<string>(ctx, "surfaceLabel") ?? "Target" : "Median";
  const lo = d3.min(d, (r) => r.women)!, hi = d3.max(d, (r) => r.women)!;
  const k = Math.min((H - sea - 26) / Math.max(TARGET - lo, 1e-9), hi > TARGET ? (sea - 95) / (hi - TARGET) : Infinity); // px per unit
  const diffTxt = (v: number) => (pct ? `${+v.toFixed(1)} points` : f(v));
  const yv = (r: Row) => sea + (TARGET - r.women) * k;
  // the water gets darker with depth
  const id = `sd-${Math.round(Math.random() * 1e9)}`;
  const gr = g.append("defs").append("linearGradient").attr("id", id).attr("x1", 0).attr("x2", 0).attr("y1", 0).attr("y2", 1);
  gr.append("stop").attr("offset", "0%").style("stop-color", `color-mix(in oklab, ${ctx.ink(0)} 12%, var(--surface))`);
  gr.append("stop").attr("offset", "100%").style("stop-color", `color-mix(in oklab, ${ctx.ink(0)} 48%, var(--surface))`);
  g.append("rect").attr("x", 0).attr("y", sea).attr("width", W).attr("height", H - sea).style("fill", `url(#${id})`);
  // the surface: parity
  const wave = `M-24,${sea}` + d3.range(-24, W + 24, 24).map(() => "q6,-4 12,0t12,0").join("");
  const surf = g.append("path").attr("d", wave).style("fill", "none").style("stroke", ctx.ink(0)).attr("stroke-width", 2);
  g.append("text").attr("class", "lab").attr("x", 6).attr("y", sea + 16).style("font-weight", 700).style("font-size", "11px").text(`${refName}: ${f.short(TARGET)}`);
  // depth gauge
  d3.ticks(0, TARGET - lo, 4).filter((v) => v > 0).forEach((v) => { const y = sea + v * k;
    g.append("line").attr("x1", 0).attr("x2", W).attr("y1", y).attr("y2", y).style("stroke", "var(--surface)").style("opacity", 0.35).attr("stroke-dasharray", "2 6");
    g.append("text").attr("x", 6).attr("y", y + 3).style("font-size", "9.5px").style("font-family", "var(--f-mono)").style("fill", "var(--fg-2)").text(pct ? `−${v} pts` : `−${f.short(v)}`); });
  const I = g.append("g").selectAll("g").data(d).join("g").attr("transform", (r) => `translate(${x(r.country)! + x.bandwidth() / 2},0)`);
  I.append("rect").attr("x", -x.bandwidth() / 2).attr("y", 10).attr("width", x.bandwidth()).attr("height", H - 10).style("fill", "transparent");
  const above = (r: Row) => r.women >= TARGET;
  // a line from the surface to each diver
  const rope = I.append("line").attr("y1", sea).attr("y2", (r) => yv(r)).style("stroke", "var(--fg-2)").attr("stroke-dasharray", "1 3").style("opacity", 0.7);
  // divers below, buoys above
  const body = I.append("g").attr("class", "m").attr("transform", (r) => `translate(0,${yv(r)})`);
  body.filter((r) => !above(r)).call((s) => { s.append("ellipse").attr("rx", 11).attr("ry", 8).style("fill", ctx.ink(0)).style("stroke", "var(--surface)").attr("stroke-width", 1.5);
    s.append("circle").attr("r", 3.5).attr("cx", 2).style("fill", "var(--surface)"); s.append("path").attr("d", "M-11,0 l-5,-4 v8z").style("fill", ctx.ink(0)); });
  body.filter(above).call((s) => { s.append("path").attr("d", "M0,0 V-22 L14,-12 L0,-8").style("fill", ctx.ink(1)).style("stroke", ctx.ink(1)).attr("stroke-width", 1.5).attr("stroke-linejoin", "round");
    s.append("path").attr("d", "M-10,0 h20 l-4,7 h-12z").style("fill", ctx.ink(1)); });
  I.filter(above).select("line").attr("y1", (r) => yv(r)).attr("y2", sea);
  // values beside each marker, names above the water
  I.append("text").attr("class", "v").attr("x", (r) => (above(r) ? 17 : 0)).attr("y", (r) => (above(r) ? yv(r) - 10 : yv(r) + 22)).attr("text-anchor", (r) => (above(r) ? "start" : "middle")).style("font-size", "10px")
    .style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", "2.5px").text((r) => f.short(pct ? Math.round(r.women) : r.women));
  I.append("text").attr("class", "lab").attr("transform", (r) => `translate(3,${above(r) ? Math.min(sea - 10, yv(r) - 28) : sea - 10}) rotate(-50)`).style("font-size", "11px").text((r) => r.country);

  const ref = refName.toLowerCase();
  const info = (r: Row) => ({ label: r.country, value: f(r.women), note: above(r) ? `${diffTxt(r.women - TARGET)} above ${ref} (${r.year})` : `${diffTxt(TARGET - r.women)} below ${ref} (${r.year})` });
  bind(ctx, I, info, (r) => d.indexOf(r));
  I.on("pointerenter.hl", (_e, r) => I.style("opacity", (o) => (o === r ? 1 : 0.4))).on("pointerleave.hl", () => I.style("opacity", 1));
  ctx.play(d.length, (i) => { I.style("opacity", (_r, j) => (j === i ? 1 : 0.3)); ctx.detail(info(d[i])); }, d.map((r) => r.country));
  // divers sink from the surface to their depth; the surface rolls gently
  let raf = 0;
  ctx.onEnter(() => {
    body.attr("transform", `translate(0,${sea})`).transition().delay((_r, i) => i * 90).duration(dur(ctx, 1300)).ease(d3.easeCubicOut).attr("transform", (r) => `translate(0,${yv(r)})`).on("end", (_r, i) => i % 4 === 0 && ctx.sound.plink(0.4));
    rope.filter((r) => !above(r)).attr("y2", sea).transition().delay((_r, i) => i * 90).duration(dur(ctx, 1300)).ease(d3.easeCubicOut).attr("y2", (r) => yv(r));
    if (!ctx.reduced) { const t0 = performance.now(); const tick = (t: number) => { surf.attr("transform", `translate(${(((t - t0) / 120) % 24) - 24},0)`); raf = requestAnimationFrame(tick); }; raf = requestAnimationFrame(tick); }
  });
  return () => cancelAnimationFrame(raf);
};
export default render;
