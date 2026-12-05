import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { axisX, gridY, dur, num, domainFor, fillH, hint } from "../../../lib/kit";

type Rec = { date: string; extent: number };
type Data = { start: string; record?: { low?: Rec; high?: Rec }; points: [number, number][] };
// dates at any grain: "1978", "1978-10", "1978-10-26" or an ISO date-time (UTC unless it says otherwise)
const parse = (v: string | number) => { const s = String(v).trim().replace(" ", "T");
  return new Date(/^\d{4}$/.test(s) ? `${s}-01-01T00:00:00Z` : /^\d{4}-\d\d$/.test(s) ? `${s}-01T00:00:00Z` : /^\d{4}-\d\d-\d\d$/.test(s) ? `${s}T00:00:00Z` : /[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s : `${s}Z`); };
const MS: Record<string, number> = { second: 1e3, minute: 6e4, hour: 36e5, day: 864e5, week: 6048e5 };
const Y = 3.15576e10, D = 864e5;
// date formats that fit a span: years over long spans, months, days, then clock time
const fmtFor = (span: number, narrow = false) => d3.utcFormat(span >= 4e10 ? "%Y" : span >= 60 * D ? (narrow ? "%b ’%y" : "%b %Y") : span >= 2 * D ? "%-d %b" : span >= 2 * 36e5 ? "%H:%M" : "%H:%M:%S");

const render: ChartRender = (ctx) => {
  const { start, record, points } = ctx.data as Data;
  // points count steps from start: days in the example, or hints.step (second, minute, hour, day, week, month, year)
  const step = hint<string>(ctx, "step") ?? "day", s0 = parse(start);
  const at = (k: number) => (MS[step] ? new Date(+s0 + k * MS[step]) : step === "year" ? d3.utcYear.offset(s0, k) : d3.utcMonth.offset(s0, k));
  const d = points.map(([k, v]) => ({ t: at(k), v })).sort((a, b) => +a.t - +b.t);
  // the record low (from fuller data than the points) when given; otherwise the lowest point is marked
  const minP = d.reduce((m, p) => (p.v < m.v ? p : m)), low = record?.low ?? { date: "", extent: minP.v }, rec = !!record?.low, lowWord = rec ? "record low" : "lowest";
  const f = num(ctx, "points[][1]"), yd = domainFor(ctx, [...d.map((p) => p.v), ...[record?.low?.extent, record?.high?.extent].filter((v): v is number => v != null)], "points[][1]", { zero: false });
  const L = Math.max(34, 10 + 6 * d3.max(d3.scaleLinear().domain(yd).ticks(5), (v) => f.short(v).length)!);
  const narrow = ctx.width < 520; // phones (docs/mobile.md): 340 wide, the main plot fills the height, short dates and notes
  const W = narrow ? 340 : 600, R = narrow ? 10 : 14, T = 20, gap = 44, ctxH = narrow ? 56 : 64, mainH = narrow ? fillH(ctx, 340, 400) - T - gap - ctxH - 24 : 250, H = T + mainH + gap + ctxH + 24, g = ctx.svg(W, H);
  const full = d3.extent(d, (p) => p.t) as [Date, Date], span0 = +full[1] - +full[0] || D;
  const fine = (MS[step] ?? D) < D, dayF = d3.utcFormat(fine ? "%-d %B %Y, %H:%M" : "%-d %B %Y");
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
  // the low, marked on both views
  const lowT = rec ? parse(low.date) : minP.t, lowD = d3.utcFormat(fine ? "%-d %b %Y %H:%M" : "%-d %b %Y")(lowT);
  const lowG = main.append("g");
  lowG.append("circle").attr("r", 5).style("fill", ctx.ink(1)).style("stroke", "var(--surface)").attr("stroke-width", 2);
  const lowL = lowG.append("text").attr("class", "lab").style("font-size", "11px").style("font-weight", 700).text(narrow ? `Low: ${f.short(low.extent)}, ${lowD}` : `${rec ? "Record low" : "Lowest"}: ${f.short(low.extent)} on ${lowD}`);
  // context strip with the brush
  const cg = g.append("g");
  cg.append("path").attr("d", d3.area<(typeof d)[number]>().x((p) => x2(p.t)).y0(y2(yd[0])).y1((p) => y2(p.v))(d)).style("fill", ctx.ink(0)).style("opacity", 0.35);
  cg.append("circle").attr("cx", x2(lowT)).attr("cy", y2(low.extent)).attr("r", 3).style("fill", ctx.ink(1));
  axisX(cg, x2, T + mainH + gap + ctxH + 4, 8, (span0 >= 4e10 ? d3.utcFormat("%Y") : fmtFor(span0, narrow)) as any);
  g.append("text").attr("x", L).attr("y", T + mainH + gap - 8).style("font-size", "10px").text(narrow ? "Drag the strip to zoom" : "Drag across this strip to zoom; drag the window to pan");
  const redraw = (t = 0) => {
    xa.selectAll("*").remove();
    const span = +x.domain()[1] - +x.domain()[0];
    axisX(xa, x, T + mainH + 4, 6, (span < 4e10 ? fmtFor(Math.max(span, 60 * D * +(span0 >= 4e10)), narrow) : d3.utcFormat("%Y")) as any);
    path.transition().duration(t).attr("d", line(d));
    lowG.transition().duration(t).attr("transform", `translate(${x(lowT)},${y(low.extent)})`);
    const right = x(lowT) > W - (narrow ? 150 : 220); lowG.style("opacity", x(lowT) >= L && x(lowT) <= W - R ? 1 : 0); lowL.attr("x", right ? -10 : 10).attr("y", 18).attr("text-anchor", right ? "end" : "start");
  };
  const brush = d3.brushX().extent([[L, T + mainH + gap], [W - R, T + mainH + gap + ctxH]])
    .on("brush end", (e: d3.D3BrushEvent<unknown>) => { if (!e.sourceEvent && e.type === "brush") return; const s = (e.selection as [number, number] | null) ?? [L, W - R];
      x.domain([x2.invert(s[0]), x2.invert(s[1])]); redraw(0); if (e.type === "end" && e.sourceEvent) { ctx.sound.whoosh(); summary(); } });
  const bG = cg.append("g").attr("class", "brush").call(brush);
  bG.selectAll(".selection").style("fill", ctx.ink(0)).style("fill-opacity", 0.2).style("stroke", ctx.ink(0));
  const summary = () => { const [a, b] = x.domain(), w = d.filter((p) => p.t >= a && p.t <= b); if (!w.length) return; const lo = w.reduce((m, p) => (p.v < m.v ? p : m)), hi = w.reduce((m, p) => (p.v > m.v ? p : m));
    const sf = +b - +a >= 60 * D ? d3.utcFormat("%b %Y") : fmtFor(+b - +a);
    ctx.detail({ label: `${sf(a)} to ${sf(b)}`, value: `${f.short(lo.v)} to ${f(hi.v)}`, note: `lowest ${dayF(lo.t)}` }); };
  const zoomTo = (a: Date, b: Date, t: number) => { bG.transition().duration(t).call(brush.move as any, [x2(a), x2(b)]); x.domain([a, b]); redraw(t); summary(); };
  // hover the main chart: snap to the nearest day in the data
  const bis = d3.bisector((p: (typeof d)[number]) => p.t).center;
  const hov = g.append("g").style("pointer-events", "none").style("opacity", 0);
  hov.append("line").attr("y1", T).attr("y2", T + mainH).style("stroke", "var(--fg)").style("opacity", 0.3);
  hov.append("circle").attr("r", 4.5).style("fill", ctx.ink(0)).style("stroke", "var(--surface)").attr("stroke-width", 2);
  let last = -1;
  g.append("rect").attr("x", L).attr("y", T).attr("width", W - L - R).attr("height", mainH).style("fill", "transparent").style("cursor", "crosshair")
    .on("pointermove pointerdown", (e: PointerEvent) => { const i = bis(d, x.invert(d3.pointer(e, g.node())[0])), p = d[i]; hov.style("opacity", 1); hov.select("line").attr("x1", x(p.t)).attr("x2", x(p.t)); hov.select("circle").attr("cx", x(p.t)).attr("cy", y(p.v));
      ctx.tip.show(`${dayF(p.t)}<br><b>${f(p.v)}</b>`, e); ctx.detail({ label: dayF(p.t), value: f(p.v), note: `${f(p.v - low.extent)} above the ${lowWord}` });
      if (i !== last) { last = i; if (i % 3 === 0) ctx.sound.tick(); } })
    .on("pointerleave", () => { hov.style("opacity", 0); ctx.tip.hide(); last = -1; });
  // presets sized to the span: the low's year and the last 12 months over many years; the low's day and the last day or hour over short spans
  const yr = (y0: number, y1: number) => [new Date(Date.UTC(y0, 0, 1)), new Date(Date.UTC(y1, 0, 1))] as [Date, Date];
  const W0 = span0 >= 3 * Y ? ["year", 365 * D, "12 months"] : span0 >= 90 * D ? ["month", 30 * D, "30 days"] : span0 >= 3 * D ? ["day", D, "24 hours"] : span0 >= 3 * 36e5 ? ["hour", 36e5, "hour"] : ["tenth", span0 / 10, "tenth"];
  const lowWin = (): [Date, Date] => (W0[0] === "year" ? yr(lowT.getUTCFullYear(), lowT.getUTCFullYear() + 1) : W0[0] === "month" ? [d3.utcMonth.floor(lowT), d3.utcMonth.ceil(new Date(+lowT + 1))] : W0[0] === "day" ? [d3.utcDay.floor(lowT), d3.utcDay.offset(d3.utcDay.floor(lowT), 1)] : [new Date(+lowT - +W0[1] / 2), new Date(+lowT + +W0[1] / 2)]);
  const lowName = W0[0] === "year" ? `${lowT.getUTCFullYear()}` : W0[0] === "month" ? d3.utcFormat("%B %Y")(lowT) : W0[0] === "day" ? d3.utcFormat("%-d %B")(lowT) : "Around";
  ctx.button(span0 >= 2 * Y ? "All years" : "All", () => zoomTo(full[0], full[1], dur(ctx, 800)));
  ctx.button(`${lowName}, the ${lowWord}`, () => { const [a, b] = lowWin(); zoomTo(a < full[0] ? full[0] : a, b > full[1] ? full[1] : b, dur(ctx, 800)); });
  ctx.button(`The last ${W0[2]}`, () => zoomTo(new Date(+full[1] - +W0[1]), full[1], dur(ctx, 800)));
  // Play: one year at a time
  const years = d3.range(full[0].getUTCFullYear() + 1, full[1].getUTCFullYear() + 1);
  // at rest: the last ten years of a long record, else its last quarter
  const init = span0 >= 15 * Y ? yr(full[1].getUTCFullYear() - 9, full[1].getUTCFullYear() - 9) : [new Date(+full[1] - span0 / 4)];
  bG.call(brush.move as any, [x2(init[0]), x2(full[1])]); x.domain([init[0], full[1]]); redraw(0);
  ctx.onEnter(() => { x.domain(full); redraw(0); bG.call(brush.move as any, [x2(full[0]), x2(full[1])]); zoomTo(init[0], full[1], dur(ctx, 1600)); });
};
export default render;
