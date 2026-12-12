import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, gridY, dur, num, domainFor } from "../../../lib/kit";

type Data = { steps: { date: string; wage: number }[]; last: string };

const render: ChartRender = (ctx) => {
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide drawing
  const { steps, last } = ctx.data as Data;
  const P = d3.timeParse("%Y-%m-%d"), end = P(last)!;
  const s = steps.map((r, i) => ({ ...r, t: P(r.date)!, until: i < steps.length - 1 ? P(steps[i + 1].date)! : end, i }));
  const yrs = (a: Date, b: Date) => (b.getTime() - a.getTime()) / 3.15576e10;
  const longest = s.reduce((m, r) => (yrs(r.t, r.until) > yrs(m.t, m.until) ? r : m));
  const f = num(ctx, "wage"), dom = domainFor(ctx, s.map((r) => r.wage), "wage");
  // the left margin fits the longest tick label
  const W = narrow ? 340 : 600, H = 340, L = Math.max(40, 14 + 6.2 * d3.max(d3.ticks(dom[0], dom[1], 4), (v) => f.short(v).length)!), R = 20, T = 30, B = 30, g = ctx.svg(W, H);
  const x = d3.scaleTime().domain([s[0].t, end]).range([L, W - R]);
  const y = d3.scaleLinear().domain(dom).range([H - B, T]);
  gridY(g, y, L, W - L - R, 4, (v) => f.short(v));
  if (f.word) g.append("text").attr("x", L).attr("y", T - 16).style("font-size", "10px").text(f.word);
  axisX(g, x, H - B + 4, 8, d3.timeFormat("%Y") as any);
  // the longest wait, shaded
  g.append("rect").attr("x", x(longest.t)).attr("width", x(longest.until) - x(longest.t)).attr("y", T).attr("height", H - B - T).style("fill", ctx.ink(1)).style("opacity", 0.1);
  // on a phone the shaded band is too narrow for the note, so it sits in the empty space to its left
  const ax = narrow ? x(longest.t) - 8 : x(longest.until) - 4, ay = narrow ? T + 8 : T + 14;
  const halo = (t: d3.Selection<any, any, any, any>) => (narrow ? t.style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", 3).style("stroke-linejoin", "round") : t);
  halo(g.append("text").attr("class", "lab").attr("x", ax).attr("y", ay).attr("text-anchor", "end").style("font-size", "12px").style("font-weight", 600)
    .text(`${f.short(longest.wage)} for ${Math.floor(yrs(longest.t, longest.until))} years`));
  halo(g.append("text").attr("x", ax).attr("y", ay + (narrow ? 16 : 15)).attr("text-anchor", "end").style("font-size", "10px").text(narrow ? "longest without a change →" : "longest without a change"));
  const pts: [number, number][] = s.flatMap((r) => [[x(r.t), y(r.wage)], [x(r.until), y(r.wage)]] as [number, number][]);
  const path = g.append("path").attr("d", d3.line()(pts)).style("fill", "none").style("stroke", ctx.ink(0)).attr("stroke-width", 2.6).attr("stroke-linejoin", "round");
  // a dot where each new rate starts
  const dots = g.selectAll("circle.rise").data(s).join("circle").attr("class", "rise").attr("cx", (r) => x(r.t)).attr("cy", (r) => y(r.wage)).attr("r", 3.2).style("fill", "var(--surface)").style("stroke", ctx.ink(0)).attr("stroke-width", 2);
  // value labels on steps wide enough to hold them
  // on a phone each label sits up and left of its dot, clear of the riser, sized for the core's 11 px floor (340 / ctx.width)
  let lastX = -99;
  const ts = narrow ? Math.max(1, (11 * W) / ctx.width / 10) : 1, lw = (r: (typeof s)[number]) => f.short(r.wage).length * 6.2 * ts;
  const lab = narrow
    ? s.filter((r) => { const ok = r !== longest && x(r.t) - 5 - lw(r) > lastX + 4; if (ok) lastX = x(r.t) - 5; return ok; })
    : s.filter((r) => { const ok = x(r.t) - lastX > 36; if (ok) lastX = x(r.t); return ok; });
  halo(g.selectAll("text.val").data(lab).join("text").attr("class", "v val").attr("x", (r) => x(r.t) - (narrow ? 5 : 0)).attr("y", (r) => y(r.wage) - (narrow ? 5 : 8))
    .attr("text-anchor", narrow ? "end" : null).style("font-size", "10px").text((r) => f.short(r.wage)));
  // wide invisible bands make each step easy to hover
  const band = g.selectAll("rect.hit").data(s).join("rect").attr("class", "hit").attr("x", (r) => x(r.t)).attr("width", (r) => Math.max(2, x(r.until) - x(r.t))).attr("y", T).attr("height", H - B - T).style("fill", "transparent");
  const info = (r: (typeof s)[number]) => ({ label: `From ${d3.timeFormat("%B %Y")(r.t)}`, value: f(r.wage),
    note: r.i ? `${r.wage >= s[r.i - 1].wage ? "up" : "down"} ${f.short(Math.abs(r.wage - s[r.i - 1].wage))} (×${(r.wage / s[r.i - 1].wage).toFixed(2)}), held ${yrs(r.t, r.until).toFixed(1)} years` : `the first value, held ${yrs(r.t, r.until).toFixed(1)} years` });
  bind(ctx, band, info, (r) => r.i % 8);
  band.on("pointerenter.hl", (_e, r) => dots.attr("r", (q) => (q === r ? 6 : 3.2))).on("pointerleave.hl", () => dots.attr("r", 3.2));
  ctx.play(s.length, (i) => { dots.attr("r", (q) => (q.i === i ? 6 : 3.2)).style("fill", (q) => (q.i <= i ? ctx.ink(0) : "var(--surface)")); ctx.detail(info(s[i])); }, s.map((r) => d3.timeFormat("%Y")(r.t)));
  ctx.onEnter(() => {
    const n = (path.node() as SVGPathElement).getTotalLength();
    path.attr("stroke-dasharray", `${n} ${n}`).attr("stroke-dashoffset", n).transition().duration(dur(ctx, 1800)).ease(d3.easeLinear).attr("stroke-dashoffset", 0).on("end", () => path.attr("stroke-dasharray", null));
    dots.attr("r", 0).transition().delay((r) => dur(ctx, 1800) * ((x(r.t) - L) / (W - L - R))).duration(dur(ctx, 250)).attr("r", 3.2);
  });
};
export default render;
