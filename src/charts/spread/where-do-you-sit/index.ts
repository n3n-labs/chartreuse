import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, dur, num, domainFor, hint } from "../../../lib/kit";

type C = { country: string; kg: number };

const render: ChartRender = (ctx) => {
  const { year, countries } = ctx.data as { year: number; countries: C[] };
  const d = countries.slice().sort((a, b) => a.kg - b.kg);
  const narrow = ctx.width < 520; // phones (docs/mobile.md): 340 wide, fewer named items, the headline on two lines
  const W = narrow ? 340 : 600, H = narrow ? 320 : 290, L = narrow ? 14 : 20, R = narrow ? 14 : 20, cy = narrow ? 222 : 196, g = ctx.svg(W, H);
  const noun = hint<string>(ctx, "noun") ?? "items", SHORT = hint<Record<string, string>>(ctx, "shortNames") ?? {};
  // the named items: hints.callouts (calloutsPhone on phones) when the data has three of them, else the spread itself: the lowest,
  // the quartiles and the highest
  const want = hint<string[]>(ctx, "callouts") ?? [], at = (p: number) => d[Math.round(p * (d.length - 1))].country;
  const NAMED = want.filter((c) => d.some((k) => k.country === c)).length >= Math.min(3, want.length || 1) ? want : [...new Set([0, 0.25, 0.5, 0.75, 1].map(at))];
  const shown = narrow && NAMED === want ? hint<string[]>(ctx, "calloutsPhone") ?? NAMED : NAMED;
  const f = num(ctx, "kg"), dom = domainFor(ctx, d.map((c) => c.kg), "kg"), top = dom[1];
  const x = d3.scaleLinear().domain(dom).range([L, W - R]);
  axisX(g, x, H - 20, 8, (v) => f.short(v));
  // beeswarm, computed once
  const nodes = d.map((c) => ({ ...c, x: x(c.kg), y: cy, tx: x(c.kg) }));
  const sim = d3.forceSimulation(nodes as any).force("x", d3.forceX((n: any) => n.tx).strength(1)).force("y", d3.forceY(cy).strength(0.06)).force("c", d3.forceCollide(narrow ? 6.2 : 5.2)).stop();
  for (let i = 0; i < 200; i++) sim.tick();
  const dots = g.append("g").selectAll("circle").data(nodes).join("circle").attr("cx", (n) => n.x).attr("cy", (n) => n.y).attr("r", narrow ? 5.6 : 4.6)
    .style("fill", (n) => (NAMED.includes(n.country) ? ctx.ink(0) : ctx.rest));
  bind(ctx, dots, (n) => ({ label: n.country, value: f(n.kg), note: `more than ${d.filter((c) => c.kg < n.kg).length} of ${d.length} ${noun}` }), (n) => Math.round((n.kg / (top || 1)) * 8));
  // named items: labels on two staggered rows above the swarm
  type N = (typeof nodes)[number];
  const name = (n: N) => `${SHORT[n.country] ?? n.country} ${f.short(n.kg)}`, end = [-1e9, -1e9], named: N[] = [];
  for (const n of nodes.filter((n) => shown.includes(n.country)).sort((a, b) => a.x - b.x)) { // a label that would overlap the last one on its row is left out
    const w = name(n).length * 6.2, x0 = n.x < 60 ? n.x : n.x > W - 60 ? n.x - w : n.x - w / 2, row = named.length % 2;
    if (x0 > end[row] + 6) { named.push(n); end[row] = x0 + w; }
  }
  const lab = g.append("g").selectAll("g").data(named).join("g");
  const ly = (i: number) => (narrow ? (i % 2 ? 136 : 116) : i % 2 ? 112 : 92);
  lab.append("line").attr("x1", (n) => n.x).attr("x2", (n) => n.x).attr("y1", (_n, i) => ly(i) + 4).attr("y2", (n) => n.y - 6).style("stroke", "var(--muted)").attr("stroke-width", 0.8).attr("stroke-dasharray", "2 2");
  lab.append("text").attr("class", "lab").attr("x", (n) => n.x).attr("y", (_n, i) => ly(i)).attr("text-anchor", (n) => (n.x < 60 ? "start" : n.x > W - 60 ? "end" : "middle")).style("font-size", "11px")
    .text(name);
  // you
  const you = g.append("g").style("pointer-events", "none");
  you.append("line").attr("y1", narrow ? 82 : 50).attr("y2", cy + 40).style("stroke", ctx.ink(1)).attr("stroke-width", 2);
  you.append("circle").attr("cy", cy).attr("r", 9).style("fill", ctx.ink(1)).style("stroke", "var(--surface)").attr("stroke-width", 2.5);
  const yt = you.append("text").attr("class", "lab").attr("y", narrow ? 72 : 40).attr("text-anchor", "middle").style("font-size", "13px").style("font-weight", 700).style("fill", ctx.ink(1));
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
    if (narrow) { headline.text(null); headline.append("tspan").attr("x", L).text(`More than in ${n} of ${d.length} ${noun};`); headline.append("tspan").attr("x", L).attr("dy", 18).text(`closest to ${near.country}`); }
    else headline.text(`More than in ${n} of ${d.length} ${noun}; closest to ${near.country}`);
    dots.style("fill", (c) => (NAMED.includes(c.country) ? ctx.ink(0) : c.kg < kg ? ctx.ink(1) : ctx.rest)).style("opacity", (c) => (NAMED.includes(c.country) ? 1 : c.kg < kg ? 0.5 : 1));
    if (!quiet && n !== below) ctx.sound.tick(); below = n;
    if (!quiet) ctx.detail({ label: "You", value: f(kg), note: `more than in ${n} of ${d.length} ${noun} (${year})` });
  };
  input.addEventListener("input", () => set(+input.value));
  set(+input.value, true);
  // phones: a swarm of 5 px dots is hard to tap, so Play (and its scrubber) also steps the marker through the named items
  if (narrow) ctx.play(named.length, (i) => { input.value = String(named[i].kg); set(named[i].kg); ctx.detail({ label: named[i].country, value: f(named[i].kg), note: `more than ${d.filter((c) => c.kg < named[i].kg).length} of ${d.length} ${noun} (${year})` }); }, named.map((n) => SHORT[n.country] ?? n.country));
  ctx.onEnter(() => {
    dots.attr("cx", L).style("opacity", 0).transition().duration(dur(ctx, 700)).delay((_n, i) => i * 4).ease(d3.easeCubicOut).attr("cx", (n) => n.x).style("opacity", (c) => (NAMED.includes(c.country) ? 1 : c.kg < +input.value ? 0.5 : 1));
  });
};
export default render;
