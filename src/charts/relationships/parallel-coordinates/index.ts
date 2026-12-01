import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Row = { body: string; mass: number; diameter: number; density: number; gravity: number; dayHours: number; distance: number; yearDays: number; temp: number; moons: number };
type K = Exclude<keyof Row, "body">;
const AX: { k: K; name: string; unit: string; scale: "log" | "lin" | "sym"; fmt: (v: number) => string }[] = [
  { k: "distance", name: "From Sun", unit: "million km", scale: "log", fmt: (v) => `${d3.format(",")(v)} million km` },
  { k: "diameter", name: "Diameter", unit: "km", scale: "log", fmt: (v) => `${d3.format(",")(v)} km` },
  { k: "mass", name: "Mass", unit: "10²⁴ kg", scale: "log", fmt: (v) => `${v} × 10²⁴ kg` },
  { k: "density", name: "Density", unit: "kg/m³", scale: "lin", fmt: (v) => `${d3.format(",")(v)} kg/m³` },
  { k: "gravity", name: "Gravity", unit: "m/s²", scale: "lin", fmt: (v) => `${v} m/s²` },
  { k: "dayHours", name: "Day", unit: "hours", scale: "log", fmt: (v) => `${d3.format(",")(v)} hours` },
  { k: "yearDays", name: "Year", unit: "Earth days", scale: "log", fmt: (v) => `${d3.format(",")(v)} days` },
  { k: "temp", name: "Temp.", unit: "°C", scale: "lin", fmt: (v) => `${v}°C` },
  { k: "moons", name: "Moons", unit: "known", scale: "sym", fmt: (v) => `${v} moons` },
];
const GROUP: Record<string, number> = { Mercury: 0, Venus: 0, Earth: 0, Mars: 0, Jupiter: 1, Saturn: 1, Uranus: 2, Neptune: 2, Pluto: 3 };
const GNAME = ["Rocky planets", "Gas giants", "Ice giants", "Dwarf planet"];

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[];
  const W = 600, H = 420, L = 74, R = 22, T = 52, B = 44, g = ctx.svg(W, H);
  const x = d3.scalePoint<K>().domain(AX.map((a) => a.k)).range([L, W - R]);
  const y = new Map<K, d3.ScaleContinuousNumeric<number, number>>();
  for (const a of AX) {
    const e = d3.extent(d, (r) => r[a.k]) as [number, number];
    y.set(a.k, a.scale === "log" ? d3.scaleLog().domain(e).range([H - B, T]) : a.scale === "sym" ? d3.scaleSymlog().domain([0, e[1]]).range([H - B, T]) : d3.scaleLinear().domain(e).nice().range([H - B, T]));
  }
  const line = (r: Row) => d3.line()(AX.map((a) => [x(a.k)!, y.get(a.k)!(r[a.k])]))!;
  // axes: a spine, the name, and min / max
  const ax = g.append("g").selectAll("g").data(AX).join("g").attr("transform", (a) => `translate(${x(a.k)},0)`);
  ax.append("line").attr("y1", T).attr("y2", H - B).style("stroke", "var(--line)").attr("stroke-width", 1.5);
  ax.append("text").attr("class", "lab").attr("y", T - 26).attr("text-anchor", "middle").style("font-size", "11.5px").style("font-weight", 700).text((a) => a.name);
  ax.append("text").attr("y", T - 13).attr("text-anchor", "middle").style("font-size", "9px").text((a) => a.unit + (a.scale === "log" ? ", log" : ""));
  const ends = (a: (typeof AX)[number]) => (y.get(a.k)!.domain() as number[]);
  const short = (v: number) => (Math.abs(v) >= 1000 ? d3.format(".2s")(v).replace("G", "B") : d3.format(".3~g")(v));
  ax.filter((_a, i) => i > 0).append("text").attr("class", "v").attr("y", H - B + 14).attr("text-anchor", "middle").style("font-size", "9px").style("fill", "var(--muted)").text((a) => short(ends(a)[0]));
  ax.filter((_a, i) => i > 0).append("text").attr("class", "v").attr("y", T - 3).attr("text-anchor", "middle").style("font-size", "9px").style("fill", "var(--muted)").text((a) => short(ends(a)[1]));
  // the lines
  const paths = g.append("g").style("fill", "none").selectAll("path").data(d).join("path").attr("d", line)
    .style("stroke", (r) => ctx.ink(GROUP[r.body] ?? 4)).attr("stroke-width", 2.4).style("stroke-opacity", 0.85).attr("stroke-linejoin", "round");
  // planet names on the left, nudged apart so none overlap
  const first = AX[0].k, lab = d.map((r) => ({ r, y: y.get(first)!(r[first]) })).sort((a, b) => a.y - b.y);
  lab[0].y = Math.max(lab[0].y, T + 10);
  for (let i = 1; i < lab.length; i++) lab[i].y = Math.max(lab[i].y, lab[i - 1].y + 13);
  const names = g.append("g").selectAll("text").data(lab).join("text").attr("class", "lab").attr("x", L - 8).attr("y", (l) => l.y + 4).attr("text-anchor", "end").style("font-size", "11px").style("font-weight", 600)
    .style("fill", (l) => ctx.ink(GROUP[l.r.body] ?? 4)).text((l) => l.r.body);
  // legend for the four groups, bottom
  const lg = g.append("g").attr("transform", `translate(${L},${H - 12})`).selectAll("g").data(GNAME).join("g").attr("transform", (_n, i) => `translate(${i * 120},0)`);
  lg.append("rect").attr("width", 14).attr("height", 3).attr("y", -5).style("fill", (_n, i) => ctx.ink(i));
  lg.append("text").attr("x", 19).style("font-size", "10.5px").text((n) => n);
  const info = (r: Row) => ({ label: r.body, value: `${AX[3].fmt(r.density)} · ${AX[4].fmt(r.gravity)}`, note: `${AX[1].fmt(r.diameter)} wide · day ${AX[5].fmt(r.dayHours)} · ${r.moons} moons` });
  bind(ctx, paths, info, (r) => GROUP[r.body] ?? 4);
  bind(ctx, names, (l) => info(l.r), (l) => GROUP[l.r.body] ?? 4);
  // brushing: drag on any axis to keep only the lines that pass through every brushed range
  const ranges = new Map<K, [number, number]>();
  const active = (r: Row) => [...ranges].every(([k, [a, b]]) => { const v = y.get(k)!(r[k]); return v >= a && v <= b; });
  const refresh = (hl?: Row) => { paths.style("stroke-opacity", (r) => (hl ? (r === hl ? 1 : 0.1) : active(r) ? 0.9 : 0.08)).attr("stroke-width", (r) => (r === hl ? 4 : 2.4)); names.style("opacity", (l) => (hl ? (l.r === hl ? 1 : 0.25) : active(l.r) ? 1 : 0.25)); };
  ax.each(function (a) {
    const br = d3.brushY().extent([[-12, T], [12, H - B]]).on("start brush end", (e: d3.D3BrushEvent<unknown>) => {
      if (e.selection) ranges.set(a.k, e.selection as [number, number]); else ranges.delete(a.k);
      refresh(); if (e.type === "end") { const n = d.filter(active).length; ctx.sound.tick(); ctx.detail({ label: ranges.size ? "Brushed" : "All bodies", value: `${n} of ${d.length}`, note: d.filter(active).map((r) => r.body).join(", ") }); }
    });
    d3.select(this).append("g").attr("class", "brush").call(br).selectAll(".selection").style("fill", "var(--fg)").style("fill-opacity", 0.12).style("stroke", "var(--fg)");
  });
  paths.on("pointerenter.hl", (_e, r) => refresh(r)).on("pointerleave.hl", () => refresh());
  paths.raise(); // lines above the brushes so they stay hoverable; brushes still catch drags on the spine
  ctx.play(d.length, (i) => { refresh(d[i]); ctx.detail(info(d[i])); }, d.map((r) => r.body));
  ctx.onEnter(() => {
    paths.each(function (_r, i) { const p = this as SVGPathElement, len = p.getTotalLength();
      d3.select(p).attr("stroke-dasharray", `${len} ${len}`).attr("stroke-dashoffset", len).transition().delay(i * 90).duration(dur(ctx, 1200)).ease(d3.easeCubicInOut).attr("stroke-dashoffset", 0).on("end", () => d3.select(p).attr("stroke-dasharray", null)); });
    d3.timeout(() => ctx.sound.whoosh(), 50);
  });
};
export default render;
