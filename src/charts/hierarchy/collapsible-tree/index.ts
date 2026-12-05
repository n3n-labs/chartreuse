import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, clip, dur, hint, num } from "../../../lib/kit";

// any depth: a node is { name, value?, children? }; a leaf may carry a year (shown after its name) and a flag (org, noted by hints.flag)
type Leaf = { name: string; value?: number; year?: number | string; org?: boolean };
type Node = { name: string; value?: number; children?: (Node | Leaf)[] };
type HN = d3.HierarchyNode<Node | Leaf> & { _children?: HN[] | undefined; x0?: number; y0?: number; uid?: number; x?: number; y?: number };

const render: ChartRender = (ctx) => {
  const root = d3.hierarchy<Node | Leaf>(ctx.data as Node, (d) => (d as Node).children as any) as HN;
  // each leaf counts its value (1 when it has none); a branch sums its leaves
  root.sum((d) => ((d as Node).children?.length ? 0 : ((d as Leaf).value ?? 1)));
  const SHORT = hint<Record<string, string>>(ctx, "short") ?? {}, short = (nd: HN) => SHORT[nd.data.name] ?? nd.data.name;
  const fv = num(ctx, "value", { unit: hint<string>(ctx, "noun") ?? "", format: "count" }), flag = hint<string>(ctx, "flag");
  const years = root.leaves().map((l) => +(l.data as Leaf).year!).filter((y) => Number.isFinite(y));
  const span = hint<string>(ctx, "span") ?? (years.length ? `${d3.min(years)} to ${d3.max(years)}` : "");
  const isLeaf = (nd: HN) => !nd.children && !nd._children, maxD = root.height;
  const cats = (root.children ?? [root]) as HN[];
  const catIndex = (nd: HN) => Math.max(0, cats.indexOf((nd.depth === 0 ? cats[0] : (nd.ancestors().find((a) => a.depth === 1) as HN))));
  const inkOf = (nd: HN) => (catIndex(nd) < 6 ? ctx.ink(catIndex(nd)) : ctx.rest);
  const all = root.descendants() as HN[];
  let uid = 0;
  root.descendants().forEach((nd: HN) => { nd.uid = ++uid; if (nd.depth >= 1 && nd.children) { nd._children = nd.children as HN[]; nd.children = undefined; } });
  // phones (docs/mobile.md): a 340-wide tree with tighter columns; an open row drops its count (its children show it) so labels never run into them
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, DY = narrow ? 24 : 19, svg = ctx.svg(W, 200);
  const g = svg.append("g"), gl = g.append("g").style("fill", "none"), gn = g.append("g");
  const tree = d3.tree<Node | Leaf>().nodeSize([DY, 1]);
  const COL: number[] = []; // column x per depth, set below once the labels are measured
  const label = (nd: HN) => {
    if (nd.depth === 0) return narrow ? "" : nd.data.name;
    if (!isLeaf(nd)) return nd.depth === 1 ? short(nd) : nd.data.name;
    const l = nd.data as Leaf; return clip(l.year != null ? `${l.name}, ${l.year}` : l.name, Math.min(narrow ? 22 : 44, Math.floor((W - (COL[nd.depth] ?? x0) - 12) / 6)));
  };
  const countOf = (nd: HN) => nd.value ?? 0, top1 = d3.max(cats, countOf) || 1;
  const r = (nd: HN) => (isLeaf(nd) && nd.depth ? 2.6 : nd.depth === 0 ? 6 : 3 + Math.sqrt(countOf(nd) / top1) * 6.85);
  const cw = (nd: HN) => (nd.depth === 1 ? 7.4 : 6.2), countText = (nd: HN) => (nd.depth > 0 && !isLeaf(nd) && !(narrow && nd.children) ? `${fv.short(countOf(nd))}${nd._children ? " +" : ""}` : "");
  // columns from the depth: each branch level is as wide as its longest label and count, scaled so the leaves keep their room at the right
  const leafW = narrow ? 144 : 270, x0 = narrow ? 6 : 8, need = d3.range(maxD).map((d) => d3.max(all.filter((nd) => nd.depth === d), (nd) => r(nd) + 5 + label(nd).length * cw(nd) + (nd.depth && !isLeaf(nd) ? fv.short(countOf(nd)).length + 4 : 1) * 6.2 + 6) ?? 0);
  // (stretched to fill; squeezed only when the leaves would get less than their minimum room)
  const sum = d3.sum(need) || 1, k = maxD ? Math.max((W - leafW - x0) / sum, Math.min(1, (W - x0 - (narrow ? leafW : 160)) / sum)) : 0; COL.push(x0); need.forEach((w, d) => COL.push(COL[d] + w * k));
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
    enter.append("circle").attr("r", r).style("fill", (nd) => (nd.depth === 0 ? "var(--fg)" : inkOf(nd))).style("stroke", "var(--surface)").attr("stroke-width", 1.5);
    enter.append("text").attr("class", (nd) => (isLeaf(nd) && nd.depth ? "" : "lab")).attr("dy", "0.32em").attr("x", (nd) => r(nd) + 5)
      .style("font-size", (nd) => (isLeaf(nd) && nd.depth ? "10.5px" : nd.depth === 1 ? "12.5px" : "11px")).style("font-weight", (nd) => (nd.depth <= 1 ? 700 : 400))
      .style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", 3).text(label);
    enter.append("text").attr("class", "v").attr("dy", "0.32em").style("font-size", "10px");
    const merged = enter.merge(node);
    merged.select("text.v").attr("x", (nd) => r(nd) + 5 + label(nd).length * cw(nd) + 6).text(countText);
    merged.style("cursor", (nd) => (nd.depth > 0 && !isLeaf(nd) ? "pointer" : "default"));
    merged.transition(t).attr("transform", (nd) => `translate(${nd.y},${nd.x})`).style("opacity", 1);
    node.exit().transition(t).attr("transform", () => `translate(${source.y},${source.x})`).style("opacity", 0).remove();
    const link = gl.selectAll<SVGPathElement, d3.HierarchyLink<Node | Leaf>>("path").data(links, (l: any) => String(l.target.uid));
    const diag = (s: { x: number; y: number }, d: { x: number; y: number }) => `M${s.y},${s.x}C${(s.y + d.y) / 2},${s.x} ${(s.y + d.y) / 2},${d.x} ${d.y},${d.x}`;
    link.enter().append("path").attr("d", () => { const o = { x: source.x0 ?? 0, y: source.y0 ?? 0 }; return diag(o, o); }).style("stroke", (l) => (l.source.depth === 0 ? "var(--muted)" : inkOf(l.target as HN))).style("stroke-opacity", 0.5).attr("stroke-width", 1.3)
      .merge(link).transition(t).attr("d", (l: any) => diag(l.source, l.target));
    link.exit().transition(t).attr("d", () => { const o = { x: source.x!, y: source.y! }; return diag(o, o); }).remove();
    root.each((nd: HN) => { nd.x0 = nd.x; nd.y0 = nd.y; });
    const path = (nd: HN) => (nd.ancestors().reverse().slice(1) as HN[]).map((a) => (a.depth === 1 ? short(a) : a.data.name)).join(" › ");
    bind(ctx, merged, (nd) => nd.depth && isLeaf(nd) ? { label: nd.data.name, value: `${path(nd.parent!)}${(nd.data as Leaf).year != null ? `, ${(nd.data as Leaf).year}` : ""}`, note: (nd.data as Leaf).org && flag ? flag : (nd.data as Leaf).value != null ? fv(countOf(nd)) : "" }
      : { label: nd.depth === 0 ? `All ${nd.data.name}` : path(nd), value: fv(countOf(nd)), note: nd.depth === 0 ? span : nd._children ? "click to open" : nd.children ? "click to close" : "" }, (nd) => catIndex(nd));
    merged.on("click.toggle", (_e, nd) => toggle(nd));
  };
  const toggle = (nd: HN, open?: boolean) => {
    if (nd.depth === 0 || isLeaf(nd)) return;
    const isOpen = !!nd.children, want = open ?? !isOpen;
    if (want && !isOpen) { nd.children = nd._children as any; nd._children = undefined; ctx.sound.chime(); }
    else if (!want && isOpen) { nd._children = nd.children as HN[]; nd.children = undefined; ctx.sound.tick(); }
    update(nd);
  };
  root.x0 = 0; root.y0 = 0;
  // open the biggest branch, then its last child, and so on down to the leaves, so the full depth is visible at rest
  for (let nd = cats.slice().sort((a, b) => countOf(b) - countOf(a))[0]; nd && nd._children; ) { nd.children = nd._children as any; nd._children = undefined; nd = (nd.children as HN[])[nd.children!.length - 1]; }
  update(root, true);
  ctx.onEnter(() => {
    gn.selectAll<SVGGElement, HN>("g").style("opacity", 0).transition().delay((nd) => nd.depth * dur(ctx, 220)).duration(dur(ctx, 350)).style("opacity", 1);
    gl.selectAll("path").style("opacity", 0).transition().delay((l: any) => l.source.depth * dur(ctx, 220)).duration(dur(ctx, 350)).style("opacity", 1);
    ctx.sound.whoosh();
  });
};
export default render;
