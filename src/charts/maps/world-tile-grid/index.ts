import * as d3 from "d3";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Row = { id: string; code: string; name: string; v: number; lon: number; lat: number };
const BINS = [0, 20, 25, 30, 35, 40, 99], NAMES = ["under 20", "20–25", "25–30", "30–35", "35–40", "40+"];
const shade = (ctx: Ctx, b: number) => `color-mix(in oklab, ${ctx.ink(4)} ${Math.round(12 + b * 17.5)}%, var(--surface))`;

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
  const bin = (v: number) => d3.bisectRight(BINS, v) - 1, X = (c: number) => (W - COLS * S) / 2 + c * S, Y = (w: number) => top + w * S;
  const tile = g.append("g").selectAll("g").data(cells).join("g").attr("transform", (t) => `translate(${X(t.c)},${Y(t.w)})`);
  tile.append("rect").attr("width", S - 1.6).attr("height", S - 1.6).attr("rx", 3).style("fill", (t) => shade(ctx, bin(t.r.v)));
  tile.append("text").attr("x", (S - 1.6) / 2).attr("y", S / 2 + 2).attr("text-anchor", "middle").style("font-size", "6.4px").style("font-weight", 600).style("pointer-events", "none")
    .style("fill", (t) => (bin(t.r.v) >= 4 ? "var(--surface)" : "var(--fg-2)")).text((t) => t.r.code);
  const info = (t: { r: Row }) => ({ label: t.r.name, value: `median age ${t.r.v}`, note: `half the people are younger than ${t.r.v}, 2023` });
  bind(ctx, tile, info, (t) => bin(t.r.v));
  // key, which also filters
  const ky = top + ROWS * S + 22, kw = 62, kx = W - 6 * kw - 6;
  g.append("text").attr("x", kx - 8).attr("y", ky + 4).attr("text-anchor", "end").style("font-size", "10.5px").text("median age, years");
  const key = g.append("g").selectAll("g").data(NAMES).join("g").attr("transform", (_n, i) => `translate(${kx + i * kw},${ky - 6})`).style("cursor", "pointer");
  key.append("rect").attr("width", kw - 4).attr("height", 12).attr("rx", 3).style("fill", (_n, i) => shade(ctx, i));
  key.append("text").attr("x", (kw - 4) / 2).attr("y", 24).attr("text-anchor", "middle").style("font-size", "10px").text((n) => n);
  const light = (b: number | null) => tile.style("opacity", (t) => (b == null || bin(t.r.v) === b ? 1 : 0.15));
  key.on("pointerenter", (_e, n) => { const b = NAMES.indexOf(n); light(b); ctx.sound.pop(b); ctx.detail({ label: `median age ${n}`, value: `${d.filter((r) => bin(r.v) === b).length} countries` }); }).on("pointerleave", () => light(null));
  ctx.play(6, (i) => { light(i); const m = d.filter((r) => bin(r.v) === i).sort((a, b) => a.v - b.v); ctx.detail({ label: `median age ${NAMES[i]}`, value: `${m.length} countries`, note: m.slice(0, 3).map((r) => r.name).join(", ") }); }, NAMES);
  ctx.onEnter(() => {
    // each square flies from where its country really is to its seat on the grid
    tile.attr("transform", (t) => `translate(${X(t.fx)},${Y(t.fy)}) scale(0.2)`).transition().delay((t) => t.fx * dur(ctx, 30)).duration(dur(ctx, 800)).ease(d3.easeCubicInOut)
      .attr("transform", (t) => `translate(${X(t.c)},${Y(t.w)}) scale(1)`);
    ctx.sound.whoosh();
  });
};
export default render;
