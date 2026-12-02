import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { axisX, gridY, dur, num, domainFor, fillH } from "../../../lib/kit";

type Data = { start: string; record: { low: { date: string; extent: number }; high: { date: string; extent: number } }; points: [number, number][] };

const render: ChartRender = (ctx) => {
  const { start, record, points } = ctx.data as Data;
  const t0 = Date.parse(start + "T00:00:00Z");
  const d = points.map(([k, v]) => ({ t: new Date(t0 + k * 864e5), v }));
  const f = num(ctx, "points[][1]"), yd = domainFor(ctx, [...d.map((p) => p.v), record.low.extent, record.high.extent], "points[][1]", { zero: false });
  const L = Math.max(34, 10 + 6 * d3.max(d3.scaleLinear().domain(yd).ticks(5), (v) => f.short(v).length)!);
  const narrow = ctx.width < 520; // phones (docs/mobile.md): 340 wide, the main plot fills the height, short dates and notes
  const W = narrow ? 340 : 600, R = narrow ? 10 : 14, T = 20, gap = 44, ctxH = narrow ? 56 : 64, mainH = narrow ? fillH(ctx, 340, 400) - T - gap - ctxH - 24 : 250, H = T + mainH + gap + ctxH + 24, g = ctx.svg(W, H);
  const full = d3.extent(d, (p) => p.t) as [Date, Date];
  const x = d3.scaleUtc().domain(full).range([L, W - R]), x2 = d3.scaleUtc().domain(full).range([L, W - R]);
  const y = d3.scaleLinear().domain(yd).range([T + mainH, T]), y2 = d3.scaleLinear().domain(yd).range([T + mainH + gap + ctxH, T + mainH + gap]);
  const uid = Math.random().toString(36).slice(2, 8);
  g.append("clipPath").attr("id", `bz-${uid}`).append("rect").attr("x", L).attr("y", T - 6).attr("width", W - L - R).attr("height", mainH + 12);
  gridY(g, y, L, W - L - R, 5, f.short);
  g.append("text").attr("x", 2).attr("y", T - 8).style("font-size", "10px").text(f.word);
  const xa = g.append("g");
  const main = g.append("g").attr("clip-path", `url(#bz-${uid})`);
  const line = d3.line<(typeof d)[number]>().x((p) => x(p.t)).y((p) => y(p.v));
  const path = main.append("path").style("fill", "none").style("stroke", ctx.ink(0)).attr("stroke-width", 1.6).attr("stroke-linejoin", "round");
  // the record low, from the full daily record
  const lowT = new Date(record.low.date + "T00:00:00Z");
  const lowG = main.append("g");
  lowG.append("circle").attr("r", 5).style("fill", ctx.ink(1)).style("stroke", "var(--surface)").attr("stroke-width", 2);
  const lowL = lowG.append("text").attr("class", "lab").style("font-size", "11px").style("font-weight", 700).text(narrow ? `Low: ${f.short(record.low.extent)}, ${d3.utcFormat("%-d %b %Y")(lowT)}` : `Record low: ${f.short(record.low.extent)} on ${d3.utcFormat("%-d %b %Y")(lowT)}`);
  // context strip with the brush
  const cg = g.append("g");
  cg.append("path").attr("d", d3.area<(typeof d)[number]>().x((p) => x2(p.t)).y0(y2(yd[0])).y1((p) => y2(p.v))(d)).style("fill", ctx.ink(0)).style("opacity", 0.35);
  cg.append("circle").attr("cx", x2(lowT)).attr("cy", y2(record.low.extent)).attr("r", 3).style("fill", ctx.ink(1));
  axisX(cg, x2, T + mainH + gap + ctxH + 4, 8, d3.utcFormat("%Y") as any);
  g.append("text").attr("x", L).attr("y", T + mainH + gap - 8).style("font-size", "10px").text(narrow ? "Drag the strip to zoom" : "Drag across this strip to zoom; drag the window to pan");
  const redraw = (t = 0) => {
    xa.selectAll("*").remove();
    const span = +x.domain()[1] - +x.domain()[0];
    axisX(xa, x, T + mainH + 4, 6, (span < 4e10 ? d3.utcFormat(narrow ? "%b ’%y" : "%b %Y") : d3.utcFormat("%Y")) as any);
    path.transition().duration(t).attr("d", line(d));
    lowG.transition().duration(t).attr("transform", `translate(${x(lowT)},${y(record.low.extent)})`);
    const right = x(lowT) > W - (narrow ? 150 : 220); lowG.style("opacity", x(lowT) >= L && x(lowT) <= W - R ? 1 : 0); lowL.attr("x", right ? -10 : 10).attr("y", 18).attr("text-anchor", right ? "end" : "start");
  };
  const brush = d3.brushX().extent([[L, T + mainH + gap], [W - R, T + mainH + gap + ctxH]])
    .on("brush end", (e: d3.D3BrushEvent<unknown>) => { if (!e.sourceEvent && e.type === "brush") return; const s = (e.selection as [number, number] | null) ?? [L, W - R];
      x.domain([x2.invert(s[0]), x2.invert(s[1])]); redraw(0); if (e.type === "end" && e.sourceEvent) { ctx.sound.whoosh(); summary(); } });
  const bG = cg.append("g").attr("class", "brush").call(brush);
  bG.selectAll(".selection").style("fill", ctx.ink(0)).style("fill-opacity", 0.2).style("stroke", ctx.ink(0));
  const summary = () => { const [a, b] = x.domain(), w = d.filter((p) => p.t >= a && p.t <= b); if (!w.length) return; const lo = w.reduce((m, p) => (p.v < m.v ? p : m)), hi = w.reduce((m, p) => (p.v > m.v ? p : m));
    ctx.detail({ label: `${d3.utcFormat("%b %Y")(a)} to ${d3.utcFormat("%b %Y")(b)}`, value: `${f.short(lo.v)} to ${f(hi.v)}`, note: `lowest ${d3.utcFormat("%-d %b %Y")(lo.t)}` }); };
  const zoomTo = (a: Date, b: Date, t: number) => { bG.transition().duration(t).call(brush.move as any, [x2(a), x2(b)]); x.domain([a, b]); redraw(t); summary(); };
  // hover the main chart: snap to the nearest day in the data
  const bis = d3.bisector((p: (typeof d)[number]) => p.t).center;
  const hov = g.append("g").style("pointer-events", "none").style("opacity", 0);
  hov.append("line").attr("y1", T).attr("y2", T + mainH).style("stroke", "var(--fg)").style("opacity", 0.3);
  hov.append("circle").attr("r", 4.5).style("fill", ctx.ink(0)).style("stroke", "var(--surface)").attr("stroke-width", 2);
  let last = -1;
  g.append("rect").attr("x", L).attr("y", T).attr("width", W - L - R).attr("height", mainH).style("fill", "transparent").style("cursor", "crosshair")
    .on("pointermove pointerdown", (e: PointerEvent) => { const i = bis(d, x.invert(d3.pointer(e, g.node())[0])), p = d[i]; hov.style("opacity", 1); hov.select("line").attr("x1", x(p.t)).attr("x2", x(p.t)); hov.select("circle").attr("cx", x(p.t)).attr("cy", y(p.v));
      ctx.tip.show(`${d3.utcFormat("%-d %B %Y")(p.t)}<br><b>${f(p.v)}</b>`, e); ctx.detail({ label: d3.utcFormat("%-d %B %Y")(p.t), value: f(p.v), note: `${f(p.v - record.low.extent)} above the record low` });
      if (i !== last) { last = i; if (i % 3 === 0) ctx.sound.tick(); } })
    .on("pointerleave", () => { hov.style("opacity", 0); ctx.tip.hide(); last = -1; });
  // presets
  const yr = (y0: number, y1: number) => [new Date(Date.UTC(y0, 0, 1)), new Date(Date.UTC(y1, 0, 1))] as [Date, Date];
  ctx.button("All years", () => zoomTo(full[0], full[1], dur(ctx, 800)));
  const lowY = lowT.getUTCFullYear();
  ctx.button(`${lowY}, the record low`, () => { const [a, b] = yr(lowY, lowY + 1); zoomTo(a, b, dur(ctx, 800)); });
  ctx.button("The last 12 months", () => zoomTo(new Date(+full[1] - 365 * 864e5), full[1], dur(ctx, 800)));
  // Play: one year at a time
  const years = d3.range(full[0].getUTCFullYear() + 1, full[1].getUTCFullYear() + 1);
  ctx.play(years.length, (i) => { const [a, b] = yr(years[i], years[i] + 1); zoomTo(a, b < full[1] ? b : full[1], dur(ctx, 500)); }, years.map(String));
  // at rest: the last ten years
  const init = yr(full[1].getUTCFullYear() - 9, full[1].getUTCFullYear() - 9);
  bG.call(brush.move as any, [x2(init[0]), x2(full[1])]); x.domain([init[0], full[1]]); redraw(0);
  ctx.onEnter(() => { x.domain(full); redraw(0); bG.call(brush.move as any, [x2(full[0]), x2(full[1])]); zoomTo(init[0], full[1], dur(ctx, 1600)); });
};
export default render;
