import * as d3 from "d3";
import { feature } from "topojson-client";
import world from "world-atlas/countries-110m.json";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, dur, num, domainFor, hint, fillRow } from "../../../lib/kit";

type Row = { id: string; name: string; v: (number | null)[] };
type Data = { years: number[]; rows: Row[] };
const shade = (ctx: Ctx, t: number) => `color-mix(in oklab, ${ctx.ink(5)} ${Math.round(10 + t * 90)}%, var(--surface))`;
// Bands from the data's own range: nice breaks up to the 95th percentile, the top band open ("40%+"), in the field's format.
const bands = (ctx: Ctx, vals: number[], field: string) => {
  const f = num(ctx, field), v = vals.slice().sort(d3.ascending), [lo] = domainFor(ctx, v, field), cap = d3.quantile(v, 0.95) ?? v[v.length - 1] ?? 1;
  const cut = (n: number) => d3.ticks(lo, cap, n).filter((t) => t > v[0] && t < v[v.length - 1]);
  let cuts = cut(5); if (cuts.length > 5) cuts = cut(3); // at most six bands, so the key never collides
  const k = cuts.length + 1, bin = (x: number) => d3.bisectRight(cuts, x);
  const a = (x: number) => (f.format === "percent" ? f.short(x).replace(/%$/, "") : f.short(x));
  const names = d3.range(k).map((i) => (k === 1 ? "all" : i === 0 ? `under ${f.short(cuts[0])}` : i === k - 1 ? `${f.short(cuts[i - 1])}+` : `${a(cuts[i - 1])}–${f.short(cuts[i])}`));
  return { f, k, bin, names };
};

