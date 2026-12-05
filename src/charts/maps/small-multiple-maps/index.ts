import * as d3 from "d3";
import { feature } from "topojson-client";
import world from "world-atlas/countries-110m.json";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, dur, num, domainFor, fillRow } from "../../../lib/kit";

type Row = { id: string; name: string; v: (number | null)[] };
type Data = { years: number[]; rows: Row[] };
const shade = (ctx: Ctx, t: number) => `color-mix(in oklab, ${ctx.ink(2)} ${Math.round(14 + t * 84)}%, var(--surface))`;
// Bands from the data's own range: nice breaks (20, 40 … for shares), labelled in the field's format.
const bands = (ctx: Ctx, vals: number[], field: string) => {
  const f = num(ctx, field), [lo, hi] = domainFor(ctx, vals, field, { whole: true });
  let e = d3.ticks(lo, hi, 5); if (e.length > 7) e = d3.ticks(lo, hi, 3); // at most six bands
  if (e[0] > lo) e.unshift(lo); if (e[e.length - 1] < hi) e.push(hi);
  const k = Math.max(1, e.length - 1), bin = (v: number) => Math.max(0, Math.min(k - 1, d3.bisectRight(e, v) - 1));
  const a = (v: number) => (f.format === "percent" ? f.short(v).replace(/%$/, "") : f.short(v));
  const names = d3.range(k).map((i) => (k === 1 ? f.short(e[0]) + "–" + f.short(e[1]) : i === 0 ? `under ${f.short(e[1])}` : i === k - 1 ? `${f.short(e[i])}+` : `${a(e[i])}–${f.short(e[i + 1])}`));
  return { f, k, bin, names };
};

