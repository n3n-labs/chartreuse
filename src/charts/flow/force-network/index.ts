import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint } from "../../../lib/kit";

type N = { id: string; name: string; group: string; population: number | null; borders: number; i: number; r: number; size: number; deg: number; x: number; y: number; vx?: number; vy?: number; fx?: number | null; fy?: number | null };
type Data = { groups?: string[]; nodes: (Omit<N, "i" | "r" | "x" | "y" | "size" | "deg" | "borders" | "population"> & Record<string, unknown>)[]; links: ([number | string, number | string] | { source: number | string; target: number | string })[] };

const rng = (s: number) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)), ((s ^= s >>> 16) >>> 0) / 4294967296);

const render: ChartRender = (ctx) => {
  const D = ctx.data as Data, W = 600, H = 520, g = ctx.svg(W, H), rand = rng(11);
  // size: the hint "size" names a number field, else population, else the nodes' first number field; none: size by links
  const skip = new Set(["id", "name", "group", "borders", "x", "y"]), sizeKey = hint<string>(ctx, "size") ?? (D.nodes.some((n) => "population" in n) ? "population" : Object.keys(D.nodes.find((n) => Object.entries(n).some(([k, v]) => !skip.has(k) && typeof v === "number")) ?? {}).find((k) => !skip.has(k) && D.nodes.some((n) => typeof n[k] === "number")));
  const nodes: N[] = D.nodes.map((n, i) => ({ ...n, id: String(n.id ?? n.name), name: String(n.name ?? n.id), group: String(n.group ?? ""), i, size: 0, deg: 0, r: 0, x: W / 2 + (rand() - 0.5) * 300, y: H / 2 + (rand() - 0.5) * 300 }) as N);
  // links: pairs or {source, target}, each a node index or a node's id or name
  const find = new Map<string, N>(); nodes.forEach((n) => { find.set(n.name, n); find.set(n.id, n); });
  const at = (x: number | string) => (typeof x === "number" ? nodes[x] : find.get(String(x)));
  const links = D.links.map((l) => (Array.isArray(l) ? l : [l.source, l.target])).map(([s, t]) => ({ source: at(s)!, target: at(t)! })).filter((l) => l.source && l.target && l.source !== l.target);
  const nbr = new Map<N, Set<N>>(nodes.map((n) => [n, new Set()])); links.forEach((l) => { nbr.get(l.source)!.add(l.target); nbr.get(l.target)!.add(l.source); });
  nodes.forEach((n) => { n.deg = nbr.get(n)!.size; const v = sizeKey ? (n as unknown as Record<string, unknown>)[sizeKey] : n.deg; n.size = typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 0; });
  const r = d3.scaleSqrt().domain([0, d3.max(nodes, (n) => n.size) || 1]).range([3.5, 26]); nodes.forEach((n) => (n.r = r(n.size)));
  // groups: the data's list, else in order of first use; inks for six, the rest after
  const groups = D.groups ?? [...new Set(nodes.map((n) => n.group))], gi = (n: N) => groups.indexOf(n.group), paint = (n: N | number) => { const i = typeof n === "number" ? n : gi(n); return i >= 0 && i < 6 ? ctx.ink(i) : ctx.rest; };
  // groups pull gently towards a home: from the hint "homes" ("Group x y; …", fractions of the frame) so the example reads like a
  // loose map, otherwise evenly round an ellipse
  const homes = new Map(String(hint<string>(ctx, "homes") ?? "").split(";").map((s) => s.trim().match(/^(.*\S)\s+([\d.]+)\s+([\d.]+)$/)).filter(Boolean).map((m) => [m![1], [W * +m![2], H * +m![3]] as [number, number]]));
  const home: Record<string, [number, number]> = Object.fromEntries(groups.map((gr, i) => { const a = (i / groups.length) * 2 * Math.PI - Math.PI / 2;
    return [gr, homes.get(gr) ?? [W / 2 + Math.cos(a) * W * 0.28, H / 2 + Math.sin(a) * H * 0.3]]; }));
  const fp = num(ctx, sizeKey ?? "borders"), fb = num(ctx, "borders"), linkWord = hint<string>(ctx, "links") ?? "links", noun = hint<string>(ctx, "noun") ?? "nodes";
  const deg = (n: N) => (fb.word === linkWord ? fb(n.deg) : `${n.deg} ${linkWord}`);
  const spread = Math.max(1, 55 / nodes.length); // the forces are tuned at the example's 55 nodes; fewer push further apart to fill the frame
  const sim = d3.forceSimulation(nodes as any)
    .force("link", d3.forceLink(links as any).distance((l: any) => l.source.r + l.target.r + 16 * spread).strength(0.6))
    .force("charge", d3.forceManyBody().strength(-85 * spread))
    .force("x", d3.forceX((n: any) => (home[n.group] ?? [W / 2, H / 2])[0]).strength(0.07)).force("y", d3.forceY((n: any) => (home[n.group] ?? [W / 2, H / 2])[1]).strength(0.12))
    .force("collide", d3.forceCollide((n: any) => n.r + 3)).stop();
  for (let k = 0; k < 400; k++) sim.tick();
  const clamp = () => nodes.forEach((n) => { n.x = Math.max(n.r + 4, Math.min(W - n.r - 4, n.x)); n.y = Math.max(n.r + 30, Math.min(H - n.r - 14, n.y)); });
  clamp();

  // key: 118 apart when they fit on one line, else as wide as each name, wrapping; past six inks one "other" swatch
  const keys = groups.length > 6 ? [...groups.slice(0, 6), hint<string>(ctx, "other") ?? "other"] : groups.filter((gr) => gr);
  // each entry is at least as wide as its drawn name: on a phone the core sets text larger (src/lib/textfit.ts), so the key is laid
  // out again whenever its names change size
  const est = (k: string) => (keys.length * 118 <= W - 8 ? 118 : 26 + k.length * 6.2);
  const key = g.append("g").attr("transform", "translate(8,12)").selectAll("g").data(keys).join("g");
  key.append("circle").attr("r", 5).attr("cy", -4).style("fill", (_d, i) => paint(i)); const keyText = key.append("text").attr("class", "lab").attr("x", 10).style("font-size", "11px").text((d) => d);
  const flowKey = () => { let x = 0, row = 0; const tb = keyText.nodes().map((t) => { try { return t.getBBox(); } catch { return null; } }), pitch = Math.max(16, ...tb.map((b) => (b ? b.height * 1.15 : 0)));
    key.attr("transform", (k, i) => { const w = Math.max(est(k), tb[i] ? 10 + tb[i]!.width + 14 : 0); if (x + w > W - 8 && x) { x = 0; row++; } const at = `translate(${x},${row * pitch})`; x += w; return at; }); };
  flowKey();
  if (typeof MutationObserver !== "undefined") { const mo = new MutationObserver(() => { if (!g.node()!.isConnected) return mo.disconnect(); flowKey(); }); keyText.each(function () { mo.observe(this, { attributes: true, attributeFilter: ["style"] }); }); }

  const link = g.append("g").selectAll("line").data(links).join("line").style("stroke", "var(--muted)").style("stroke-opacity", 0.35).attr("stroke-width", 1.2);
  const node = g.append("g").selectAll("g").data(nodes).join("g");
  const dot = node.append("circle").attr("r", (n) => n.r).style("fill", (n) => paint(n)).style("stroke", "var(--surface)").attr("stroke-width", 1.5);
  // islands get a dashed ring: no links at all
  node.filter((n) => !n.deg).append("circle").attr("r", (n) => n.r + 4).style("fill", "none").style("stroke", (n) => paint(n)).attr("stroke-dasharray", "2 3").style("opacity", 0.8);
  // label the most populous ~fifth and the two best connected, whatever the units
  const byPop = nodes.map((n) => n.size).sort(d3.descending), byB = nodes.map((n) => n.deg).sort(d3.descending);
  const popCut = byPop[Math.max(0, Math.round(nodes.length * 0.18) - 1)] || Infinity, bCut = byB[Math.min(1, byB.length - 1)] || Infinity;
  const big = (n: N) => (n.size >= popCut && n.size > 0) || (n.deg >= bCut && n.deg > 0);
  const labG = g.append("g").style("pointer-events", "none");
  const lab = labG.selectAll("text").data(nodes.filter(big)).join("text").attr("class", "lab").attr("text-anchor", "middle").attr("y", (n) => n.r + 12).style("font-weight", 600).style("font-size", "11px")
    .style("paint-order", "stroke").style("stroke", "var(--surface)").attr("stroke-width", 3).text((n) => n.name);
  const draw = () => { link.attr("x1", (l) => l.source.x).attr("y1", (l) => l.source.y).attr("x2", (l) => l.target.x).attr("y2", (l) => l.target.y); node.attr("transform", (n) => `translate(${n.x},${n.y})`); lab.attr("transform", (n) => `translate(${n.x},${n.y})`); };
  draw();
  sim.on("tick", () => { clamp(); draw(); });

  const light = (n: N | null) => { const s = n ? nbr.get(n)! : null;
    node.style("opacity", (m) => (!n || m === n || s!.has(m) ? 1 : 0.18)); lab.style("opacity", (m) => (!n || m === n || s!.has(m) ? 1 : 0.18)); link.style("stroke-opacity", (l) => (!n ? 0.35 : l.source === n || l.target === n ? 0.95 : 0.06)).style("stroke", (l) => (n && (l.source === n || l.target === n) ? paint(n) : "var(--muted)")); };
  bind(ctx, node, (n) => ({ label: n.name, value: n.deg ? deg(n) : `no ${linkWord}`, note: [...nbr.get(n)!].map((m) => m.name).join(", ") || (n.size && sizeKey ? fp(n.size) : "") }), (n) => Math.min(5, Math.max(0, gi(n))));
  node.on("pointerenter.f", (_e, n) => light(n)).on("pointerleave.f", () => light(null));

  // drag a country: the network follows, then settles
  node.call(d3.drag<SVGGElement, N>()
    .on("start", (e, n) => { if (!e.active) sim.alphaTarget(0.25).restart(); n.fx = n.x; n.fy = n.y; ctx.sound.pop(Math.min(5, Math.max(0, gi(n)))); })
    .on("drag", (e, n) => { const p = d3.pointer(e.sourceEvent, g.node()); n.fx = p[0]; n.fy = p[1]; })
    .on("end", (e, n) => { if (!e.active) sim.alphaTarget(0); n.fx = null; n.fy = null; ctx.sound.plink(0.5); }) as any);


  // settle in once: start from a small cluster and let the forces open it out
  ctx.onEnter(() => { if (ctx.reduced) return; nodes.forEach((n) => { n.x = W / 2 + (n.x - W / 2) * 0.3; n.y = H / 2 + (n.y - H / 2) * 0.3; }); draw();
    dot.attr("r", 0).transition().duration(dur(ctx, 700)).delay((_n, i) => i * 12).attr("r", (n) => n.r); lab.style("opacity", 0).transition().delay(dur(ctx, 900)).duration(400).style("opacity", 1);
    sim.alpha(0.6).restart(); ctx.sound.whoosh(); });
  return () => { sim.stop(); };
};
export default render;
