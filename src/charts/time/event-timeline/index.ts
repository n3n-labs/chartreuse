import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint, fillH } from "../../../lib/kit";

type Ev = { date: string; mag: number; place: string; lat: number; lon: number };

// "The 1964 Prince William Sound, Alaska Earthquake" → "Prince William Sound, Alaska"
const short = (p: string) => p.replace(/^The /, "").replace(/^\d{4} /, "").replace(/ Earthquake/g, "").replace(/\s*\(([^)]+)\)/, " ($1)").replace(/^\d+ km [NSEW]+ of /, "near ").replace(/ - /g, "–");

// dates at any grain: "1960", "1960-05", "1960-05-22" or an ISO date-time (UTC unless it says otherwise)
const P = (v: string | number) => { const s = String(v).trim().replace(" ", "T");
  return new Date(/^\d{4}$/.test(s) ? `${s}-01-01T00:00:00Z` : /^\d{4}-\d\d$/.test(s) ? `${s}-01T00:00:00Z` : /^\d{4}-\d\d-\d\d$/.test(s) ? `${s}T00:00:00Z` : /[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s : `${s}Z`); };
// a length of time in the largest unit that fits it at least twice: "40 years", "6 days", "3 hours"
const UNITS: [string, number][] = [["year", 3.15576e10], ["month", 2.6298e9], ["day", 864e5], ["hour", 36e5], ["minute", 6e4], ["second", 1e3]];
const long = (ms: number) => { const [u, k] = UNITS.find(([, k]) => ms >= 2 * k) ?? UNITS[5], n = Math.round(ms / k); return `${n} ${u}${n === 1 ? "" : "s"}`; };

const render: ChartRender = (ctx) => {
  const ev = (ctx.data as Ev[]).map((e) => ({ ...e, t: P(e.date), name: short(e.place) })).sort((a, b) => +a.t - +b.t).map((e, i) => ({ ...e, i }));
  const narrow = ctx.width < 520; // phones (docs/mobile.md): 340 wide, each label on two lines (year and value, then the place), fills the height
  const W = narrow ? 340 : 600, T = 30, B = 20, H = narrow ? fillH(ctx, 340, 680, 900) : 640, g = ctx.svg(W, H);
  // time runs over the data's decades (30 years or more), whole years (3 or more), else the span itself, nicely rounded
  const [t0, t1] = d3.extent(ev, (e) => e.t) as [Date, Date], span = +t1 - +t0, yrs = span / 3.15576e10, Y = (v: number) => new Date(Date.UTC(v, 0, 1));
  const step = yrs >= 30 ? 10 : yrs >= 3 ? [1, 2, 5].find((k) => yrs / k <= 12)! : 0, dec0 = Math.floor(t0.getUTCFullYear() / (step || 1)) * (step || 1), dec1 = Math.ceil((t1.getUTCFullYear() + 1) / (step || 1)) * (step || 1);
  const y = d3.scaleUtc().range([T, H - B]).domain(step ? [Y(dec0), Y(dec1)] : span ? [new Date(+t0 - span * 0.03), new Date(+t1 + span * 0.03)] : [d3.utcDay.offset(t0, -1), d3.utcDay.offset(t0, 1)]);
  // labels, ticks and Play name events by year over long spans, else by day or clock time
  const fmt = d3.utcFormat(step ? "%Y" : span >= 60 * 864e5 ? "%-d %b %Y" : span >= 2 * 864e5 ? "%-d %b %H:%M" : span >= 2 * 36e5 ? "%H:%M" : "%H:%M:%S");
  const tickF = d3.utcFormat(step ? "%Y" : span >= 60 * 864e5 ? "%b %Y" : span >= 2 * 864e5 ? "%-d %b" : span >= 2 * 36e5 ? "%H:%M" : "%H:%M:%S");
  const when = (t: Date) => (step ? `${t.getUTCFullYear()}` : fmt(t));
  const f = num(ctx, "mag"), [m0, m1] = d3.extent(ev, (e) => e.mag) as [number, number], K = (v: number) => (m1 > m0 ? (v - m0) / (m1 - m0) : 0.5);
  const r = (v: number) => 5 + K(v) * 10;
  // the energy note is only for earthquake magnitudes (a hint names the comparison magnitude)
  const eFrom = f.unit === "magnitude" ? hint<number>(ctx, "energyFrom") : undefined;
  // the axis: a spine with ticks on the left (decades in the example), moved right on phones for longer tick labels
  const decades = step ? d3.range(dec0, dec1 + 1, step).map(Y) : y.ticks(narrow ? 6 : 8), ax = narrow ? (step ? 44 : 34 + 6 * d3.max(decades, (v) => tickF(v).length)!) : 92;
  g.append("line").attr("x1", ax).attr("x2", ax).attr("y1", T - 10).attr("y2", H - B + 6).style("stroke", "var(--line)").attr("stroke-width", 2);
  g.append("g").selectAll("text").data(decades).join("text").attr("class", "v").attr("x", ax - 14).attr("y", (v) => y(v) + 4).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text(tickF);
  g.append("g").selectAll("line").data(decades).join("line").attr("x1", ax - 6).attr("x2", ax).attr("y1", (v) => y(v)).attr("y2", (v) => y(v)).style("stroke", "var(--line)");
  // the longest quiet spell, typed by code
  let gap = { a: ev[0], b: ev[1] ?? ev[0] }; ev.slice(1).forEach((e, k) => { if (+e.t - +ev[k].t > +gap.b.t - +gap.a.t) gap = { a: ev[k], b: e }; });
  const gy0 = y(gap.a.t) + 18, gy1 = y(gap.b.t) - 18, hasGap = ev.length > 1;
  if (hasGap) g.append("rect").attr("x", ax - 3).attr("width", 6).attr("y", gy0).attr("height", Math.max(0, gy1 - gy0)).attr("rx", 3).style("fill", ctx.ink(2)).style("opacity", 0.35);
  // labels on the right, pushed apart so none overlap, with leader lines back to the dot
  // the quiet-spell note takes a slot in the label column too, so it never collides
  const lx = ax + (narrow ? 26 : 46), slots = ev.map((e) => ({ y: y(e.t), h: narrow ? 33 : 23, e: e as (typeof ev)[number] | null }));
  if (hasGap) slots.splice(gap.a.i + 1, 0, { y: (gy0 + gy1) / 2, h: 40, e: null });
  for (let k = 1; k < slots.length; k++) slots[k].y = Math.max(slots[k].y, slots[k - 1].y + slots[k - 1].h);
  if (slots[slots.length - 1].y > H - B) { slots[slots.length - 1].y = H - B; for (let k = slots.length - 2; k >= 0; k--) slots[k].y = Math.min(slots[k].y, slots[k + 1].y - slots[k].h); }
  const pos = slots.filter((q) => q.e).map((q) => q.y), gl = slots.find((q) => !q.e)?.y;
  if (gl != null) { g.append("text").attr("class", "lab").attr("x", lx).attr("y", gl + 6).style("font-size", "12px").style("font-weight", 600).style("fill", ctx.ink(2)).text(`${long(+gap.b.t - +gap.a.t)} without one`);
    g.append("text").attr("x", lx).attr("y", gl + (narrow ? 23 : 20)).style("font-size", "10px").text(narrow ? `${when(gap.a.t)}–${when(gap.b.t)}, the longest gap` : `${when(gap.a.t)} to ${when(gap.b.t)}, the longest quiet spell`); }
  const top = ev.reduce((m, e) => (e.mag > m.mag ? e : m));
  const G = g.append("g").selectAll("g").data(ev).join("g");
  G.append("path").attr("d", (e) => `M${ax + r(e.mag) + 2},${y(e.t)} C${ax + 30},${y(e.t)} ${lx - 22},${pos[e.i]} ${lx - 6},${pos[e.i]}`).style("fill", "none").style("stroke", "var(--line)");
  const ripples = G.append("circle").attr("cx", ax).attr("cy", (e) => y(e.t)).attr("r", (e) => r(e.mag)).style("fill", "none").style("stroke", ctx.ink(1)).style("opacity", 0).style("pointer-events", "none");
  const dots = G.append("circle").attr("cx", ax).attr("cy", (e) => y(e.t)).attr("r", (e) => r(e.mag)).style("fill", (e) => (e === top ? ctx.ink(1) : ctx.ink(0))).style("fill-opacity", 0.85).style("stroke", "var(--surface)").attr("stroke-width", 1.5);
  const lab = G.append("text").attr("x", lx).attr("y", (e) => pos[e.i] + 4).style("font-size", "12px");
  lab.append("tspan").attr("class", "v").style("font-weight", 700).text((e) => `${when(e.t)}  ${f.short(e.mag)}  `);
  lab.append("tspan").attr("class", "lab").style("fill", "var(--fg-2)").attr("x", narrow ? lx : null).attr("dy", narrow ? 15 : null).text((e) => (narrow && e.name.length > 38 ? e.name.slice(0, 37) + "…" : e.name));
  const info = (e: (typeof ev)[number]) => ({ label: d3.utcFormat(/^\d{4}(-\d\d){0,2}$/.test(String(e.date).trim()) ? "%-d %B %Y" : "%-d %B %Y, %H:%M")(e.t), value: f(e.mag), note: eFrom != null ? `${e.place}; ${(10 ** (1.5 * (e.mag - eFrom))).toFixed(1)}× the energy of an M${eFrom}` : e.place });
  bind(ctx, G, info, (e) => Math.round(K(e.mag) * 7));
  const ripple = (e: (typeof ev)[number]) => { ripples.filter((q) => q === e).style("opacity", 0.9).attr("r", r(e.mag)).transition().duration(dur(ctx, 900)).ease(d3.easeCubicOut).attr("r", r(e.mag) * 3.2).style("opacity", 0); ctx.sound.plink(1 + K(e.mag) * 6); };
  G.on("pointerenter.r", (_e, e) => ripple(e));
  ctx.play(ev.length, (i) => { G.style("opacity", (e) => (e.i <= i ? 1 : 0.25)); ripple(ev[i]); ctx.detail(info(ev[i])); }, ev.map((e) => when(e.t)));
  ctx.onEnter(() => {
    dots.attr("r", 0).transition().delay((e) => e.i * dur(ctx, 110)).duration(dur(ctx, 450)).ease(d3.easeBackOut.overshoot(2)).attr("r", (e) => r(e.mag)).on("start", (e) => { if (K(e.mag) >= 0.5) ripple(e); });
    lab.style("opacity", 0).transition().delay((e) => e.i * dur(ctx, 110) + dur(ctx, 200)).duration(dur(ctx, 300)).style("opacity", 1);
  });
};
export default render;
