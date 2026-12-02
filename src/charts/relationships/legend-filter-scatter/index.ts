import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, fillH } from "../../../lib/kit";

type Data = { methods: string[]; cols: string[]; rows: [string, number, number, number, number][] };
// Earth and Jupiter as yardsticks: NASA Planetary Fact Sheet (Earth's year 365.2 days; Jupiter 4,331 days and 1,898/5.97 = 318 Earth masses).
const REF = [{ name: "Earth", period: 365.2, mass: 1 }, { name: "Jupiter", period: 4331, mass: 318 }];

const render: ChartRender = (ctx) => {
  const D = ctx.data as Data;
  const pts = D.rows.map(([name, m, period, mass, year]) => ({ name, m, period, mass, year }));
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide drawing that fills the height it is given
  const W = narrow ? 340 : 600, H = narrow ? fillH(ctx, 340, 440) : 420, M = { t: 24, r: 14, b: 40, l: 46 }, g = ctx.svg(W, H);
  // log axes over the data's own range (positive values), with the yardsticks kept in view
  const ext = (vs: number[]) => { const p = vs.filter((v) => v > 0); return [(d3.min(p) ?? 1) / 2, (d3.max(p) ?? 10) * 2] as [number, number]; };
  const x = d3.scaleLog().domain(ext([...pts.map((p) => p.period), ...REF.map((r) => r.period)])).range([M.l, W - M.r]).clamp(true);
  const y = d3.scaleLog().domain(ext([...pts.map((p) => p.mass), ...REF.map((r) => r.mass)])).range([H - M.b, M.t]).clamp(true);
  const pow = (s: typeof x, every: number) => { const [a, b] = s.domain(), t = d3.range(Math.ceil(Math.log10(a)), Math.floor(Math.log10(b)) + 1).map((e) => 10 ** e); const k = Math.max(every, Math.ceil(t.length / 7)); return t.filter((_v, i) => i % k === 0); };
  const gx = pow(x, 2), gy = pow(y, 1);
  g.append("g").selectAll("line").data(gy).join("line").attr("x1", M.l).attr("x2", W - M.r).attr("y1", (v) => y(v)).attr("y2", (v) => y(v)).style("stroke", "var(--grid)");
  g.append("g").selectAll("text").data(gy).join("text").attr("class", "v").attr("x", M.l - 6).attr("y", (v) => y(v) + 3).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text((v) => (v < 1 ? `${v}` : d3.format("~s")(v)));
  g.append("g").selectAll("text").data(gx).join("text").attr("class", "v").attr("x", (v) => x(v)).attr("y", H - M.b + 16).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text((v) => (v < 1 ? `${v}` : d3.format("~s")(v)));
  g.append("text").attr("x", W - M.r).attr("y", H - 4).attr("text-anchor", "end").style("font-size", "11px").text("days to go once round its star (log) →");
  g.append("text").attr("x", 6).attr("y", 12).style("font-size", "11px").text("↑ mass, Earths (log)");
  // rare methods drawn last so they sit on top of the transit crowd
  const order = [0, 1, 4, 3, 2], sorted = pts.slice().sort((a, b) => order.indexOf(a.m) - order.indexOf(b.m));
  const dots = g.append("g").selectAll("circle").data(sorted).join("circle").attr("cx", (p) => x(p.period)).attr("cy", (p) => y(p.mass)).attr("r", (p) => (p.m >= 2 ? (narrow ? 4.6 : 3.6) : narrow ? 3.2 : 2.4))
    .style("fill", (p) => ctx.ink(p.m)).style("fill-opacity", (p) => (p.m >= 2 ? 0.95 : 0.5));
  bind(ctx, dots, (p) => ({ label: p.name, value: `${d3.format(",.3~r")(p.mass)} Earth masses · ${d3.format(",.3~r")(p.period)} days`, note: `found by ${D.methods[p.m].toLowerCase()}, ${p.year}` }), (p) => p.m);
  // the two yardsticks from our own Solar System
  const ref = g.append("g").selectAll("g").data(REF).join("g").attr("transform", (p) => `translate(${x(p.period)},${y(p.mass)})`).style("pointer-events", "none");
  ref.append("circle").attr("r", 7).style("fill", "var(--surface)").style("stroke", "var(--fg)").attr("stroke-width", 2);
  ref.append("circle").attr("r", 2).style("fill", "var(--fg)");
  ref.append("text").attr("x", 11).attr("y", 4).style("font-size", "11.5px").style("font-weight", 700).style("fill", "var(--fg)").style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", 3).text((p) => p.name);
  // filter chips, one per method, with live counts
  const on = D.methods.map(() => true);
  const counts = D.methods.map((_m, i) => pts.filter((p) => p.m === i).length);
  const apply = () => {
    dots.transition().duration(dur(ctx, 380)).attr("r", (p) => (on[p.m] ? (p.m >= 2 ? (narrow ? 4.6 : 3.6) : narrow ? 3.2 : 2.4) : 0));
    const n = d3.sum(counts.filter((_c, i) => on[i]));
    ctx.detail({ label: "Showing", value: `${d3.format(",")(n)} of ${d3.format(",")(pts.length)} planets`, note: D.methods.filter((_m, i) => on[i]).join(", ") || "nothing: turn a method back on" });
  };
  D.methods.forEach((m, i) => {
    const b = ctx.button(m, (bt) => { on[i] = !on[i]; bt.setAttribute("aria-pressed", String(on[i])); apply(); ctx.sound.pop(i); }, true);
    b.innerHTML = `<span style="color:${ctx.ink(i)}">●</span> ${m} <span style="opacity:.7">${d3.format(",")(counts[i])}</span>`;
  });
  const only = (i: number) => { on.forEach((_v, j) => (on[j] = j === i)); ctx.controls.querySelectorAll("button").forEach((b, j) => j < on.length && b.setAttribute("aria-pressed", String(on[j]))); apply(); };
  ctx.play(D.methods.length, (i) => only(i), D.methods);
  ctx.onEnter(() => {
    dots.attr("r", 0).transition().duration(dur(ctx, 500)).delay((p) => order.indexOf(p.m) * 300 + Math.random() * 300).attr("r", (p) => (p.m >= 2 ? (narrow ? 4.6 : 3.6) : narrow ? 3.2 : 2.4));
    ref.style("opacity", 0).transition().delay(dur(ctx, 1600)).duration(dur(ctx, 400)).style("opacity", 1);
    [0, 1, 2, 3, 4].forEach((k) => d3.timeout(() => ctx.sound.pop(order[k]), dur(ctx, k * 300)));
  });
};
export default render;
