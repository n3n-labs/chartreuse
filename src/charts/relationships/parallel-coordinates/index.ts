import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, clip, fillH } from "../../../lib/kit";

type Row = Record<string, number> & { body: string };
type K = string;
// short axis names for the example's fields; any other number field is named from its description
const NAMES: Record<string, string> = { distance: "From Sun", diameter: "Diameter", mass: "Mass", density: "Density", gravity: "Gravity", dayHours: "Day", yearDays: "Year", temp: "Temp.", moons: "Moons" };
type Axis = { k: K; name: string; unit: string; scale: "log" | "lin" | "sym"; fmt: (v: number) => string; f: ReturnType<typeof num> };
const GROUP: Record<string, number> = { Mercury: 0, Venus: 0, Earth: 0, Mars: 0, Jupiter: 1, Saturn: 1, Uranus: 2, Neptune: 2, Pluto: 3 };
const GNAME = ["Rocky planets", "Gas giants", "Ice giants", "Dwarf planet"];

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[];
  // one axis per number field in the meta: log when the values span a lot, symlog when they start at 0
  const AX: Axis[] = ctx.meta.fields.filter((fl) => fl.type === "number" && d.some((r) => Number.isFinite(r[fl.name]))).map((fl) => {
    const f = num(ctx, fl.name), vs = d.map((r) => r[fl.name]).filter(Number.isFinite), lo = d3.min(vs)!, hi = d3.max(vs)!;
    const scale: Axis["scale"] = lo > 0 && hi / lo >= 50 ? "log" : lo === 0 && hi >= 20 ? "sym" : "lin";
    const desc = (fl.description || fl.name).split(/, |\(/)[0].trim();
    return { k: fl.name, name: NAMES[fl.name] ?? clip(desc.charAt(0).toUpperCase() + desc.slice(1), 10), unit: f.unit, scale, fmt: (v: number) => f(v), f };
  });
  // phones (docs/mobile.md): the axes turn into rows stacked top to bottom, each value running left to right; tap a line for its body
  const narrow = ctx.width < 520;
  const W = narrow ? 340 : 600, H = narrow ? fillH(ctx, 340, 540) : 420, L = narrow ? 100 : 74, R = narrow ? 14 : 22, T = narrow ? 26 : 52, B = narrow ? 58 : 44, g = ctx.svg(W, H);
  const x = d3.scalePoint<K>().domain(AX.map((a) => a.k)).range(narrow ? [T, H - B] : [L, W - R]);
  const y = new Map<K, d3.ScaleContinuousNumeric<number, number>>();
  for (const a of AX) {
    const e = d3.extent(d, (r) => r[a.k]) as [number, number];
    const rg: [number, number] = narrow ? [L, W - R] : [H - B, T];
    y.set(a.k, a.scale === "log" ? d3.scaleLog().domain(e).range(rg) : a.scale === "sym" ? d3.scaleSymlog().domain([0, e[1]]).range(rg) : d3.scaleLinear().domain(e).nice().range(rg));
  }
  const line = (r: Row) => d3.line()(AX.map((a) => (narrow ? [y.get(a.k)!(r[a.k]), x(a.k)!] : [x(a.k)!, y.get(a.k)!(r[a.k])]) as [number, number]))!;
  // axes: a spine, the name, and min / max
  const ax = g.append("g").selectAll("g").data(AX).join("g").attr("transform", (a) => (narrow ? `translate(0,${x(a.k)})` : `translate(${x(a.k)},0)`));
  if (narrow) ax.append("line").attr("x1", L).attr("x2", W - R).style("stroke", "var(--line)").attr("stroke-width", 1.5);
  else ax.append("line").attr("y1", T).attr("y2", H - B).style("stroke", "var(--line)").attr("stroke-width", 1.5);
  ax.append("text").attr("class", "lab").attr("x", narrow ? 0 : null).attr("y", narrow ? -1 : T - 26).attr("text-anchor", narrow ? "start" : "middle").style("font-size", "11.5px").style("font-weight", 700).text((a) => a.name);
  ax.append("text").attr("x", narrow ? 0 : null).attr("y", narrow ? 13 : T - 13).attr("text-anchor", narrow ? "start" : "middle").style("font-size", narrow ? "11px" : "9px").text((a) => a.unit + (a.scale === "log" ? ", log" : ""));
  const ends = (a: Axis) => (y.get(a.k)!.domain() as number[]);
  const compact = (v: number) => (Math.abs(v) >= 1000 ? d3.format(".2s")(v).replace("G", "B") : Math.abs(v) > 0 && Math.abs(v) < 0.01 ? d3.format(".1~e")(v) : d3.format(".3~g")(v));
  const short = (a: Axis, v: number) => { const s = a.f.short(v); return s.length <= 6 ? s : a.f.format === "percent" ? compact(v) + "%" : compact(v); };
  if (narrow) {
    ax.append("text").attr("class", "v").attr("x", L).attr("y", -6).style("font-size", "11px").style("fill", "var(--muted)").text((a) => short(a, ends(a)[0]));
    ax.append("text").attr("class", "v").attr("x", W - R).attr("y", -6).attr("text-anchor", "end").style("font-size", "11px").style("fill", "var(--muted)").text((a) => short(a, ends(a)[1]));
  } else ax.filter((_a, i) => i > 0).append("text").attr("class", "v").attr("y", H - B + 14).attr("text-anchor", "middle").style("font-size", "9px").style("fill", "var(--muted)").text((a) => short(a, ends(a)[0]));
  if (!narrow) ax.filter((_a, i) => i > 0).append("text").attr("class", "v").attr("y", T - 3).attr("text-anchor", "middle").style("font-size", "9px").style("fill", "var(--muted)").text((a) => short(a, ends(a)[1]));
  // the lines
  const paths = g.append("g").style("fill", "none").selectAll("path").data(d).join("path").attr("d", line)
    .style("stroke", (r) => ctx.ink(GROUP[r.body] ?? 4)).attr("stroke-width", narrow ? 3.2 : 2.4).style("stroke-opacity", 0.85).attr("stroke-linejoin", "round");
  // planet names on the left, nudged apart so none overlap
  const first = AX[0].k, lab = d.map((r) => ({ r, y: y.get(first)!(r[first]) })).sort((a, b) => a.y - b.y);
  lab[0].y = Math.max(lab[0].y, T + 10);
  for (let i = 1; i < lab.length; i++) lab[i].y = Math.max(lab[i].y, lab[i - 1].y + 13);
  const names = g.append("g").selectAll("text").data(narrow ? [] : lab).join("text").attr("class", "lab").attr("x", L - 8).attr("y", (l) => l.y + 4).attr("text-anchor", "end").style("font-size", "11px").style("font-weight", 600)
    .style("fill", (l) => ctx.ink(GROUP[l.r.body] ?? 4)).text((l) => l.r.body);
  // legend for the four groups, bottom
  const lg = g.append("g").attr("transform", narrow ? `translate(4,${H - 30})` : `translate(${L},${H - 12})`).selectAll("g").data(GNAME).join("g").attr("transform", (_n, i) => (narrow ? `translate(${(i % 2) * 165},${Math.floor(i / 2) * 18})` : `translate(${i * 120},0)`));
  lg.append("rect").attr("width", 14).attr("height", 3).attr("y", -5).style("fill", (_n, i) => ctx.ink(i));
  lg.append("text").attr("x", 19).style("font-size", "10.5px").text((n) => n);
  const info = (r: Row) => ({ label: r.body, value: AX.slice(0, 2).map((a) => `${a.name} ${a.fmt(r[a.k])}`).join(" · "), note: AX.slice(2).map((a) => `${a.name} ${a.fmt(r[a.k])}`).join(" · ") });
  bind(ctx, paths, info, (r) => GROUP[r.body] ?? 4);
  bind(ctx, names, (l) => info(l.r), (l) => GROUP[l.r.body] ?? 4);
  // brushing: drag on any axis to keep only the lines that pass through every brushed range
  const ranges = new Map<K, [number, number]>();
  const active = (r: Row) => [...ranges].every(([k, [a, b]]) => { const v = y.get(k)!(r[k]); return v >= a && v <= b; });
  const refresh = (hl?: Row) => { paths.style("stroke-opacity", (r) => (hl ? (r === hl ? 1 : 0.1) : active(r) ? 0.9 : 0.08)).attr("stroke-width", (r) => (r === hl ? 4.5 : narrow ? 3.2 : 2.4)); names.style("opacity", (l) => (hl ? (l.r === hl ? 1 : 0.25) : active(l.r) ? 1 : 0.25)); };
  ax.each(function (a) {
    const br = (narrow ? d3.brushX().extent([[L, -12], [W - R, 12]]) : d3.brushY().extent([[-12, T], [12, H - B]])).on("start brush end", (e: d3.D3BrushEvent<unknown>) => {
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
