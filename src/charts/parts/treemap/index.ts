import * as d3 from "d3";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, clip, dur, num, hint, fillH } from "../../../lib/kit";

type Row = { country: string; continent: string; tonnes: number; count?: number };
type Data = { year: number; world: number; countries: Row[] };

const onInk = (ctx: Ctx, i: number) => { const t = ctx.tokens, fgDark = d3.lab(t.fg).l < d3.lab(t.paper).l; const dark = fgDark ? "var(--fg)" : "var(--paper)", light = fgDark ? "var(--paper)" : "var(--fg)"; return d3.lab(t[`ink${i}`] || t.fg).l > 60 ? dark : light; };

const render: ChartRender = (ctx) => {
  const { year, world: w0, countries } = ctx.data as Data, f = num(ctx, "tonnes");
  const world = Math.max(w0 || 0, d3.sum(countries, (r) => r.tonnes)) || 1;
  // groups in the hinted order, then any others by size; at most six get an ink
  const byTot = d3.rollups(countries, (v) => d3.sum(v, (r) => r.tonnes), (r) => r.continent).sort((a, b) => b[1] - a[1]).map(([c]) => c);
  const hinted = (hint<string[]>(ctx, "groups") || []).filter((c) => byTot.includes(c));
  const CONT = [...hinted, ...byTot.filter((c) => !hinted.includes(c))].slice(0, 6);
  // phones (docs/mobile.md): a 340-wide, taller treemap that fills the height it is given; the key in rows of three, or of
  // two when the screen is so narrow that the core's 11 px text floor (src/lib/textfit.ts) makes the names too long for three
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, ts = narrow ? Math.max(1, W / ctx.width) : 1; // how much the text floor grows text on phones
  const kc = !narrow ? CONT.length : 15 + d3.max(CONT, (c) => c.length)! * 6.4 * ts <= W / 3 ? 3 : 2, krows = Math.ceil(CONT.length / kc);
  const H = narrow ? fillH(ctx, W, 540, 700) : 420, top = narrow ? 12 + krows * 20 * Math.max(1, ts * 0.9) : 34, g = ctx.svg(W, H);
  const root = d3.hierarchy<any>({ children: countries }).sum((r: any) => r.tonnes || 0).sort((a, b) => (b.value || 0) - (a.value || 0));
  d3.treemap<any>().size([W, H - top]).paddingInner(2).round(true).tile(d3.treemapSquarify.ratio(1.2))(root);
  const leaves = root.leaves() as d3.HierarchyRectangularNode<Row>[];
  const ci = (r: Row) => CONT.indexOf(r.continent), fillOf = (r: Row) => (ci(r) >= 0 ? ctx.ink(ci(r)) : ctx.rest);

  // key: continents in ink order, also a filter
  const key = g.append("g").selectAll("g").data(CONT).join("g").attr("transform", (_c, i) => (narrow ? `translate(${(i % kc) * (W / kc)},${12 + Math.floor(i / kc) * 20 * Math.max(1, ts * 0.9)})` : `translate(${i * 100},12)`)).style("cursor", "pointer");
  key.append("rect").attr("width", 10).attr("height", 10).attr("rx", 3).attr("y", -9).style("fill", (_c, i) => ctx.ink(i));
  key.append("text").attr("class", "lab").attr("x", 15).text((c) => c);

  const tile = g.append("g").attr("transform", `translate(0,${top})`).selectAll("g").data(leaves).join("g").attr("transform", (n) => `translate(${n.x0},${n.y0})`);
  const rect = tile.append("rect").attr("width", (n) => n.x1 - n.x0).attr("height", (n) => n.y1 - n.y0).attr("rx", 3).style("fill", (n) => fillOf(n.data))
    .style("fill-opacity", (n) => (n.data.country.startsWith("Rest of") ? 0.55 : 1));
  // labels only where they fit; the biggest get a share in large type
  tile.each(function (n) {
    const w = n.x1 - n.x0, h = n.y1 - n.y0, t = d3.select(this), col = ci(n.data) >= 0 ? onInk(ctx, ci(n.data)) : "var(--fg)", share = n.data.tonnes / world;
    if (w < 34 || h < 18 * ts) return;
    const big = w > 120 && h > 70, fs = big ? 14 : 11, efs = Math.max(fs, 11 * ts); // efs: the size it shows at on a phone
    const room = narrow ? Math.floor((w - 6) / (efs * 0.56)) : Math.floor((w - 10) / (fs * 0.58)); // characters that fit
    if (narrow && (n.data.country.length > room || h < efs + 8)) return; // phones: whole names only; tap the rest
    t.append("text").attr("class", "lab").attr("x", 6).attr("y", efs + 4).style("font-size", `${fs}px`).style("font-weight", 600).style("fill", col).style("pointer-events", "none").text(clip(n.data.country, room));
    if (h > 36 * ts && w > 40 * ts) t.append("text").attr("class", big ? "big" : "v").attr("x", 6).attr("y", big ? efs + 34 : efs + 7 + 11 * ts).style("font-size", big ? "26px" : "10px").style("fill", col).style("pointer-events", "none").text(`${(share * 100).toFixed(share >= 0.1 ? 0 : 1)}%`);
  });
  const info = (n: d3.HierarchyRectangularNode<Row>) => ({ label: n.data.country, value: f(n.data.tonnes), note: `${(n.data.tonnes / world * 100).toFixed(1)}% of the world, ${year}${n.data.count ? ` · ${n.data.count} countries` : ""}` });
  bind(ctx, tile, info, (n) => Math.max(0, ci(n.data)));

  const focus = (c: number | null) => tile.style("opacity", (n) => (c == null || ci(n.data) === c ? 1 : 0.22));
  key.on("pointerenter", (_e, c) => focus(CONT.indexOf(c))).on("pointerleave", () => focus(null)).on("click", (_e, c) => { focus(CONT.indexOf(c)); ctx.sound.chime(); });
  const tot = (c: string) => d3.sum(countries.filter((r) => r.continent === c), (r) => r.tonnes);

  ctx.onEnter(() => {
    // biggest tiles first: each grows from its own corner
    rect.attr("width", 0).attr("height", 0).transition().duration(dur(ctx, 600)).delay((_n, i) => Math.sqrt(i) * 110).ease(d3.easeCubicOut)
      .attr("width", (n) => n.x1 - n.x0).attr("height", (n) => n.y1 - n.y0).on("start", (_n, i) => { if (i < 4) ctx.sound.tick(); });
    tile.selectAll("text").style("opacity", 0).transition().duration(dur(ctx, 300)).delay(700).style("opacity", 1);
  });
};
export default render;
