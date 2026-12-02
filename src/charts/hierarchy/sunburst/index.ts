import * as d3 from "d3";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, clip, dur, num, hint } from "../../../lib/kit";

type Row = { continent: string; country: string; km2: number };
type Data = { year: number; countries: Row[] };
type P = d3.HierarchyRectangularNode<any> & { cur?: Box; tgt?: Box };
type Box = { x0: number; x1: number; y0: number; y1: number };
const onInk = (ctx: Ctx, i: number) => { const t = ctx.tokens, fgDark = d3.lab(t.fg).l < d3.lab(t.paper).l; const dark = fgDark ? "var(--fg)" : "var(--paper)", light = fgDark ? "var(--paper)" : "var(--fg)"; return d3.lab(t[`ink${i}`] || t.fg).l > 60 ? dark : light; };

const render: ChartRender = (ctx) => {
  const { year, countries } = ctx.data as Data;
  // the inner ring's groups in the order the data gives them, in ink order
  const CONT = [...new Set(countries.map((r) => r.continent))], f = num(ctx, "km2"), rootName = hint<string>(ctx, "rootName") ?? "All";
  // phones (docs/mobile.md): a 340-wide sunburst, labels only on wider arcs; tap a ring to zoom in a level, the centre to go back
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, ring = narrow ? 55 : 72, H = narrow ? 6 * ring + 12 : 460, cx = W / 2, cy = narrow ? H / 2 : 232, g = ctx.svg(W, H);
  const tree = { name: rootName, children: CONT.map((c) => ({ name: c, children: countries.filter((r) => r.continent === c).map((r) => ({ name: r.country, km2: r.km2 })) })) };
  const root = d3.partition<any>().size([2 * Math.PI, 3])(d3.hierarchy<any>(tree).sum((d: any) => d.km2 || 0).sort((a, b) => (b.value || 0) - (a.value || 0))) as P;
  const total = root.value!;
  root.each((n: P) => { n.cur = { x0: n.x0, x1: n.x1, y0: n.y0, y1: n.y1 }; });
  const ci = (n: P) => { let a: P = n; while (a.depth > 1) a = a.parent as P; return CONT.indexOf(a.data.name); };
  const arc = d3.arc<Box>().startAngle((b) => b.x0).endAngle((b) => b.x1).padAngle((b) => Math.min((b.x1 - b.x0) / 2, 0.006)).padRadius(ring * 1.5)
    .innerRadius((b) => b.y0 * ring).outerRadius((b) => Math.max(b.y0 * ring, b.y1 * ring - 2)).cornerRadius(3);
  const visible = (b: Box) => b.y1 <= 3 && b.y0 >= 1 && b.x1 > b.x0;
  const labelOn = (b: Box) => b.y1 <= 3 && b.y0 >= 1 && (b.y1 - b.y0) * (b.x1 - b.x0) > (narrow ? 0.1 : 0.05) && (!narrow || (b.x1 - b.x0) * (b.y0 + 0.15) * ring >= 21);
  const labelT = (b: Box) => { const x = (((b.x0 + b.x1) / 2) * 180) / Math.PI, y = ((b.y0 + b.y1) / 2) * ring; return `rotate(${x - 90}) translate(${y},0) rotate(${x < 180 ? 0 : 180})`; };

  const G = g.append("g").attr("transform", `translate(${cx},${cy})`);
  const nodes = root.descendants().slice(1) as P[];
  const path = G.append("g").selectAll("path").data(nodes).join("path").style("fill", (n) => (ci(n) < 6 ? ctx.ink(ci(n)) : ctx.rest)).style("fill-opacity", (n) => (n.depth === 1 ? 1 : /\bother\b|rest of/i.test(n.data.name) ? 0.4 : 0.72))
    .attr("pointer-events", (n) => (visible(n.cur!) ? "auto" : "none")).style("opacity", (n) => (visible(n.cur!) ? 1 : 0)).attr("d", (n) => arc(n.cur!));
  const label = G.append("g").attr("pointer-events", "none").attr("text-anchor", "middle").selectAll("text").data(nodes).join("text").attr("class", "lab").attr("dy", "0.35em")
    .style("font-size", (n) => (n.depth === 1 ? "11px" : "10px")).style("font-weight", (n) => (n.depth === 1 ? 700 : 500)).style("fill", (n) => onInk(ctx, Math.min(5, ci(n))))
    .style("opacity", (n) => (labelOn(n.cur!) ? 1 : 0)).attr("transform", (n) => labelT(n.cur!)).text((n) => (narrow ? (n.data.name.length <= 10 ? n.data.name : "") : clip(n.data.name, 12))); // phones: whole names only
  // the centre: what is in focus, and the way back out
  const hub = G.append("circle").attr("r", ring - 4).style("fill", "var(--surface)").style("cursor", "pointer");
  const hubBig = G.append("text").attr("class", "big").attr("text-anchor", "middle").attr("y", 4).style("font-size", "21px").style("pointer-events", "none");
  const hubT = G.append("text").attr("class", "lab").attr("text-anchor", "middle").attr("y", -26).style("font-weight", 600).style("pointer-events", "none");
  const hubS = G.append("text").attr("class", "lab").attr("text-anchor", "middle").attr("y", 24).style("fill", "var(--muted)").style("pointer-events", "none");
  const hubB = G.append("text").attr("class", "lab").attr("text-anchor", "middle").attr("y", 44).style("fill", "var(--muted)").style("font-size", "10px").style("pointer-events", "none");
  let focusN: P = root;
  const hubText = (n: P) => { const big = f.short(n.value!);
    hubT.text(n.depth ? n.data.name : hint<string>(ctx, "hubTitle") ?? rootName); hubBig.text(big).style("font-size", `${Math.min(21, (narrow ? 92 : 118) / (big.length * 0.6))}px`);
    hubS.text(n.depth ? `${f.word ? f.word + ", " : ""}${((n.value! / total) * 100).toFixed(1)}% of all` : `${f.word ? f.word + " " : ""}in ${year}`); hubB.text(n.depth ? "tap here: back" : "tap a ring to zoom"); };
  hubText(root);

  const zoom = (p: P) => {
    if (!p.children) return;
    focusN = p;
    root.each((d: P) => { d.tgt = { x0: Math.max(0, Math.min(1, (d.x0 - p.x0) / (p.x1 - p.x0))) * 2 * Math.PI, x1: Math.max(0, Math.min(1, (d.x1 - p.x0) / (p.x1 - p.x0))) * 2 * Math.PI, y0: Math.max(0, d.y0 - p.depth), y1: Math.max(0, d.y1 - p.depth) }; });
    const t = G.transition().duration(dur(ctx, 800)).ease(d3.easeCubicInOut);
    path.transition(t as any).tween("data", (d) => { const i = d3.interpolate(d.cur!, d.tgt!); return (k: number) => { d.cur = i(k); }; })
      .filter(function (d) { return +((this as SVGPathElement).style.opacity || 1) > 0 || visible(d.tgt!); })
      .attr("pointer-events", (d) => (visible(d.tgt!) ? "auto" : "none")).style("opacity", (d) => (visible(d.tgt!) ? 1 : 0)).attrTween("d", (d) => () => arc(d.cur!)!);
    label.filter(function (d) { return +((this as SVGTextElement).style.opacity || 0) > 0 || labelOn(d.tgt!); }).transition(t as any)
      .style("opacity", (d) => (labelOn(d.tgt!) ? 1 : 0)).attrTween("transform", (d) => () => labelT(d.cur!));
    hubText(p); ctx.sound.whoosh();
  };
  const info = (n: P) => ({ label: n.depth === 1 ? n.data.name : `${n.data.name}, ${n.parent!.data.name}`, value: f(n.value!), note: `${((n.value! / total) * 100).toFixed(1)}% of the total${n.depth > 1 ? ` · ${((n.value! / n.parent!.value!) * 100).toFixed(0)}% of ${n.parent!.data.name}'s` : ""}, ${year}` });
  bind(ctx, path, info, (n) => Math.min(5, ci(n)));
  path.on("click.zoom", (_e, n) => zoom(n.depth === 1 ? n : (n.parent as P)));
  hub.on("click", () => zoom((focusN.parent as P) || root));
  const conts = (root.children || []) as P[];
  ctx.play(conts.length + 1, (i) => zoom(i < conts.length ? conts[i] : root), [...conts.map((n) => n.data.name), rootName]);

  ctx.onEnter(() => {
    // the rings sweep open clockwise, continents first, then their countries
    path.attr("d", (n) => arc({ ...n.cur!, x1: n.cur!.x0 })!).transition().duration(dur(ctx, 900)).delay((n) => (n.depth - 1) * 450).ease(d3.easeCubicOut)
      .attrTween("d", (n) => { const i = d3.interpolate(n.cur!.x0, n.cur!.x1); return (t) => arc({ ...n.cur!, x1: i(t) })!; }).on("start", (n, k) => { if (k === 0 || n.depth === 1) ctx.sound.tick(); });
    label.style("opacity", 0).transition().delay(dur(ctx, 1400)).duration(dur(ctx, 300)).style("opacity", (n) => (labelOn(n.cur!) ? 1 : 0));
  });
};
export default render;
