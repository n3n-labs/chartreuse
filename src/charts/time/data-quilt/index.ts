import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint } from "../../../lib/kit";

type Year = { year: number; months: (number | null)[] };
type Data = { years: Year[] };
const MON = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const render: ChartRender = (ctx) => {
  const Y = (ctx.data as Data).years, first = Y[0].year;
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide quilt, shorter header
  const W = narrow ? 340 : 600, left = narrow ? 44 : 50, top = 74, gap = narrow ? 3 : 5, ps = (W - left - gap * 9) / 10, H = top + Math.ceil((Y[Y.length - 1].year - Math.floor(first / 10) * 10 + 1) / 10) * (ps + gap) + 14;
  const vmax = d3.max(Y, (y) => d3.max(y.months, (v) => v ?? 0))! || 1, f = num(ctx, "months");
  // any number of stitches a patch (twelve months in the example): named by hints.periods, else month names for twelve, else 1..N
  const N = d3.max(Y, (y) => y.months.length) || 1, hp = hint<string[] | string>(ctx, "periods"), hl = typeof hp === "string" ? hp.split(",") : hp, pn = hint<string>(ctx, "period") ?? "period";
  const PL = d3.range(N).map((i) => (hl?.[i] != null ? `${hl[i]}`.trim() : N === 12 ? MON[i] : `${i + 1}`));
  const shade = d3.scalePow().exponent(0.75).domain([0, vmax]).range([0.05, 1]);
  const C = Math.max(1, Math.round(Math.sqrt(N * 0.75))), R = Math.ceil(N / C); // stitches a little taller than wide: 12 months 3 across, 4 down
  const cw = (ps - 8) / C, ch = (ps - 8) / R;
  const g = ctx.svg(W, H);
  const dec0 = Math.floor(first / 10) * 10;
  const pos = (yr: number) => ({ x: left + (yr % 10) * (ps + gap), y: top + Math.floor((yr - dec0) / 10) * (ps + gap) });

  // header: a swatch strip and column digits
  g.append("text").attr("class", "lab").attr("x", 0).attr("y", 14).style("font-size", "11px").style("fill", "var(--muted)").text(narrow ? `a patch per year, a stitch per ${pn}` : `one patch per year, one stitch per ${pn}; deeper thread, ${f.word ? `more ${f.word}` : "higher value"}`);
  const sw = g.append("g").attr("transform", "translate(0,24)");
  const sv = d3.ticks(0, vmax, 5).slice(0, 7), skip = d3.max(sv, (v) => f.short(v).length)! * (narrow ? 8 : 6) > 32; // long numbers: label every other swatch
  sv.forEach((v, i) => { sw.append("rect").attr("x", i * 34).attr("width", 30).attr("height", 9).attr("rx", 2).style("fill", ctx.ink(0)).style("fill-opacity", shade(v));
    sw.append("text").attr("class", "v").attr("x", i * 34 + 15).attr("y", 21).attr("text-anchor", "middle").style("font-size", "9.5px").style("fill", "var(--muted)").text(skip && i % 2 ? "" : f.short(v)); });
  d3.range(10).forEach((k) => g.append("text").attr("class", "v").attr("x", left + k * (ps + gap) + ps / 2).attr("y", top - 6).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text(narrow ? `${k}` : `…${k}`));
  d3.range(dec0, Y[Y.length - 1].year + 1, 10).forEach((d) => g.append("text").attr("class", "v").attr("x", left - 8).attr("y", pos(d).y + ps / 2 + 4).attr("text-anchor", "end").style("font-size", "11px").text(`${d}s`));

  // patches: a cloth square, a stitched border, one basket-weave stitch per period
  const up = (m: number) => (Math.floor(m / C) + m) % 2 === 1; // upright stitches alternate with flat ones
  const patch = g.selectAll("g.p").data(Y).join("g").attr("class", "p").attr("transform", (y) => `translate(${pos(y.year).x},${pos(y.year).y})`);
  patch.append("rect").attr("width", ps).attr("height", ps).attr("rx", 4).style("fill", "var(--hl)");
  patch.append("rect").attr("x", 2).attr("y", 2).attr("width", ps - 4).attr("height", ps - 4).attr("rx", 3).style("fill", "none").style("stroke", "var(--muted)").attr("stroke-dasharray", "2 2.5").style("opacity", 0.5);
  patch.selectAll("rect.s").data((y) => y.months.map((v, m) => ({ v, m }))).join("rect").attr("class", "s")
    .attr("x", (s) => 4 + (s.m % C) * cw + (up(s.m) ? cw * 0.3 : 0.8)).attr("y", (s) => 4 + Math.floor(s.m / C) * ch + (up(s.m) ? 0.8 : ch * 0.22))
    .attr("width", (s) => (up(s.m) ? cw * 0.4 : cw - 1.6)).attr("height", (s) => (up(s.m) ? ch - 1.6 : ch * 0.56)).attr("rx", 1.8)
    .style("fill", ctx.ink(0)).style("fill-opacity", (s) => (s.v == null ? 0 : shade(s.v)));
  const mean = (y: Year) => d3.mean(y.months, (v) => v ?? undefined)!;
  const info = (y: Year) => { const i = d3.maxIndex(y.months, (v) => v ?? -1); return { label: `${y.year}`, value: `${f(mean(y))} a month on average`, note: `highest ${pn} ${PL[i]} (${f.short(y.months[i] ?? NaN)})` }; };
  bind(ctx, patch, info, (y) => Math.min(7, Math.floor((mean(y) / vmax) * 8)));

  // the busiest year, ringed
  const top1 = d3.greatest(Y, mean)!;
  const p1 = pos(top1.year);
  g.append("rect").attr("x", p1.x - 2.5).attr("y", p1.y - 2.5).attr("width", ps + 5).attr("height", ps + 5).attr("rx", 6).style("fill", "none").style("stroke", ctx.ink(1)).attr("stroke-width", 2);

  ctx.button("Listen to the cycle", () => ctx.sound.play(Y.map(mean)));
  // stitched in, year by year
  ctx.onEnter(() => { patch.style("opacity", 0).attr("transform", (y) => `translate(${pos(y.year).x + ps / 2},${pos(y.year).y + ps / 2}) scale(0.5) translate(${-ps / 2},${-ps / 2})`)
    .transition().delay((_y, i) => i * 28).duration(dur(ctx, 380)).ease(d3.easeBackOut.overshoot(1.6)).style("opacity", 1).attr("transform", (y) => `translate(${pos(y.year).x},${pos(y.year).y})`)
    .on("start", (y) => { if (y.year % 10 === 0) ctx.sound.tick(); }); });
};
export default render;
