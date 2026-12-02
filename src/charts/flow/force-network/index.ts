import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint } from "../../../lib/kit";

type N = { id: string; name: string; group: string; population: number | null; borders: number; i: number; r: number; x: number; y: number; vx?: number; vy?: number; fx?: number | null; fy?: number | null };
type Data = { groups: string[]; nodes: Omit<N, "i" | "r" | "x" | "y">[]; links: [number, number][] };

const rng = (s: number) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)), ((s ^= s >>> 16) >>> 0) / 4294967296);

const render: ChartRender = (ctx) => {
  const D = ctx.data as Data, W = 600, H = 520, g = ctx.svg(W, H), rand = rng(11);
  const r = d3.scaleSqrt().domain([0, d3.max(D.nodes, (n) => n.population || 0)!]).range([3.5, 26]);
  const nodes: N[] = D.nodes.map((n, i) => ({ ...n, i, r: r(n.population || 0), x: W / 2 + (rand() - 0.5) * 300, y: H / 2 + (rand() - 0.5) * 300 }));
  const links = D.links.map(([s, t]) => ({ source: nodes[s], target: nodes[t] }));
  const nbr = new Map<N, Set<N>>(nodes.map((n) => [n, new Set()])); links.forEach((l) => { nbr.get(l.source)!.add(l.target); nbr.get(l.target)!.add(l.source); });
  const gi = (n: N) => D.groups.indexOf(n.group);
  // groups pull gently towards a home: from the hint "homes" ("Group x y; …", fractions of the frame) so the example reads like a
  // loose map, otherwise evenly round an ellipse
  const homes = new Map(String(hint<string>(ctx, "homes") ?? "").split(";").map((s) => s.trim().match(/^(.*\S)\s+([\d.]+)\s+([\d.]+)$/)).filter(Boolean).map((m) => [m![1], [W * +m![2], H * +m![3]] as [number, number]]));
  const home: Record<string, [number, number]> = Object.fromEntries(D.groups.map((gr, i) => { const a = (i / D.groups.length) * 2 * Math.PI - Math.PI / 2;
    return [gr, homes.get(gr) ?? [W / 2 + Math.cos(a) * W * 0.28, H / 2 + Math.sin(a) * H * 0.3]]; }));
  const fp = num(ctx, "population"), fb = num(ctx, "borders"), noun = hint<string>(ctx, "noun") ?? "nodes";
  const sim = d3.forceSimulation(nodes as any)
    .force("link", d3.forceLink(links as any).distance((l: any) => l.source.r + l.target.r + 16).strength(0.6))
    .force("charge", d3.forceManyBody().strength(-85))
    .force("x", d3.forceX((n: any) => home[n.group][0]).strength(0.07)).force("y", d3.forceY((n: any) => home[n.group][1]).strength(0.12))
    .force("collide", d3.forceCollide((n: any) => n.r + 3)).stop();
  for (let k = 0; k < 400; k++) sim.tick();
  const clamp = () => nodes.forEach((n) => { n.x = Math.max(n.r + 4, Math.min(W - n.r - 4, n.x)); n.y = Math.max(n.r + 30, Math.min(H - n.r - 14, n.y)); });
  clamp();

  // key
  const key = g.append("g").attr("transform", "translate(8,12)").selectAll("g").data(D.groups).join("g").attr("transform", (_d, i) => `translate(${i * 118},0)`);
  key.append("circle").attr("r", 5).attr("cy", -4).style("fill", (_d, i) => ctx.ink(i)); key.append("text").attr("class", "lab").attr("x", 10).style("font-size", "11px").text((d) => d);

  const link = g.append("g").selectAll("line").data(links).join("line").style("stroke", "var(--muted)").style("stroke-opacity", 0.35).attr("stroke-width", 1.2);
  const node = g.append("g").selectAll("g").data(nodes).join("g");
  const dot = node.append("circle").attr("r", (n) => n.r).style("fill", (n) => ctx.ink(gi(n))).style("stroke", "var(--surface)").attr("stroke-width", 1.5);
  // islands get a dashed ring: they border no one
  node.filter((n) => !n.borders).append("circle").attr("r", (n) => n.r + 4).style("fill", "none").style("stroke", (n) => ctx.ink(gi(n))).attr("stroke-dasharray", "2 3").style("opacity", 0.8);
  // label the most populous ~fifth and the two best connected, whatever the units
  const byPop = nodes.map((n) => n.population || 0).sort(d3.descending), byB = nodes.map((n) => n.borders).sort(d3.descending);
  const popCut = byPop[Math.max(0, Math.round(nodes.length * 0.18) - 1)] || Infinity, bCut = byB[Math.min(1, byB.length - 1)] || Infinity;
  const big = (n: N) => ((n.population || 0) >= popCut && (n.population || 0) > 0) || (n.borders >= bCut && n.borders > 0);
  const labG = g.append("g").style("pointer-events", "none");
  const lab = labG.selectAll("text").data(nodes.filter(big)).join("text").attr("class", "lab").attr("text-anchor", "middle").attr("y", (n) => n.r + 12).style("font-weight", 600).style("font-size", "11px")
    .style("paint-order", "stroke").style("stroke", "var(--surface)").attr("stroke-width", 3).text((n) => n.name);
  const draw = () => { link.attr("x1", (l) => l.source.x).attr("y1", (l) => l.source.y).attr("x2", (l) => l.target.x).attr("y2", (l) => l.target.y); node.attr("transform", (n) => `translate(${n.x},${n.y})`); lab.attr("transform", (n) => `translate(${n.x},${n.y})`); };
  draw();
  sim.on("tick", () => { clamp(); draw(); });

  const light = (n: N | null) => { const s = n ? nbr.get(n)! : null;
    node.style("opacity", (m) => (!n || m === n || s!.has(m) ? 1 : 0.18)); lab.style("opacity", (m) => (!n || m === n || s!.has(m) ? 1 : 0.18)); link.style("stroke-opacity", (l) => (!n ? 0.35 : l.source === n || l.target === n ? 0.95 : 0.06)).style("stroke", (l) => (n && (l.source === n || l.target === n) ? ctx.ink(gi(n)) : "var(--muted)")); };
  bind(ctx, node, (n) => ({ label: n.name, value: n.borders ? fb(n.borders) : `no ${fb.word || "links"}`, note: [...nbr.get(n)!].map((m) => m.name).join(", ") || (n.population ? fp(n.population) : "") }), (n) => gi(n));
  node.on("pointerenter.f", (_e, n) => light(n)).on("pointerleave.f", () => light(null));

  // drag a country: the network follows, then settles
  node.call(d3.drag<SVGGElement, N>()
    .on("start", (e, n) => { if (!e.active) sim.alphaTarget(0.25).restart(); n.fx = n.x; n.fy = n.y; ctx.sound.pop(gi(n)); })
    .on("drag", (e, n) => { const p = d3.pointer(e.sourceEvent, g.node()); n.fx = p[0]; n.fy = p[1]; })
    .on("end", (e, n) => { if (!e.active) sim.alphaTarget(0); n.fx = null; n.fy = null; ctx.sound.plink(0.5); }) as any);

  ctx.play(D.groups.length, (i) => { const grp = D.groups[i], ns = nodes.filter((n) => n.group === grp);
    node.style("opacity", (n) => (n.group === grp ? 1 : 0.15)); lab.style("opacity", (n) => (n.group === grp ? 1 : 0.15)); link.style("stroke-opacity", (l) => (l.source.group === grp || l.target.group === grp ? 0.8 : 0.05)).style("stroke", "var(--muted)");
    const top = ns.slice().sort((a, b) => b.borders - a.borders)[0];
    ctx.detail({ label: grp, value: `${ns.length} ${noun}`, note: `most ${fb.word || "links"}: ${top.name} (${fb.short(top.borders)})` }); ctx.sound.tick(); }, D.groups);

  // settle in once: start from a small cluster and let the forces open it out
  ctx.onEnter(() => { if (ctx.reduced) return; nodes.forEach((n) => { n.x = W / 2 + (n.x - W / 2) * 0.3; n.y = H / 2 + (n.y - H / 2) * 0.3; }); draw();
    dot.attr("r", 0).transition().duration(dur(ctx, 700)).delay((_n, i) => i * 12).attr("r", (n) => n.r); lab.style("opacity", 0).transition().delay(dur(ctx, 900)).duration(400).style("opacity", 1);
    sim.alpha(0.6).restart(); ctx.sound.whoosh(); });
  return () => { sim.stop(); };
};
export default render;
