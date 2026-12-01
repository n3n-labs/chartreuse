import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Data = { package: string; version: string; modules: { id: string; version: string }[]; links: [string, string][] };
type N = { id: string; version: string; ins: string[]; outs: string[]; axis: number; rank: number; x: number; y: number };

// three axes: modules that only use others, modules both used and using, modules only used
const AXES = [
  { name: "Uses others only", angle: 150, labRot: 60, note: "builds on other modules; nothing in D3 depends on it" },
  { name: "Uses and is used", angle: -90, labRot: 0, note: "a middle layer: used by some modules, uses others" },
  { name: "Used by others only", angle: 30, labRot: -60, note: "a foundation: depends on no other D3 module" },
];

const render: ChartRender = (ctx) => {
  const D = ctx.data as Data, W = 600, H = 520, cx = 300, cy = 296, r0 = 30, r1 = 262;
  const g = ctx.svg(W, H), short = (s: string) => s.replace(/^d3-/, "");
  const nodes: N[] = D.modules.map((m) => ({ ...m, ins: D.links.filter((l) => l[1] === m.id).map((l) => l[0]), outs: D.links.filter((l) => l[0] === m.id).map((l) => l[1]), axis: -1, rank: 0, x: 0, y: 0 }));
  nodes.forEach((n) => (n.axis = n.ins.length && n.outs.length ? 1 : n.outs.length ? 0 : n.ins.length ? 2 : -1));
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const pt = (axis: number, r: number) => { const a = (AXES[axis].angle * Math.PI) / 180; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; };
  AXES.forEach((_a, k) => { const on = nodes.filter((n) => n.axis === k).sort((a, b) => b.ins.length + b.outs.length - (a.ins.length + a.outs.length) || a.id.localeCompare(b.id));
    const step = (r1 - r0) / Math.max(on.length, 1); on.forEach((n, i) => { n.rank = r0 + step * (i + 0.5); [n.x, n.y] = pt(k, n.rank); }); });
  const placed = nodes.filter((n) => n.axis >= 0), alone = nodes.filter((n) => n.axis < 0);
  const links = D.links.map(([s, t]) => ({ s: byId.get(s)!, t: byId.get(t)! }));
  // curved link between two axes: a quadratic through a point pulled towards the centre
  const linkPath = (l: { s: N; t: N }) => { const mx = (l.s.x + l.t.x) / 2, my = (l.s.y + l.t.y) / 2, k = l.s.axis === l.t.axis ? -0.5 : 0.35;
    return `M${l.s.x},${l.s.y}Q${mx + (cx - mx) * k},${my + (cy - my) * k} ${l.t.x},${l.t.y}`; };

  // axes
  AXES.forEach((a, k) => { const [x0, y0] = pt(k, r0 - 8), [x1, y1] = pt(k, r1 + 4);
    g.append("line").attr("x1", x0).attr("y1", y0).attr("x2", x1).attr("y2", y1).style("stroke", ctx.ink(k)).attr("stroke-width", 2).style("opacity", 0.5).attr("stroke-linecap", "round"); });
  const axLab = [[8, cy + 168, "start"], [cx - 14, 40, "end"], [W - 8, cy + 168, "end"]] as const;
  AXES.forEach((a, k) => g.append("text").attr("class", "lab").attr("x", axLab[k][0]).attr("y", axLab[k][1]).attr("text-anchor", axLab[k][2]).style("font-weight", 700).style("fill", ctx.ink(k)).text(a.name));

  const link = g.append("g").selectAll("path").data(links).join("path").attr("d", linkPath).style("fill", "none").style("stroke", (l) => ctx.ink(l.s.axis)).attr("stroke-width", 1.4).style("stroke-opacity", 0.5);
  const node = g.append("g").selectAll("g").data(placed).join("g").attr("transform", (n) => `translate(${n.x},${n.y})`);
  const dot = node.append("circle").attr("r", (n) => 3.5 + Math.sqrt(n.ins.length + n.outs.length) * 1.6).style("fill", (n) => ctx.ink(n.axis)).style("stroke", "var(--surface)").attr("stroke-width", 1.5);
  node.append("text").attr("class", "lab").attr("transform", (n) => `rotate(${AXES[n.axis].labRot})`).attr("x", (n) => (n.axis === 0 ? -10 : 10)).attr("y", 4)
    .attr("text-anchor", (n) => (n.axis === 0 ? "end" : "start")).style("font-size", "11px").style("paint-order", "stroke").style("stroke", "var(--surface)").attr("stroke-width", 3).text((n) => short(n.id));
  // the modules that stand alone, as a quiet row
  g.append("text").attr("class", "lab").attr("x", cx).attr("y", H - 10).attr("text-anchor", "middle").style("font-size", "11px").style("fill", "var(--muted)")
    .text(`Stand alone (no links): ${alone.map((n) => short(n.id)).join(", ")}`);

  const info = (n: N) => ({ label: `${n.id} ${n.version}`, value: `used by ${n.ins.length}, uses ${n.outs.length}`, note: [n.outs.length ? `uses ${n.outs.map(short).join(", ")}` : "", n.ins.length ? `used by ${n.ins.map(short).join(", ")}` : ""].filter(Boolean).join(" · ") });
  bind(ctx, node, info, (n) => n.axis * 2);
  bind(ctx, link, (l) => ({ label: `${short(l.s.id)} → ${short(l.t.id)}`, value: `${l.s.id} depends on ${l.t.id}` }), (l) => l.s.axis);
  const light = (n: N | null) => { link.style("stroke-opacity", (l) => (!n ? 0.5 : l.s === n || l.t === n ? 0.95 : 0.05)).attr("stroke-width", (l) => (n && (l.s === n || l.t === n) ? 2.4 : 1.4));
    node.style("opacity", (m) => (!n || m === n || n.ins.includes(m.id) || n.outs.includes(m.id) ? 1 : 0.25)); };
  node.on("pointerenter.f", (_e, n) => light(n)).on("pointerleave.f", () => light(null));

  ctx.play(AXES.length, (k) => { const on = placed.filter((n) => n.axis === k);
    node.style("opacity", (n) => (n.axis === k ? 1 : 0.25)); link.style("stroke-opacity", (l) => (l.s.axis === k || l.t.axis === k ? 0.8 : 0.05));
    ctx.detail({ label: AXES[k].name, value: `${on.length} modules`, note: AXES[k].note }); ctx.sound.tick(); }, AXES.map((a) => a.name));

  ctx.onEnter(() => {
    dot.attr("r", 0).transition().duration(dur(ctx, 450)).delay((n) => n.rank * 3).ease(d3.easeBackOut).attr("r", (n) => 3.5 + Math.sqrt(n.ins.length + n.outs.length) * 1.6);
    link.each(function (_l, i) { const p = this as SVGPathElement, len = p.getTotalLength();
      d3.select(p).attr("stroke-dasharray", `${len} ${len}`).attr("stroke-dashoffset", len).transition().delay(dur(ctx, 600 + i * 30)).duration(dur(ctx, 700)).attr("stroke-dashoffset", 0).on("end", () => d3.select(p).attr("stroke-dasharray", null)); });
    ctx.sound.chime();
  });
};
export default render;
