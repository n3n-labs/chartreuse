import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint, fillH } from "../../../lib/kit";

type Ev = { date: string; mag: number; place: string; lat: number; lon: number };

// "The 1964 Prince William Sound, Alaska Earthquake" → "Prince William Sound, Alaska"
const short = (p: string) => p.replace(/^The /, "").replace(/^\d{4} /, "").replace(/ Earthquake/g, "").replace(/\s*\(([^)]+)\)/, " ($1)").replace(/^\d+ km [NSEW]+ of /, "near ").replace(/ - /g, "–");

const render: ChartRender = (ctx) => {
  const P = d3.utcParse("%Y-%m-%d");
  const ev = (ctx.data as Ev[]).map((e, i) => ({ ...e, i, t: P(e.date)!, name: short(e.place) }));
  const narrow = ctx.width < 520; // phones (docs/mobile.md): 340 wide, each label on two lines (year and value, then the place), fills the height
  const W = narrow ? 340 : 600, T = 30, B = 20, H = narrow ? fillH(ctx, 340, 680, 900) : 640, ax = narrow ? 44 : 92, g = ctx.svg(W, H);
  // time runs over the data's decades; dot size over the data's range of values
  const [t0, t1] = d3.extent(ev, (e) => e.t) as [Date, Date], dec0 = Math.floor(t0.getUTCFullYear() / 10) * 10, dec1 = Math.ceil((t1.getUTCFullYear() + 1) / 10) * 10;
  const y = d3.scaleUtc().domain([P(`${dec0}-01-01`)!, P(`${dec1}-01-01`)!]).range([T, H - B]);
  const f = num(ctx, "mag"), [m0, m1] = d3.extent(ev, (e) => e.mag) as [number, number], K = (v: number) => (m1 > m0 ? (v - m0) / (m1 - m0) : 0.5);
  const r = (v: number) => 5 + K(v) * 10;
  // the energy note is only for earthquake magnitudes (a hint names the comparison magnitude)
  const eFrom = f.unit === "magnitude" ? hint<number>(ctx, "energyFrom") : undefined;
  // the axis: a spine with decade ticks on the left
  g.append("line").attr("x1", ax).attr("x2", ax).attr("y1", T - 10).attr("y2", H - B + 6).style("stroke", "var(--line)").attr("stroke-width", 2);
  const decades = d3.range(dec0, dec1 + 1, 10);
  g.append("g").selectAll("text").data(decades).join("text").attr("class", "v").attr("x", ax - 14).attr("y", (v) => y(P(`${v}-01-01`)!) + 4).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text((v) => `${v}`);
  g.append("g").selectAll("line").data(decades).join("line").attr("x1", ax - 6).attr("x2", ax).attr("y1", (v) => y(P(`${v}-01-01`)!)).attr("y2", (v) => y(P(`${v}-01-01`)!)).style("stroke", "var(--line)");
  // the longest quiet spell, typed by code
  let gap = { a: ev[0], b: ev[1] }; ev.slice(1).forEach((e, k) => { if (+e.t - +ev[k].t > +gap.b.t - +gap.a.t) gap = { a: ev[k], b: e }; });
  const gy0 = y(gap.a.t) + 18, gy1 = y(gap.b.t) - 18;
  g.append("rect").attr("x", ax - 3).attr("width", 6).attr("y", gy0).attr("height", gy1 - gy0).attr("rx", 3).style("fill", ctx.ink(2)).style("opacity", 0.35);
  // labels on the right, pushed apart so none overlap, with leader lines back to the dot
  // the quiet-spell note takes a slot in the label column too, so it never collides
  const lx = ax + (narrow ? 26 : 46), slots = ev.map((e) => ({ y: y(e.t), h: narrow ? 33 : 23, e: e as (typeof ev)[number] | null }));
  slots.splice(gap.a.i + 1, 0, { y: (gy0 + gy1) / 2, h: 40, e: null });
  for (let k = 1; k < slots.length; k++) slots[k].y = Math.max(slots[k].y, slots[k - 1].y + slots[k - 1].h);
  if (slots[slots.length - 1].y > H - B) { slots[slots.length - 1].y = H - B; for (let k = slots.length - 2; k >= 0; k--) slots[k].y = Math.min(slots[k].y, slots[k + 1].y - slots[k].h); }
  const pos = slots.filter((q) => q.e).map((q) => q.y), gl = slots.find((q) => !q.e)!.y;
  g.append("text").attr("class", "lab").attr("x", lx).attr("y", gl + 6).style("font-size", "12px").style("font-weight", 600).style("fill", ctx.ink(2)).text(`${Math.round((+gap.b.t - +gap.a.t) / 3.15576e10)} years without one`);
  g.append("text").attr("x", lx).attr("y", gl + (narrow ? 23 : 20)).style("font-size", "10px").text(narrow ? `${gap.a.t.getUTCFullYear()}–${gap.b.t.getUTCFullYear()}, the longest gap` : `${gap.a.t.getUTCFullYear()} to ${gap.b.t.getUTCFullYear()}, the longest quiet spell`);
  const top = ev.reduce((m, e) => (e.mag > m.mag ? e : m));
  const G = g.append("g").selectAll("g").data(ev).join("g");
  G.append("path").attr("d", (e) => `M${ax + r(e.mag) + 2},${y(e.t)} C${ax + 30},${y(e.t)} ${lx - 22},${pos[e.i]} ${lx - 6},${pos[e.i]}`).style("fill", "none").style("stroke", "var(--line)");
  const ripples = G.append("circle").attr("cx", ax).attr("cy", (e) => y(e.t)).attr("r", (e) => r(e.mag)).style("fill", "none").style("stroke", ctx.ink(1)).style("opacity", 0).style("pointer-events", "none");
  const dots = G.append("circle").attr("cx", ax).attr("cy", (e) => y(e.t)).attr("r", (e) => r(e.mag)).style("fill", (e) => (e === top ? ctx.ink(1) : ctx.ink(0))).style("fill-opacity", 0.85).style("stroke", "var(--surface)").attr("stroke-width", 1.5);
  const lab = G.append("text").attr("x", lx).attr("y", (e) => pos[e.i] + 4).style("font-size", "12px");
  lab.append("tspan").attr("class", "v").style("font-weight", 700).text((e) => `${e.t.getUTCFullYear()}  ${f.short(e.mag)}  `);
  lab.append("tspan").attr("class", "lab").style("fill", "var(--fg-2)").attr("x", narrow ? lx : null).attr("dy", narrow ? 15 : null).text((e) => (narrow && e.name.length > 38 ? e.name.slice(0, 37) + "…" : e.name));
  const info = (e: (typeof ev)[number]) => ({ label: `${d3.utcFormat("%-d %B %Y")(e.t)}`, value: f(e.mag), note: eFrom != null ? `${e.place}; ${(10 ** (1.5 * (e.mag - eFrom))).toFixed(1)}× the energy of an M${eFrom}` : e.place });
  bind(ctx, G, info, (e) => Math.round(K(e.mag) * 7));
  const ripple = (e: (typeof ev)[number]) => { ripples.filter((q) => q === e).style("opacity", 0.9).attr("r", r(e.mag)).transition().duration(dur(ctx, 900)).ease(d3.easeCubicOut).attr("r", r(e.mag) * 3.2).style("opacity", 0); ctx.sound.plink(1 + K(e.mag) * 6); };
  G.on("pointerenter.r", (_e, e) => ripple(e));
  ctx.play(ev.length, (i) => { G.style("opacity", (e) => (e.i <= i ? 1 : 0.25)); ripple(ev[i]); ctx.detail(info(ev[i])); }, ev.map((e) => `${e.t.getUTCFullYear()}`));
  ctx.onEnter(() => {
    dots.attr("r", 0).transition().delay((e) => e.i * dur(ctx, 110)).duration(dur(ctx, 450)).ease(d3.easeBackOut.overshoot(2)).attr("r", (e) => r(e.mag)).on("start", (e) => { if (K(e.mag) >= 0.5) ripple(e); });
    lab.style("opacity", 0).transition().delay((e) => e.i * dur(ctx, 110) + dur(ctx, 200)).duration(dur(ctx, 300)).style("opacity", 1);
  });
};
export default render;
