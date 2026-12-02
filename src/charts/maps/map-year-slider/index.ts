import * as d3 from "d3";
import { feature } from "topojson-client";
import world from "world-atlas/countries-110m.json";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, dur, num, domainFor, hint } from "../../../lib/kit";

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

const render: ChartRender = (ctx) => {
  const D = ctx.data as Data, by = new Map(D.rows.map((r) => [r.id, r])), last = D.years.length - 1;
  const W = 600, H = 300, g = ctx.svg(W, H + 66);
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
  const yr = g.append("text").attr("class", "big").attr("x", 14).attr("y", H - 16).style("font-size", "40px").style("opacity", 0.9);
  const cnt = g.append("text").attr("class", "v").attr("x", 16).attr("y", H + 2).style("font-size", "11px");
  // a key with a live bar of how many countries sit in each band
  const kw = Math.min(76, 456 / K), kx = 130, ky = H + 34;
  const key = g.append("g").selectAll("g").data(NAMES).join("g").attr("transform", (_n, i) => `translate(${kx + i * kw},${ky})`);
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
    yr.text(D.years[i]); cnt.text(mark != null ? `${vals.filter((v) => v >= mark).length} of ${vals.length} countries at ${fv.short(mark)} or more` : `median country ${fv(d3.median(vals) ?? 0)}`);
  };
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
