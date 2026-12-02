import * as d3 from "d3";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, dur, num } from "../../../lib/kit";

type Row = { id: string; code: string; name: string; v: number; lon: number; lat: number };
const shade = (ctx: Ctx, t: number) => `color-mix(in oklab, ${ctx.ink(4)} ${Math.round(12 + t * 87.5)}%, var(--surface))`;
// Bands from the data's own spread: nice breaks between its 5th and 90th percentiles, both end bands open, in the field's format.
const bands = (ctx: Ctx, vals: number[], field: string) => {
  const f = num(ctx, field), v = vals.slice().sort(d3.ascending), lo = d3.quantile(v, 0.05) ?? 0, hi = d3.quantile(v, 0.9) ?? 1;
  const cut = (n: number) => d3.ticks(lo, hi, n).filter((t) => t > v[0] && t < v[v.length - 1]);
  let cuts = cut(5); if (cuts.length > 5) cuts = cut(3); // at most six bands, so the key never collides
  const k = cuts.length + 1, bin = (x: number) => d3.bisectRight(cuts, x);
  const names = d3.range(k).map((i) => (k === 1 ? "all" : i === 0 ? `under ${f.short(cuts[0])}` : i === k - 1 ? `${f.short(cuts[i - 1])}+` : `${f.short(cuts[i - 1])}–${f.short(cuts[i])}`));
  return { f, k, bin, names };
};

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[], COLS = 30, S = 19.6, W = 600, ROWS = 16, top = 6, g = ctx.svg(W, top + ROWS * S + 48);
  // project centres, then give each country the nearest free square (searching outward in rings)
  const proj = d3.geoEqualEarth().fitExtent([[0, 0], [COLS - 1, ROWS - 1]], { type: "MultiPoint", coordinates: d.map((r) => [r.lon, r.lat]) } as any);
  const taken = new Set<string>(), cells = d.map((r) => { const [x, y] = proj([r.lon, r.lat])!; return { r, fx: x, fy: y, c: 0, w: 0 }; });
  cells.sort((a, b) => a.fx - b.fx || a.fy - b.fy);
  for (const t of cells) {
    let best: [number, number] | null = null, bd = Infinity;
    for (let rad = 0; rad < 8 && !best; rad++) for (let dc = -rad; dc <= rad; dc++) for (let dr = -rad; dr <= rad; dr++) {
      const c = Math.round(t.fx) + dc, w = Math.round(t.fy) + dr, k = `${c},${w}`;
      if (c < 0 || c >= COLS || w < 0 || w >= ROWS || taken.has(k)) continue;
      const dd = (c - t.fx) ** 2 + (w - t.fy) ** 2; if (dd < bd) { bd = dd; best = [c, w]; } }
    if (best) { taken.add(`${best[0]},${best[1]}`); t.c = best[0]; t.w = best[1]; }
  }
  const B = bands(ctx, d.map((r) => r.v), "v"), fv = B.f, NAMES = B.names, K = B.k, bin = B.bin, tt = (b: number) => (K > 1 ? b / (K - 1) : 1);
  const X = (c: number) => (W - COLS * S) / 2 + c * S, Y = (w: number) => top + w * S;
  const tile = g.append("g").selectAll("g").data(cells).join("g").attr("transform", (t) => `translate(${X(t.c)},${Y(t.w)})`);
  tile.append("rect").attr("width", S - 1.6).attr("height", S - 1.6).attr("rx", 3).style("fill", (t) => shade(ctx, tt(bin(t.r.v))));
  tile.append("text").attr("x", (S - 1.6) / 2).attr("y", S / 2 + 2).attr("text-anchor", "middle").style("font-size", "6.4px").style("font-weight", 600).style("pointer-events", "none")
    .style("fill", (t) => (tt(bin(t.r.v)) >= 0.75 ? "var(--surface)" : "var(--fg-2)")).text((t) => t.r.code);
  const info = (t: { r: Row }) => ({ label: t.r.name, value: fv(t.r.v), note: `${NAMES[bin(t.r.v)]} band` });
  bind(ctx, tile, info, (t) => bin(t.r.v));
  // key, which also filters
  const ky = top + ROWS * S + 22, kw = Math.min(62, 372 / K), kx = W - K * kw - 6;
  if (fv.word) g.append("text").attr("x", kx - 8).attr("y", ky + 4).attr("text-anchor", "end").style("font-size", "10.5px").text(fv.word);
  const key = g.append("g").selectAll("g").data(NAMES).join("g").attr("transform", (_n, i) => `translate(${kx + i * kw},${ky - 6})`).style("cursor", "pointer");
  key.append("rect").attr("width", kw - 4).attr("height", 12).attr("rx", 3).style("fill", (_n, i) => shade(ctx, tt(i)));
  key.append("text").attr("x", (kw - 4) / 2).attr("y", 24).attr("text-anchor", "middle").style("font-size", "10px").text((n) => n);
  const light = (b: number | null) => tile.style("opacity", (t) => (b == null || bin(t.r.v) === b ? 1 : 0.15));
  key.on("pointerenter", (_e, n) => { const b = NAMES.indexOf(n); light(b); ctx.sound.pop(b); ctx.detail({ label: n, value: `${d.filter((r) => bin(r.v) === b).length} countries` }); }).on("pointerleave", () => light(null));
  ctx.play(K, (i) => { light(i); const m = d.filter((r) => bin(r.v) === i).sort((a, b) => a.v - b.v); ctx.detail({ label: NAMES[i], value: `${m.length} countries`, note: m.slice(0, 3).map((r) => r.name).join(", ") }); }, NAMES);
  ctx.onEnter(() => {
    // each square flies from where its country really is to its seat on the grid
    tile.attr("transform", (t) => `translate(${X(t.fx)},${Y(t.fy)}) scale(0.2)`).transition().delay((t) => t.fx * dur(ctx, 30)).duration(dur(ctx, 800)).ease(d3.easeCubicInOut)
      .attr("transform", (t) => `translate(${X(t.c)},${Y(t.w)}) scale(1)`);
    ctx.sound.whoosh();
  });
};
export default render;
