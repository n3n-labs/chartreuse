import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, fillRow } from "../../../lib/kit";

type Cycle = { cycle: number; start: string; months: number[] };
const TURN = 132; // months per full turn of the pen: an eleven-year cycle

const render: ChartRender = (ctx) => {
  const f = num(ctx, "months");
  const cs = ctx.data as Cycle[], max = d3.max(cs, (c) => d3.max(c.months)!)!;
  const narrow = ctx.width < 520; // phones (docs/mobile.md): two columns of 170, rows fill the height
  const COLS = narrow ? 2 : 3, W = narrow ? 340 : 600, PW = W / COLS, PH = narrow ? fillRow(ctx, W, Math.ceil(cs.length / COLS), 8, 196, 240) : 196, H = Math.ceil(cs.length / COLS) * PH + 8, g = ctx.svg(W, H);
  const Rb = 26, loop = d3.scaleLinear().domain([0, max]).range([3, 60]);
  const ym = (c: Cycle, k: number) => { const [y, m] = c.start.split("-").map(Number), t = y * 12 + (m - 1) + k; return `${d3.timeFormat("%b")(new Date(2000, t % 12, 1))} ${Math.floor(t / 12)}`; };
  // the pen: circles once per 132 months, loops once a year, loop size = sunspots
  const pen = (c: Cycle, k: number) => { const i = Math.floor(k), f = k - i, v = (c.months[i] ?? 0) * (1 - f) + (c.months[Math.min(i + 1, c.months.length - 1)] ?? 0) * f;
    // each year the pen swings out and back along a loop: radial (1 - cos) and sideways (sin) at the same rate draw one petal
    const a = (k / TURN) * Math.PI * 2 - Math.PI / 2, b = (k / 12) * Math.PI * 2, L = loop(v), out = Rb + L * (0.5 - 0.5 * Math.cos(b)), side = L * 0.42 * Math.sin(b);
    return [Math.cos(a) * out - Math.sin(a) * side, Math.sin(a) * out + Math.cos(a) * side] as [number, number]; };
  const curve = (c: Cycle) => d3.range(0, c.months.length - 1 + 1e-9, 0.25).map((k) => pen(c, k));
  const home = (i: number) => [PW * (i % COLS) + PW / 2, PH * Math.floor(i / COLS) + PH / 2 + 4] as [number, number];
  const flower = g.selectAll("g.f").data(cs).join("g").attr("class", "f").attr("transform", (_c, i) => `translate(${home(i)}) scale(1)`);
  flower.append("circle").attr("r", Rb).style("fill", "none").style("stroke", "var(--grid)").attr("stroke-dasharray", "2 4");
  const path = flower.append("path").attr("d", (c) => d3.line().curve(d3.curveCatmullRom)(curve(c))).style("fill", "none").style("stroke", (_c, i) => ctx.ink(i)).attr("stroke-width", 1.3).attr("vector-effect", "non-scaling-stroke").attr("stroke-linejoin", "round").style("opacity", 0.9);
  const lab = flower.append("g").attr("transform", `translate(0,${-PH / 2 + 12})`);
  lab.append("text").attr("class", "lab").attr("text-anchor", "middle").style("font-size", "12px").style("font-weight", 700).style("fill", (_c, i) => ctx.ink(i)).text((c) => `Cycle ${c.cycle}`);
  flower.append("text").attr("class", "v").attr("text-anchor", "middle").attr("y", PH / 2 - 8).style("font-size", "10px").style("fill", "var(--muted)")
    .text((c) => `${c.start.slice(0, 4)}–${c.months.length >= TURN - 12 ? ym(c, c.months.length - 1).slice(-4) : "now"} · peak ${f.short(d3.max(c.months)!)}`);
  // hit points: one per month, so every value is readable
  const hits = flower.append("g").selectAll("circle").data((c) => c.months.map((v, k) => ({ c, v, k }))).join("circle")
    .attr("cx", (p) => pen(p.c, p.k)[0]).attr("cy", (p) => pen(p.c, p.k)[1]).attr("r", 3.5).style("fill", "transparent");
  bind(ctx, hits, (p) => ({ label: `Cycle ${p.c.cycle}, ${ym(p.c, p.k)}`, value: f(p.v), note: `year ${Math.floor(p.k / 12) + 1} of the cycle` }), (p) => Math.round((p.v / max) * 7));
  // overlay: all six on one centre
  let together = false;
  ctx.button("Overlay", (b) => { together = !together; b.setAttribute("aria-pressed", String(together)); ctx.sound.whoosh();
    flower.transition().duration(dur(ctx, 800)).ease(d3.easeCubicInOut).attr("transform", (_c, i) => (together ? `translate(${W / 2},${H / 2}) scale(1.75)` : `translate(${home(i)}) scale(1)`));
    flower.selectAll("text").transition().duration(dur(ctx, 300)).style("opacity", together ? 0 : 1); }, false);
  ctx.play(cs.length, (i) => { flower.style("opacity", (_c, j) => (j === i ? 1 : 0.2)); const c = cs[i];
    ctx.sound.play(c.months.filter((_v, k) => k % 6 === 0));
    ctx.detail({ label: `Cycle ${c.cycle}`, value: `peak ${f(d3.max(c.months)!)}`, note: `${c.months.length} months from ${ym(c, 0)}` }); }, cs.map((c) => `Cycle ${c.cycle}`));
  ctx.onEnter(() => path.each(function () { const p = d3.select(this), len = (this as SVGPathElement).getTotalLength();
    p.attr("stroke-dasharray", `${len} ${len}`).attr("stroke-dashoffset", len).transition().duration(dur(ctx, 3200)).ease(d3.easeLinear).attr("stroke-dashoffset", 0).on("end", () => p.attr("stroke-dasharray", null)); }));
};
export default render;
