import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { dur, num, hint, fillH } from "../../../lib/kit";

type Data = { start: number; months: (number | null)[][] };
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const render: ChartRender = (ctx) => {
  const { start, months } = ctx.data as Data;
  const f = num(ctx, "months"), sg = (v: number) => (v > 0 ? "+" : "");
  // any number of periods a ring (twelve months in the example): named by hints.periods, else month names for twelve, else 1..N
  const N = d3.max(months, (yr) => yr.length) || 1, hp = hint<string[] | string>(ctx, "periods"), hl = typeof hp === "string" ? hp.split(",") : hp, pn = hint<string>(ctx, "period") ?? "period";
  const name = (i: number, long = false) => (hl?.[i] != null ? `${hl[i]}`.trim() : N === 12 ? (long ? LONG : MON)[i] : `${i + 1}`);
  const word = (i: number, long = false) => (hl?.[i] != null || N === 12 ? name(i, long) : `${pn} ${i + 1}`); // in sentences a bare number gets its period word
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide spiral, the unit word dropped from the centre, short notes
  const W = narrow ? 340 : 600, r0 = narrow ? 40 : 46, r1 = narrow ? 140 : 248, cy = narrow ? r1 + 28 : 292, H = narrow ? Math.max(cy + r1 + 84, fillH(ctx, 340, 0, 660)) : 620, cx = W / 2, g = ctx.svg(W, H);
  // one cell per period, in order; its colour is how far it sits from the N-period average centred on it (even N: half weight at both ends)
  const flat = months.flatMap((yr, y) => d3.range(N).map((m) => ({ y, m, year: start + y, v: yr[m] ?? null, k: y * N + m })));
  const h = Math.floor(N / 2), odd = N % 2 === 1;
  const val = (k: number) => flat[k]?.v ?? null;
  const cells = flat.filter((c) => c.v != null).map((c) => {
    const win = d3.range(c.k - h, c.k + h + 1).map((k, i) => ({ v: val(k), w: !odd && (i === 0 || i === 2 * h) ? 0.5 : 1 }));
    const avg = win.every((p) => p.v != null) ? d3.sum(win, (p) => p.v! * p.w) / N : null;
    return { ...c, v: c.v!, dev: avg == null ? null : c.v! - avg };
  });
  const n = months.length, k = (r1 - r0) / (n + 1);
  const rad = (y: number, m: number) => r0 + (y + m / N) * k; // the spiral climbs one ring a year
  const ang = (m: number) => (m / N) * Math.PI * 2 - Math.PI / 2;
  const cell = (c: (typeof cells)[number]) => { const s = Math.max(3, Math.round(216 / N)), pts: [number, number][] = [];
    for (let i = 0; i <= s; i++) { const mm = c.m + i / s, r = rad(c.y, mm) + k * 0.95; pts.push([cx + Math.cos(ang(mm)) * r, cy + Math.sin(ang(mm)) * r]); }
    for (let i = s; i >= 0; i--) { const mm = c.m + i / s, r = rad(c.y, mm); pts.push([cx + Math.cos(ang(mm)) * r, cy + Math.sin(ang(mm)) * r]); }
    return "M" + pts.map((p) => p.map((v) => v.toFixed(1)).join(",")).join("L") + "Z"; };
  const maxDev = d3.max(cells, (c) => Math.abs(c.dev ?? 0))!;
  const op = d3.scaleLinear().domain([0, maxDev]).range([0.12, 1]);
  const rest = (c: (typeof cells)[number]) => (c.dev == null ? 0.3 : op(Math.abs(c.dev)));
  // period spokes and names (thinned so neighbours never touch)
  const lr = r1 + (narrow ? 16 : 20), every = Math.max(1, Math.ceil((d3.max(d3.range(N), (m) => name(m).length)! * 6 + 4) / ((2 * Math.PI * lr) / N)));
  g.append("g").selectAll("line").data(d3.range(N)).join("line").attr("x1", (m) => cx + Math.cos(ang(m)) * r0).attr("y1", (m) => cy + Math.sin(ang(m)) * r0).attr("x2", (m) => cx + Math.cos(ang(m)) * (r1 + 8)).attr("y2", (m) => cy + Math.sin(ang(m)) * (r1 + 8)).style("stroke", "var(--grid)");
  g.append("g").selectAll("text").data(d3.range(0, N, every)).join("text").attr("class", "lab").attr("x", (m) => cx + Math.cos(ang(m + 0.5)) * lr).attr("y", (m) => cy + Math.sin(ang(m + 0.5)) * lr + 4).attr("text-anchor", "middle").style("font-size", "11px").text((m) => name(m));
  const paths = g.append("g").selectAll("path").data(cells).join("path").attr("d", cell).style("fill", (c) => (c.dev == null ? ctx.rest : c.dev > 0 ? ctx.ink(1) : ctx.ink(0))).style("opacity", rest);
  // which period is highest and lowest against its running average, on average (computed)
  const byM = d3.range(N).map((m) => d3.mean(cells.filter((c) => c.m === m && c.dev != null), (c) => c.dev!)!);
  const hi = byM.indexOf(d3.max(byM)!), lo = byM.indexOf(d3.min(byM)!);
  // decade marks up the first spoke
  g.append("g").selectAll("text").data(months.map((_v, y) => start + y).filter((yr) => yr % 10 === 0)).join("text").attr("class", "v").attr("x", cx + 4).attr("y", (yr) => cy - rad(yr - start, 0) - 1)
    .style("font-size", "9px").style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", "3px").style("pointer-events", "none").text((yr) => `${yr}`);
  const first = cells[0], last = cells[cells.length - 1];
  g.append("text").attr("class", "big").attr("x", cx).attr("y", cy + 2).attr("text-anchor", "middle").style("font-size", narrow ? "14px" : "17px").text(`${f.short(first.v)}→${f.short(last.v)}`);
  if (f.word && !narrow) g.append("text").attr("x", cx).attr("y", cy + 15).attr("text-anchor", "middle").style("font-size", "9px").text(f.word);
  g.append("text").attr("class", "lab").attr("x", 12).attr("y", H - 46).style("font-size", "11px").text(narrow ? `Orange: above the running average, peak ${word(hi)}` : `Orange: above the running average, highest in ${word(hi, true)} on average.`);
  g.append("text").attr("class", "lab").attr("x", 12).attr("y", H - 30).style("font-size", "11px").text(narrow ? `Blue: below it, lowest in ${word(lo)}` : `Blue: below it, lowest in ${word(lo, true)} on average.`);
  g.append("text").attr("x", 12).attr("y", H - 12).style("font-size", "10px").text(narrow ? `${start} at the centre, ${last.year} at the edge` : `Rings run from ${start} at the centre to ${last.year} at the edge; the level ${last.v >= first.v ? "rose" : "fell"} from ${f.short(first.v)} to ${f(last.v)}.`);
  // hover: find the cell under the pointer from its angle and radius
  const ring = g.append("path").style("fill", "none").style("stroke", "var(--fg)").attr("stroke-width", 1.5).style("pointer-events", "none");
  let curK = -1;
  const pick = (e: PointerEvent) => { const [px, py] = d3.pointer(e, g.node()); const a = Math.atan2(py - cy, px - cx) + Math.PI / 2, m = ((((a / (Math.PI * 2)) * N) % N) + N) % N, r = Math.hypot(px - cx, py - cy);
    const y = Math.floor((r - r0) / k - m / N); return cells.find((q) => q.y === y && q.m === Math.floor(m)); };
  const show = (c: (typeof cells)[number], e?: Event) => {
    ring.attr("d", cell(c));
    const info = { label: `${word(c.m, true)} ${c.year}`, value: f(c.v), note: c.dev == null ? "no running average at the ends of the record" : `${sg(c.dev)}${f(c.dev)} against its ${N}-${pn} average` };
    ctx.detail(info); if (e) ctx.tip.show(`${info.label}<br><b>${info.value}</b><br>${info.note}`, e);
    if (c.k !== curK) { curK = c.k; ctx.sound.pop(Math.floor((c.m * 12) / N)); } };
  g.append("circle").attr("cx", cx).attr("cy", cy).attr("r", r1 + 4).style("fill", "transparent").style("cursor", "crosshair")
    .on("pointermove pointerdown", (e: PointerEvent) => { const c = pick(e); if (c) show(c, e); else { ring.attr("d", null); ctx.tip.hide(); } })
    .on("pointerleave", () => { ring.attr("d", null); ctx.tip.hide(); curK = -1; });
  const base = d3.mean(cells.filter((c) => c.y === 0), (c) => c.v)!;
  ctx.play(n, (y) => { paths.style("opacity", (c) => (c.y === y ? 1 : c.y < y ? 0.3 : 0.06)); const mean = d3.mean(cells.filter((c) => c.y === y), (c) => c.v)!;
    ctx.detail({ label: `${start + y}`, value: `${f(mean)} on average`, note: `${sg(mean - base)}${f(mean - base)} since ${start}` }); }, d3.range(n).map((y) => `${start + y}`));
  ctx.onEnter(() => paths.style("opacity", 0).transition().delay((c) => c.k * dur(ctx, 3)).duration(dur(ctx, 250)).style("opacity", rest).on("start", (c) => { if (c.m === 0 && c.y % 10 === 0) ctx.sound.tick(); }));
};
export default render;
