import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, legend, dur, num, fillH } from "../../../lib/kit";

type Row = { country: string; continent: string; tonnes: number };
type Data = { year: number; rows: Row[] };
type Node = Row & { x: number; y: number; tx: number; ci: number };

const CONT = ["Asia", "Europe", "Africa", "North America", "South America", "Oceania"];
const CALL = ["Qatar", "United States", "China", "India", "Democratic Republic of Congo"];

const render: ChartRender = (ctx) => {
  const { year, rows } = ctx.data as Data;
  const narrow = ctx.width < 520; // phones (docs/mobile.md): 340 wide and taller, the key in two rows, four callouts
  const W = narrow ? 340 : 600, H = narrow ? fillH(ctx, 340, 460) : 330, L = 16, R = 16, mid = narrow ? (H + 46) / 2 - 10 : 168, rr = narrow ? 5 : 4.3, g = ctx.svg(W, H);
  const f = num(ctx, "tonnes");
  // a log scale padded around the data (about 0.03 to 45 t for the example); zero and below sit at the left edge
  const pos = rows.map((r) => r.tonnes).filter((v) => v > 0), lo = (d3.min(pos) ?? 1) * 0.8, hi = (d3.max(pos) ?? 10) * 1.25;
  const x = d3.scaleLog().domain([lo, hi]).range([L, W - R]).clamp(true);
  // one dot per country, pushed apart so none overlap (computed once, so the swarm is the same on every visit)
  const nodes: Node[] = rows.map((r) => ({ ...r, tx: x(Math.max(lo, r.tonnes)), x: x(Math.max(lo, r.tonnes)), y: mid, ci: CONT.indexOf(r.continent) }));
  const sim = d3.forceSimulation(nodes as any).force("x", d3.forceX((n: any) => n.tx).strength(1)).force("y", d3.forceY(mid).strength(0.06))
    .force("c", d3.forceCollide(rr + 0.7).iterations(3)).stop();
  for (let k = 0; k < 260; k++) sim.tick();
  // label the 1s and 3s of each power of ten (0.1, 0.3, 1, 3 …), whatever the data's range
  const lead = (v: number) => Math.round(+v / 10 ** Math.floor(Math.log10(+v) + 1e-9));
  axisX(g, x, H - 34, 6, (v) => (lead(v) === 1 || lead(v) === 3 ? f.short(+v) : ""));
  const med = d3.median(rows, (r) => r.tonnes)!, mright = x(med) > W - (narrow ? 150 : 170);
  g.append("line").attr("x1", x(med)).attr("x2", x(med)).attr("y1", narrow ? 64 : 50).attr("y2", H - 40).style("stroke", "var(--fg)").attr("stroke-dasharray", "3 3").style("opacity", 0.6);
  g.append("text").attr("class", "lab").attr("x", x(med) + (mright ? -5 : 5)).attr("y", narrow ? 72 : 58).attr("text-anchor", mright ? "end" : "start").style("font-size", "11px").text(`median country ${f(med)}`);
  if (narrow) { const k = g.append("g").selectAll("g").data(CONT).join("g").attr("transform", (_c, i) => `translate(${L + (i % 3) * 108},${16 + Math.floor(i / 3) * 17})`);
    k.append("rect").attr("width", 10).attr("height", 10).attr("rx", 3).attr("y", -9).style("fill", (_c, i) => ctx.ink(i)); k.append("text").attr("class", "lab").attr("x", 15).style("font-size", "11px").text((c) => c); }
  else legend(ctx, g.append("g"), CONT, L, 16, 98);
  const dot = g.append("g").selectAll("circle").data(nodes).join("circle")
    .attr("cx", (n) => n.x).attr("cy", (n) => n.y).attr("r", rr).style("fill", (n) => ctx.ink(n.ci)).style("stroke", "var(--surface)").attr("stroke-width", 0.8);
  // call out a few countries, labels alternating above and below the swarm
  const call = nodes.filter((n) => CALL.includes(n.country) && !(narrow && n.country === "China")).sort((a, b) => a.x - b.x);
  const ann = g.append("g").selectAll("g").data(call).join("g");
  const ly = (_n: Node, i: number) => (i % 2 ? H - 52 : narrow ? 92 : 84);
  ann.append("line").attr("x1", (n) => n.x).attr("x2", (n) => n.x).attr("y1", (n, i) => (i % 2 ? n.y + rr + 2 : n.y - rr - 2)).attr("y2", (n, i) => (i % 2 ? ly(n, i) - 12 : ly(n, i) + 4)).style("stroke", "var(--muted)").attr("stroke-width", 0.8);
  ann.append("text").attr("class", "lab").attr("x", (n) => n.x).attr("y", ly).attr("text-anchor", (n) => (n.x < 80 ? "start" : n.x > W - 80 ? "end" : "middle")).style("font-size", "11px")
    .text((n) => `${n.country === "Democratic Republic of Congo" ? "DR Congo" : n.country} ${f.short(n.tonnes)}`);
  bind(ctx, dot, (n) => ({ label: n.country, value: f(n.tonnes), note: `${n.continent}, ${year}` }), (n) => n.ci);
  ctx.play(CONT.length, (i) => {
    dot.style("opacity", (n) => (n.ci === i ? 1 : 0.15));
    const these = rows.filter((r) => r.continent === CONT[i]);
    ctx.detail({ label: CONT[i], value: `median ${f(d3.median(these, (r) => r.tonnes)!)}`, note: `${these.length} countries` });
  }, CONT);
  ctx.onEnter(() => {
    ctx.sound.whoosh();
    dot.attr("cy", mid).attr("cx", x(med)).style("opacity", 0).transition().duration(dur(ctx, 900)).delay((n) => (n.tx / W) * 500).ease(d3.easeCubicOut)
      .attr("cx", (n) => n.x).attr("cy", (n) => n.y).style("opacity", 1);
    ann.style("opacity", 0).transition().delay(dur(ctx, 1300)).duration(dur(ctx, 400)).style("opacity", 1);
  });
};
export default render;
