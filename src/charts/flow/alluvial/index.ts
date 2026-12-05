import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint } from "../../../lib/kit";

type Row = { country: string; twh2024: number; y2000: string; y2012: string; y2024: string };
type Data = { years: number[]; sources: string[]; countries: Row[] };
// the generic shape: any number of steps, each item's category at every step
type Generic = { steps: (string | number)[]; categories?: string[]; items: { name: string; value?: number; path: string[] }[] };
type Item = { name: string; value: number; path: string[] };

const render: ChartRender = (ctx) => {
  // both shapes become steps, categories and items with a path; the example's keys are its three steps
  const raw = ctx.data as Data & Generic, gen = Array.isArray(raw.items), keys = ["y2000", "y2012", "y2024"] as const;
  const steps = (gen ? raw.steps : raw.years).map(String);
  const items: Item[] = gen ? raw.items.map((r) => ({ name: String(r.name), value: +(r.value ?? 0), path: steps.map((_s, i) => String(r.path?.[i] ?? "")) }))
    : raw.countries.map((r) => ({ name: r.country, value: r.twh2024, path: keys.map((k) => r[k]) }));
  // categories: the data's own list, else in order of first use, step by step
  const S = (gen ? raw.categories : raw.sources) ?? [...new Set(d3.range(steps.length).flatMap((c) => items.map((r) => r.path[c])))].filter(Boolean);
  const f = num(ctx, gen ? "items[].value" : "twh2024"), noun = hint<string>(ctx, "noun") ?? "items", lead = hint<string>(ctx, "lead") ?? "the largest", nS = steps.length, y0 = steps[0], y2 = steps[nS - 1];
  const n = items.length, u = 4, gap = 15, top = 40, W = 600, NW = 10;
  const cols = steps.map((_s, c) => 150 + (nS > 1 ? (c * 290) / (nS - 1) : 0));
  const H = top + n * u + (S.length - 1) * gap + 16, g = ctx.svg(W, H);
  const si = (s: string) => S.indexOf(s), paint = (i: number) => (i >= 0 && i < 6 ? ctx.ink(i) : ctx.rest);
  // y of each item in each column: grouped by category, then sorted by where it came from and goes, to untangle the strands
  const pos = steps.map((_s, c) => {
    const order = items.slice().sort((a, b) => si(a.path[c]) - si(b.path[c]) || (c > 0 ? si(a.path[c - 1]) - si(b.path[c - 1]) : 0) || (c < nS - 1 ? si(a.path[c + 1]) - si(b.path[c + 1]) : 0) || (c > 1 ? si(a.path[0]) - si(b.path[0]) : 0) || b.value - a.value);
    const m = new Map<Item, number>(), blocks: { s: string; y: number; h: number; count: number }[] = [];
    let y = top; S.forEach((s) => { const rs = order.filter((r) => r.path[c] === s); if (!rs.length) return; blocks.push({ s, y, h: rs.length * u, count: rs.length }); rs.forEach((r) => { m.set(r, y + u / 2); y += u; }); y += gap; });
    return { m, blocks };
  });
  let by = 0;
  const colour = (r: Item) => paint(si(r.path[by]));
  const strandPath = (r: Item) => { let p = `M${cols[0] + NW},${pos[0].m.get(r)}`; for (let c = 1; c < nS; c++) { const x0 = cols[c - 1] + NW, x1 = cols[c], xm = (x0 + x1) / 2, y0 = pos[c - 1].m.get(r)!, y1 = pos[c].m.get(r)!; p += `C${xm},${y0} ${xm},${y1} ${x1},${y1}H${x1 + NW}`; } return p; };

  g.selectAll("text.yr").data(steps).join("text").attr("class", "v yr").attr("x", (_d, i) => cols[i] + NW / 2).attr("y", 18).attr("text-anchor", "middle").style("font-size", "13px").style("font-weight", 700).text((d) => d);
  // many steps: a label wider than its step breaks before its last word ("Q1 2025" over two lines)
  const yr = g.selectAll<SVGTextElement, string>("text.yr"), wide = d3.max(yr.nodes(), (t) => Math.max(t.getComputedTextLength?.() ?? 0, (t.textContent ?? "").length * 13 * 0.75)) ?? 0; // measured, or a mono estimate before layout
  if (nS > 1 && wide > (cols[1] - cols[0]) - 6) yr.filter((d) => /\s/.test(d)).each(function (d) { const i = d.lastIndexOf(" "), t = d3.select(this).text(null);
    t.append("tspan").attr("x", t.attr("x")).attr("dy", "-0.55em").text(d.slice(0, i)); t.append("tspan").attr("x", t.attr("x")).attr("dy", "1.1em").text(d.slice(i + 1)); });
  const strand = g.append("g").selectAll("path").data(items.filter((r) => r.path.every((p) => si(p) >= 0))).join("path").attr("d", strandPath)
    .style("fill", "none").style("stroke", colour).attr("stroke-width", u - 0.6).style("stroke-opacity", 0.55);
  // the blocks: one bar per category per step; the first and last steps name them, the steps between only count
  const blockG = g.append("g");
  pos.forEach((p, c) => { const b = blockG.selectAll(null).data(p.blocks).join("g");
    b.append("rect").attr("x", cols[c]).attr("y", (d) => d.y).attr("width", NW).attr("height", (d) => d.h).attr("rx", 2).style("fill", (d) => paint(si(d.s)));
    const t = b.append("text").attr("class", "lab").attr("x", c === 0 ? cols[c] - 8 : cols[c] + NW + 8).attr("y", (d) => d.y + d.h / 2 + 4).attr("text-anchor", c === 0 ? "end" : "start")
      .style("paint-order", "stroke").style("stroke", "var(--surface)").attr("stroke-width", 4).attr("stroke-linejoin", "round");
    if (c === 0 || c === nS - 1) t.append("tspan").style("font-weight", 600).text((d) => d.s).append("tspan").attr("dx", 5).attr("class", "v").style("font-size", "11px").text((d) => d.count);
    else t.attr("class", "v").style("font-size", "11px").text((d) => d.count);
    bind(ctx, b, (d) => ({ label: `${d.s}, ${steps[c]}`, value: `${d.count} ${noun}`, note: lead }), (d) => Math.min(5, si(d.s))); });

  const route = (r: Item) => r.path.join(" → ");
  bind(ctx, strand, (r) => ({ label: r.name, value: route(r), note: r.value ? `${f(r.value)} in ${y2}` : "" }), (r) => Math.min(5, si(r.path[nS - 1])));
  strand.on("pointerenter.f", function () { strand.style("stroke-opacity", 0.12); d3.select(this).style("stroke-opacity", 1).raise(); }).on("pointerleave.f", () => strand.style("stroke-opacity", 0.55));

  if (nS > 1) ctx.button(`Colour by ${y0}`, (b) => { by = by === 0 ? nS - 1 : 0; b.textContent = by === 0 ? `Colour by ${y0}` : `Colour by ${y2}`; b.setAttribute("aria-pressed", String(by > 0));
    strand.transition().duration(dur(ctx, 500)).style("stroke", colour); }, false);

  // strands flow from the first step to the last once
  ctx.onEnter(() => { ctx.sound.whoosh(); strand.each(function (_r, i) { const p = this as SVGPathElement, len = p.getTotalLength();
    d3.select(p).attr("stroke-dasharray", `${len} ${len}`).attr("stroke-dashoffset", len).transition().delay(i * 8).duration(dur(ctx, 1500)).ease(d3.easeCubicInOut).attr("stroke-dashoffset", 0).on("end", () => d3.select(p).attr("stroke-dasharray", null)); }); });
};
export default render;
