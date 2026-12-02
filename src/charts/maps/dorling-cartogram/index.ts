import * as d3 from "d3";
import { feature } from "topojson-client";
import world from "world-atlas/countries-110m.json";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, dur, num, fillRow } from "../../../lib/kit";

type Row = { id: string; name: string; twh: number };
// the largest "round" number (1, 2, 2.5, 4, 5 × 10ⁿ) not above v, for the key's reference circles
const niceFloor = (v: number) => { const p = 10 ** Math.floor(Math.log10(v)); return ([5, 4, 2.5, 2, 1].find((m) => m * p <= v) ?? 1) * p; };

// phones (docs/mobile.md): a ranked list under the drawing, each name above its bar and the value at the bar's end (a helper kept in this file)
const phoneList = <T,>(ctx: Ctx, g: d3.Selection<any, any, any, any>, rows: T[], o: { y: number; W: number; RH: number; head?: string; name: (r: T) => string; v: (r: T) => number; text: (r: T) => string; fill: (r: T) => string; info: (r: T) => { label: string; value: string; note?: string } }) => {
  const m = d3.max(rows, (r) => Math.abs(o.v(r))) || 1, bw = (r: T) => Math.max(2, (Math.abs(o.v(r)) / m) * (o.W - 74)), L = g.append("g");
  if (o.head) L.append("text").attr("class", "lab").attr("x", 2).attr("y", o.y - 10).style("font-weight", 700).text(o.head);
  const row = L.selectAll("g").data(rows).join("g").attr("transform", (_r, i) => `translate(0,${o.y + i * o.RH})`);
  row.append("rect").attr("width", o.W).attr("height", o.RH).style("fill", "transparent");
  row.append("text").attr("class", "lab").attr("x", 2).attr("y", o.RH * 0.42).style("font-size", "12px").text(o.name);
  row.append("rect").attr("x", 2).attr("y", o.RH * 0.5).attr("height", o.RH * 0.36).attr("rx", 3).attr("width", bw).style("fill", o.fill);
  const inside = (r: T) => bw(r) > o.W - 150; // a long bar carries its value inside its end
  row.append("text").attr("class", "v").attr("x", (r) => (inside(r) ? bw(r) - 4 : bw(r) + 8)).attr("y", o.RH * 0.68 + 4).attr("text-anchor", (r) => (inside(r) ? "end" : "start")).style("fill", (r) => (inside(r) ? "var(--fg)" : null)).style("font-size", "12px").text(o.text);
  bind(ctx, row, o.info, (_r, ) => 0);
  return row;
};
const render: ChartRender = (ctx) => {
  // phones (docs/mobile.md): the circles at 340 wide with only the big ones named, then the top countries as a list
  const d = ctx.data as Row[], total = d3.sum(d, (r) => r.twh), narrow = ctx.width < 520, W = narrow ? 340 : 600, H = narrow ? 200 : 340, NL = 7, LT = H + 74;
  const RH = narrow ? fillRow(ctx, W, NL, LT + 6, 36, 60) : 0, g = ctx.svg(W, narrow ? LT + NL * RH + 6 : H + 26);
  const land = (feature(world as any, (world as any).objects.countries) as any).features.filter((f: any) => f.id !== "010");
  const proj = d3.geoEqualEarth().fitExtent([[10, 10], [W - 10, H - 10]], { type: "FeatureCollection", features: land } as any), path = d3.geoPath(proj);
  const ghost = g.append("path").attr("d", path({ type: "FeatureCollection", features: land } as any)!).style("fill", "var(--hl)");
  const f = num(ctx, "twh"), max = d3.max(d, (r) => r.twh) || 1, r = d3.scaleSqrt().domain([0, max]).range([0, 62 * W / 600]);
  // each circle starts at its country's centre, then a collide force nudges neighbours apart
  const nodes = d.map((row, i) => { const f = land.find((x: any) => x.id === row.id); const [x, y] = f ? path.centroid(f) : [W / 2, H / 2]; return { ...row, i, r: Math.max(2, r(row.twh)), x, y, x0: x, y0: y }; });
  const sim = d3.forceSimulation(nodes as any).force("x", d3.forceX((n: any) => n.x0).strength(0.12)).force("y", d3.forceY((n: any) => n.y0).strength(0.12)).force("c", d3.forceCollide((n: any) => n.r + 0.8).iterations(3)).stop();
  for (let k = 0; k < 300; k++) sim.tick();
  nodes.forEach((n) => { n.x = Math.max(n.r, Math.min(W - n.r, n.x)); n.y = Math.max(n.r, Math.min(H - n.r, n.y)); });
  const node = g.append("g").selectAll("g").data(nodes).join("g").attr("transform", (n) => `translate(${n.x},${n.y})`);
  const circ = node.append("circle").attr("r", (n) => n.r).style("fill", (n) => (n.i === 0 ? ctx.ink(4) : ctx.ink(2))).style("fill-opacity", (n) => (n.i === 0 ? 0.95 : 0.75)).style("stroke", "var(--surface)").attr("stroke-width", 1);
  node.filter((n) => n.r >= (narrow ? 15 : 13)).append("text").attr("text-anchor", "middle").attr("y", (n) => (n.r > 22 ? -1 : 3)).style("fill", "var(--surface)").style("font-weight", 700).style("pointer-events", "none")
    .style("font-size", (n) => `${narrow ? 11 : Math.min(14, Math.max(8.5, n.r / 3))}px`).text((n) => { const nm = n.name === "United States" ? "USA" : n.name === "United Kingdom" ? "UK" : n.name; return nm.length <= n.r / (narrow ? 3.9 : 3.4) ? nm : nm.slice(0, 3).toUpperCase(); });
  node.filter((n) => n.r > (narrow ? 1e9 : 22)).append("text").attr("class", "v").attr("text-anchor", "middle").attr("y", 13).style("fill", "var(--surface)").style("pointer-events", "none").style("font-size", "10px").text((n) => f(n.twh));
  const info = (n: Row) => ({ label: n.name, value: f(n.twh), note: `${(n.twh / total * 100).toFixed(1)} in every 100 of these ${d.length} countries' total` });
  bind(ctx, node, info, (n) => Math.min(5, n.i >> 2));
  node.on("pointerenter.up", function () { d3.select(this).raise().select("circle").attr("stroke-width", 2.5); }).on("pointerleave.up", function () { d3.select(this).select("circle").attr("stroke-width", 1); });
  // key: three nested reference circles in the empty South Pacific, bottom-aligned
  const kx = narrow ? 30 : 52, kb = H - 4, keyG = g.append("g").style("pointer-events", "none");
  [...new Set([niceFloor(max / 2), niceFloor(max / 8), niceFloor(max / 32)])].forEach((v) => { const rr = r(v); keyG.append("circle").attr("cx", kx).attr("cy", kb - rr).attr("r", rr).style("fill", "none").style("stroke", "var(--muted)").attr("stroke-dasharray", "2 2");
    keyG.append("line").attr("x1", kx).attr("x2", kx + 52).attr("y1", kb - 2 * rr).attr("y2", kb - 2 * rr).style("stroke", "var(--muted)").attr("stroke-width", 0.5);
    keyG.append("text").attr("class", "v").attr("x", kx + 55).attr("y", kb - 2 * rr + 3).style("font-size", narrow ? "11px" : "9.5px").text(f(v)); });
  if (narrow) ["Circle area is each country's amount;", "circles sit near their country."].forEach((t, i) => g.append("text").attr("x", 2).attr("y", H + 20 + i * 17).style("font-size", "12px").text(t));
  else g.append("text").attr("x", 6).attr("y", H + 20).style("font-size", "10.5px").text("Circle area is each country's amount; circles sit near their country.");
  if (narrow) phoneList(ctx, g, nodes.slice(0, NL), { y: LT, W, RH, head: "The biggest", name: (n) => n.name, v: (n) => n.twh, text: (n) => f.short(n.twh), fill: (n) => (n.i === 0 ? ctx.ink(4) : ctx.ink(2)), info });
  const top = nodes.slice(0, 10);
  ctx.play(top.length, (i) => { node.style("opacity", (n) => (n === top[i] ? 1 : 0.25)); ctx.detail(info(top[i])); }, top.map((n) => n.name));
  ctx.onEnter(() => {
    // the map fades, and every country swells from its own centre into its circle
    ghost.style("opacity", 1).transition().delay(dur(ctx, 300)).duration(dur(ctx, 900)).style("opacity", 0.5);
    node.attr("transform", (n) => `translate(${n.x0},${n.y0})`).transition().delay((n) => (d.length - n.i) * dur(ctx, 12)).duration(dur(ctx, 900)).ease(d3.easeCubicInOut).attr("transform", (n) => `translate(${n.x},${n.y})`);
    circ.attr("r", 1).transition().delay((n) => (d.length - n.i) * dur(ctx, 12)).duration(dur(ctx, 900)).ease(d3.easeBackOut.overshoot(1.2)).attr("r", (n) => n.r);
    ctx.sound.whoosh();
  });
};
export default render;
