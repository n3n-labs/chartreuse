import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint } from "../../../lib/kit";

type Node = { name: string; value?: number; children?: Node[] };

const render: ChartRender = (ctx) => {
  const W = 600, H = 600, svg = ctx.svg(W, H);
  const root = d3.pack<Node>().size([W, H]).padding((nd) => (nd.depth === 0 ? 10 : 2))(d3.hierarchy<Node>(ctx.data as Node).sum((d) => d.value ?? 0).sort((a, b) => b.value! - a.value!));
  const total = root.value!, f = num(ctx, "value"), rootName = root.data.name || "All", noun = hint<string>(ctx, "noun") ?? "items";
  // inks follow the top-level groups, biggest first; past six they share the rest colour
  const ci = (nd: d3.HierarchyCircularNode<Node>) => Math.max(0, root.children!.indexOf(nd.depth === 1 ? nd : nd.parent!));
  const ink = (nd: d3.HierarchyCircularNode<Node>) => (ci(nd) < 6 ? ctx.ink(ci(nd)) : ctx.rest);
  const g = svg.append("g").attr("transform", `translate(${W / 2},${H / 2})`);
  const bg = svg.insert("rect", ":first-child").attr("width", W).attr("height", H).style("fill", "transparent").style("cursor", "zoom-out");
  const nodes = root.descendants().slice(1);
  const circle = g.selectAll("circle").data(nodes).join("circle")
    .style("fill", ink).style("fill-opacity", (nd) => (nd.depth === 1 ? 0.14 : 0.75)).style("stroke", (nd) => (nd.depth === 1 ? ink(nd) : "var(--surface)")).attr("stroke-width", (nd) => (nd.depth === 1 ? 1.5 : 0.6))
    .style("cursor", (nd) => (nd.depth === 1 ? "zoom-in" : "pointer"));
  const label = g.append("g").style("pointer-events", "none").attr("text-anchor", "middle").selectAll("g").data(nodes).join("g");
  const lname = label.append("text").attr("class", "lab").style("font-weight", (nd) => (nd.depth === 1 ? 800 : 600)).style("fill", "var(--fg)")
    .style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", 3).text((nd) => nd.data.name);
  const lval = label.append("text").attr("class", "v").attr("dy", "1.2em").style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", 3)
    .text((nd) => `${f.short(nd.value!)} · ${((nd.value! / total) * 100).toFixed(1)}%`);
  let focus = root as d3.HierarchyCircularNode<Node>, view: [number, number, number] = [root.x, root.y, root.r * 2];
  const zoomTo = (v: [number, number, number]) => {
    const k = W / v[2]; view = v;
    circle.attr("transform", (nd) => `translate(${(nd.x - v[0]) * k},${(nd.y - v[1]) * k})`).attr("r", (nd) => nd.r * k);
    label.attr("transform", (nd) => {
      // continents sit their names at the top of their circle at the root view; countries in the middle
      const top = nd.depth === 1 && focus === root ? -nd.r * k + 26 : 0;
      return `translate(${(nd.x - v[0]) * k},${(nd.y - v[1]) * k + top})`;
    });
    // show a label only if the circle is big enough to hold it, and it belongs to the current view
    label.style("display", (nd) => { const rk = nd.r * k, w = nd.data.name.length * 3.6 * Math.min(1.4, Math.max(0.85, rk / 30));
      return (focus === root ? (nd.depth === 1 || (nd.depth === 2 && rk > 24 && w < rk)) : (nd.parent === focus && rk > 15 && w < rk * 1.05)) ? null : "none"; });
    lname.style("font-size", (nd) => `${nd.depth === 1 ? 13 : Math.min(15, Math.max(9.5, nd.r * k / 3.6))}px`);
    lval.style("font-size", (nd) => `${nd.depth === 1 ? 10 : Math.min(11, Math.max(8.5, nd.r * k / 5))}px`).style("display", (nd) => (nd.depth === 1 || nd.r * k > 34 ? null : "none"));
  };
  const zoom = (target: d3.HierarchyCircularNode<Node>) => {
    focus = target; ctx.sound.whoosh();
    const t = svg.transition().duration(dur(ctx, 750)).ease(d3.easeCubicInOut);
    const i = d3.interpolateZoom(view, [target.x, target.y, target.r * 2.15]);
    t.tween("zoom", () => (s: number) => zoomTo(i(s) as [number, number, number]));
    circle.transition(t as any).style("fill-opacity", (nd) => (nd.depth === 1 ? (target === root ? 0.14 : nd === target ? 0.08 : 0.04) : target === root || nd.parent === target ? 0.75 : 0.15));
    ctx.detail({ label: target === root ? rootName : target.data.name, value: f(target.value!), note: target === root ? "click a group to zoom in" : `${((target.value! / total) * 100).toFixed(0)}% of the total · click outside to zoom out` });
  };
  zoomTo([root.x, root.y, root.r * 2]);
  circle.filter((nd) => nd.depth === 1).on("click.zoom", (e, nd) => { e.stopPropagation(); if (focus !== nd) zoom(nd); });
  circle.filter((nd) => nd.depth === 2).on("click.zoom", (e, nd) => { e.stopPropagation(); if (focus !== nd.parent) zoom(nd.parent!); });
  bg.on("click", () => focus !== root && zoom(root as d3.HierarchyCircularNode<Node>));
  bind(ctx, circle, (nd) => ({ label: nd.data.name, value: f(nd.value!), note: nd.depth === 1 ? `${((nd.value! / total) * 100).toFixed(1)}% of the total; ${nd.children?.length ?? 0} ${noun}` : `${((nd.value! / nd.parent!.value!) * 100).toFixed(1)}% of ${nd.parent!.data.name}` }), (nd) => Math.min(5, ci(nd)));
  const conts = root.children! as d3.HierarchyCircularNode<Node>[];
  ctx.play(conts.length + 1, (i) => zoom(i < conts.length ? conts[i] : (root as d3.HierarchyCircularNode<Node>)), [...conts.map((c) => c.data.name), rootName]);
  ctx.onEnter(() => {
    circle.attr("r", 0).transition().duration(dur(ctx, 700)).delay((nd) => (nd.depth === 1 ? 0 : 350 + ci(nd) * 60)).ease(d3.easeBackOut.overshoot(1.3)).attr("r", (nd) => nd.r * (W / view[2]));
    label.style("opacity", 0).transition().delay(dur(ctx, 900)).duration(dur(ctx, 400)).style("opacity", 1);
    d3.timeout(() => ctx.sound.chime(), dur(ctx, 900));
  });
};
export default render;
