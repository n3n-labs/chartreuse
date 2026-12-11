import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, clip, fillH, hint } from "../../../lib/kit";

type Row = Record<string, number> & { body: string; group?: string };
type K = string;
type Axis = { k: K; name: string; unit: string; scale: "log" | "lin" | "sym"; fmt: (v: number) => string; f: ReturnType<typeof num> };
const MAX = 12; // the most axes; past it the rest are left out and the chart says so
// a key as a name: dayHours → "Day hours"
const pretty = (k: string) => { const s = k.replace(/[_-]+/g, " ").replace(/([a-z\d])([A-Z])/g, "$1 $2").replace(/([a-z])(\d)/g, "$1 $2").toLowerCase().trim(); return s.charAt(0).toUpperCase() + s.slice(1); };

const narrow0 = (ctx: { width: number }) => ctx.width < 520;

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[];
  // one axis per number key in the rows but the item's own fields: the meta's first, in its order, then the rest as they come; named
  // from hints.names, else the key. Log when the values span a lot, symlog when they start at 0
  const own = new Set(ctx.meta.fields.filter((fl) => !fl.series).map((fl) => fl.name)), seen: string[] = [];
  for (const r of d.slice(0, 300)) for (const k of Object.keys(r)) if (!own.has(k) && !seen.includes(k) && typeof r[k] === "number") seen.push(k);
  const order = ctx.meta.fields.map((fl) => fl.name), keys = [...order.filter((k) => seen.includes(k)), ...seen.filter((k) => !order.includes(k))].filter((k) => d.filter((r) => Number.isFinite(r[k])).length > 1);
  const nm = hint<Record<string, string>>(ctx, "names") ?? {}, nAx = Math.min(MAX, keys.length), room = Math.max(6, Math.floor(504 / Math.max(1, nAx - 1) / 6.4));
  const AX: Axis[] = keys.slice(0, MAX).map((k) => {
    const f = num(ctx, k), vs = d.map((r) => r[k]).filter(Number.isFinite), lo = d3.min(vs)!, hi = d3.max(vs)!;
    const scale: Axis["scale"] = lo > 0 && hi / lo >= 50 ? "log" : lo === 0 && hi >= 20 ? "sym" : "lin";
    return { k, name: clip(nm[k] ?? pretty(k), room), unit: f.unit, scale, fmt: (v: number) => f(v), f };
  });
  if (AX.length < 2) return;
  // colour by group: a group column, else hints.groupOf (item → group name); groups in the order they first appear, six inks then
  // one grey ("other"), and items with no group in that grey too. No groups at all: one ink, no legend
  const groupOf = hint<Record<string, string>>(ctx, "groupOf") ?? {}, gOf = (r: Row) => (r.group != null && r.group !== "" ? String(r.group) : groupOf[r.body]);
  const GNAME = [...new Set(d.map(gOf).filter((x): x is string => x != null))], gi = (r: Row) => { const x = gOf(r); return x == null ? (GNAME.length ? 6 : 0) : Math.min(6, GNAME.indexOf(x)); };
  const ink = (i: number) => (i < 6 ? ctx.ink(i) : ctx.rest), LEG = [...GNAME.slice(0, 6).map((n, i) => ({ n, i })), ...(GNAME.length > 6 || (GNAME.length && d.some((r) => gOf(r) == null)) ? [{ n: "Other", i: 6 }] : [])];
  const perRow = narrow0(ctx) ? 2 : 4, legRows = Math.ceil(LEG.length / perRow), many = hint<string>(ctx, "items") ?? "items";
  // phones (docs/mobile.md): the axes turn into rows stacked top to bottom, each value running left to right; tap a line for its body
  const narrow = narrow0(ctx), xtra = Math.max(0, legRows - (narrow ? 2 : 1)) * (narrow ? 18 : 16); // legend rows past the ones the layout has room for
  const W = narrow ? 340 : 600, H = (narrow ? fillH(ctx, 340, 540) : 420) + xtra, L = narrow ? 100 : 74, R = narrow ? 14 : 22, T = narrow ? 26 : 52, B = (narrow ? 58 : 44) + xtra, g = ctx.svg(W, H);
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
  ax.append("text").attr("x", narrow ? 0 : null).attr("y", narrow ? 13 : T - 13).attr("text-anchor", narrow ? "start" : "middle").style("font-size", narrow ? "11px" : "9px").text((a) => [a.unit, a.scale === "log" ? "log" : ""].filter(Boolean).join(", "));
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
    .style("stroke", (r) => ink(gi(r))).attr("stroke-width", narrow ? 3.2 : 2.4).style("stroke-opacity", 0.85).attr("stroke-linejoin", "round");
  // planet names on the left, nudged apart so none overlap
  const first = AX[0].k, lab = d.map((r) => ({ r, y: y.get(first)!(r[first]) })).sort((a, b) => a.y - b.y);
  lab[0].y = Math.max(lab[0].y, T + 10);
  for (let i = 1; i < lab.length; i++) lab[i].y = Math.max(lab[i].y, lab[i - 1].y + 13);
  const names = g.append("g").selectAll("text").data(narrow ? [] : lab).join("text").attr("class", "lab").attr("x", L - 8).attr("y", (l) => l.y + 4).attr("text-anchor", "end").style("font-size", "11px").style("font-weight", 600)
    .style("fill", (l) => ink(gi(l.r))).text((l) => l.r.body);
  // legend for the groups, bottom
  const lg = g.append("g").attr("transform", narrow ? `translate(4,${H - 30 - xtra})` : `translate(${L},${H - 12 - xtra})`).selectAll("g").data(LEG).join("g").attr("transform", (_n, i) => (narrow ? `translate(${(i % 2) * 165},${Math.floor(i / 2) * 18})` : `translate(${(i % 4) * 120},${Math.floor(i / 4) * 16})`));
  lg.append("rect").attr("width", 14).attr("height", 3).attr("y", -5).style("fill", (l) => ink(l.i));
  lg.append("text").attr("x", 19).style("font-size", "10.5px").text((l) => clip(l.n, 17));
  if (keys.length > AX.length) g.append("text").attr("x", W - R).attr("y", narrow ? 12 : 12).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text(`the first ${AX.length} of ${keys.length} measures`);
  const info = (r: Row) => ({ label: r.body, value: AX.slice(0, 2).map((a) => `${a.name} ${a.fmt(r[a.k])}`).join(" · "), note: AX.slice(2).map((a) => `${a.name} ${a.fmt(r[a.k])}`).join(" · ") });
  bind(ctx, paths, info, gi);
  bind(ctx, names, (l) => info(l.r), (l) => gi(l.r));
  // brushing: drag on any axis to keep only the lines that pass through every brushed range
  const ranges = new Map<K, [number, number]>();
  const active = (r: Row) => [...ranges].every(([k, [a, b]]) => { const v = y.get(k)!(r[k]); return v >= a && v <= b; });
  const refresh = (hl?: Row) => { paths.style("stroke-opacity", (r) => (hl ? (r === hl ? 1 : 0.1) : active(r) ? 0.9 : 0.08)).attr("stroke-width", (r) => (r === hl ? 4.5 : narrow ? 3.2 : 2.4)); names.style("opacity", (l) => (hl ? (l.r === hl ? 1 : 0.25) : active(l.r) ? 1 : 0.25)); };
  ax.each(function (a) {
    const br = (narrow ? d3.brushX().extent([[L, -12], [W - R, 12]]) : d3.brushY().extent([[-12, T], [12, H - B]])).on("start brush end", (e: d3.D3BrushEvent<unknown>) => {
      if (e.selection) ranges.set(a.k, e.selection as [number, number]); else ranges.delete(a.k);
      refresh(); if (e.type === "end") { const n = d.filter(active).length; ctx.sound.tick(); ctx.detail({ label: ranges.size ? "Brushed" : `All ${many}`, value: `${n} of ${d.length}`, note: d.filter(active).map((r) => r.body).join(", ") }); }
    });
    d3.select(this).append("g").attr("class", "brush").call(br).selectAll(".selection").style("fill", "var(--fg)").style("fill-opacity", 0.12).style("stroke", "var(--fg)");
  });
  paths.on("pointerenter.hl", (_e, r) => refresh(r)).on("pointerleave.hl", () => refresh());
  paths.raise(); // lines above the brushes so they stay hoverable; brushes still catch drags on the spine
  ctx.onEnter(() => {
    paths.each(function (_r, i) { const p = this as SVGPathElement, len = p.getTotalLength();
      d3.select(p).attr("stroke-dasharray", `${len} ${len}`).attr("stroke-dashoffset", len).transition().delay(i * 90).duration(dur(ctx, 1200)).ease(d3.easeCubicInOut).attr("stroke-dashoffset", 0).on("end", () => d3.select(p).attr("stroke-dasharray", null)); });
    d3.timeout(() => ctx.sound.whoosh(), 50);
  });
};
export default render;
