import * as d3 from "d3";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, clip, dur, num, hint, fillH } from "../../../lib/kit";

type Country = { name: string; mix: Record<string, number> };
type Data = { year: number; continents: { name: string; children: Country[] }[] };
type N = d3.HierarchyRectangularNode<any> & { t?: { x0: number; x1: number; y0: number; y1: number } };
const onInk = (ctx: Ctx, i: number) => { const t = ctx.tokens, fgDark = d3.lab(t.fg).l < d3.lab(t.paper).l; const dark = fgDark ? "var(--fg)" : "var(--paper)", light = fgDark ? "var(--paper)" : "var(--fg)"; return d3.lab(t[`ink${i}`] || t.fg).l > 60 ? dark : light; };

const render: ChartRender = (ctx) => {
  const { year, continents } = ctx.data as Data;
  // the parts of each mix, in the order the data gives them (ink order; past six they share the rest colour)
  const SRC = [...new Set(continents.flatMap((c) => c.children.flatMap((k) => Object.keys(k.mix))))], f = num(ctx, "mix");
  // phones and narrow cards (docs/mobile.md): three levels at a time, starting at the continents (the World box is one bar), so
  // the countries and their coloured sources show at once (Neha, 11 Dec: a narrow card showed two grey columns and China's
  // highlight off the side). Earlier: two levels at a time on a 340-wide drawing (tap a box to drill in, tap again to go back up), taller when there is height
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, top = 26, PH = narrow ? fillH(ctx, W, 520, 700) - top : 420, H = top + PH, g = ctx.svg(W, H), cols = narrow ? 3 : 4;
  const heads = String(hint<string>(ctx, "heads") ?? "All; Group; Item; Part").split(";").map((x) => x.trim());
  const tree = { name: heads[0], children: continents.map((c) => ({ name: c.name, children: c.children.map((k) => ({ name: k.name, children: SRC.map((s) => ({ name: s, v: k.mix[s] ?? 0 })) })) })) };
  const root = d3.partition<any>().size([PH, 4])(  /* no padding: it would also eat the 1-unit column width; gaps come from the -2/-1 below */ d3.hierarchy<any>(tree).sum((d: any) => d.v || 0).sort((a, b) => (b.depth === 3 ? 0 : (b.value || 0) - (a.value || 0)))) as N;
  const total = root.value!;
  const colW = W / cols;
  // columns header
  const head = g.append("g").selectAll("text").data(heads).join("text").attr("class", "v").attr("y", 14).style("font-size", "10px").style("fill", "var(--muted)").style("letter-spacing", "0.08em").text((h) => h.toUpperCase());
  const si = (n: N) => SRC.indexOf(n.data.name);
  const fill = (n: N) => (n.depth === 3 && si(n) < 6 ? ctx.ink(si(n)) : ctx.rest);
  const all = root.descendants() as N[];
  let focus: N = root;
  const skip = (p: N) => (narrow && p === root ? 1 : 0);
  const target = (p: N) => all.forEach((d) => { d.t = { x0: ((d.x0 - p.x0) / (p.x1 - p.x0)) * PH, x1: ((d.x1 - p.x0) / (p.x1 - p.x0)) * PH, y0: (d.y0 - p.depth - skip(p)) * colW, y1: (d.y1 - p.depth - skip(p)) * colW }; });
  target(root);
  const uid = Math.random().toString(36).slice(2, 7);
  g.append("clipPath").attr("id", `ic-${uid}`).append("rect").attr("width", W).attr("height", PH);
  const cell = g.append("g").attr("transform", `translate(0,${top})`).append("g").attr("clip-path", `url(#ic-${uid})`).selectAll("g").data(all).join("g").attr("transform", (d) => `translate(${d.t!.y0},${d.t!.x0})`);
  const rect = cell.append("rect").attr("width", (d) => Math.max(0, d.t!.y1 - d.t!.y0 - 2)).attr("height", (d) => Math.max(0, d.t!.x1 - d.t!.x0 - 1)).attr("rx", 3).style("fill", fill)
    .style("fill-opacity", (d) => (d.depth === 3 ? 0.95 : d.depth === 0 ? 0.35 : d.depth === 1 ? 0.75 : 0.5));
  const txtCol = (d: N) => (d.depth === 3 && si(d) < 6 ? onInk(ctx, si(d)) : "var(--fg)");
  const name = cell.append("text").attr("class", "lab").attr("x", 6).attr("y", 14).style("font-weight", (d) => (d.depth < 3 ? 600 : 500)).style("pointer-events", "none").style("fill", txtCol)
    .text((d) => clip(d.data.name, 20));
  const val = cell.append("text").attr("class", "v").attr("x", 6).attr("y", 27).style("font-size", "10px").style("pointer-events", "none").style("fill", txtCol)
    .text((d) => clip(f(d.value!), 22));
  const inView = (d: N) => d.t!.y0 >= -1 && d.t!.y0 < W - 1 && (!narrow || d.t!.x1 - d.t!.x0 > 22); // phones: names only in boxes tall enough
  const show = () => { name.style("opacity", (d) => (d.t!.x1 - d.t!.x0 > 15 && inView(d) ? 1 : 0)); val.style("opacity", (d) => (d.t!.x1 - d.t!.x0 > 30 && inView(d) ? 1 : 0)); };
  show();

  const zoom = (p: N) => {
    focus = p === focus && p.parent ? (p.parent as N) : p; target(focus);
    const t = g.transition().duration(dur(ctx, 750)).ease(d3.easeCubicInOut);
    cell.transition(t as any).attr("transform", (d) => `translate(${d.t!.y0},${d.t!.x0})`);
    rect.transition(t as any).attr("height", (d) => Math.max(0, d.t!.x1 - d.t!.x0 - 1));
    name.transition(t as any).style("opacity", (d) => (d.t!.x1 - d.t!.x0 > 15 && inView(d) ? 1 : 0));
    val.transition(t as any).style("opacity", (d) => (d.t!.x1 - d.t!.x0 > 30 && inView(d) ? 1 : 0));
    head.text((h, i) => (heads[i + focus.depth + skip(focus)] || "").toUpperCase()).attr("x", (_h, i) => i * colW + 6).style("opacity", (_h, i) => (i + focus.depth + skip(focus) < 4 && i < cols ? 1 : 0));
    ctx.sound.whoosh();
  };
  head.text((h, i) => (heads[i + skip(root)] || "").toUpperCase()).attr("x", (_h, i) => i * colW + 6).style("opacity", (_h, i) => (i + skip(root) < 4 && i < cols ? 1 : 0));
  const info = (d: N) => { const parent = d.parent as N | null; return { label: d.depth === 3 ? `${d.parent!.data.name}: ${d.data.name}` : d.data.name, value: f(d.value!), note: `${((d.value! / total) * 100).toFixed(1)}% of the total${parent && parent.depth > 0 ? ` · ${((d.value! / parent.value!) * 100).toFixed(0)}% of ${parent.data.name}'s` : ""}, ${year}` }; };
  bind(ctx, cell, info, (d) => (d.depth === 3 ? Math.min(5, si(d)) : d.depth));
  cell.on("click.zoom", (_e, d) => zoom(d.depth === 3 ? (d.parent as N) : d));
  const steps = (root.children || []) as N[];

  ctx.onEnter(() => {
    // columns slide in from the left, one level at a time
    rect.attr("width", 0).transition().duration(dur(ctx, 500)).delay((d) => d.depth * 260).ease(d3.easeCubicOut).attr("width", (d) => Math.max(0, d.t!.y1 - d.t!.y0 - 2)).on("start", (d, i) => { if (i === 0 || d.depth === 0) ctx.sound.tick(); });
    name.style("opacity", 0).transition().delay((d) => dur(ctx, d.depth * 260 + 400)).duration(dur(ctx, 250)).style("opacity", (d) => (d.t!.x1 - d.t!.x0 > 15 && inView(d) ? 1 : 0));
    val.style("opacity", 0).transition().delay((d) => dur(ctx, d.depth * 260 + 400)).duration(dur(ctx, 250)).style("opacity", (d) => (d.t!.x1 - d.t!.x0 > 30 && inView(d) ? 1 : 0));
  });
};
export default render;
