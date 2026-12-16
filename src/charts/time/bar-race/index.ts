import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint, clip, fillRow } from "../../../lib/kit";

type Data = { years: number[]; countries: { name: string; mt: number[] }[] };

const render: ChartRender = (ctx) => {
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide drawing
  const { years, countries } = ctx.data as Data, f = num(ctx, "mt"), TOP = Math.min(10, countries.length);
  // inks follow the names in hints.ink (a list, or comma-separated) when any is in the data, else the six biggest in the last year
  const named = ((v) => (Array.isArray(v) ? v : typeof v === "string" ? v.split(",") : []).map((s) => String(s).trim()))(hint<unknown>(ctx, "ink"));
  const ink = named.some((n) => countries.some((c) => c.name === n)) ? named : countries.slice().sort((a, b) => b.mt[years.length - 1] - a.mt[years.length - 1]).slice(0, 6).map((c) => c.name);
  const leads = hint<string>(ctx, "lead") ?? "is first"; // the Play line's verb ("emits the most" in the example)
  const W = narrow ? 340 : 600, barH = fillRow(ctx, narrow ? 340 : 600, TOP, narrow ? 102 : 98, 26), T = narrow ? 24 : 40, H = T + TOP * barH + (narrow ? 78 : 58), L = 112, R = 70, g = ctx.svg(W, H);
  const x = d3.scaleLinear().range([L, W - R]);
  const col = (n: string) => (ink.includes(n) && ink.indexOf(n) < 6 ? ctx.ink(ink.indexOf(n)) : ctx.rest);
  const axis = g.append("g");
  const bars = g.append("g");
  // wide: the axis numbers sit on top and the year and the leader share a band under the bars, so no text overlaps
  // (the year used to sit on the axis numbers and the leader line inside the bars)
  const tickY = narrow ? T + TOP * barH + 14 : T - 8;
  const yearT = g.append("text").attr("class", "big").attr("x", W - 10).attr("y", H - 4).attr("text-anchor", "end").style("font-size", narrow ? "44px" : "56px").style("opacity", 0.22);
  // narrow: the leader line gets its own row above the big year, which used to sit on top of it
  const totT = g.append("text").attr("class", "lab").attr("x", narrow ? 10 : L).attr("y", narrow ? T + TOP * barH + 34 : H - 14).attr("text-anchor", "start").style("font-size", "11px");
  g.append("text").attr("x", narrow ? L : L - 8).attr("y", narrow ? 12 : T - 8).attr("text-anchor", narrow ? "start" : "end").style("font-size", "10px").text(f.word);
  let cur = years.length - 1;
  const frame = (j: number, t: number) => {
    const rows = countries.map((c) => ({ name: c.name, v: c.mt[j] })).sort((a, b) => b.v - a.v);
    const top = rows.slice(0, TOP), rank = new Map(top.map((r, i) => [r.name, i]));
    x.domain([0, top[0].v * 1.05]);
    axis.selectAll("*").remove();
    // keep only ticks whose numbers fit side by side: on a phone 1,000 steps used to run together ("1,0002,000…")
    const all4 = x.ticks(4).slice(1), wide = Math.max(...all4.map((v) => f.short(v).length)) * 6.5 + 12, gap = all4.length > 1 ? x(all4[1]) - x(all4[0]) : Infinity;
    const ticks = all4.filter((_v, i) => (all4.length - 1 - i) % Math.max(1, Math.ceil(wide / gap)) === 0);
    axis.selectAll("line").data(ticks).join("line").attr("x1", (v) => x(v)).attr("x2", (v) => x(v)).attr("y1", narrow ? T - 4 : T - 2).attr("y2", T + TOP * barH).style("stroke", "var(--grid)");
    axis.selectAll("text").data(ticks).join("text").attr("class", "v").attr("x", (v) => x(v)).attr("y", tickY).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text((v) => f.short(v));
    const ease = d3.easeLinear;
    const b = bars.selectAll<SVGGElement, { name: string; v: number }>("g.b").data(top, (r) => r.name);
    const enter = b.enter().append("g").attr("class", "b").attr("transform", `translate(0,${T + TOP * barH})`).style("opacity", 0);
    enter.append("rect").attr("x", L).attr("height", barH - 6).attr("rx", 4).style("fill", (r) => col(r.name)).attr("width", 0);
    enter.append("text").attr("class", "lab n").attr("x", L - 8).attr("y", (barH - 6) / 2 + 4).attr("text-anchor", "end").style("font-size", "12px").text((r) => clip(r.name, 17));
    enter.append("text").attr("class", "v val").attr("y", (barH - 6) / 2 + 4).style("font-size", "11px");
    const all = enter.merge(b);
    all.transition().duration(t).ease(ease).attr("transform", (r) => `translate(0,${T + rank.get(r.name)! * barH})`).style("opacity", 1);
    all.select("rect").transition().duration(t).ease(ease).attr("width", (r) => Math.max(0, x(r.v) - L));
    all.select<SVGTextElement>("text.val").transition().duration(t).ease(ease).attr("x", (r) => x(r.v) + 6).tween("text", function (r) { const el = this as SVGTextElement & { _v?: number }, i = d3.interpolateNumber(el._v ?? 0, r.v); el._v = r.v; return (k: number) => { el.textContent = f.short(i(k)); }; });
    b.exit().transition().duration(t * 0.6).ease(ease).attr("transform", `translate(0,${T + TOP * barH + 10})`).style("opacity", 0).remove();
    yearT.text(`${years[j]}`);
    totT.text(`${top[0].name} leads with ${f(top[0].v)}`);
    bind(ctx, all, (r) => ({ label: `${r.name}, ${years[cur]}`, value: f(r.v), note: `#${rank.get(r.name)! + 1} that year` }), (r) => rank.get(r.name) ?? 0);
  };
  frame(cur, 0);
  // the year the last leader passed the first one
  const lead = (j: number) => countries.reduce((m, c) => (c.mt[j] > m.mt[j] ? c : m)), ci = lead(years.length - 1), us = lead(0);
  const pass = ci === us ? undefined : years.find((_y, j) => ci.mt[j] > us.mt[j]);
  // each year's slide lasts as long as the gap since the last step (the Play clock: 700 ms at 1×, 350 at 2×, a render's own),
  // so the bars never stop and wait between years. A fixed 650 ms left them standing still before each step (longer on a
  // busy page): the race looked stuck in places (Neha, 15 Dec).
  let lastStep = 0;
  const stepMs = () => { const now = performance.now(), gap = now - lastStep; lastStep = now; return gap > 150 && gap < 2000 ? gap * 1.25 : 650; };
  ctx.play(years.length, (j) => { const prev = cur, ms = stepMs(); cur = j; frame(j, Math.abs(j - prev) === 1 ? dur(ctx, ms) : 0);
    // the ting in the year the new leader passes the old one: a reveal (a step's own moment plays; a "done" no longer does)
    if (years[j] === pass) ctx.sound.reveal();
    ctx.detail({ label: `${years[j]}`, value: `${countries.map((c) => ({ n: c.name, v: c.mt[j] })).sort((a, b) => b.v - a.v)[0].n} ${leads}`, note: pass == null ? undefined : years[j] >= pass ? `${ci.name} passed ${us.name} in ${pass}` : `${ci.name}: ${f(ci.mt[j])}, ${us.name}: ${f(us.mt[j])}` }); }, years.map(String));
  ctx.onEnter(() => { bars.selectAll<SVGRectElement, any>("rect").attr("width", 0).transition().duration(dur(ctx, 900)).delay((_r, i) => i * 60).ease(d3.easeCubicOut).attr("width", (r) => Math.max(0, x(r.v) - L)); });
};
export default render;
