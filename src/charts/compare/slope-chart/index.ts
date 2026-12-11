import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, domainFor, hint, fillH, clip } from "../../../lib/kit";

type Row = { country: string; y2010: number; latest: number; latestYear?: number };

/** Push label positions apart so none sit closer than `gap`, keeping them near their points. */
function dodge(ys: number[], gap: number, lo: number, hi: number) {
  const idx = ys.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y), out = ys.slice();
  for (let pass = 0; pass < 60; pass++) {
    let moved = false;
    for (let k = 1; k < idx.length; k++) { const a = idx[k - 1], b = idx[k], over = gap - (b.y - a.y); if (over > 0) { a.y -= over / 2; b.y += over / 2; moved = true; } }
    idx.forEach((p) => (p.y = Math.max(lo, Math.min(hi, p.y))));
    if (!moved) break;
  }
  idx.forEach((p) => (out[p.i] = p.y));
  return out;
}

const render: ChartRender = (ctx) => {
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide drawing
  const d = ctx.data as Row[];
  // the two columns' labels: hints.from / hints.to (the right one else the data's latestYear), else the year in the field's
  // description, else "start" / "end"
  const side = (h: string, k: string, alt: string) => String(hint<string>(ctx, h) ?? "") || ctx.meta.fields.find((x) => x.name === k)?.description.match(/\b(1[5-9]|20)\d\d\b/)?.[0] || alt;
  const yr = d3.max(d, (r) => r.latestYear), y0 = side("from", "y2010", "start"), y1 = String(hint<string>(ctx, "to") ?? "") || (yr != null ? String(yr) : side("to", "latest", "end"));
  // phones: the start column carries values only and names sit on the right, so the slopes keep most of the width
  const W = narrow ? 340 : 600, H = narrow ? fillH(ctx, W, 480, 760) : 440, top = 44, bot = H - 20, xa = narrow ? 50 : 190, xb = narrow ? 200 : 410, g = ctx.svg(W, H), gap = narrow ? 16 : 13;
  const f = num(ctx, "latest"), pct = f.format === "percent";
  const y = d3.scaleLinear().domain(domainFor(ctx, d.flatMap((r) => [r.y2010, r.latest]), "latest", { whole: true })).range([bot, top]);
  const focus = hint<string>(ctx, "focus");
  const hl = (r: Row) => r.country === focus;
  // an optional reference row (the world in the example), dashed, named by hints.reference
  const refName = hint<string>(ctx, "reference"), world = (r: Row) => refName != null && r.country === refName;
  const colour = (r: Row) => (hl(r) ? ctx.ink(0) : world(r) ? ctx.ink(1) : ctx.rest);
  // the two columns
  [[xa, y0], [xb, y1]].forEach(([x, t]) => {
    g.append("line").attr("x1", x).attr("x2", x).attr("y1", top - 6).attr("y2", bot).style("stroke", "var(--grid)").attr("stroke-width", 1.5);
    g.append("text").attr("class", "v").attr("x", x).attr("y", top - 18).attr("text-anchor", "middle").style("font-size", "13px").style("font-weight", 700).text(t);
  });
  if (!narrow) y.ticks(2).forEach((t) => g.append("text").attr("class", "v").attr("x", (xa + xb) / 2).attr("y", y(t) + 3).attr("text-anchor", "middle").style("font-size", "9px").style("fill", "var(--muted)").text(f.short(t)));
  const ly = dodge(d.map((r) => y(r.y2010)), gap, top, bot), ry = dodge(d.map((r) => y(r.latest)), gap, top, bot);
  // draw grey lines first, the highlighted ones on top
  const order = d.slice().sort((a, b) => (hl(a) || world(a) ? 1 : 0) - (hl(b) || world(b) ? 1 : 0));
  const item = g.selectAll("g.s").data(order).join("g").attr("class", "s");
  const line = item.append("line").attr("x1", xa).attr("x2", xb).attr("y1", (r) => y(r.y2010)).attr("y2", (r) => y(r.latest))
    .style("stroke", colour).attr("stroke-width", (r) => (hl(r) || world(r) ? 3 : 1.8)).attr("stroke-dasharray", (r) => (world(r) ? "6 4" : "none"));
  item.append("circle").attr("cx", xa).attr("cy", (r) => y(r.y2010)).attr("r", 4).style("fill", colour);
  const end = item.append("circle").attr("cx", xb).attr("cy", (r) => y(r.latest)).attr("r", 4.5).style("fill", colour);
  const strong = (r: Row) => (hl(r) || world(r) ? "var(--fg)" : null);
  item.append("text").attr("class", "lab").attr("x", xa - 10).attr("y", (r) => ly[d.indexOf(r)] + 4).attr("text-anchor", "end").style("font-size", "11px").style("fill", strong).style("font-weight", (r) => (hl(r) || world(r) ? 700 : 400))
    .text((r) => { const v = f.short(pct ? Math.round(r.y2010) : r.y2010); return narrow ? v : `${clip(r.country, Math.max(4, Math.floor((xa - 14) / 6) - v.length - 1))} ${v}`; }).call((t) => t.filter(function () { return (this as SVGTextElement).textContent!.endsWith("…"); }).append("title").text((r) => r.country));
  const rl = item.append("text").attr("class", "lab").attr("x", xb + 10).attr("y", (r) => ry[d.indexOf(r)] + 4).style("font-size", "11px").style("fill", strong).style("font-weight", (r) => (hl(r) || world(r) ? 700 : 400))
    .text((r) => { const v = f.short(pct ? Math.round(r.latest) : r.latest); return `${v} ${clip(r.country, Math.max(4, Math.floor((W - xb - 14) / 6) - v.length - 1))}`; }).call((t) => t.filter(function () { return (this as SVGTextElement).textContent!.endsWith("…"); }).append("title").text((r) => r.country));
  // fat invisible hit lines
  item.append("line").attr("x1", xa).attr("x2", xb).attr("y1", (r) => y(r.y2010)).attr("y2", (r) => y(r.latest)).style("stroke", "transparent").attr("stroke-width", 12);
  const info = (r: Row) => { const dv = r.latest - r.y2010, sg = dv >= 0 ? "+" : "−";
    return { label: r.country, value: `${f.short(r.y2010)} → ${f(r.latest)}`, note: `${sg}${pct ? Math.abs(dv).toFixed(1) + " points" : f(Math.abs(dv))} ${/^\d{4}$/.test(y0) ? "since" : "from"} ${y0}` }; };
  bind(ctx, item, info, (r) => d.indexOf(r));
  item.on("pointerenter.f", function () { item.style("opacity", 0.18); d3.select(this).style("opacity", 1).raise(); }).on("pointerleave.f", () => item.style("opacity", 1));
  const steps = d.slice().sort((a, b) => b.latest - b.y2010 - (a.latest - a.y2010));
  ctx.onEnter(() => {
    // every line starts flat at its start value and tilts up to today
    line.attr("y2", (r) => y(r.y2010)).transition().duration(dur(ctx, 1200)).delay((r) => (hl(r) ? 500 : 0)).ease(d3.easeCubicInOut).attr("y2", (r) => y(r.latest));
    end.attr("cy", (r) => y(r.y2010)).transition().duration(dur(ctx, 1200)).delay((r) => (hl(r) ? 500 : 0)).ease(d3.easeCubicInOut).attr("cy", (r) => y(r.latest));
    rl.style("opacity", 0).transition().duration(400).delay(dur(ctx, 1300)).style("opacity", 1);
    ctx.sound.whoosh();
  });
};
export default render;
