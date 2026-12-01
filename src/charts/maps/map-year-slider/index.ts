import * as d3 from "d3";
import { feature } from "topojson-client";
import world from "world-atlas/countries-110m.json";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Row = { id: string; name: string; v: (number | null)[] };
type Data = { years: number[]; rows: Row[] };
const BINS = [0, 5, 10, 20, 30, 40, 101], NAMES = ["under 5%", "5–10%", "10–20%", "20–30%", "30–40%", "40%+"];
const shade = (ctx: Ctx, b: number) => `color-mix(in oklab, ${ctx.ink(5)} ${Math.round(10 + b * 18)}%, var(--surface))`;

const render: ChartRender = (ctx) => {
  const D = ctx.data as Data, by = new Map(D.rows.map((r) => [r.id, r])), last = D.years.length - 1;
  const W = 600, H = 300, g = ctx.svg(W, H + 66);
  const land = (feature(world as any, (world as any).objects.countries) as any).features.filter((f: any) => f.id !== "010");
  const proj = d3.geoEqualEarth().fitExtent([[2, 4], [W - 2, H]], { type: "FeatureCollection", features: land } as any), path = d3.geoPath(proj);
  const bin = (v: number) => d3.bisectRight(BINS, v) - 1;
  let yi = last;
  const fill = (f: any) => { const v = by.get(f.id)?.v[yi]; return v == null ? "var(--hl)" : shade(ctx, bin(v)); };
  const c = g.append("g").selectAll("path").data(land).join("path").attr("d", path as any).style("fill", fill).style("stroke", "var(--surface)").attr("stroke-width", 0.4);
  const info = (f: any) => { const r = by.get(f.id); if (!r) return { label: f.properties.name, value: "no data", note: "" };
    return { label: r.name, value: `${r.v[yi]}% of adults obese in ${D.years[yi]}`, note: `${r.v[0]}% in ${D.years[0]}` }; };
  bind(ctx, c, info, (f: any) => bin(by.get(f.id)?.v[yi] ?? 0));
  // the year, large, in the empty South Pacific; and a count that updates with it
  const yr = g.append("text").attr("class", "big").attr("x", 14).attr("y", H - 16).style("font-size", "40px").style("opacity", 0.9);
  const cnt = g.append("text").attr("class", "v").attr("x", 16).attr("y", H + 2).style("font-size", "11px");
  // a key with a live bar of how many countries sit in each band
  const kx = 130, kw = 76, ky = H + 34;
  const key = g.append("g").selectAll("g").data(NAMES).join("g").attr("transform", (_n, i) => `translate(${kx + i * kw},${ky})`);
  key.append("rect").attr("width", kw - 4).attr("height", 10).attr("rx", 2).style("fill", (_n, i) => shade(ctx, i));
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
    yr.text(D.years[i]); cnt.text(`${vals.filter((v) => v >= 20).length} of ${vals.length} countries: one adult in five or more`);
  };
  draw(last);
  ctx.play(D.years.length, (i) => { draw(i, dur(ctx, 450)); ctx.sound.tick(); const v = D.rows.map((r) => r.v[i]).filter((x): x is number => x != null);
    ctx.detail({ label: `${D.years[i]}`, value: `${v.filter((x) => x >= 20).length} countries at 20% or more`, note: `median country ${d3.median(v)!.toFixed(1)}%` }); }, D.years.map(String));
  ctx.onEnter(() => {
    // one quick run through the years, ending where it started
    if (ctx.reduced) return;
    D.years.forEach((_y, i) => d3.timeout(() => { draw(i, 260); if (i % 2 === 0) ctx.sound.tick(); }, i * 320));
  });
};
export default render;
