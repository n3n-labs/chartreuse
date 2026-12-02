import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, clip } from "../../../lib/kit";

type Day = { date: string; count: number; maxMag: number; place: string };
const MON = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const render: ChartRender = (ctx) => {
  const d = (ctx.data as Day[]).map((r, i) => { const t = new Date(r.date + "T00:00:00Z"); return { ...r, i, m: t.getUTCMonth(), dom: t.getUTCDate(), wd: (t.getUTCDay() + 6) % 7 }; });
  const narrow = ctx.width < 520; // phones (docs/mobile.md): three months across (340 wide), short month names, the key and the busiest day on their own lines
  const cols = narrow ? 3 : 4, bw = narrow ? 340 / 3 : 150, gap = 2, cell = narrow ? (bw - 10) / 7 - gap : 19, head = 34, bh = head + 6 * (cell + gap) + (narrow ? 8 : 14), top = narrow ? 66 : 46;
  const W = narrow ? 340 : cols * bw, H = top + Math.ceil(12 / cols) * bh, g = ctx.svg(W, H);
  const median = d3.median(d, (r) => r.count)!, max = d3.max(d, (r) => r.count)! || 1, f = num(ctx, "count"), fm = num(ctx, "maxMag");
  // shade: one ink, stronger with more quakes; a square-root ramp keeps quiet days visible
  const op = d3.scaleSqrt().domain([0, max]).range([0.08, 1]);
  // legend
  const lg = g.append("g").attr("transform", "translate(8,14)");
  // five doubling steps up to a round value at or below the busiest day (5 to 80 in the example)
  const e10 = 10 ** Math.floor(Math.log10(max)), topV = [8, 5, 4, 2, 1].map((m) => m * e10).find((v) => v <= max) ?? max;
  const steps = [16, 8, 4, 2, 1].map((k) => topV / k), sLab = (v: number) => (v >= 1000 ? d3.format(".2~s")(v) : f.short(v)), long = steps.some((v) => sLab(v).length > 3);
  lg.selectAll("rect").data(steps).join("rect").attr("x", (_v, i) => (narrow ? 124 : 108) + i * 22).attr("y", -10).attr("width", 18).attr("height", 12).attr("rx", 3).style("fill", ctx.ink(1)).style("opacity", (v) => op(v));
  lg.selectAll("text.k").data(steps).join("text").attr("class", "v k").attr("x", (_v, i) => (narrow ? 133 : 117) + i * 22).attr("y", 14).attr("text-anchor", "middle").style("font-size", "9px").style("fill", "var(--muted)").text((v, i) => (!long || i === 0 || i === steps.length - 1 ? sLab(v) : ""));
  lg.append("text").attr("y", 0).style("font-size", "10px").text(clip(`${f.word || "total"} a day`, 20));
  lg.append("text").attr("x", narrow ? 0 : 232).attr("y", narrow ? 30 : 0).style("font-size", "10px").text(`a typical day: ${f.short(median)}`);
  const blocks = g.selectAll("g.m").data(d3.range(12)).join("g").attr("class", "m").attr("transform", (m) => `translate(${(m % cols) * bw + 6},${top + Math.floor(m / cols) * bh})`);
  blocks.append("text").attr("class", "lab").attr("y", 12).style("font-size", "12px").style("font-weight", 700).text((m) => (narrow ? MON[m].slice(0, 3) : MON[m]));
  blocks.append("text").attr("class", "v").attr("x", 7 * (cell + gap) - 2).attr("y", 12).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text((m) => f.short(d3.sum(d.filter((r) => r.m === m), (r) => r.count)));
  blocks.selectAll("text.wd").data(["M", "T", "W", "T", "F", "S", "S"]).join("text").attr("class", "wd").attr("x", (_s, i) => i * (cell + gap) + cell / 2).attr("y", 28).attr("text-anchor", "middle").style("font-size", "8px").text((s) => s);
  const weekRow = (r: (typeof d)[number]) => { const first = d.find((q) => q.m === r.m && q.dom === 1)!; return Math.floor((first.wd + r.dom - 1) / 7); };
  const cells = blocks.selectAll("rect.c").data((m) => d.filter((r) => r.m === m)).join("rect").attr("class", "c")
    .attr("x", (r) => r.wd * (cell + gap)).attr("y", (r) => head + weekRow(r) * (cell + gap)).attr("width", cell).attr("height", cell).attr("rx", 4)
    .style("fill", ctx.ink(1)).style("opacity", (r) => op(r.count));
  const fmtDate = (r: Day) => d3.utcFormat("%A %-d %B")(new Date(r.date + "T00:00:00Z"));
  bind(ctx, cells, (r) => ({ label: fmtDate(r), value: f(r.count), note: r.maxMag ? `strongest ${fm(r.maxMag)}: ${r.place}` : "" }), (r) => Math.min(9, Math.round((r.count / max) * 9)));
  // ring and name the three busiest days
  const busiest = d.slice().sort((a, b) => b.count - a.count).slice(0, 3);
  const ring = blocks.selectAll("rect.ring").data((m) => busiest.filter((r) => r.m === m)).join("rect").attr("class", "ring").attr("x", (r) => r.wd * (cell + gap) - 2).attr("y", (r) => head + weekRow(r) * (cell + gap) - 2)
    .attr("width", cell + 4).attr("height", cell + 4).attr("rx", 6).style("fill", "none").style("stroke", "var(--fg)").attr("stroke-width", 1.6).style("pointer-events", "none");
  blocks.selectAll("text.n").data((m) => (narrow ? [] : busiest.filter((r) => r.m === m).slice(0, 1))).join("text").attr("class", "v n").attr("x", (r) => r.wd * (cell + gap) + cell / 2).attr("y", (r) => head + weekRow(r) * (cell + gap) + cell / 2 + 4).attr("text-anchor", "middle")
    .style("font-size", "9px").style("font-weight", 700).style("fill", "var(--surface)").style("pointer-events", "none").text((r) => f.short(r.count));
  const top1 = busiest[0];
  g.append("text").attr("class", "lab").attr("x", W - 8).attr("y", narrow ? 44 : 14).attr("text-anchor", "end").style("font-size", "11px").style("font-weight", 600).text(`Busiest: ${d3.utcFormat("%-d %b")(new Date(top1.date + "T00:00:00Z"))}, ${f(top1.count)}`);
  if (!narrow) g.append("text").attr("x", W - 8).attr("y", 28).attr("text-anchor", "end").style("font-size", "10px").text(top1.place.replace(/^.* of /, "near "));
  ctx.play(12, (m) => { blocks.style("opacity", (q) => (q === m ? 1 : 0.25)); const mm = d.filter((r) => r.m === m), b = mm.slice().sort((a, c) => c.count - a.count)[0];
    ctx.detail({ label: MON[m], value: f(d3.sum(mm, (r) => r.count)), note: `busiest day ${b.dom} ${MON[m]}: ${f.short(b.count)}` }); }, MON.map((s) => s.slice(0, 3)));
  ctx.onEnter(() => {
    cells.style("opacity", 0).transition().delay((r) => r.i * dur(ctx, 4)).duration(dur(ctx, 300)).style("opacity", (r) => op(r.count));
    ring.style("opacity", 0).transition().delay(dur(ctx, 1700)).duration(dur(ctx, 400)).style("opacity", 1).on("start", (_r, i) => { if (i === 0) ctx.sound.chime(); });
  });
};
export default render;
