import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Data = { root: string; classes: string[]; imports: [number, number][] };
type Leaf = d3.HierarchyPointNode<{ id: string }> & { i?: number; outs?: number[]; ins?: number[] };

const render: ChartRender = (ctx) => {
  const D = ctx.data as Data, W = 600, H = 600, R = 214, g = ctx.svg(W, H).append("g").attr("transform", `translate(${W / 2},${H / 2})`);
  // the class tree: flare > package > ... > class
  const ids = new Set<string>([D.root]); D.classes.forEach((c) => { const p = c.split("."); for (let k = 1; k <= p.length; k++) ids.add([D.root, ...p.slice(0, k)].join(".")); });
  const strat = d3.stratify<{ id: string }>().id((d) => d.id).parentId((d) => (d.id === D.root ? null : d.id.slice(0, d.id.lastIndexOf("."))))([...ids].map((id) => ({ id })));
  strat.sort((a, b) => d3.ascending(a.id, b.id));
  const root = d3.cluster<{ id: string }>().size([2 * Math.PI, R]).separation((a, b) => (a.parent === b.parent ? 1 : 2.2))(strat);
  const leafOf = new Map<string, Leaf>(); root.leaves().forEach((l) => leafOf.set(l.id!.slice(D.root.length + 1), l as Leaf));
  const leaves = D.classes.map((c, i) => { const l = leafOf.get(c)!; l.i = i; l.outs = []; l.ins = []; return l; });
  D.imports.forEach(([s, t]) => { leaves[s].outs!.push(t); leaves[t].ins!.push(s); });
  const pkg = (l: Leaf) => D.classes[l.i!].split(".")[0], short = (c: string) => c.split(".").pop()!;
  const pkgs = [...new Set(D.classes.map((c) => c.split(".")[0]))];

  // bundled links: each follows the class tree up to the shared ancestor and back down
  const line = d3.lineRadial<Leaf>().curve(d3.curveBundle.beta(0.85)).radius((d) => d.y).angle((d) => d.x);
  const links = D.imports.map(([s, t]) => ({ s, t, path: leaves[s].path(leaves[t]) as Leaf[] }));
  const link = g.append("g").style("fill", "none").selectAll("path").data(links).join("path").attr("d", (l) => line(l.path)).style("stroke", "var(--muted)").style("stroke-opacity", 0.22).attr("stroke-width", 1);

  // package arcs and labels around the outside, written outwards along the radius
  const arc = d3.arc<{ a0: number; a1: number }>().innerRadius(R + 6).outerRadius(R + 11).startAngle((d) => d.a0).endAngle((d) => d.a1).cornerRadius(2);
  const pk = pkgs.map((p) => { const ls = leaves.filter((l) => pkg(l) === p), half = Math.PI / leaves.length * 0.8; return { p, n: ls.length, a0: d3.min(ls, (l) => l.x)! - half, a1: d3.max(ls, (l) => l.x)! + half }; });
  const pkG = g.append("g").selectAll("g").data(pk).join("g");
  pkG.append("path").attr("d", arc).style("fill", "var(--fg-2)").style("opacity", 0.55);
  pkG.append("text").attr("class", "lab").attr("dy", "0.32em").style("font-weight", 700).style("font-size", "11.5px")
    .attr("transform", (d) => { const a = ((d.a0 + d.a1) / 2) * 180 / Math.PI - 90; return `rotate(${a}) translate(${R + 18},0)${a > 90 ? " rotate(180)" : ""}`; })
    .attr("text-anchor", (d) => (((d.a0 + d.a1) / 2) * 180 / Math.PI - 90 > 90 ? "end" : "start")).text((d) => d.p);
  // a dot for every class
  const dot = g.append("g").selectAll("circle").data(leaves).join("circle").attr("transform", (l) => `rotate(${(l.x * 180) / Math.PI - 90}) translate(${l.y},0)`).attr("r", 2.2).style("fill", "var(--fg-2)");
  const hitArc = d3.arc<Leaf>().innerRadius(R - 14).outerRadius(R + 4).startAngle((l) => l.x - Math.PI / leaves.length).endAngle((l) => l.x + Math.PI / leaves.length);
  const hit = g.append("g").selectAll("path").data(leaves).join("path").attr("d", hitArc).style("fill", "transparent");

  const OUT = 0, IN = 2; // ink: what a class imports, and what imports it
  const reset = () => { link.style("stroke", "var(--muted)").style("stroke-opacity", 0.22).attr("stroke-width", 1); dot.style("fill", "var(--fg-2)").attr("r", 2.2); };
  const focus = (l: Leaf) => { link.style("stroke", (k) => (k.s === l.i ? ctx.ink(OUT) : k.t === l.i ? ctx.ink(IN) : "var(--muted)")).style("stroke-opacity", (k) => (k.s === l.i || k.t === l.i ? 0.95 : 0.05)).attr("stroke-width", (k) => (k.s === l.i || k.t === l.i ? 1.6 : 1));
    link.filter((k) => k.s === l.i || k.t === l.i).raise();
    dot.style("fill", (m) => (m === l ? "var(--fg)" : l.outs!.includes(m.i!) ? ctx.ink(OUT) : l.ins!.includes(m.i!) ? ctx.ink(IN) : "var(--fg-2)")).attr("r", (m) => (m === l ? 4 : 2.2)); };
  bind(ctx, hit, (l) => ({ label: D.classes[l.i!], value: `imports ${l.outs!.length}, imported by ${l.ins!.length}`, note: l.outs!.length ? `uses ${l.outs!.slice(0, 6).map((t) => short(D.classes[t])).join(", ")}${l.outs!.length > 6 ? "…" : ""}` : "imports no other Flare class" }), (l) => pkgs.indexOf(pkg(l)) % 6);
  hit.on("pointerenter.f", (_e, l) => focus(l)).on("pointerleave.f", reset);
  const focusPkg = (p: string) => { link.style("stroke", (k) => (pkg(leaves[k.s]) === p ? ctx.ink(OUT) : pkg(leaves[k.t]) === p ? ctx.ink(IN) : "var(--muted)"))
    .style("stroke-opacity", (k) => (pkg(leaves[k.s]) === p || pkg(leaves[k.t]) === p ? 0.6 : 0.04)); };
  bind(ctx, pkG, (d) => ({ label: `flare.${d.p}`, value: `${d.n} classes`, note: `${links.filter((k) => pkg(leaves[k.s]) === d.p).length} imports out, ${links.filter((k) => pkg(leaves[k.t]) === d.p && pkg(leaves[k.s]) !== d.p).length} in from other packages` }), (d) => pkgs.indexOf(d.p) % 6);
  pkG.on("pointerenter.f", (_e, d) => focusPkg(d.p)).on("pointerleave.f", reset);

  // key
  const key = d3.select(g.node()!.parentNode as SVGSVGElement).append("g").attr("transform", "translate(8,16)");
  [["imports", OUT], ["is imported by", IN]].forEach(([t, k], i) => { const e = key.append("g").attr("transform", `translate(0,${i * 16})`); e.append("line").attr("x2", 16).attr("y1", -4).attr("y2", -4).style("stroke", ctx.ink(k as number)).attr("stroke-width", 2); e.append("text").attr("class", "lab").attr("x", 22).style("font-size", "11px").text(`hovered class ${t}`); });

  ctx.play(pkgs.length, (i) => { focusPkg(pkgs[i]); const d = pk[i]; ctx.detail({ label: `flare.${d.p}`, value: `${d.n} classes`, note: `${links.filter((k) => pkg(leaves[k.s]) === d.p).length} imports` }); ctx.sound.tick(); }, pkgs);

  ctx.onEnter(() => { link.style("stroke-opacity", 0).transition().duration(dur(ctx, 900)).delay((k) => dur(ctx, pkgs.indexOf(pkg(leaves[k.s])) * 110)).style("stroke-opacity", 0.22); ctx.sound.whoosh(); });
};
export default render;
