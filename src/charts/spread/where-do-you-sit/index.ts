import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, dur, num, domainFor, hint } from "../../../lib/kit";

type C = { country: string; kg: number };
const NAMED = ["Democratic Republic of Congo", "India", "Japan", "China", "United Kingdom", "Brazil", "United States", "Tonga"];
const SHORT: Record<string, string> = { "Democratic Republic of Congo": "DR Congo", "United Kingdom": "UK", "United States": "US" };

const render: ChartRender = (ctx) => {
  const { year, countries } = ctx.data as { year: number; countries: C[] };
  const d = countries.slice().sort((a, b) => a.kg - b.kg);
  const W = 600, H = 290, L = 20, R = 20, cy = 196, g = ctx.svg(W, H);
  const f = num(ctx, "kg"), dom = domainFor(ctx, d.map((c) => c.kg), "kg"), top = dom[1];
  const x = d3.scaleLinear().domain(dom).range([L, W - R]);
  axisX(g, x, H - 20, 8, (v) => f.short(v));
  // beeswarm, computed once
  const nodes = d.map((c) => ({ ...c, x: x(c.kg), y: cy, tx: x(c.kg) }));
  const sim = d3.forceSimulation(nodes as any).force("x", d3.forceX((n: any) => n.tx).strength(1)).force("y", d3.forceY(cy).strength(0.06)).force("c", d3.forceCollide(5.2)).stop();
  for (let i = 0; i < 200; i++) sim.tick();
  const dots = g.append("g").selectAll("circle").data(nodes).join("circle").attr("cx", (n) => n.x).attr("cy", (n) => n.y).attr("r", 4.6)
    .style("fill", (n) => (NAMED.includes(n.country) ? ctx.ink(0) : ctx.rest));
  bind(ctx, dots, (n) => ({ label: n.country, value: f(n.kg), note: `more than ${d.filter((c) => c.kg < n.kg).length} of ${d.length} countries` }), (n) => Math.round((n.kg / (top || 1)) * 8));
  // named countries: labels on two staggered rows above the swarm
  const named = nodes.filter((n) => NAMED.includes(n.country)).sort((a, b) => a.x - b.x);
  const lab = g.append("g").selectAll("g").data(named).join("g");
  const ly = (i: number) => (i % 2 ? 112 : 92);
  lab.append("line").attr("x1", (n) => n.x).attr("x2", (n) => n.x).attr("y1", (_n, i) => ly(i) + 4).attr("y2", (n) => n.y - 6).style("stroke", "var(--muted)").attr("stroke-width", 0.8).attr("stroke-dasharray", "2 2");
  lab.append("text").attr("class", "lab").attr("x", (n) => n.x).attr("y", (_n, i) => ly(i)).attr("text-anchor", (n) => (n.x < 60 ? "start" : n.x > W - 60 ? "end" : "middle")).style("font-size", "11px")
    .text((n) => `${SHORT[n.country] ?? n.country} ${f.short(n.kg)}`);
  // you
  const you = g.append("g").style("pointer-events", "none");
  you.append("line").attr("y1", 50).attr("y2", cy + 40).style("stroke", ctx.ink(1)).attr("stroke-width", 2);
  you.append("circle").attr("cy", cy).attr("r", 9).style("fill", ctx.ink(1)).style("stroke", "var(--surface)").attr("stroke-width", 2.5);
  const yt = you.append("text").attr("class", "lab").attr("y", 40).attr("text-anchor", "middle").style("font-size", "13px").style("font-weight", 700).style("fill", ctx.ink(1));
  const headline = g.append("text").attr("class", "lab").attr("x", L).attr("y", 18).style("font-size", "14px").style("fill", "var(--fg)");
  // the slider, in the field's own unit across the axis; it starts at the example's hint when that fits the data, else at the median
  const step = d3.tickStep(0, top, 200) || top / 200, h0 = hint<number>(ctx, "you"), start = h0 != null && h0 >= dom[0] && h0 <= top ? h0 : d3.median(d, (c) => c.kg)!;
  const wrap = document.createElement("label"); wrap.style.cssText = "display:flex;align-items:center;gap:10px;flex:1;min-width:240px;font-size:13px;color:var(--fg-2)";
  wrap.textContent = hint<string>(ctx, "youLabel") ?? "Your value";
  const input = document.createElement("input"); input.type = "range"; input.min = String(dom[0]); input.max = String(top); input.step = String(step); input.value = String(Math.round(start / step) * step); input.style.cssText = "flex:1;accent-color:var(--c2)";
  const out = document.createElement("output"); out.style.cssText = "font:600 13px var(--f-mono);color:var(--fg);min-width:64px";
  wrap.append(input, out); ctx.controls.appendChild(wrap);
  let below = -1;
  const set = (kg: number, quiet = false) => {
    const px = x(Math.min(top, kg)), n = d.filter((c) => c.kg < kg).length, near = d.reduce((m, c) => (Math.abs(c.kg - kg) < Math.abs(m.kg - kg) ? c : m), d[0]);
    out.textContent = f(kg);
    you.transition().duration(quiet ? 0 : dur(ctx, 220)).attr("transform", `translate(${px},0)`);
    yt.attr("text-anchor", px < 70 ? "start" : px > W - 70 ? "end" : "middle").text(`You: ${f(kg)}`);
    headline.text(`More than in ${n} of ${d.length} countries; closest to ${near.country}`);
    dots.style("fill", (c) => (NAMED.includes(c.country) ? ctx.ink(0) : c.kg < kg ? ctx.ink(1) : ctx.rest)).style("opacity", (c) => (NAMED.includes(c.country) ? 1 : c.kg < kg ? 0.5 : 1));
    if (!quiet && n !== below) ctx.sound.tick(); below = n;
    if (!quiet) ctx.detail({ label: "You", value: f(kg), note: `more than in ${n} of ${d.length} countries (${year})` });
  };
  input.addEventListener("input", () => set(+input.value));
  set(+input.value, true);
  ctx.onEnter(() => {
    dots.attr("cx", L).style("opacity", 0).transition().duration(dur(ctx, 700)).delay((_n, i) => i * 4).ease(d3.easeCubicOut).attr("cx", (n) => n.x).style("opacity", (c) => (NAMED.includes(c.country) ? 1 : c.kg < +input.value ? 0.5 : 1));
  });
};
export default render;