// phones (docs/mobile.md): a ranked list under the drawing, each name above its bar and the value at the bar's end (a helper kept in this file)
const phoneList = <T,>(ctx: Ctx, g: d3.Selection<any, any, any, any>, rows: T[], o: { y: number; W: number; RH: number; head?: string; name: (r: T) => string; v: (r: T) => number; text: (r: T) => string; fill: (r: T) => string; info: (r: T) => { label: string; value: string; note?: string } }) => {
  const m = d3.max(rows, (r) => Math.abs(o.v(r))) || 1, bw = (r: T) => Math.max(2, (Math.abs(o.v(r)) / m) * (o.W - 74)), L = g.append("g");
  if (o.head) L.append("text").attr("class", "lab").attr("x", 2).attr("y", o.y - 10).style("font-weight", 700).text(o.head);
  const row = L.selectAll("g").data(rows).join("g").attr("transform", (_r, i) => `translate(0,${o.y + i * o.RH})`);
  row.append("rect").attr("width", o.W).attr("height", o.RH).style("fill", "transparent");
  row.append("text").attr("class", "lab").attr("x", 2).attr("y", o.RH * 0.42).style("font-size", "12px").text(o.name);
  row.append("rect").attr("x", 2).attr("y", o.RH * 0.5).attr("height", o.RH * 0.36).attr("rx", 3).attr("width", bw).style("fill", o.fill);
  const inside = (r: T) => bw(r) > o.W - 150; // a long bar carries its value inside its end
  row.append("text").attr("class", "v").attr("x", (r) => (inside(r) ? bw(r) - 4 : bw(r) + 8)).attr("y", o.RH * 0.68 + 4).attr("text-anchor", (r) => (inside(r) ? "end" : "start")).style("fill", (r) => (inside(r) ? "var(--fg)" : null)).style("font-size", "12px").text(o.text);
  bind(ctx, row, o.info, (_r, ) => 0);
  return row;
};
const render: ChartRender = (ctx) => {
  const D = ctx.data as Data, by = new Map(D.rows.map((r) => [r.id, r])), last = D.years.length - 1;
  // phones (docs/mobile.md): the map full width, then the key as a list: each band's name above a bar of its countries that year
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, H = narrow ? 172 : 300, LT = H + 44, RH0 = narrow ? fillRow(ctx, W, 6, LT + 6, 36, 62) : 0;
  const g = ctx.svg(W, narrow ? LT + 6 * RH0 + 6 : H + 66);
  const land = (feature(world as any, (world as any).objects.countries) as any).features.filter((f: any) => f.id !== "010");
  const proj = d3.geoEqualEarth().fitExtent([[2, 4], [W - 2, H]], { type: "FeatureCollection", features: land } as any), path = d3.geoPath(proj);
  const B = bands(ctx, D.rows.flatMap((r) => r.v.filter((x): x is number => x != null)), "v"), fv = B.f, NAMES = B.names, K = B.k, bin = B.bin;
  const t = (b: number) => (K > 1 ? b / (K - 1) : 1), mark = fv.format === "percent" ? hint(ctx, "mark") : undefined;
  let yi = last;
  const fill = (f: any) => { const v = by.get(f.id)?.v[yi]; return v == null ? "var(--hl)" : shade(ctx, t(bin(v))); };
  const c = g.append("g").selectAll("path").data(land).join("path").attr("d", path as any).style("fill", fill).style("stroke", "var(--surface)").attr("stroke-width", 0.4);
  const info = (f: any) => { const r = by.get(f.id); if (!r) return { label: f.properties.name, value: "no data", note: "" };
    return { label: r.name, value: `${r.v[yi] == null ? "–" : fv(r.v[yi]!)} in ${D.years[yi]}`, note: `${r.v[0] == null ? "–" : fv.short(r.v[0]!)} in ${D.years[0]}` }; };
  bind(ctx, c, info, (f: any) => bin(by.get(f.id)?.v[yi] ?? 0));
  // the year, large, in the empty South Pacific; and a count that updates with it
  const yr = g.append("text").attr("class", "big").attr("x", narrow ? 4 : 14).attr("y", H - (narrow ? 6 : 16)).style("font-size", narrow ? "30px" : "40px").style("opacity", 0.9);
  const cnt = g.append("text").attr("class", "v").attr("x", narrow ? 2 : 16).attr("y", H + (narrow ? 14 : 2)).style("font-size", narrow ? "12px" : "11px");
  // a key with a live bar of how many countries sit in each band
  const kw = Math.min(76, 456 / K), kx = 130, ky = H + 34;
  const key = g.append("g").selectAll("g").data(narrow ? [] : NAMES).join("g").attr("transform", (_n, i) => `translate(${kx + i * kw},${ky})`);
  key.append("rect").attr("width", kw - 4).attr("height", 10).attr("rx", 2).style("fill", (_n, i) => shade(ctx, t(i)));
  key.append("text").attr("x", (kw - 4) / 2).attr("y", 23).attr("text-anchor", "middle").style("font-size", "10px").text((n) => n);
  const bars = key.append("rect").attr("x", 0).attr("height", 5).attr("y", -8).attr("rx", 1).style("fill", "var(--muted)");
  const nums = key.append("text").attr("class", "v").attr("y", -11).style("font-size", "9.5px");
  // bar length: the band's count against the biggest count any band reaches in any year, so bars never run into the next key
  const maxN = d3.max(D.years, (_y, i) => d3.max(NAMES, (_n, b) => D.rows.filter((r) => r.v[i] != null && bin(r.v[i]!) === b).length))!, bw = (n: number) => (n / maxN) * (kw - 26);
  const draw = (i: number, t = 0) => {
    yi = i; c.transition().duration(t).style("fill", fill);
    const vals = D.rows.map((r) => r.v[i]).filter((x): x is number => x != null), counts = NAMES.map((_n, b) => vals.filter((v) => bin(v) === b).length);
    bars.transition().duration(t).attr("width", (_n, b) => bw(counts[b]));
    nums.attr("x", (_n, b) => bw(counts[b]) + 3).text((_n, b) => counts[b]);
    if (narrow) { PL.selectAll("*").remove(); const order = d3.range(K).reverse();
      phoneList(ctx, PL, order, { y: LT, W, RH: (6 * RH0) / K, head: `Countries in each band, ${D.years[i]}`, name: (b) => NAMES[b], v: (b) => counts[b], text: (b) => `${counts[b]}`, fill: (b) => shade(ctx, K > 1 ? b / (K - 1) : 1), info: (b) => ({ label: `${NAMES[b]}, ${D.years[i]}`, value: `${counts[b]} countries` }) })
        .on("pointerenter.f", (_e, b) => c.style("opacity", (f: any) => { const v = by.get(f.id)?.v[yi]; return v != null && bin(v) === b ? 1 : 0.2; })).on("pointerleave.f", () => c.style("opacity", 1)); }
    yr.text(D.years[i]); cnt.text(mark != null ? `${vals.filter((v) => v >= mark).length} of ${vals.length} countries at ${fv.short(mark)} or more` : `median country ${fv(d3.median(vals) ?? 0)}`);
  };
  const PL = g.append("g");
  draw(last);
  ctx.play(D.years.length, (i) => { draw(i, dur(ctx, 450)); ctx.sound.tick(); const v = D.rows.map((r) => r.v[i]).filter((x): x is number => x != null);
    ctx.detail({ label: `${D.years[i]}`, value: mark != null ? `${v.filter((x) => x >= mark).length} countries at ${fv.short(mark)} or more` : `${v.length} countries`, note: `median country ${fv(d3.median(v) ?? 0)}` }); }, D.years.map(String));
  ctx.onEnter(() => {
    // one quick run through the years, ending where it started
    if (ctx.reduced) return;
    D.years.forEach((_y, i) => d3.timeout(() => { draw(i, 260); if (i % 2 === 0) ctx.sound.tick(); }, i * 320));
  });
};
export default render;
