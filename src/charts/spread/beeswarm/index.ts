import * as d3 from "d3";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, axisX, legend, dur, num, fillH, hint } from "../../../lib/kit";

type Row = { country: string; continent: string; tonnes: number };
type Data = { year: number; rows: Row[] };
type Node = Row & { x: number; y: number; tx: number; ci: number };

// groups come from the data: the hinted order first (the example's colours), new ones after in data order
const groupsOf = (names: string[], known: string[] = []) => { const u = [...new Set(names)]; return [...known.filter((k) => u.includes(k)), ...u.filter((k) => !known.includes(k))]; };
const inkOf = (ctx: Ctx, i: number) => (i < 6 ? ctx.ink(i) : ctx.rest); // six inks, then the resting colour
const fit = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s); // long names cut to the key's column

const render: ChartRender = (ctx) => {
  const { year, rows } = ctx.data as Data;
  const narrow = ctx.width < 520; // phones (docs/mobile.md): 340 wide and taller, the key in two rows, four callouts
  // the key: up to six groups by name, the rest share one "other" swatch; more rows when names are long or many
  const CONT = groupsOf(rows.map((r) => String(r.continent)), hint<string[]>(ctx, "groups")), keys = CONT.length > 6 ? [...CONT.slice(0, 6), "other"] : CONT;
  const slot = Math.max(narrow ? 108 : 98, d3.max(keys, (c) => fit(c, 18).length * 6 + 18)!), cols = Math.max(1, Math.floor(((narrow ? 340 : 600) - 6) / slot)), extra = Math.max(0, Math.ceil(keys.length / cols) - (narrow ? 2 : 1)) * 17;
  const W = narrow ? 340 : 600, H = (narrow ? fillH(ctx, 340, 460) : 330) + extra, L = 16, R = 16, mid = (narrow ? (H - extra + 46) / 2 - 10 : 168) + extra, rr = narrow ? 5 : 4.3, g = ctx.svg(W, H);
  const item = hint<string>(ctx, "item") ?? "item", short = hint<Record<string, string>>(ctx, "shortNames") ?? {};
  const f = num(ctx, "tonnes");
  // a log scale padded around the data (about 0.03 to 45 t for the example); zero and below sit at the left edge
  const pos = rows.map((r) => r.tonnes).filter((v) => v > 0), lo = (d3.min(pos) ?? 1) * 0.8, hi = (d3.max(pos) ?? 10) * 1.25;
  const x = d3.scaleLog().domain([lo, hi]).range([L, W - R]).clamp(true);
  // one dot per country, pushed apart so none overlap (computed once, so the swarm is the same on every visit)
  const nodes: Node[] = rows.map((r) => ({ ...r, tx: x(Math.max(lo, r.tonnes)), x: x(Math.max(lo, r.tonnes)), y: mid, ci: CONT.indexOf(String(r.continent)) }));
  const sim = d3.forceSimulation(nodes as any).force("x", d3.forceX((n: any) => n.tx).strength(1)).force("y", d3.forceY(mid).strength(0.06))
    .force("c", d3.forceCollide(rr + 0.7).iterations(3)).stop();
  for (let k = 0; k < 260; k++) sim.tick();
  // label the 1s and 3s of each power of ten (0.1, 0.3, 1, 3 …), whatever the data's range
  const lead = (v: number) => Math.round(+v / 10 ** Math.floor(Math.log10(+v) + 1e-9));
  axisX(g, x, H - 34, 6, (v) => (lead(v) === 1 || lead(v) === 3 ? f.short(+v) : ""));
  const med = d3.median(rows, (r) => r.tonnes)!, mright = x(med) > W - (narrow ? 150 : 170);
  g.append("line").attr("x1", x(med)).attr("x2", x(med)).attr("y1", (narrow ? 64 : 50) + extra).attr("y2", H - 40).style("stroke", "var(--fg)").attr("stroke-dasharray", "3 3").style("opacity", 0.6);
  g.append("text").attr("class", "lab").attr("x", x(med) + (mright ? -5 : 5)).attr("y", (narrow ? 72 : 58) + extra).attr("text-anchor", mright ? "end" : "start").style("font-size", "11px").text(`median ${item} ${f(med)}`);
  if (narrow || keys.length > 6 || slot > 98) { const k = g.append("g").selectAll("g").data(keys).join("g").attr("transform", (_c, i) => `translate(${L + (i % cols) * slot},${16 + Math.floor(i / cols) * 17})`);
    k.append("rect").attr("width", 10).attr("height", 10).attr("rx", 3).attr("y", -9).style("fill", (_c, i) => inkOf(ctx, i)); k.append("text").attr("class", "lab").attr("x", 15).style("font-size", "11px").text((c) => fit(c, 18)); }
  else legend(ctx, g.append("g"), keys, L, 16, 98);
  const dot = g.append("g").selectAll("circle").data(nodes).join("circle")
    .attr("cx", (n) => n.x).attr("cy", (n) => n.y).attr("r", rr).style("fill", (n) => inkOf(ctx, n.ci)).style("stroke", "var(--surface)").attr("stroke-width", 0.8);
  // call out a few items, labels alternating above and below the swarm: the names in hints.callouts (calloutsPhone on
  // phones) when the data has three of them, else the lowest, the median and the highest
  const want = ((narrow ? hint<string[]>(ctx, "calloutsPhone") : null) ?? hint<string[]>(ctx, "callouts") ?? []).filter((c) => nodes.some((n) => n.country === c));
  const byV = nodes.slice().sort((a, b) => a.tonnes - b.tonnes), at = (p: number) => byV[Math.round(p * (byV.length - 1))];
  const cand = (want.length >= 3 ? nodes.filter((n) => want.includes(n.country)) : [...new Set([0, 0.5, 1].map(at))].filter((n) => !!n)).sort((a, b) => a.x - b.x);
  const name = (n: Node) => `${short[n.country] ?? n.country} ${f.short(n.tonnes)}`, end = [-1e9, -1e9], call: Node[] = [];
  for (const n of cand) { // a label that would overlap the last one on its row is left out
    const w = name(n).length * 6.2, x0 = n.x < 80 ? n.x : n.x > W - 80 ? n.x - w : n.x - w / 2, row = call.length % 2;
    if (x0 > end[row] + 6) { call.push(n); end[row] = x0 + w; }
  }
  const ann = g.append("g").selectAll("g").data(call).join("g");
  const ly = (_n: Node, i: number) => (i % 2 ? H - 52 : (narrow ? 92 : 84) + extra);
  ann.append("line").attr("x1", (n) => n.x).attr("x2", (n) => n.x).attr("y1", (n, i) => (i % 2 ? n.y + rr + 2 : n.y - rr - 2)).attr("y2", (n, i) => (i % 2 ? ly(n, i) - 12 : ly(n, i) + 4)).style("stroke", "var(--muted)").attr("stroke-width", 0.8);
  ann.append("text").attr("class", "lab").attr("x", (n) => n.x).attr("y", ly).attr("text-anchor", (n) => (n.x < 80 ? "start" : n.x > W - 80 ? "end" : "middle")).style("font-size", "11px")
    .text(name);
  bind(ctx, dot, (n) => ({ label: n.country, value: f(n.tonnes), note: `${n.continent}, ${year}` }), (n) => Math.min(6, n.ci));
  ctx.onEnter(() => {
    ctx.sound.whoosh();
    dot.attr("cy", mid).attr("cx", x(med)).style("opacity", 0).transition().duration(dur(ctx, 900)).delay((n) => (n.tx / W) * 500).ease(d3.easeCubicOut)
      .attr("cx", (n) => n.x).attr("cy", (n) => n.y).style("opacity", 1);
    ann.style("opacity", 0).transition().delay(dur(ctx, 1300)).duration(dur(ctx, 400)).style("opacity", 1);
  });
};
export default render;
