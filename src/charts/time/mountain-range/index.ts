import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, dur, num, domainFor, fillH } from "../../../lib/kit";

type Row = { year: number; sunspots: number };

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[];
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide drawing that fills the height
  const W = narrow ? 340 : 600, H = narrow ? fillH(ctx, W, 380) : 360, L = narrow ? 34 : 30, R = 12, top = 46, base = H - 34, g = ctx.svg(W, H);
  const x = d3.scaleLinear().domain(d3.extent(d, (r) => r.year) as [number, number]).range([L, W - R]);
  const f = num(ctx, "sunspots"), dom = domainFor(ctx, d.map((r) => r.sunspots), "sunspots");
  const y = d3.scaleLinear().domain(dom).range([base, top]);
  // guides at nice steps inside the range (100 and 200 for the example); snow caps the summits above the highest one
  const guides = y.ticks(3).filter((v) => v > dom[0] && v < dom[1]), snowAt = guides.length ? guides[guides.length - 1] : dom[1];
  // summits: years that top every year within five either side (one per solar cycle)
  const peaks = d.filter((r, i) => i > 3 && d.every((q, j) => Math.abs(j - i) > 5 || q.sunspots <= r.sunspots));
  // a distant range: the 11-year running mean, pale; the near range: each year's mean
  const smooth = d.map((r, i) => ({ year: r.year, v: d3.mean(d.slice(Math.max(0, i - 5), i + 6), (q) => q.sunspots)! }));
  const id = `mr-${Math.round(Math.random() * 1e9)}`;
  const defs = g.append("defs");
  const grad = defs.append("linearGradient").attr("id", `${id}-g`).attr("x1", 0).attr("x2", 0).attr("y1", 0).attr("y2", 1);
  grad.append("stop").attr("offset", "0%").style("stop-color", ctx.ink(0));
  grad.append("stop").attr("offset", "100%").style("stop-color", `color-mix(in oklab, ${ctx.ink(0)} 35%, var(--surface))`);
  guides.forEach((v) => { g.append("line").attr("x1", L).attr("x2", W - R).attr("y1", y(v)).attr("y2", y(v)).style("stroke", "var(--grid)").attr("stroke-dasharray", "2 4");
    g.append("text").attr("x", L - 4).attr("y", y(v) + 3).attr("text-anchor", "end").style("font-size", "9px").style("font-family", "var(--f-mono)").text(f.short(v)); });
  const far = g.append("path").attr("d", d3.area<{ year: number; v: number }>().x((r) => x(r.year)).y0(base).y1((r) => y(r.v * 1.25 + (dom[1] - dom[0]) * 0.067)).curve(d3.curveBasis)(smooth)!).style("fill", ctx.rest).style("opacity", 0.45);
  const areaFn = d3.area<Row>().x((r) => x(r.year)).y0(base).y1((r) => y(r.sunspots)).curve(d3.curveMonotoneX);
  const near = g.append("path").attr("d", areaFn(d)!).style("fill", `url(#${id}-g)`);
  // snow on every summit above the top guide
  defs.append("clipPath").attr("id", `${id}-snow`).append("rect").attr("x", 0).attr("y", 0).attr("width", W).attr("height", y(snowAt));
  const snow = g.append("path").attr("d", areaFn(d)!).attr("clip-path", `url(#${id}-snow)`).style("fill", "var(--fg)").style("opacity", 0.85);
  g.append("path").attr("d", d3.line<Row>().x((r) => x(r.year)).y((r) => y(r.sunspots)).curve(d3.curveMonotoneX)(d)!).style("fill", "none").style("stroke", "var(--surface)").attr("stroke-width", 1);
  g.append("rect").attr("x", 0).attr("y", base).attr("width", W).attr("height", 2).style("fill", "var(--line)");
  axisX(g, x, base + 2, 6, (v) => `${v}`);
  // summit flags; names only where there is room
  const F = g.append("g").selectAll("g").data(peaks).join("g").attr("transform", (p) => `translate(${x(p.year)},${y(p.sunspots)})`).style("pointer-events", "none");
  F.append("line").attr("y1", 0).attr("y2", -14).style("stroke", "var(--fg-2)").attr("stroke-width", 1);
  F.append("path").attr("d", "M0,-14 L8,-11 L0,-8Z").style("fill", (p) => (p.sunspots === d3.max(peaks, (q) => q.sunspots) ? ctx.ink(1) : "var(--fg-2)"));
  const room = new Set<number>();
  peaks.slice().sort((a, b) => b.sunspots - a.sunspots).forEach((p) => { if (![...room].some((yr) => Math.abs(x(yr) - x(p.year)) < (narrow ? 40 : 30))) room.add(p.year); });
  F.filter((p) => room.has(p.year) && !(narrow && p === d3.greatest(peaks, (q) => q.sunspots))).append("text").attr("class", "v").attr("y", -18).attr("x", 0).attr("text-anchor", "middle").style("font-size", "9.5px").text((p) => p.year);
  // a sun over the tallest summit
  const best = peaks.reduce((a, b) => (b.sunspots > a.sunspots ? b : a));
  const sun = g.append("g").attr("transform", `translate(${x(best.year)},${top - 18})`);
  sun.append("circle").attr("r", 9).style("fill", ctx.ink(1));
  sun.selectAll("line").data(d3.range(8)).join("line").attr("x1", (k) => Math.cos((k * Math.PI) / 4) * 12).attr("y1", (k) => Math.sin((k * Math.PI) / 4) * 12).attr("x2", (k) => Math.cos((k * Math.PI) / 4) * 16).attr("y2", (k) => Math.sin((k * Math.PI) / 4) * 16).style("stroke", ctx.ink(1)).attr("stroke-width", 1.6).attr("stroke-linecap", "round");
  const bR = x(best.year) + 90 > W; g.append("text").attr("class", "lab").attr("x", x(best.year) + (bR ? -22 : 22)).attr("text-anchor", bR ? "end" : "start").attr("y", top - 14).style("font-weight", 700).text(`${best.year}: ${f.short(best.sunspots)}`);
  g.append("text").attr("x", L).attr("y", 14).style("font-size", "10px").text(narrow ? "pale range: 11-year average" : `${f.word ? f.word + " each year" : "each year's value"} · pale range: 11-year average`);

  // hover any year
  const hair = g.append("line").attr("y1", top).attr("y2", base).style("stroke", "var(--fg)").attr("stroke-dasharray", "2 3").style("opacity", 0);
  const hit = g.append("g").selectAll("rect").data(d).join("rect").attr("x", (r) => x(r.year) - (x(1) - x(0)) / 2).attr("width", x(1) - x(0) + 0.5).attr("y", top).attr("height", base - top).style("fill", "transparent");
  bind(ctx, hit, (r) => ({ label: String(r.year), value: f(r.sunspots), note: peaks.includes(r) ? "a summit: the highest within five years either side" : undefined }), (r) => Math.round((r.sunspots / (dom[1] || 1)) * 6));
  hit.on("pointerenter.hair", (_e, r) => hair.attr("x1", x(r.year)).attr("x2", x(r.year)).style("opacity", 0.6)).on("pointerleave.hair", () => hair.style("opacity", 0));
  ctx.play(peaks.length, (i) => { const p = peaks[i]; hair.attr("x1", x(p.year)).attr("x2", x(p.year)).style("opacity", 0.8); F.style("opacity", (q) => (q === p ? 1 : 0.35)); ctx.detail({ label: `Summit ${i + 1} of ${peaks.length}: ${p.year}`, value: f(p.sunspots) }); }, peaks.map((p) => String(p.year)));
  ctx.button("Hear the summits", () => ctx.sound.play(peaks.map((p) => p.sunspots)));
  // the range is revealed west to east, like dawn crossing the skyline
  ctx.onEnter(() => {
    if (ctx.reduced) return;
    const c = defs.append("clipPath").attr("id", `${id}-reveal`).append("rect").attr("x", 0).attr("y", 0).attr("height", H).attr("width", 0);
    [near, snow, far].forEach((p) => p.attr("clip-path", p === snow ? `url(#${id}-snow)` : `url(#${id}-reveal)`));
    snow.style("opacity", 0).transition().delay(dur(ctx, 1800)).duration(dur(ctx, 500)).style("opacity", 0.85);
    c.transition().duration(dur(ctx, 1800)).ease(d3.easeCubicInOut).attr("width", W).on("end", () => { near.attr("clip-path", null); far.attr("clip-path", null); ctx.sound.chime(); });
    F.style("opacity", 0).transition().delay((p) => ((x(p.year) - L) / (W - L)) * dur(ctx, 1800)).duration(dur(ctx, 300)).style("opacity", 1);
  });
};
export default render;
