import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, gridY, dur, num, hint, fillH } from "../../../lib/kit";

type Row = { year: number; anomaly: number };

const render: ChartRender = (ctx) => {
  const d = (ctx.data as Row[]).slice().sort((a, b) => a.year - b.year);
  const top = d.reduce((m, r) => (r.anomaly > m.anomaly ? r : m), d[0]);
  const prev = d.filter((r) => r.year < top.year).reduce((m, r) => (r.anomaly > m.anomaly ? r : m), d[0]);
  const narrow = ctx.width < 520; // phones (docs/mobile.md): 340 wide, the note at the left, Play reads every year (bars are too thin to tap)
  const W = narrow ? 340 : 600, H = narrow ? fillH(ctx, 340, 380) : 360, R = narrow ? 10 : 16, T = 20, B = 30, g = ctx.svg(W, H);
  // y from the data (0 kept for the bars) with headroom for the note; words for the record and the zero line come from hints
  const f = num(ctx, "anomaly"), sg = (v: number) => `${v > 0 ? "+" : ""}${f.short(v)}`, sgf = (v: number) => `${v > 0 ? "+" : ""}${f(v)}`;
  const [dlo, dhi] = d3.extent(d, (r) => r.anomaly) as [number, number], lo0 = Math.min(0, dlo), hi0 = Math.max(0, dhi), sp = hi0 - lo0 || 1;
  const y = d3.scaleLinear().domain([lo0 - 0.06 * sp, hi0 + (narrow ? 0.42 : 0.12) * sp]).range([H - B, T]);
  const L = Math.max(44, 12 + 6 * d3.max(y.ticks(5), (t) => sg(t).length)!);
  const x = d3.scaleBand<number>().domain(d.map((r) => r.year)).range([L, W - R]).padding(0.18);
  const hiW = hint<string>(ctx, "high") ?? "highest", base = hint<string>(ctx, "baseline");
  gridY(g, y, L, W - L - R, 5, sg);
  axisX(g, d3.scaleLinear().domain([d[0].year, d[d.length - 1].year]).range([L + x.bandwidth() / 2, W - R - x.bandwidth() / 2]), H - B + 4, 6, (v) => `${v}`);
  g.append("line").attr("x1", L).attr("x2", W - R).attr("y1", y(0)).attr("y2", y(0)).style("stroke", "var(--muted)").attr("stroke-width", 1);
  const bars = g.append("g").selectAll("rect").data(d).join("rect").attr("x", (r) => x(r.year)!).attr("width", x.bandwidth()).attr("rx", 1)
    .attr("y", (r) => y(Math.max(0, r.anomaly))).attr("height", (r) => Math.abs(y(r.anomaly) - y(0)))
    .style("fill", (r) => (r === top ? ctx.ink(1) : r.anomaly >= 0 ? ctx.ink(1) : ctx.ink(0))).style("opacity", (r) => (r === top ? 1 : 0.45));
  bind(ctx, bars, (r) => ({ label: `${r.year}`, value: sgf(r.anomaly), note: r === top ? `the ${hiW} year on record` : base ? `against the ${base}` : undefined }), (r) => Math.round(((r.anomaly - dlo) / (dhi - dlo || 1)) * 8));
  // the callout: a note in the empty top-left and a curved arrow to the record bar
  const tx = x(top.year)! + x.bandwidth() / 2, ty = y(top.anomaly) - 4, nx = L + (narrow ? 8 : 70), ny = T + 40;
  const note = g.append("g");
  note.append("text").attr("class", "big").attr("x", nx).attr("y", ny).style("font-size", "28px").style("fill", ctx.ink(1)).text(sgf(top.anomaly));
  const label = note.append("text").attr("class", "lab").attr("x", nx).attr("y", ny + 22).style("font-size", "13px").style("font-weight", 600).text(`${top.year}, the ${hiW} year on record`);
  note.append("text").attr("class", "lab").attr("x", nx).attr("y", ny + 40).style("font-size", "12px").style("fill", "var(--muted)").text(prev === top ? "" : `beating ${prev.year} (${sgf(prev.anomaly)})`);
  const sx = nx + (narrow ? 170 : 250), sy = ny - 6;
  const t0 = dur(ctx, 7 * d.length + 300);
  // a hand-drawn arrow from the note to the record bar, and one underline under "warmest" (ctx.note)
  const arrow = ctx.note.arrow([sx, sy], [tx, ty - 6], { curve: -0.32, delay: t0 }).g;
  ctx.note.underline(label, { word: hiW, ink: 1, delay: t0 + dur(ctx, 900) });
  const ring = g.append("circle").attr("cx", tx).attr("cy", y(top.anomaly / 2)).attr("r", 0).style("fill", "none").style("stroke", ctx.ink(1)).attr("stroke-width", 2);
  const parts = [note, arrow];
  let on = true;
  ctx.button("Callout", (b) => { on = !on; b.setAttribute("aria-pressed", String(on)); parts.forEach((p) => p.transition().duration(dur(ctx, 250)).style("opacity", on ? 1 : 0)); bars.style("opacity", (r) => (r === top || !on ? 1 : 0.45)); }, true);
  if (narrow) ctx.play(d.length, (i) => { const r = d[i]; bars.style("opacity", (q) => (q === r ? 1 : 0.3)); ctx.detail({ label: `${r.year}`, value: sgf(r.anomaly), note: r === top ? `the ${hiW} year on record` : undefined }); }, d.map((r) => String(r.year)));
  ctx.detail({ label: `${top.year}`, value: sgf(top.anomaly), note: `the ${hiW} year since ${d[0].year}` });
  ctx.onEnter(() => {
    bars.attr("y", y(0)).attr("height", 0).transition().duration(dur(ctx, 500)).delay((_r, i) => i * 7).ease(d3.easeCubicOut)
      .attr("y", (r) => y(Math.max(0, r.anomaly))).attr("height", (r) => Math.abs(y(r.anomaly) - y(0)));
    ring.transition().delay(t0 + dur(ctx, 680)).on("start", () => { ctx.sound.chime(); ring.attr("r", 4).style("opacity", 1).transition().duration(dur(ctx, 700)).attr("r", 28).style("opacity", 0); });
    note.style("opacity", 0).transition().delay(t0 + dur(ctx, 500)).duration(dur(ctx, 500)).style("opacity", 1);
  });
};
export default render;