const render: ChartRender = (ctx) => {
  const D = ctx.data as Data, by = new Map(D.rows.map((r) => [r.id, r]));
  // phones (docs/mobile.md): the maps in one column, each full width, and the key as two columns of rows under them
  // more than four maps on a phone: two columns, each map's year over its summary line
  const narrow = ctx.width < 520, n = D.years.length, two = narrow && n > 4, W = narrow ? 340 : 600, GAP = 8, TOP = two ? 38 : 26, KH = narrow ? Math.ceil(6 / 2) * 24 + 16 : 40;
  // wider screens: a grid of ceil(n / cols) rows; the column count is the one whose drawing best fits the frame's shape
  // (2 for up to four maps without a frame height), each map keeping the example's 296 × 150 proportions
  const fit = (c: number) => { const pw = (W - (c - 1) * GAP) / c, r = Math.ceil(n / c); return r * (pw * 150 / 296 + TOP) + (r - 1) * GAP + KH; };
  // how far a layout is from the frame's shape, plus a little for every empty slot in its last row
  const miss = (c: number) => Math.abs(Math.log(fit(c) / want)) + 0.15 * (Math.ceil(n / c) * c - n);
  const want = ctx.height ? (ctx.height * W) / ctx.width : 0, opts = d3.range(1, Math.min(n, 4) + 1).filter((c) => !(c === 1 && n > 1));
  const cols = narrow ? (two ? 2 : 1) : want ? opts.reduce((a, c) => (miss(c) < miss(a) ? c : a), opts[0]) : Math.min(n, n <= 4 ? 2 : 3);
  const PW = narrow && !two ? 340 : (W - (cols - 1) * GAP) / cols, rows = Math.ceil(n / cols);
  const PH = narrow && !two ? fillRow(ctx, W, n, n * (TOP + GAP) + KH, 150, 230) : (PW * 150) / 296;
  const g = ctx.svg(W, rows * (PH + TOP) + (rows - 1) * GAP + KH);
  const land = (feature(world as any, (world as any).objects.countries) as any).features.filter((f: any) => f.id !== "010");
  const proj = d3.geoEqualEarth().fitExtent([[2, 2], [PW - 2, PH - 2]], { type: "FeatureCollection", features: land } as any), path = d3.geoPath(proj);
  const shapes = land.map((f: any) => ({ f, d: path(f)! }));
  const B = bands(ctx, D.rows.flatMap((r) => r.v.filter((x): x is number => x != null)), "v"), fv = B.f, NAMES = B.names, K = B.k, bin = B.bin;
  const pct = fv.format === "percent", t = (b: number) => (K > 1 ? b / (K - 1) : 1);
  const fill = (f: any, y: number) => { const v = by.get(f.id)?.v[y]; return v == null ? "var(--hl)" : shade(ctx, t(bin(v))); };
  const yearVals = (i: number) => D.rows.map((r) => r.v[i]).filter((x): x is number => x != null);
  const top = (i: number) => D.rows.filter((r) => r.v[i] != null).sort((a, z) => z.v[i]! - a.v[i]!)[0];
  const panels = g.selectAll("g.p").data(D.years).join("g").attr("class", "p").attr("transform", (_y, i) => `translate(${(i % cols) * (PW + GAP)},${Math.floor(i / cols) * (PH + TOP + GAP)})`);
  panels.append("text").attr("class", "big").attr("y", 18).style("font-size", cols > 2 ? "15px" : "18px").text((y) => y);
  panels.append("text").attr("class", "v").attr("x", two ? 0 : PW).attr("y", two ? 33 : 17).attr("text-anchor", two ? "start" : "end").style("font-size", two ? "10px" : narrow ? "12px" : cols > 2 ? "9px" : "10.5px")
    .text((_y, i) => { const v = yearVals(i); return pct ? `${v.filter((x) => x > 50).length} of ${v.length} over half` : `median ${fv.short(d3.median(v) ?? 0)}`; });
  const maps = panels.append("g").attr("transform", `translate(0,${TOP})`);
  const cells = maps.selectAll("path").data((_y, i) => shapes.map((s: any) => ({ ...s, y: i }))).join("path").attr("d", (s: any) => s.d)
    .style("fill", (s: any) => fill(s.f, s.y)).style("stroke", "var(--surface)").attr("stroke-width", 0.3);
  const info = (s: any) => { const r = by.get(s.f.id); return r ? { label: r.name, value: `${r.v[s.y] == null ? "–" : fv(r.v[s.y]!)} in ${D.years[s.y]}`, note: D.years.map((y, i) => `${y}: ${r.v[i] == null ? "–" : fv.short(r.v[i]!)}`).join(" · ") } : { label: s.f.properties.name, value: "no data", note: "" }; };
  bind(ctx, cells, info, (s: any) => s.y + 1);
  // hovering one country rings it in every map
  const ring = (id: string | null) => cells.style("stroke", (s: any) => (s.f.id === id ? "var(--fg)" : "var(--surface)")).attr("stroke-width", (s: any) => (s.f.id === id ? 1.2 : 0.3));
  cells.on("pointerenter.ring", (_e, s: any) => ring(s.f.id)).on("pointerleave.ring", () => ring(null));
  // key
  const kw = Math.min(74, 400 / K), ky = rows * (PH + TOP) + (rows - 1) * GAP + 26, kx = (W - K * kw) / 2 + (fv.word ? 30 : 0);
  if (fv.word && !narrow) g.append("text").attr("x", kx - 8).attr("y", ky + 3).attr("text-anchor", "end").style("font-size", "10.5px").text(fv.word);
  const k = g.append("g").selectAll("g").data(NAMES).join("g").attr("transform", (_n, i) => (narrow ? `translate(${(i % 2) * 170 + 2},${ky - 6 + Math.floor(i / 2) * 24})` : `translate(${kx + i * kw},${ky - 6})`));
  if (narrow) { k.append("rect").attr("width", 16).attr("height", 14).attr("rx", 3).attr("y", -2).style("fill", (_n, i) => shade(ctx, t(i))); k.append("text").attr("x", 22).attr("y", 10).style("font-size", "12px").text((nm) => nm); }
  else k.append("rect").attr("width", kw - 4).attr("height", 10).attr("rx", 2).style("fill", (_n, i) => shade(ctx, t(i)));
  if (!narrow) k.append("text").attr("x", (kw - 4) / 2).attr("y", 22).attr("text-anchor", "middle").style("font-size", "10px").text((n) => n);
  ctx.onEnter(() => {
    // each year inks in after the one before, like pages turning
    cells.style("fill", "var(--hl)").transition().delay((s: any) => s.y * dur(ctx, 450)).duration(dur(ctx, 600)).style("fill", (s: any) => fill(s.f, s.y));
    D.years.forEach((_y, i) => d3.timeout(() => ctx.sound.tick(), i * dur(ctx, 450)));
  });
};
export default render;
