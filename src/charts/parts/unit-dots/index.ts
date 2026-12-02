import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint, fillH } from "../../../lib/kit";

type Quake = { place: string; mag: number; depth: number; date: string; tsunami: number };
type Node = Quake & { i: number; r: number; x: number; y: number; vx?: number; vy?: number };

type Band = { unit: string; cuts: number[]; labels: string[] };

const render: ChartRender = (ctx) => {
  const quakes = ctx.data as Quake[], fm = num(ctx, "mag"), fd = num(ctx, "depth"), bands = hint<Record<string, Band>>(ctx, "bands") || {};
  // three bands per number field: the meta's own cuts while the field keeps its unit, else the data's thirds
  const band = (key: "mag" | "depth", f: typeof fm, upper: boolean) => {
    const h = bands[key], vs = quakes.map((q) => q[key]).sort(d3.ascending);
    if (h && h.unit === f.unit) return { groups: h.labels, of: (q: Quake) => (upper ? (q[key] > h.cuts[1] ? 2 : q[key] >= h.cuts[0] ? 1 : 0) : q[key] >= h.cuts[1] ? 2 : q[key] >= h.cuts[0] ? 1 : 0) };
    const c = [d3.quantileSorted(vs, 1 / 3) ?? 0, d3.quantileSorted(vs, 2 / 3) ?? 0];
    return { groups: [`under ${f(c[0])}`, `${f.short(c[0])} to ${f(c[1])}`, `${f(c[1])} and up`], of: (q: Quake) => (q[key] >= c[1] ? 2 : q[key] >= c[0] ? 1 : 0) };
  };
  // Three ways to sort the same dots. Each returns the group index of a quake.
  const VIEWS: { name: string; groups: string[]; of: (q: Quake) => number }[] = [
    { name: "Magnitude", ...band("mag", fm, false) },
    { name: "Depth", ...band("depth", fd, true) },
    { name: "Season", groups: ["Jan to Mar", "Apr to Jun", "Jul to Sep", "Oct to Dec"], of: (q) => Math.floor((+q.date.slice(5, 7) - 1) / 3) },
  ];
  // dot size grows with the value across the data's range (4.5 to 9.3 px for magnitudes 6 to 7.5 in the example)
  const [m0, m1] = d3.extent(quakes, (q) => q.mag) as [number, number], rOf = (m: number) => 4.5 + ((m - m0) / (m1 - m0 || 1)) * 4.8;
  // phones (docs/mobile.md): a 340-wide, taller drawing so the groups have room side by side
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, H = narrow ? fillH(ctx, 340, 440, 620) : 360, cy = narrow ? 90 + (H - 90) / 2 : 200, g = ctx.svg(W, H);
  const nodes: Node[] = quakes.map((q, i) => ({ ...q, i, r: rOf(q.mag), x: W / 2 + Math.cos(i) * 60, y: cy + Math.sin(i * 1.7) * 60 }));
  let view = 0;
  const cx = (k: number, n: number) => (narrow ? 8 : 40) + ((W - (narrow ? 16 : 80)) * (k + 0.5)) / n;
  const sim = d3.forceSimulation<Node>(nodes).force("x", d3.forceX<Node>((n) => cx(VIEWS[view].of(n), VIEWS[view].groups.length)).strength(0.09))
    .force("y", d3.forceY<Node>(cy).strength(0.08)).force("c", d3.forceCollide<Node>((n) => n.r + 1.2).iterations(2)).alphaDecay(0.03).stop();
  for (let k = 0; k < 260; k++) sim.tick();

  const head = g.append("g");
  const dot = g.append("g").selectAll("circle").data(nodes).join("circle").attr("cx", (n) => n.x).attr("cy", (n) => n.y).attr("r", (n) => n.r)
    .style("fill", (n) => ctx.ink(VIEWS[view].of(n))).style("stroke", "var(--surface)").attr("stroke-width", 1);
  const strong = nodes.reduce((a, b) => (b.mag > a.mag ? b : a));
  const ring = g.append("circle").attr("r", strong.r + 5).style("fill", "none").style("stroke", "var(--fg)").attr("stroke-width", 1.2).attr("stroke-dasharray", "2 3");
  const ringLab = g.append("text").attr("class", "lab").attr("text-anchor", "middle").style("font-size", "11px").text(`Strongest: ${fm.short(strong.mag)}, ${strong.place.replace(/^\d{4} | Earthquake$/g, "")}`);
  const placeRing = () => { ring.attr("cx", strong.x).attr("cy", strong.y);
    // keep the note inside the drawing: clamp by its own width, and put it above the dot when there is no room below
    const hw = ((ringLab.node() as SVGTextElement).getComputedTextLength?.() || 200) / 2 + 4, below = strong.y + strong.r + 20;
    ringLab.attr("x", Math.max(hw, Math.min(W - hw, strong.x))).attr("y", below <= H - 4 ? below : strong.y - strong.r - 10); };
  placeRing();

  const heads = () => {
    const v = VIEWS[view], counts = v.groups.map((_s, k) => nodes.filter((n) => v.of(n) === k).length);
    const h = head.selectAll<SVGGElement, string>("g").data(v.groups, (s) => s).join((en) => { const e = en.append("g"); e.append("text").attr("class", "big").attr("y", 0).style("font-size", "28px"); e.append("text").attr("class", "lab").attr("y", 24); return e; });
    h.attr("transform", (_s, k) => `translate(${cx(k, v.groups.length)},48)`).attr("text-anchor", "middle");
    h.select("text.big").text((_s, k) => counts[k]);
    h.select("text.lab").text((s) => s);
    if (!ctx.reduced) h.style("opacity", 0).transition().duration(400).style("opacity", 1);
  };
  heads();

  const info = (n: Node) => ({ label: n.place, value: `Magnitude ${fm.short(n.mag)}`, note: `${n.date} · ${fd(n.depth)} deep${n.tsunami ? " · tsunami alert issued" : ""}` });
  bind(ctx, dot, info, (n) => VIEWS[view].of(n));
  sim.on("tick", () => { dot.attr("cx", (n) => n.x).attr("cy", (n) => n.y); placeRing(); });

  const regroup = (k: number) => {
    view = k; (sim.force("x") as d3.ForceX<Node>).x((n) => cx(VIEWS[view].of(n), VIEWS[view].groups.length)); // forceX caches targets, so set them again
    buttons.forEach((b, j) => b.setAttribute("aria-pressed", String(j === k)));
    dot.transition().duration(dur(ctx, 400)).style("fill", (n) => ctx.ink(VIEWS[view].of(n)));
    heads();
    if (ctx.reduced) { sim.stop(); for (let t = 0; t < 260; t++) sim.tick(); dot.attr("cx", (n) => n.x).attr("cy", (n) => n.y); placeRing(); }
    else { ctx.sound.whoosh(); sim.alpha(0.9).restart(); }
  };
  const buttons = VIEWS.map((v, k) => ctx.button(v.name, () => regroup(k), k === 0));
  ctx.play(VIEWS.length, (k) => regroup(k), VIEWS.map((v) => v.name));

  ctx.onEnter(() => {
    // dots burst out of one cluster and settle into their groups
    nodes.forEach((n) => { n.y = 80 + Math.random() * 40; n.x = W / 2 + (Math.random() - 0.5) * 80; });
    dot.attr("cx", (n) => n.x).attr("cy", (n) => n.y);
    sim.alpha(1).restart();
    let first = true; sim.on("end.sound", () => { if (first) { ctx.sound.chime(); first = false; } });
  });
  return () => sim.stop();
};
export default render;
