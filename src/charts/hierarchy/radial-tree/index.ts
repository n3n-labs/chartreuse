import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint } from "../../../lib/kit";

type Node = { name: string; suborder?: string; value?: number; example?: string; children?: Node[] };

const render: ChartRender = (ctx) => {
  const data = ctx.data as Node, f = num(ctx, "value"), lv2 = hint<string>(ctx, "leafNoun") ?? "leaves";
  // the halves (suborders) in the order they appear; their key names from the hint "groupNames" ("Name=label; …")
  const SUB = [...new Set((data.children ?? []).map((c) => c.suborder ?? ""))].slice(0, 6);
  const named: Record<string, string> = Object.fromEntries(String(hint<string>(ctx, "groupNames") ?? "").split(";").map((x) => x.split("=").map((y) => y.trim())).filter((x) => x.length === 2 && x[0]));
  const SUBNAME = SUB.map((s) => named[s] ?? s);
  const root = d3.hierarchy<Node>(data).sum((d) => d.value ?? 0);
  // keep each suborder together, biggest families first
  root.children!.sort((a, b) => SUB.indexOf(a.data.suborder!) - SUB.indexOf(b.data.suborder!) || b.value! - a.value!);
  const W = 600, H = 600, cx = W / 2, cy = H / 2, RL = 190, svg = ctx.svg(W, H), g = svg.append("g").attr("transform", `translate(${cx},${cy})`);
  d3.cluster<Node>().size([2 * Math.PI, RL]).separation((a, b) => (a.parent === b.parent ? 1 : 1.6))(root);
  root.each((nd) => { if (nd.depth === 1) (nd as any).y = RL * 0.44; });
  const P = (nd: d3.HierarchyPointNode<Node>) => [Math.sin(nd.x) * nd.y, -Math.cos(nd.x) * nd.y];
  const pr = root as d3.HierarchyPointNode<Node>;
  const subOf = (nd: d3.HierarchyNode<Node>) => SUB.indexOf((nd.depth === 1 ? nd : nd.ancestors().find((a) => a.depth === 1))?.data.suborder ?? "");
  // family bands: a thin arc under each family's genera, its name curved along a ring inside
  const fams = pr.children!;
  const span = (f: d3.HierarchyPointNode<Node>) => { const ls = f.leaves(); return [d3.min(ls, (l) => l.x)! - 0.025, d3.max(ls, (l) => l.x)! + 0.025]; };
  const band = g.append("g").selectAll("path").data(fams).join("path").attr("d", (f) => d3.arc()({ innerRadius: RL - 12, outerRadius: RL - 7, startAngle: span(f)[0], endAngle: span(f)[1] })!)
    .style("fill", (f) => ctx.ink(subOf(f))).style("opacity", 0.7);
  const links = g.append("g").style("fill", "none").selectAll("path").data(pr.links()).join("path")
    .attr("d", d3.linkRadial<any, d3.HierarchyPointNode<Node>>().angle((nd) => nd.x).radius((nd) => nd.y))
    .style("stroke", (l) => (l.source.depth === 0 ? "var(--muted)" : ctx.ink(subOf(l.target)))).style("stroke-opacity", 0.55).attr("stroke-width", (l) => (l.source.depth === 0 ? 1.5 : 1));
  // genus leaves: dot sized by species, name outward
  const leaves = pr.leaves();
  const sz = d3.scaleSqrt().domain([0, d3.max(leaves, (l) => l.data.value!) || 1]).range([2, 6.5]);
  const leaf = g.append("g").selectAll("g").data(leaves).join("g").attr("transform", (l) => `rotate(${(l.x * 180) / Math.PI - 90}) translate(${l.y},0)`);
  leaf.append("circle").attr("r", (l) => sz(l.data.value!)).style("fill", (l) => ctx.ink(subOf(l)));
  const lt = leaf.append("text").attr("dy", "0.32em").attr("x", (l) => (l.x < Math.PI ? 9 : -9)).attr("text-anchor", (l) => (l.x < Math.PI ? "start" : "end")).attr("transform", (l) => (l.x >= Math.PI ? "rotate(180)" : null))
    .style("font-size", "8px").style("font-style", "italic").text((l) => l.data.name);
  // family nodes and curved names (only where the arc is long enough to hold the name)
  const famDot = g.append("g").selectAll("circle").data(fams).join("circle").attr("cx", (f) => P(f)[0]).attr("cy", (f) => P(f)[1]).attr("r", (fm) => 3 + 4.6 * Math.sqrt(fm.value! / (d3.max(fams, (x) => x.value!) || 1)))
    .style("fill", (f) => ctx.ink(subOf(f))).style("stroke", "var(--surface)").attr("stroke-width", 1.5);
  const ringR = RL - 22, defs = g.append("defs");
  fams.forEach((f, i) => {
    const [a0, a1] = span(f), len = (a1 - a0) * ringR, name = f.data.name;
    if (len < name.length * 5.6 + 6) return;
    const mid = (a0 + a1) / 2, flip = mid > Math.PI / 2 && mid < (3 * Math.PI) / 2; // keep text upright at the bottom
    // a plain arc path along the ring, reversed at the bottom so the text reads left to right
    const pt = (a: number) => `${(Math.sin(a) * ringR).toFixed(2)},${(-Math.cos(a) * ringR).toFixed(2)}`;
    const large = a1 - a0 > Math.PI ? 1 : 0, arcD = flip ? `M${pt(a1)}A${ringR},${ringR} 0 ${large} 0 ${pt(a0)}` : `M${pt(a0)}A${ringR},${ringR} 0 ${large} 1 ${pt(a1)}`;
    const id = `crt-fam-${i}-${Math.random().toString(36).slice(2, 7)}`;
    defs.append("path").attr("id", id).attr("d", arcD);
    g.append("text").attr("dy", flip ? "0.9em" : "-0.25em").style("font-size", "9.5px").style("font-weight", 700).style("fill", ctx.ink(subOf(f))).style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", 3).style("pointer-events", "none")
      .append("textPath").attr("href", `#${id}`).attr("startOffset", "50%").attr("text-anchor", "middle").text(name);
  });
  // centre: the order's name, and a key for the two halves
  g.append("circle").attr("r", 4).style("fill", "var(--fg)");
  g.append("text").attr("class", "big").style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", 4).attr("y", -14).attr("text-anchor", "middle").style("font-size", "15px").text(root.data.name);
  g.append("text").attr("y", 18).attr("text-anchor", "middle").style("font-size", "10px").style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", 3).text(f(root.value!));
  const keyG = svg.append("g").attr("transform", "translate(8,18)");
  SUBNAME.filter(Boolean).forEach((s, i) => { keyG.append("circle").attr("cx", 5).attr("cy", i * 16 - 4).attr("r", 5).style("fill", ctx.ink(i)); keyG.append("text").attr("class", "lab").attr("x", 14).attr("y", i * 16).style("font-size", "11px").text(s); });
  const genusInfo = (l: d3.HierarchyPointNode<Node>) => ({ label: `${l.data.name} (${l.parent!.data.name})`, value: f(l.data.value!), note: l.data.example ? `e.g. ${l.data.example}` : undefined });
  bind(ctx, leaf, genusInfo, (l) => subOf(l) * 3 + 1);
  const famInfo = (fm: d3.HierarchyPointNode<Node>) => ({ label: fm.data.name, value: `${f(fm.value!)} in ${fm.children?.length ?? 0} ${lv2}`, note: SUBNAME[subOf(fm)] || undefined });
  bind(ctx, famDot, famInfo, (f) => subOf(f) * 3);
  const light = (f: d3.HierarchyPointNode<Node> | null) => {
    links.style("stroke-opacity", (l) => (!f || l.target === f || l.source === f ? 0.75 : 0.12));
    leaf.style("opacity", (l) => (!f || l.parent === f ? 1 : 0.25)); band.style("opacity", (b) => (!f || b === f ? 0.8 : 0.2));
  };
  famDot.on("pointerenter.l", (_e, f) => light(f)).on("pointerleave.l", () => light(null));
  band.on("pointerenter.l", (_e, f) => light(f)).on("pointerleave.l", () => light(null));
  bind(ctx, band, famInfo, (f) => subOf(f) * 3);
  const order = fams.slice().sort((a, b) => b.value! - a.value!);
  ctx.play(order.length, (i) => { light(order[i]); ctx.detail(famInfo(order[i])); }, order.map((f) => f.data.name));
  ctx.onEnter(() => {
    // branches unfurl from the centre outwards, then the names fade in around the rim
    links.each(function (l) { const p = this as SVGPathElement, len = p.getTotalLength(); d3.select(p).attr("stroke-dasharray", `${len} ${len}`).attr("stroke-dashoffset", len)
      .transition().delay(l.source.depth * dur(ctx, 450) + (l.target.x / (2 * Math.PI)) * dur(ctx, 500)).duration(dur(ctx, 450)).attr("stroke-dashoffset", 0).on("end", () => d3.select(p).attr("stroke-dasharray", null)); });
    leaf.style("opacity", 0).transition().delay((l) => dur(ctx, 900) + (l.x / (2 * Math.PI)) * dur(ctx, 600)).duration(dur(ctx, 300)).style("opacity", 1);
    lt.style("opacity", 1);
    ctx.sound.whoosh(); d3.timeout(() => ctx.sound.chime(), dur(ctx, 1500));
  });
};
export default render;
