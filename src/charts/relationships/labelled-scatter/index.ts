import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, domainFor, hint, fillH , edge } from "../../../lib/kit";

type Row = { country: string; men: number; women: number; year?: number };
type Lab = { r: Row; px: number; py: number; x: number; y: number; w: number; h: number };

// Place every label: start just above-right of its dot, then relax: labels push each other apart,
// get pushed off other dots, and are pulled back towards their own dot. Deterministic, ~300 rounds.
function relax(labs: Lab[], dots: { x: number; y: number }[], fixed: { x: number; y: number; w: number; h: number }[], box: { x0: number; y0: number; x1: number; y1: number }) {
  const pad = 2;
  for (let it = 0; it < 600; it++) {
    const pull = it < 300 ? 0.05 : 0; // settle near the dot first, then only separate
    for (let i = 0; i < labs.length; i++) {
      const a = labs[i];
      for (let j = i + 1; j < labs.length; j++) {
        const b = labs[j], ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) + pad, oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) + pad;
        if (ox > 0 && oy > 0) { if (ox < oy) { const s = (a.x < b.x ? -1 : 1) * ox / 2; a.x += s; b.x -= s; } else { const s = (a.y < b.y ? -1 : 1) * oy / 2; a.y += s; b.y -= s; } }
      }
      for (const f of fixed) {
        const ox = Math.min(a.x + a.w, f.x + f.w) - Math.max(a.x, f.x) + pad, oy = Math.min(a.y + a.h, f.y + f.h) - Math.max(a.y, f.y) + pad;
        if (ox > 0 && oy > 0) { if (ox < oy) a.x += a.x + a.w / 2 < f.x + f.w / 2 ? -ox : ox; else a.y += a.y + a.h / 2 < f.y + f.h / 2 ? -oy : oy; }
      }
      for (const p of dots) {
        const ox = Math.min(a.x + a.w, p.x + 4) - Math.max(a.x, p.x - 4), oy = Math.min(a.y + a.h, p.y + 4) - Math.max(a.y, p.y - 4);
        if (ox > 0 && oy > 0) { if (ox < oy) a.x += a.x + a.w / 2 < p.x ? -ox : ox; else a.y += a.y + a.h / 2 < p.y ? -oy : oy; }
      }
      // spring back to a spot just right of the dot
      a.x += (a.px + 6 - a.x) * pull; a.y += (a.py - a.h / 2 - a.y) * pull;
      a.x = Math.max(box.x0, Math.min(box.x1 - a.w, a.x)); a.y = Math.max(box.y0, Math.min(box.y1 - a.h, a.y));
    }
  }
}

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[];
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide drawing that fills the height it is given
  // ts: how much the core's 11 px text floor (src/lib/textfit.ts) grows text on a phone narrower than the drawing; the boxes
  // kept clear for the guide notes and the names grow with it, and on phones the key sits above the plot, its rows spaced to match
  const W = narrow ? 340 : 600, ts = narrow ? Math.max(1, W / ctx.width) : 1, kr = 16 * ts;
  const H = narrow ? fillH(ctx, 340, 540) : 520, M = { t: narrow ? 26 + 3 * kr + 4 : 26, r: 12, b: 40, l: 40 }, g = ctx.svg(W, H);
  const fx = num(ctx, "women"), fy = num(ctx, "men");
  // words from meta.hints, as they read mid-sentence: the two sides (y first: men / women in the example), the gap's comparative
  // ("taller"), the year's word ("born") and the items ("countries"); neutral ones without them
  const hs = (ctx.meta.hints ?? {}) as Record<string, any>, sv = typeof hs.sides === "string" ? hs.sides.split(/\s*;\s*/) : Array.isArray(hs.sides) ? hs.sides : [];
  const [Y, X] = [String(sv[0] ?? "B"), String(sv[1] ?? "A")], more = String(hs.more ?? "more"), items = String(hs.items ?? "items");
  const x = d3.scaleLinear().domain(domainFor(ctx, d.map((r) => r.women), "women", { zero: false })).range([M.l, W - M.r]);
  const y = d3.scaleLinear().domain(domainFor(ctx, d.map((r) => r.men), "men", { zero: false })).range([H - M.b, M.t]);
  g.append("g").selectAll("line").data(y.ticks(6)).join("line").attr("x1", M.l).attr("x2", W - M.r).attr("y1", (v) => y(v)).attr("y2", (v) => y(v)).style("stroke", "var(--grid)");
  g.append("g").selectAll("text").data(y.ticks(6)).join("text").attr("class", "v").attr("x", M.l - 6).attr("y", (v) => y(v) + 3).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text((v) => fy.short(v));
  g.append("g").selectAll("text").data(x.ticks(6)).join("text").attr("class", "v").attr("x", (v) => x(v)).attr("y", H - M.b + 16).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text((v) => fx.short(v));
  // axis names from the fields' descriptions (arrows apart, so the words are the meta's own)
  g.append("text").attr("x", W - M.r).attr("y", H - 4).attr("text-anchor", "end").style("font-size", "11px").text("→");
  g.append("text").attr("x", W - M.r - 14).attr("y", H - 4).attr("text-anchor", "end").style("font-size", "11px").text(((fx.field as { description?: string } | undefined)?.description || X).split(narrow ? ", " : "|")[0]);
  g.append("text").attr("x", 6).attr("y", 12).style("font-size", "11px").text("↑");
  g.append("text").attr("x", 18).attr("y", 12).style("font-size", "11px").text(((fy.field as { description?: string } | undefined)?.description || Y).split(narrow ? ", " : "|")[0]);
  const gapOf = (r: Row) => r.men - r.women, ext = d3.extent(d, gapOf) as [number, number];
  // gap guides and colour bands: the meta's hints when they suit this data's unit and range, else from the data (thirds)
  const unitOk = (hint<string>(ctx, "gapUnit") ?? fy.unit) === fy.unit, inGap = (v?: number) => v != null && unitOk && v >= ext[0] && v <= ext[1];
  const gs = d.map(gapOf).sort(d3.ascending), lowH = hint(ctx, "gapLow"), highH = hint(ctx, "gapHigh");
  const [low, high] = inGap(lowH) && inGap(highH) && lowH! < highH! ? [lowH!, highH!] : [d3.quantile(gs, 1 / 3)!, d3.quantile(gs, 2 / 3)!];
  const guides = [hint(ctx, "guideA"), hint(ctx, "guideB")].filter(inGap) as number[];
  const guide = (gap: number) => { const a = Math.max(x.domain()[0], y.domain()[0] - gap), b = Math.min(x.domain()[1], y.domain()[1] - gap); return [a, b]; };
  const fixed: { x: number; y: number; w: number; h: number }[] = narrow ? [] : [{ x: M.l, y: M.t, w: 170, h: 46 }];
  const notes: { x: number; y: number; t: string }[] = [];
  guides.forEach((gap, gi) => { const [a, b] = guide(gap); if (!(b > a)) return; const t = `${Y} ${fy(gap)} ${more}`, nw = narrow ? t.length * 6.2 * ts : 100, nh = narrow ? 12 * ts : 12;
    fixed.push({ x: x(b) - 4 - nw, y: y(b + gap) + (gi ? -6 : 14) - nh + 2, w: nw, h: nh });
    g.append("line").attr("x1", x(a)).attr("y1", y(a + gap)).attr("x2", x(b)).attr("y2", y(b + gap)).style("stroke", "var(--muted)").attr("stroke-dasharray", "2 5");
    notes.push({ x: x(b) - 4, y: y(b + gap) + (gi ? -6 : 14), t }); });
  // desktop draws the guide notes here, under the dots, as before; phones draw them over the dots with a halo (below)
  const note = () => g.append("g").selectAll("text").data(notes).join("text").attr("x", (n) => n.x).attr("y", (n) => n.y).attr("text-anchor", "end").style("font-size", "10px").text((n) => n.t);
  if (!narrow) note();
  const col = (r: Row) => (gapOf(r) >= high ? 0 : gapOf(r) <= low ? 2 : 1);
  const rr = narrow ? 6 : 4.5, dots = g.append("g").selectAll("circle").data(d).join("circle").attr("cx", (r) => x(r.women)).attr("cy", (r) => y(r.men)).attr("r", rr).style("fill", (r) => ctx.ink(col(r))).style("stroke", edge).attr("stroke-width", 1);
  // labels
  // phones: name only the tallest, the shortest and the widest and narrowest gaps; tap any dot for the rest
  const tall = d.slice().sort((a, b) => b.men + b.women - (a.men + a.women)), byGap = d.slice().sort((a, b) => gapOf(b) - gapOf(a));
  const named = narrow ? new Set([tall[0], tall[tall.length - 1], byGap[0], byGap[byGap.length - 1]]) : null;
  const labs: Lab[] = d.filter((r) => !named || named.has(r)).map((r) => { const w = r.country.length * (narrow ? 7.2 * ts : 6) + 2; return { r, px: x(r.women), py: y(r.men), x: x(r.women) + 6, y: y(r.men) - 6, w, h: 12 * ts }; });
  relax(labs, d.map((r) => ({ x: x(r.women), y: y(r.men) })), fixed, { x0: M.l, y0: M.t, x1: W - M.r, y1: H - M.b });
  const far = (l: Lab) => { const cx = Math.max(l.x, Math.min(l.px, l.x + l.w)), cy = Math.max(l.y, Math.min(l.py, l.y + l.h)); return Math.hypot(cx - l.px, cy - l.py) > 7; };
  const leads = g.append("g").selectAll("line").data(labs.filter(far)).join("line").attr("x1", (l) => l.px).attr("y1", (l) => l.py)
    .attr("x2", (l) => Math.max(l.x, Math.min(l.px, l.x + l.w))).attr("y2", (l) => Math.max(l.y, Math.min(l.py, l.y + l.h))).style("stroke", "var(--muted)").attr("stroke-width", 0.7);
  if (narrow) note().style("paint-order", "stroke").style("stroke", "var(--surface, var(--paper))").style("stroke-width", "3px").style("stroke-linejoin", "round");
  const txt = g.append("g").selectAll("text").data(labs).join("text").attr("class", "lab").attr("x", (l) => l.x + 1).attr("y", (l) => l.y + l.h - 2).style("font-size", narrow ? "12px" : "10.5px").style("font-weight", narrow ? 600 : 400).text((l) => l.r.country);
  const info = (r: Row) => ({ label: r.country, value: `${Y} ${fy(r.men)} · ${X} ${fx(r.women)}`, note: `${Y} ${fy(gapOf(r))} ${gapOf(r) >= 0 ? "more" : "less"}${r.year != null ? ` (${hs.year ? `${hs.year} ` : ""}${r.year})` : ""}` });
  bind(ctx, dots, info, col);
  bind(ctx, txt, (l) => info(l.r), (l) => col(l.r));
  // key for the three colours
  const key = g.append("g").attr("transform", narrow ? `translate(8,${26 + 12 * ts})` : `translate(${M.l + 8},${M.t + 10})`);
  [`${Y} ${fy(high)} or more above ${X}`, `${fy.short(low)} to ${fy(high)}`, `${fy(low)} or less`].forEach((t, i) => { key.append("circle").attr("cx", 4).attr("cy", i * kr - 4).attr("r", 4).style("fill", ctx.ink([0, 1, 2][i]));
    key.append("text").attr("x", 13).attr("y", i * kr).style("font-size", "10.5px").text(t); });
  const order = d.slice().sort((a, b) => b.men + b.women - (a.men + a.women));
  ctx.detail({ label: `Gap between ${Y} and ${X}`, value: `${fy.short(ext[0])} to ${fy(ext[1])}`, note: `across these ${d.length} ${items}` });
  ctx.onEnter(() => {
    dots.attr("r", 0).transition().duration(dur(ctx, 500)).delay((_r, i) => i * 25).ease(d3.easeBackOut.overshoot(2)).attr("r", rr);
    txt.style("opacity", 0).transition().delay((_l, i) => dur(ctx, 400) + i * 25).duration(dur(ctx, 300)).style("opacity", 1);
    leads.style("opacity", 0).transition().delay(dur(ctx, 1200)).duration(dur(ctx, 300)).style("opacity", 1);
    d3.timeout(() => ctx.sound.chime(), dur(ctx, 1200));
  });
};
export default render;
