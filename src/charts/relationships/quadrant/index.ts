import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Row = { country: string; lowCarbon: number; kwh: number };
// The four corners, clockwise from top right. Ink order follows this list.
const Q = [
  { id: "both", name: "Plenty and clean", hint: "high use, mostly low-carbon" },
  { id: "fossil", name: "Plenty, mostly fossil", hint: "high use, mostly coal, gas, oil" },
  { id: "short", name: "Scarce and fossil", hint: "low use, mostly fossil" },
  { id: "clean", name: "Scarce but clean", hint: "low use, mostly hydro and other low-carbon" },
];
const CALLOUTS = ["Sweden", "France", "Brazil", "Canada", "Saudi Arabia", "United States", "China", "India", "Ethiopia", "Kenya", "Bangladesh", "Nigeria", "South Africa", "Germany"];

type Box = { x: number; y: number; w: number; h: number };
const hits = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[];
  const W = 600, H = 470, M = { t: 30, r: 16, b: 40, l: 40 }, g = ctx.svg(W, H);
  const x = d3.scaleLog().domain([25, 30000]).range([M.l, W - M.r]);
  const y = d3.scaleLinear().domain([-16, 116]).range([H - M.b, M.t]); // headroom above 100% and below 0% for the corner names
  const mx = d3.median(d, (r) => r.kwh)!, my = 50; // split: the median country's use, and half of power from low-carbon sources
  const qOf = (r: Row) => (r.kwh >= mx ? (r.lowCarbon >= my ? 0 : 1) : r.lowCarbon >= my ? 3 : 2);
  const n = Q.map((_q, i) => d.filter((r) => qOf(r) === i).length);
  // corner panels, faintly tinted
  const cx = x(mx), cy = y(my);
  const top = y(100), bot = y(0);
  const panels: [number, number, number, number][] = [[cx, top, W - M.r, cy], [cx, cy, W - M.r, bot], [M.l, cy, cx, bot], [M.l, top, cx, cy]];
  const pan = g.append("g").selectAll("rect").data(panels).join("rect").attr("x", (p) => p[0]).attr("y", (p) => p[1]).attr("width", (p) => p[2] - p[0]).attr("height", (p) => p[3] - p[1])
    .style("fill", (_p, i) => ctx.ink(i)).style("opacity", 0.06);
  // ticks
  g.append("g").selectAll("text").data([30, 100, 300, 1000, 3000, 10000]).join("text").attr("class", "v").attr("x", (v) => x(v)).attr("y", H - M.b + 18).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text((v) => d3.format(",")(v));
  g.append("g").selectAll("text").data([0, 25, 50, 75, 100]).join("text").attr("class", "v").attr("x", M.l - 6).attr("y", (v) => y(v) + 3).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text((v) => `${v}%`);
  g.append("text").attr("x", W - M.r).attr("y", H - 4).attr("text-anchor", "end").style("font-size", "11px").text("electricity generated per person, kWh a year (log) →");
  g.append("text").attr("x", 6).attr("y", 12).style("font-size", "11px").text("↑ share from low-carbon sources (nuclear and renewables)");
  // the crosshair
  const vline = g.append("line").attr("x1", cx).attr("x2", cx).attr("y1", top).attr("y2", bot).style("stroke", "var(--muted)").attr("stroke-dasharray", "3 4");
  const hline = g.append("line").attr("x1", M.l).attr("x2", W - M.r).attr("y1", cy).attr("y2", cy).style("stroke", "var(--muted)").attr("stroke-dasharray", "3 4");
  g.append("text").attr("class", "v").attr("x", cx).attr("text-anchor", "middle").attr("y", bot + 16).style("font-size", "10px").style("fill", "var(--muted)").text(`median ${d3.format(",")(Math.round(mx))} kWh`);
  // corner labels (also buttons)
  const corner = [[W - M.r - 4, top - 22, "end"], [W - M.r - 4, bot + 16, "end"], [M.l + 4, bot + 16, "start"], [M.l + 4, top - 22, "start"]] as const;
  const cl = g.append("g").selectAll("g").data(Q).join("g").attr("transform", (_q, i) => `translate(${corner[i][0]},${corner[i][1]})`).style("cursor", "pointer");
  cl.append("text").attr("text-anchor", (_q, i) => corner[i][2]).style("font-size", "13px").style("font-weight", 700).style("fill", (_q, i) => ctx.ink(i)).text((q) => q.name);
  cl.append("text").attr("class", "v").attr("y", 15).attr("text-anchor", (_q, i) => corner[i][2]).style("font-size", "10px").text((_q, i) => `${n[i]} of ${d.length} countries`);
  const taken: Box[] = Q.map((q, i) => { const w = q.name.length * 7.4; return { x: corner[i][2] === "end" ? corner[i][0] - w : corner[i][0], y: corner[i][1] - 13, w, h: 32 }; });
  // dots
  const dots = g.append("g").selectAll("circle").data(d).join("circle").attr("cx", (r) => x(r.kwh)).attr("cy", (r) => y(r.lowCarbon)).attr("r", 5)
    .style("fill", (r) => ctx.ink(qOf(r))).style("stroke", "var(--surface)").attr("stroke-width", 1);
  bind(ctx, dots, (r) => ({ label: r.country, value: `${r.lowCarbon}% low-carbon · ${d3.format(",")(r.kwh)} kWh per person`, note: Q[qOf(r)].name }), qOf);
  // callouts without collisions
  const labs: { r: Row; x: number; y: number; a: string }[] = [];
  d.forEach((r) => taken.push({ x: x(r.kwh) - 4, y: y(r.lowCarbon) - 4, w: 8, h: 8 }));
  for (const name of CALLOUTS) {
    const r = d.find((k) => k.country === name); if (!r) continue;
    const px = x(r.kwh), py = y(r.lowCarbon), w = name.length * 6.2 + 4;
    for (const [dx, dy, a] of [[8, 4, "start"], [-8, 4, "end"], [0, -9, "middle"], [0, 17, "middle"]] as const) {
      const bx = a === "start" ? px + dx : a === "end" ? px + dx - w : px - w / 2, b = { x: bx, y: py + dy - 10, w, h: 12 };
      if (b.x < M.l || b.x + w > W - M.r || b.y < top || b.y + 12 > bot || taken.some((t) => hits(t, b))) continue;
      taken.push(b); labs.push({ r, x: px + dx, y: py + dy, a }); break;
    }
  }
  const lab = g.append("g").style("pointer-events", "none").selectAll("text").data(labs).join("text").attr("class", "lab").attr("x", (l) => l.x).attr("y", (l) => l.y).attr("text-anchor", (l) => l.a)
    .style("font-size", "10.5px").style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", 3).text((l) => l.r.country);
  const show = (i: number | null) => { dots.style("opacity", (r) => (i == null || qOf(r) === i ? 1 : 0.12)); pan.style("opacity", (_p, j) => (i === j ? 0.16 : 0.06)); lab.style("opacity", (l) => (i == null || qOf(l.r) === i ? 1 : 0.15)); };
  cl.on("pointerenter", (_e, q) => { const i = Q.indexOf(q); show(i); ctx.sound.pop(i); ctx.detail({ label: q.name, value: `${n[i]} of ${d.length} countries`, note: q.hint }); }).on("pointerleave", () => show(null));
  ctx.play(4, (i) => { show(i); ctx.detail({ label: Q[i].name, value: `${n[i]} of ${d.length} countries`, note: d.filter((r) => qOf(r) === i).sort((a, b) => b.kwh - a.kwh).slice(0, 4).map((r) => r.country).join(", ") }); }, Q.map((q) => q.name));
  // motion: every dot starts on the crosshair and springs out to its corner
  ctx.onEnter(() => {
    dots.attr("cx", cx).attr("cy", cy).transition().duration(dur(ctx, 1000)).delay((_r, i) => (i % 20) * 22).ease(d3.easeBackOut.overshoot(1.2)).attr("cx", (r) => x(r.kwh)).attr("cy", (r) => y(r.lowCarbon));
    vline.attr("y2", top).transition().duration(dur(ctx, 500)).attr("y2", bot);
    hline.attr("x2", M.l).transition().duration(dur(ctx, 500)).attr("x2", W - M.r);
    lab.style("opacity", 0).transition().delay(dur(ctx, 1300)).duration(dur(ctx, 400)).style("opacity", 1);
    ctx.sound.whoosh();
  });
};
export default render;
