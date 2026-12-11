import * as d3 from "d3";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, dur, num, hint, fillRow } from "../../../lib/kit";

type Row = { year: number; months: number[] };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
// years above zero in ink 1, below in ink 0, stronger the further from zero (m: the largest distance in the data)
const thread = (ctx: Ctx, v: number, m: number) => `color-mix(in oklab, ${v >= 0 ? ctx.ink(1) : ctx.ink(0)} ${Math.round(35 + Math.min(1, Math.abs(v) / m) * 65)}%, var(--surface))`;

const render: ChartRender = (ctx) => {
  const d = (ctx.data as Row[]).slice().sort((a, b) => a.year - b.year), f = num(ctx, "months");
  const sign = (v: number) => `${v > 0 ? "+" : ""}${f(v)}`;
  // what zero means and the words for over and under come from hints (the example: warmer/cooler than the 1951–1980 average)
  const base = hint<string>(ctx, "baseline") ?? "zero", abv = `${hint<string>(ctx, "above") ?? "above"} ${base}`, blw = `${hint<string>(ctx, "below") ?? "below"} ${base}`;
  // any number of weft rows (twelve months in the example): named by hints.periods, else month names for twelve, else 1..N
  const N = d3.max(d, (r) => r.months.length) || 1, hp = hint<string[] | string>(ctx, "periods"), hl = typeof hp === "string" ? hp.split(",") : hp, pn = hint<string>(ctx, "period") ?? "period";
  const PL = d3.range(N).map((i) => (hl?.[i] != null ? `${hl[i]}`.trim() : N === 12 ? MONTHS[i] : `${i + 1}`));
  const yMeans = d.map((r) => d3.mean(r.months)!), mAbs = d3.max(yMeans, Math.abs) || 1, vAbs = d3.max(d, (r) => d3.max(r.months, Math.abs)) || 1;
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide loom, rows fill the height, labels every other decade when tight
  const W = narrow ? 340 : 600, L = 34, R = 6, T = 14, CW = (W - L - R) / d.length, CH = narrow ? fillRow(ctx, W, N, 48, 24, 44) : 24, H = T + N * CH + 34, g = ctx.svg(W, H);
  const xw = (i: number) => L + i * CW, yw = (m: number) => T + m * CH;
  const loom = g.append("g");
  // weft: one horizontal thread per period, in the resting colour
  loom.selectAll("rect.weft").data(PL).join("rect").attr("class", "weft").attr("x", L - 4).attr("y", (_m, m) => yw(m) + 3).attr("width", W - L - R + 8).attr("height", CH - 6).attr("rx", 3).style("fill", ctx.rest);
  g.selectAll("text.m").data(PL).join("text").attr("class", "lab").attr("x", L - 8).attr("y", (_m, m) => yw(m) + CH / 2 + 4).attr("text-anchor", "end").style("font-size", "10px").text((m) => (m.length > 4 ? m.slice(0, 3) : m));
  // warp: one upright thread per year
  const warp = loom.selectAll("g.year").data(d).join("g").attr("class", "year");
  warp.append("rect").attr("x", (_r, i) => xw(i) + CW * 0.14).attr("y", T).attr("width", CW * 0.72).attr("height", N * CH).attr("rx", CW * 0.36).style("fill", (r) => thread(ctx, d3.mean(r.months)!, mAbs));
  // where the period passes over the year (a cooler month in the example), lay a piece of weft back on top
  const cells = d.flatMap((r, i) => r.months.map((v, m) => ({ r, i, m, v })));
  const over = loom.append("g").selectAll("rect").data(cells.filter((c) => c.v <= 0)).join("rect")
    .attr("x", (c) => xw(c.i) - 0.5).attr("y", (c) => yw(c.m) + 3).attr("width", CW + 1).attr("height", CH - 6).style("fill", ctx.rest);
  // a soft shadow line where each upright thread dives under, so the cloth reads as woven
  loom.append("g").selectAll("line").data(cells.filter((c) => c.v <= 0)).join("line")
    .attr("x1", (c) => xw(c.i) + CW * 0.18).attr("x2", (c) => xw(c.i) + CW * 0.82).attr("y1", (c) => yw(c.m) + 3).attr("y2", (c) => yw(c.m) + 3).style("stroke", "var(--paper)").attr("stroke-width", 1).style("opacity", 0.6);
  // invisible hit cells for reading every crossing
  const hit = g.append("g").selectAll("rect").data(cells).join("rect").attr("x", (c) => xw(c.i)).attr("y", (c) => yw(c.m)).attr("width", CW).attr("height", CH).style("fill", "transparent");
  bind(ctx, hit, (c) => ({ label: `${PL[c.m]} ${c.r.year}`, value: sign(c.v), note: c.v > 0 ? `${abv}: the year passes over` : `${blw}: the year passes under` }), (c) => Math.max(0, Math.min(7, Math.round(((c.v / vAbs + 1) / 2) * 7))));
  // decade marks under the cloth
  const dec = d.map((r, i) => ({ r, i })).filter((o) => o.r.year % (CW * 10 < 40 ? 20 : 10) === 0);
  g.selectAll("text.y").data(dec).join("text").attr("class", "v").attr("x", (o) => xw(o.i) + CW / 2).attr("y", H - 12).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text((o) => o.r.year);
  const cool = cells.filter((c) => c.v <= 0), lastCool = cool.length ? cool.reduce((a, c) => (c.r.year > a.r.year || (c.r.year === a.r.year && c.m > a.m) ? c : a)) : null;
  if (lastCool) ctx.detail({ label: `Last ${pn} ${blw}`, value: `${PL[lastCool.m]} ${lastCool.r.year}`, note: sign(lastCool.v) });
  const decades = d3.range(Math.floor(d[0].year / 10) * 10, d[d.length - 1].year + 1, 10);
  ctx.play(decades.length, (k) => { const a = decades[k]; warp.style("opacity", (r) => (r.year >= a && r.year < a + 10 ? 1 : 0.25)); over.style("opacity", (c) => (c.r.year >= a && c.r.year < a + 10 ? 1 : 0.25));
    const n = cells.filter((c) => c.r.year >= a && c.r.year < a + 10), cool = n.filter((c) => c.v <= 0).length;
    ctx.detail({ label: `${a}s`, value: `${cool} of ${n.length} ${pn}s ${blw}`, note: `mean ${sign(d3.mean(n, (c) => c.v)!)}` }); }, decades.map((a) => `${a}s`));
  ctx.onEnter(() => {
    warp.attr("transform", "translate(0,-14)").style("opacity", 0).transition().duration(dur(ctx, 400)).delay((_r, i) => i * 22).ease(d3.easeCubicOut).attr("transform", "translate(0,0)").style("opacity", 1);
    over.style("opacity", 0).transition().duration(dur(ctx, 300)).delay((c) => c.i * 22 + 200).style("opacity", 1);
  });
};
export default render;
