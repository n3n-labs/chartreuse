import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, clip, dur } from "../../../lib/kit";

type Leaf = { name: string; year: number; org: boolean };
type Node = { name: string; children?: (Node | Leaf)[] };
type HN = d3.HierarchyNode<Node | Leaf> & { _children?: HN[] | undefined; x0?: number; y0?: number; uid?: number; x?: number; y?: number };
const SHORT: Record<string, string> = { "Physiology or Medicine": "Medicine", "Economic Sciences": "Economics" };

const render: ChartRender = (ctx) => {
  const root = d3.hierarchy<Node | Leaf>(ctx.data as Node, (d) => (d as Node).children as any) as HN;
  root.count();
  const cats = root.children as HN[];
  const catIndex = (nd: HN) => cats.indexOf((nd.depth === 0 ? cats[0] : (nd.ancestors().find((a) => a.depth === 1) as HN)));
  let uid = 0;
  root.descendants().forEach((nd: HN) => { nd.uid = ++uid; if (nd.depth >= 1 && nd.children) { nd._children = nd.children as HN[]; nd.children = undefined; } });
  // phones (docs/mobile.md): a 340-wide tree with tighter columns; an open row drops its count (its children show it) so labels never run into them
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, DY = narrow ? 24 : 19, COL = narrow ? [6, 20, 134, 196] : [8, 108, 240, 330], svg = ctx.svg(W, 200);
  const g = svg.append("g"), gl = g.append("g").style("fill", "none"), gn = g.append("g");
  const tree = d3.tree<Node | Leaf>().nodeSize([DY, 1]);
  const label = (nd: HN) => {
    if (nd.depth === 0) return narrow ? "" : "Nobel Prizes";
    if (nd.depth === 1) return `${SHORT[nd.data.name] ?? nd.data.name}`;
    if (nd.depth === 2) return nd.data.name;
    const l = nd.data as Leaf; return clip(`${l.name}, ${l.year}`, narrow ? 22 : 44);
  };
  const countOf = (nd: HN) => (nd.depth === 3 ? 1 : (nd.value ?? 0));
  const r = (nd: HN) => (nd.depth === 3 ? 2.6 : nd.depth === 0 ? 6 : 3 + Math.sqrt(countOf(nd)) * 0.45);
  const update = (source: HN, quiet = false) => {
    tree(root as any);
    let top = Infinity, bottom = -Infinity; root.each((nd: HN) => { top = Math.min(top, nd.x!); bottom = Math.max(bottom, nd.x!); });
    const H = Math.max(160, bottom - top + 48);
    svg.transition().duration(quiet ? 0 : dur(ctx, 420)).attr("viewBox", `0 ${top - 24} ${W} ${H}`);
    const nodes = root.descendants() as HN[], links = root.links();
    root.each((nd: HN) => (nd.y = COL[nd.depth]));
    const t = svg.transition().duration(quiet ? 0 : dur(ctx, 420)).ease(d3.easeCubicOut) as any;
    const node = gn.selectAll<SVGGElement, HN>("g").data(nodes, (nd) => String(nd.uid));
    const enter = node.enter().append("g").attr("transform", () => `translate(${source.y0 ?? 0},${source.x0 ?? 0})`).style("opacity", 0);
    enter.append("circle").attr("r", r).style("fill", (nd) => (nd.depth === 0 ? "var(--fg)" : ctx.ink(catIndex(nd)))).style("stroke", "var(--surface)").attr("stroke-width", 1.5);
    enter.append("text").attr("class", (nd) => (nd.depth === 3 ? "" : "lab")).attr("dy", "0.32em").attr("x", (nd) => r(nd) + 5)
      .style("font-size", (nd) => (nd.depth === 3 ? "10.5px" : nd.depth === 1 ? "12.5px" : "11px")).style("font-weight", (nd) => (nd.depth <= 1 ? 700 : 400))
      .style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", 3).text(label);
    enter.append("text").attr("class", "v").attr("dy", "0.32em").style("font-size", "10px");
    const merged = enter.merge(node);
    merged.select("text.v").attr("x", (nd) => r(nd) + 5 + label(nd).length * (nd.depth === 1 ? 7.4 : 6.2) + 6).text((nd) => (nd.depth > 0 && nd.depth < 3 && !(narrow && nd.children) ? `${countOf(nd)}${nd._children ? " +" : ""}` : ""));
    merged.style("cursor", (nd) => (nd.depth > 0 && nd.depth < 3 ? "pointer" : "default"));
    merged.transition(t).attr("transform", (nd) => `translate(${nd.y},${nd.x})`).style("opacity", 1);
    node.exit().transition(t).attr("transform", () => `translate(${source.y},${source.x})`).style("opacity", 0).remove();
    const link = gl.selectAll<SVGPathElement, d3.HierarchyLink<Node | Leaf>>("path").data(links, (l: any) => String(l.target.uid));
    const diag = (s: { x: number; y: number }, d: { x: number; y: number }) => `M${s.y},${s.x}C${(s.y + d.y) / 2},${s.x} ${(s.y + d.y) / 2},${d.x} ${d.y},${d.x}`;
    link.enter().append("path").attr("d", () => { const o = { x: source.x0 ?? 0, y: source.y0 ?? 0 }; return diag(o, o); }).style("stroke", (l) => (l.source.depth === 0 ? "var(--muted)" : ctx.ink(catIndex(l.target as HN)))).style("stroke-opacity", 0.5).attr("stroke-width", 1.3)
      .merge(link).transition(t).attr("d", (l: any) => diag(l.source, l.target));
    link.exit().transition(t).attr("d", () => { const o = { x: source.x!, y: source.y! }; return diag(o, o); }).remove();
    root.each((nd: HN) => { nd.x0 = nd.x; nd.y0 = nd.y; });
    bind(ctx, merged, (nd) => nd.depth === 3 ? { label: (nd.data as Leaf).name, value: `${SHORT[nd.parent!.parent!.data.name] ?? nd.parent!.parent!.data.name}, ${(nd.data as Leaf).year}`, note: (nd.data as Leaf).org ? "an organisation" : "" }
      : { label: nd.depth === 0 ? "All Nobel Prizes" : nd.depth === 1 ? nd.data.name : `${SHORT[nd.parent!.data.name] ?? nd.parent!.data.name} in the ${nd.data.name}`, value: `${countOf(nd)} laureates`, note: nd.depth === 0 ? "1901 to 2026" : nd._children ? "click to open" : nd.children ? "click to close" : "" }, (nd) => catIndex(nd));
    merged.on("click.toggle", (_e, nd) => toggle(nd));
  };
  const toggle = (nd: HN, open?: boolean) => {
    if (nd.depth === 0 || nd.depth === 3) return;
    const isOpen = !!nd.children, want = open ?? !isOpen;
    if (want && !isOpen) { nd.children = nd._children as any; nd._children = undefined; ctx.sound.chime(); }
    else if (!want && isOpen) { nd._children = nd.children as HN[]; nd.children = undefined; ctx.sound.tick(); }
    update(nd);
  };
  root.x0 = 0; root.y0 = 0;
  // open the biggest category's latest decade, so the full depth is visible at rest
  const med = cats.slice().sort((a, b) => (b.value ?? 0) - (a.value ?? 0))[0];
  med.children = med._children as any; med._children = undefined;
  const last = (med.children as HN[])[med.children!.length - 1]; last.children = last._children as any; last._children = undefined;
  update(root, true);
  ctx.play(cats.length, (i) => {
    cats.forEach((c, j) => { if (j !== i && c.children) { c._children = c.children as HN[]; c.children = undefined; } });
    const c = cats[i]; if (!c.children) { c.children = c._children as any; c._children = undefined; }
    update(c); ctx.detail({ label: c.data.name, value: `${c.value} laureates`, note: `since ${(c.children as HN[])[0].data.name}` });
  }, cats.map((c) => SHORT[c.data.name] ?? c.data.name));
  ctx.onEnter(() => {
    gn.selectAll<SVGGElement, HN>("g").style("opacity", 0).transition().delay((nd) => nd.depth * dur(ctx, 220) + (nd.depth === 3 ? 0 : 0)).duration(dur(ctx, 350)).style("opacity", 1);
    gl.selectAll("path").style("opacity", 0).transition().delay((l: any) => l.source.depth * dur(ctx, 220)).duration(dur(ctx, 350)).style("opacity", 1);
    ctx.sound.whoosh();
  });
};
export default render;
