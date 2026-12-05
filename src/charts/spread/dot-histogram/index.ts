import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, dur, num, hint, clip } from "../../../lib/kit";

type Row = { name: string; year: number; age: number };


const render: ChartRender = (ctx) => {
  const rows = (ctx.data as Row[]).slice().sort((a, b) => a.year - b.year);
  const f = num(ctx, "age"), [lo, hi] = d3.extent(rows, (d) => d.age) as [number, number];
  // eras from hints.eras (the years each new era starts) or about three even steps over the data's years; at most six, the rest join the last
  const [y0, y1] = d3.extent(rows, (d) => d.year) as [number, number], st = d3.tickStep(y0, y1, 2) || 1;
  const brk = ((he) => (he?.length && he.every((b) => b > y0 && b <= y1) ? he : d3.range(Math.floor(y0 / st) * st + st, y1 + 1, st)))(hint<number[]>(ctx, "eras")).filter((b) => b > y0 && b <= y1).sort((a, b) => a - b).slice(0, 5);
  const ERAS = [y0, ...brk].map((b, i, a) => ({ t: i === a.length - 1 ? `${b} onwards` : `${b}–${a[i + 1] - 1}`, lo: b, hi: i === a.length - 1 ? Infinity : a[i + 1] - 1 }));
  const era = (y: number) => Math.max(0, ERAS.findIndex((e) => y >= e.lo && y <= e.hi));
  const topic = hint<string>(ctx, "topic"), items = hint<string>(ctx, "items") ?? "items"; // "Physics", "laureates" for the example
  // about 37 bins across the data (2 years for the example), padded by one bin each side
  const narrow = ctx.width < 520; // phones (docs/mobile.md): 340 wide, smaller dots, the key and the axis name on their own lines
  const bw = d3.tickStep(lo, hi, 37) || 1, r = narrow ? 3.7 : 4.6, W = narrow ? 340 : 600, L = 16, R = 16, perRow = narrow ? 3 : Math.min(ERAS.length, 4), kr = Math.ceil(ERAS.length / perRow), T = (narrow ? 70 : 40) + (kr - 1) * 18;
  const x = d3.scaleLinear().domain([Math.floor(lo / bw) * bw - bw, Math.ceil(hi / bw) * bw + bw]).range([L, W - R]);
  // Wilkinson dot plot: one dot per laureate, stacked in 2-year bins, oldest prizes at the bottom of each stack
  const bins = d3.groups(rows, (d) => Math.floor(d.age / bw) * bw);
  const tall = d3.max(bins, (b) => b[1].length)!;
  const H = T + tall * (2 * r + 0.6) + 40, base = H - 34, g = ctx.svg(W, H);
  const dots = bins.flatMap(([b, v]) => v.map((d, k) => ({ ...d, e: era(d.year), cx: x(b + bw / 2), cy: base - r - k * (2 * r + 0.6) })));
  axisX(g, x, base + 12, 8, (v) => f.short(v));
  g.append("text").attr("class", "lab").attr("x", W - R).attr("y", narrow ? 34 + (kr - 1) * 18 : 14).attr("text-anchor", "end").style("font-size", "10px").text(`${(f.field as { description?: string } | undefined)?.description ?? ""} →`);
  // the key from the eras, wrapping onto more rows when there are more than fit
  const kw = narrow ? 112 : 120, key = g.append("g").attr("class", "cr-legend").selectAll("g").data(ERAS).join("g").attr("transform", (_e, i) => `translate(${(narrow ? 0 : L) + (i % perRow) * kw},${14 + (narrow ? Math.floor(i / perRow) * 18 : Math.floor(i / perRow) * 18)})`);
  key.append("rect").attr("width", 10).attr("height", 10).attr("rx", 3).attr("y", -9).style("fill", (_e, i) => ctx.ink(i)); key.append("text").attr("class", "lab").attr("x", 15).text((e) => clip(e.t, Math.floor(kw / 7)));
  const meds = ERAS.map((e, i) => ({ i, t: e.t, m: d3.median(rows.filter((d) => era(d.year) === i), (d) => d.age)! })).filter((d) => d.m != null);
  const mk = g.append("g").selectAll("g").data(meds).join("g").attr("transform", (d) => `translate(${x(d.m)},0)`);
  mk.append("line").attr("y1", T - 6).attr("y2", base).style("stroke", (d) => ctx.ink(d.i)).attr("stroke-dasharray", "3 3").attr("stroke-width", 1.5);
  // medians closer than a label's width take turns on two lines
  const sorted = meds.slice().sort((a, b) => a.m - b.m), lift = (d: (typeof meds)[number]): number => { const k = sorted.indexOf(d); return k > 0 && x(d.m) - x(sorted[k - 1].m) < 26 && !(k > 1 && lift(sorted[k - 1]) > 0) ? 14 : 0; };
  mk.append("text").attr("class", "v").attr("y", (d) => T - 10 - lift(d)).attr("text-anchor", "middle").style("font-size", "11px").style("fill", (d) => ctx.ink(d.i)).style("font-weight", 700).text((d) => f.short(d.m));
  const dot = g.append("g").selectAll("circle").data(dots).join("circle").attr("cx", (d) => d.cx).attr("cy", (d) => d.cy).attr("r", r)
    .style("fill", (d) => ctx.ink(d.e)).style("stroke", "var(--surface)").attr("stroke-width", 0.6);
  bind(ctx, dot, (d) => ({ label: d.name, value: f(d.age), note: topic ? `${topic}, ${d.year}` : String(d.year) }), (d) => d.e * 3);
  ctx.play(ERAS.length, (i) => {
    dot.style("opacity", (d) => (d.e === i ? 1 : 0.12)); mk.style("opacity", (d) => (d.i === i ? 1 : 0.2));
    const v = rows.filter((d) => era(d.year) === i); if (!v.length) return ctx.detail({ label: ERAS[i].t, value: `no ${items}` });
    ctx.detail({ label: `${topic ? topic + " " : ""}${items}, ${ERAS[i].t}`, value: `median ${f(d3.median(v, (d) => d.age)!)}`, note: `${v.length} ${items}; lowest ${d3.least(v, (d) => d.age)!.name} (${f.short(d3.min(v, (d) => d.age)!)})` });
  }, ERAS.map((e) => e.t));
  ctx.onEnter(() => {
    dot.attr("cy", (d) => d.cy - 160).style("opacity", 0).transition().duration(dur(ctx, 500)).delay((_d, i) => i * 9).ease(d3.easeBounceOut).attr("cy", (d) => d.cy).style("opacity", 1);
    mk.style("opacity", 0).transition().delay(dur(ctx, 2600)).duration(dur(ctx, 400)).style("opacity", 1).on("start", (_d, i) => (i === 0 ? ctx.sound.chime() : undefined));
  });
};
export default render;
