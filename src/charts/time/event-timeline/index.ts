import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Ev = { date: string; mag: number; place: string; lat: number; lon: number };

// "The 1964 Prince William Sound, Alaska Earthquake" → "Prince William Sound, Alaska"
const short = (p: string) => p.replace(/^The /, "").replace(/^\d{4} /, "").replace(/ Earthquake/g, "").replace(/\s*\(([^)]+)\)/, " ($1)").replace(/^\d+ km [NSEW]+ of /, "near ").replace(/ - /g, "–");

const render: ChartRender = (ctx) => {
  const P = d3.utcParse("%Y-%m-%d");
  const ev = (ctx.data as Ev[]).map((e, i) => ({ ...e, i, t: P(e.date)!, name: short(e.place) }));
  const W = 600, T = 30, B = 20, H = 640, ax = 92, g = ctx.svg(W, H);
  const y = d3.scaleUtc().domain([P("1900-01-01")!, P("2027-01-01")!]).range([T, H - B]);
  const r = d3.scaleLinear().domain([8.5, 9.5]).range([5, 15]);
  // the axis: a spine with decade ticks on the left
  g.append("line").attr("x1", ax).attr("x2", ax).attr("y1", T - 10).attr("y2", H - B + 6).style("stroke", "var(--line)").attr("stroke-width", 2);
  const decades = d3.range(1900, 2030, 10);
  g.append("g").selectAll("text").data(decades).join("text").attr("class", "v").attr("x", ax - 14).attr("y", (v) => y(P(`${v}-01-01`)!) + 4).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text((v) => `${v}`);
  g.append("g").selectAll("line").data(decades).join("line").attr("x1", ax - 6).attr("x2", ax).attr("y1", (v) => y(P(`${v}-01-01`)!)).attr("y2", (v) => y(P(`${v}-01-01`)!)).style("stroke", "var(--line)");
  // the longest quiet spell, typed by code
  let gap = { a: ev[0], b: ev[1] }; ev.slice(1).forEach((e, k) => { if (+e.t - +ev[k].t > +gap.b.t - +gap.a.t) gap = { a: ev[k], b: e }; });
  const gy0 = y(gap.a.t) + 18, gy1 = y(gap.b.t) - 18;
  g.append("rect").attr("x", ax - 3).attr("width", 6).attr("y", gy0).attr("height", gy1 - gy0).attr("rx", 3).style("fill", ctx.ink(2)).style("opacity", 0.35);
  // labels on the right, pushed apart so none overlap, with leader lines back to the dot
  // the quiet-spell note takes a slot in the label column too, so it never collides
  const lx = ax + 46, slots = ev.map((e) => ({ y: y(e.t), h: 23, e: e as (typeof ev)[number] | null }));
  slots.splice(gap.a.i + 1, 0, { y: (gy0 + gy1) / 2, h: 40, e: null });
  for (let k = 1; k < slots.length; k++) slots[k].y = Math.max(slots[k].y, slots[k - 1].y + slots[k - 1].h);
  if (slots[slots.length - 1].y > H - B) { slots[slots.length - 1].y = H - B; for (let k = slots.length - 2; k >= 0; k--) slots[k].y = Math.min(slots[k].y, slots[k + 1].y - slots[k].h); }
  const pos = slots.filter((q) => q.e).map((q) => q.y), gl = slots.find((q) => !q.e)!.y;
  g.append("text").attr("class", "lab").attr("x", lx).attr("y", gl + 6).style("font-size", "12px").style("font-weight", 600).style("fill", ctx.ink(2)).text(`${Math.round((+gap.b.t - +gap.a.t) / 3.15576e10)} years without one`);
  g.append("text").attr("x", lx).attr("y", gl + 20).style("font-size", "10px").text(`${gap.a.t.getUTCFullYear()} to ${gap.b.t.getUTCFullYear()}, the longest quiet spell`);
  const top = ev.reduce((m, e) => (e.mag > m.mag ? e : m));
  const G = g.append("g").selectAll("g").data(ev).join("g");
  G.append("path").attr("d", (e) => `M${ax + r(e.mag) + 2},${y(e.t)} C${ax + 30},${y(e.t)} ${lx - 22},${pos[e.i]} ${lx - 6},${pos[e.i]}`).style("fill", "none").style("stroke", "var(--line)");
  const ripples = G.append("circle").attr("cx", ax).attr("cy", (e) => y(e.t)).attr("r", (e) => r(e.mag)).style("fill", "none").style("stroke", ctx.ink(1)).style("opacity", 0).style("pointer-events", "none");
  const dots = G.append("circle").attr("cx", ax).attr("cy", (e) => y(e.t)).attr("r", (e) => r(e.mag)).style("fill", (e) => (e === top ? ctx.ink(1) : ctx.ink(0))).style("fill-opacity", 0.85).style("stroke", "var(--surface)").attr("stroke-width", 1.5);
  const lab = G.append("text").attr("x", lx).attr("y", (e) => pos[e.i] + 4).style("font-size", "12px");
  lab.append("tspan").attr("class", "v").style("font-weight", 700).text((e) => `${e.t.getUTCFullYear()}  M${e.mag.toFixed(1)}  `);
  lab.append("tspan").attr("class", "lab").style("fill", "var(--fg-2)").text((e) => e.name);
  const info = (e: (typeof ev)[number]) => ({ label: `${d3.utcFormat("%-d %B %Y")(e.t)}`, value: `Magnitude ${e.mag.toFixed(1)}`, note: `${e.place}; ${(10 ** (1.5 * (e.mag - 8.5))).toFixed(1)}× the energy of an M8.5` });
  bind(ctx, G, info, (e) => Math.round((e.mag - 8.5) * 8));
  const ripple = (e: (typeof ev)[number]) => { ripples.filter((q) => q === e).style("opacity", 0.9).attr("r", r(e.mag)).transition().duration(dur(ctx, 900)).ease(d3.easeCubicOut).attr("r", r(e.mag) * 3.2).style("opacity", 0); ctx.sound.plink(1 + (e.mag - 8.5) * 6); };
  G.on("pointerenter.r", (_e, e) => ripple(e));
  ctx.play(ev.length, (i) => { G.style("opacity", (e) => (e.i <= i ? 1 : 0.25)); ripple(ev[i]); ctx.detail(info(ev[i])); }, ev.map((e) => `${e.t.getUTCFullYear()}`));
  ctx.onEnter(() => {
    dots.attr("r", 0).transition().delay((e) => e.i * dur(ctx, 110)).duration(dur(ctx, 450)).ease(d3.easeBackOut.overshoot(2)).attr("r", (e) => r(e.mag)).on("start", (e) => { if (e.mag >= 9) ripple(e); });
    lab.style("opacity", 0).transition().delay((e) => e.i * dur(ctx, 110) + dur(ctx, 200)).duration(dur(ctx, 300)).style("opacity", 1);
  });
};
export default render;
