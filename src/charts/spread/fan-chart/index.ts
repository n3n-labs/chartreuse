import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, gridY, dur, num, domainFor, fillH } from "../../../lib/kit";

type Row = { year: number; median: number; lo80?: number; hi80?: number; lo95?: number; hi95?: number };

const render: ChartRender = (ctx) => {
  const rows = (ctx.data as Row[]).slice().sort((a, b) => a.year - b.year);
  const fm = num(ctx, "median"), bn = (v: number) => fm(v);
  // the last estimate is the last year without an interval; the projection fans out from it
  const Y0 = d3.max(rows.filter((r) => r.lo95 == null), (r) => r.year) ?? rows[0].year, Y1 = rows[rows.length - 1].year, Ys = rows[0].year;
  const past = rows.filter((r) => r.year <= Y0), fut = rows.filter((r) => r.year >= Y0 && (r.lo95 != null || r.year === Y0));
  // the fan starts as a point at the last estimate
  const last = past[past.length - 1];
  const f = fut.map((r) => (r.year === Y0 ? { ...r, lo80: last.median, hi80: last.median, lo95: last.median, hi95: last.median } : r)) as Required<Row>[];
  const narrow = ctx.width < 520; // phones (docs/mobile.md): 340 wide, three end labels kept apart
  const W = narrow ? 340 : 600, H = narrow ? fillH(ctx, 340, 380) : 340, L = narrow ? 40 : 44, R = narrow ? 66 : 70, T = 30, B = 30, g = ctx.svg(W, H);
  const x = d3.scaleLinear().domain([Ys, Y1]).range([L, W - R]);
  const dom = domainFor(ctx, rows.flatMap((r) => [r.median, r.lo95 ?? r.median, r.hi95 ?? r.median]), "median", { zero: false });
  const y = d3.scaleLinear().domain(dom).range([H - B, T]);
  gridY(g, y, L, W - L - R, 5, (v) => fm.short(v));
  axisX(g, x, H - B, narrow ? 4 : 6, (v) => `${v}`);
  const clipId = `fan-clip-${Math.random().toString(36).slice(2, 8)}`;
  const cr = g.append("clipPath").attr("id", clipId).append("rect").attr("x", x(Y0)).attr("y", 0).attr("width", x(Y1) - x(Y0) + 2).attr("height", H);
  const fan = g.append("g").attr("clip-path", `url(#${clipId})`);
  const band = (lo: keyof Row, hi: keyof Row) => d3.area<Required<Row>>().curve(d3.curveMonotoneX).x((r) => x(r.year)).y0((r) => y(r[lo] as number)).y1((r) => y(r[hi] as number))(f)!;
  const b95 = fan.append("path").attr("d", band("lo95", "hi95")).style("fill", ctx.ink(0)).style("opacity", 0.3);
  const b80 = fan.append("path").attr("d", band("lo80", "hi80")).style("fill", ctx.ink(0)).style("opacity", 0.55);
  fan.append("path").attr("d", d3.line<Required<Row>>().curve(d3.curveMonotoneX).x((r) => x(r.year)).y((r) => y(r.median))(f)!).style("fill", "none").style("stroke", ctx.ink(0)).attr("stroke-width", 2).attr("stroke-dasharray", "5 4");
  g.append("path").attr("d", d3.line<Row>().x((r) => x(r.year)).y((r) => y(r.median))(past)!).style("fill", "none").style("stroke", "var(--fg)").attr("stroke-width", 2.5);
  g.append("line").attr("x1", x(Y0)).attr("x2", x(Y0)).attr("y1", T).attr("y2", H - B).style("stroke", "var(--muted)").attr("stroke-dasharray", "2 3");
  g.append("text").attr("class", "lab").attr("x", x(Y0) - 6).attr("y", T + 8).attr("text-anchor", "end").style("font-size", "11px").text("estimates");
  g.append("text").attr("class", "lab").attr("x", x(Y0) + 6).attr("y", T + 8).style("font-size", "11px").text("projection");
  // right-hand labels for 2100
  const e = f[f.length - 1];
  const lab = g.append("g").attr("transform", `translate(${x(Y1) + 6},0)`);
  const ends = ([["hi95", "95%"], ["hi80", "80%"], ["median", "median"], ["lo80", ""], ["lo95", ""]] as [keyof Row, string][]).filter(([k]) => !narrow || k !== "hi80" && k !== "lo80").map(([k, t]) => ({ k, t, y: y(e[k] as number) + 4 }));
  for (let i = 1; i < ends.length; i++) ends[i].y = Math.max(ends[i].y, ends[i - 1].y + 15); // top to bottom, at least a line apart
  ends.forEach(({ k, t, y: yy }) => lab.append("text").attr("class", "v").attr("y", yy).style("font-size", "10px").text(`${fm.short(e[k] as number)}${t ? (narrow && t === "median" ? "" : " " + t) : ""}`));
  // a hover rule that reads any year
  const rule = g.append("line").attr("y1", T).attr("y2", H - B).style("stroke", "var(--fg)").style("opacity", 0);
  const hot = g.append("rect").attr("x", L).attr("y", T).attr("width", x(Y1) - L).attr("height", H - T - B).style("fill", "transparent");
  const read = (yr: number) => {
    const r = rows.find((d) => d.year === yr) ?? d3.least(rows, (d) => Math.abs(d.year - yr))!;
    return r.lo95 == null ? { label: `${r.year}`, value: bn(r.median), note: "UN estimate" } : { label: `${r.year}`, value: bn(r.median), note: `80% range ${fm.short(r.lo80!)}–${fm.short(r.hi80!)}, 95% range ${fm.short(r.lo95)}–${fm(r.hi95!)}` };
  };
  rule.attr("x1", x(Y1)).attr("x2", x(Y1));
  const yearAt = () => Math.max(Ys, Math.min(Y1, Math.round(x.invert(+rule.attr("x1")))));
  bind(ctx, hot, () => read(yearAt()));
  hot.on("pointermove.rule", (ev: PointerEvent) => {
    const yr = Math.max(Ys, Math.min(Y1, Math.round(x.invert(d3.pointer(ev)[0])))); rule.attr("x1", x(yr)).attr("x2", x(yr)).style("opacity", 0.5);
    const r = read(yr); ctx.detail(r); ctx.tip.show(`${r.label}<br><b>${r.value}</b>${r.note ? `<br>${r.note}` : ""}`, ev);
  })
    .on("pointerleave.rule", () => rule.style("opacity", 0));
  const steps = d3.range(Math.ceil((Y0 + 1) / 10) * 10, Y1 + 1, 10);
  ctx.play(steps.length, (i) => { const yr = steps[i]; rule.attr("x1", x(yr)).attr("x2", x(yr)).style("opacity", 0.6); ctx.detail(read(yr)); ctx.sound.tick(); }, steps.map(String));
  ctx.onEnter(() => {
    cr.attr("width", 0).transition().duration(dur(ctx, 1600)).ease(d3.easeCubicInOut).attr("width", x(Y1) - x(Y0) + 2).on("start", () => ctx.sound.whoosh());
    b95.style("opacity", 0).transition().delay(dur(ctx, 300)).duration(dur(ctx, 900)).style("opacity", 0.3);
    b80.style("opacity", 0).transition().delay(dur(ctx, 150)).duration(dur(ctx, 900)).style("opacity", 0.55);
  });
};
export default render;
