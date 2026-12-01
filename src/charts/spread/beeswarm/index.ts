import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, legend, dur } from "../../../lib/kit";

type Row = { country: string; continent: string; tonnes: number };
type Data = { year: number; rows: Row[] };
type Node = Row & { x: number; y: number; tx: number; ci: number };

const CONT = ["Asia", "Europe", "Africa", "North America", "South America", "Oceania"];
const CALL = ["Qatar", "United States", "China", "India", "Democratic Republic of Congo"];

const render: ChartRender = (ctx) => {
  const { year, rows } = ctx.data as Data;
  const W = 600, H = 330, L = 16, R = 16, mid = 168, rr = 4.3, g = ctx.svg(W, H);
  const x = d3.scaleLog().domain([0.03, 45]).range([L, W - R]);
  // one dot per country, pushed apart so none overlap (computed once, so the swarm is the same on every visit)
  const nodes: Node[] = rows.map((r) => ({ ...r, tx: x(Math.max(0.03, r.tonnes)), x: x(Math.max(0.03, r.tonnes)), y: mid, ci: CONT.indexOf(r.continent) }));
  const sim = d3.forceSimulation(nodes as any).force("x", d3.forceX((n: any) => n.tx).strength(1)).force("y", d3.forceY(mid).strength(0.06))
    .force("c", d3.forceCollide(rr + 0.7).iterations(3)).stop();
  for (let k = 0; k < 260; k++) sim.tick();
  axisX(g, x, H - 34, 6, (v) => ([0.1, 1, 10].includes(+v) ? `${v} t` : [0.03, 0.3, 3, 30].includes(+v) ? `${v}` : ""));
  const med = d3.median(rows, (r) => r.tonnes)!;
  g.append("line").attr("x1", x(med)).attr("x2", x(med)).attr("y1", 50).attr("y2", H - 40).style("stroke", "var(--fg)").attr("stroke-dasharray", "3 3").style("opacity", 0.6);
  g.append("text").attr("class", "lab").attr("x", x(med) + 5).attr("y", 58).style("font-size", "11px").text(`median country ${med.toFixed(1)} t`);
  legend(ctx, g.append("g"), CONT, L, 16, 98);
  const dot = g.append("g").selectAll("circle").data(nodes).join("circle")
    .attr("cx", (n) => n.x).attr("cy", (n) => n.y).attr("r", rr).style("fill", (n) => ctx.ink(n.ci)).style("stroke", "var(--surface)").attr("stroke-width", 0.8);
  // call out a few countries, labels alternating above and below the swarm
  const call = nodes.filter((n) => CALL.includes(n.country)).sort((a, b) => a.x - b.x);
  const ann = g.append("g").selectAll("g").data(call).join("g");
  const ly = (_n: Node, i: number) => (i % 2 ? H - 52 : 84);
  ann.append("line").attr("x1", (n) => n.x).attr("x2", (n) => n.x).attr("y1", (n, i) => (i % 2 ? n.y + rr + 2 : n.y - rr - 2)).attr("y2", (n, i) => (i % 2 ? ly(n, i) - 12 : ly(n, i) + 4)).style("stroke", "var(--muted)").attr("stroke-width", 0.8);
  ann.append("text").attr("class", "lab").attr("x", (n) => n.x).attr("y", ly).attr("text-anchor", (n) => (n.x < 80 ? "start" : n.x > W - 80 ? "end" : "middle")).style("font-size", "11px")
    .text((n) => `${n.country === "Democratic Republic of Congo" ? "DR Congo" : n.country} ${n.tonnes < 1 ? n.tonnes.toFixed(2) : n.tonnes.toFixed(1)}`);
  bind(ctx, dot, (n) => ({ label: n.country, value: `${n.tonnes} t of CO₂ per person`, note: `${n.continent}, ${year}` }), (n) => n.ci);
  ctx.play(CONT.length, (i) => {
    dot.style("opacity", (n) => (n.ci === i ? 1 : 0.15));
    const these = rows.filter((r) => r.continent === CONT[i]);
    ctx.detail({ label: CONT[i], value: `median ${d3.median(these, (r) => r.tonnes)!.toFixed(1)} t per person`, note: `${these.length} countries` });
  }, CONT);
  ctx.onEnter(() => {
    ctx.sound.whoosh();
    dot.attr("cy", mid).attr("cx", x(med)).style("opacity", 0).transition().duration(dur(ctx, 900)).delay((n) => (n.tx / W) * 500).ease(d3.easeCubicOut)
      .attr("cx", (n) => n.x).attr("cy", (n) => n.y).style("opacity", 1);
    ann.style("opacity", 0).transition().delay(dur(ctx, 1300)).duration(dur(ctx, 400)).style("opacity", 1);
  });
};
export default render;
