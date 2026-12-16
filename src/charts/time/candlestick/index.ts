import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, domainFor, dur, edge, fillH, gridY, hint, num } from "../../../lib/kit";

type Row = { date: string | number; open: number; high: number; low: number; close: number };
type Candle = Row & { t: Date | null; raw: string; n: number; end: Date | null; i: number };

// "2020", "2020-04", "2020-04-20" or a full time, read as UTC; null when it isn't a date, and the words are shown as given
const when = (v: string | number): Date | null => {
  const s = String(v).trim(), full = /^\d{4}$/.test(s) ? `${s}-01-01` : /^\d{4}-\d{2}$/.test(s) ? `${s}-01` : s;
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(full) ? `${full}T00:00:00Z` : /T?\d\d:\d\d(:\d\d)?(\.\d+)?$/.test(full) && !/[+-]\d\d:?\d\d$/.test(full) ? `${full.replace(" ", "T")}Z` : full);
  return Number.isFinite(+d) ? d : null;
};
const F = { year: d3.utcFormat("%Y"), month: d3.utcFormat("%b"), monthYear: d3.utcFormat("%b %Y"), day: d3.utcFormat("%-d %b"), dayYear: d3.utcFormat("%-d %b %Y"), time: d3.utcFormat("%H:%M"), dayTime: d3.utcFormat("%-d %b, %H:%M") };

const render: ChartRender = (ctx) => {
  const f = num(ctx, "close"), narrow = ctx.width < 520, W = narrow ? 340 : 600, H = narrow ? fillH(ctx, W, 400, 640) : 360;
  // the highest and lowest of the four prices, whatever order a row gives them in
  let d: Candle[] = (ctx.data as Row[]).map((r) => { const t = when(r.date); return { ...r, high: Math.max(r.open, r.high, r.low, r.close), low: Math.min(r.open, r.high, r.low, r.close), t, end: t, raw: String(r.date), n: 1, i: 0 }; });
  if (!d.length) throw new Error("No rows, so there is nothing to draw");
  if (d.every((r) => r.t)) d.sort((a, b) => +a.t! - +b.t!);
  const ext = (rows: Candle[]) => domainFor(ctx, rows.flatMap((r) => [r.high, r.low]), "close", { zero: false });
  const [lo, hi] = ext(d), L = 12 + 6.6 * Math.max(...d3.ticks(lo, hi, 5).map((v) => f.short(v).length)), R = 6, T = 34, B = 26;
  // more candles than fit at a readable width: neighbours join into one (first open, last close, highest high, lowest low)
  const k = Math.ceil(d.length / Math.floor((W - L - R) / (narrow ? 5 : 4.5)));
  if (k > 1) d = d3.range(0, d.length, k).map((a) => { const s = d.slice(a, a + k); return { ...s[0], close: s[s.length - 1].close, high: d3.max(s, (r) => r.high)!, low: d3.min(s, (r) => r.low)!, end: s[s.length - 1].t, n: s.length }; });
  d.forEach((r, i) => { r.i = i; });

  const g = ctx.svg(W, H), y = d3.scaleLinear().domain([lo, hi]).range([H - B, T]), pitch = Math.min(44, (W - L - R) / d.length), x0 = L + (W - L - R - pitch * d.length) / 2, x = (i: number) => x0 + pitch * (i + 0.5), bw = Math.min(20, Math.max(2.4, pitch * (narrow ? 0.76 : 0.66)));
  gridY(g, y, L, W - L - R, 5, (v) => f.short(v));
  if (lo < 0 && hi > 0) g.append("line").attr("x1", L).attr("x2", W - R).attr("y1", y(0)).attr("y2", y(0)).style("stroke", "var(--fg)").attr("stroke-width", 1.2);

  // dates under the first candle of each year, month, day or hour, by how long the data runs
  const ts = d.map((r) => r.t).filter((t): t is Date => !!t), span = ts.length === d.length && d.length > 1 ? (+ts[ts.length - 1] - +ts[0]) / 864e5 : 0;
  const unit = span > 900 ? F.year : span > 75 ? F.month : span > 2 ? F.day : d.some((r) => /\d:\d\d/.test(r.raw)) ? F.time : F.day;
  const marks = d.filter((r, i) => !r.t || i === 0 || unit(r.t) !== unit(d[i - 1].t ?? r.t)), room = Math.floor((W - L - R) / (narrow ? 58 : 46)), every = Math.max(1, Math.ceil(marks.length / room));
  const tick = (r: Candle, j: number) => (!r.t ? (r.raw.length > 9 ? r.raw.slice(0, 8) + "…" : r.raw) : j === 0 && unit === F.month ? F.monthYear(r.t) : unit(r.t));
  const named = marks.filter((_r, j) => j % every === 0), wide = (j: number) => tick(named[j], j).length * 6.8;
  // the first one carries the year, so it can run into the next: that one goes
  if (named.length > 1 && d.length > 3 && L + wide(0) + 6 > x(named[1].i) - wide(1) / 2) named.splice(1, 1);
  g.append("g").selectAll("text").data(named).join("text").attr("class", "v").attr("x", (r, j) => (j === 0 && d.length > 3 ? L : x(r.i))).attr("y", H - 6).attr("text-anchor", (_r, j) => (j === 0 && d.length > 3 ? "start" : "middle"))
    .style("font-size", "11px").style("fill", "var(--muted)").text(tick);

  // the one that leads: the candle that travelled furthest between its low and its high
  const range = (r: Candle) => r.high - r.low, lead = d.length > 1 ? d.reduce((a, b) => (range(b) > range(a) ? b : a)) : d[0], on = range(lead) > 0;
  const down = on && Math.min(lead.open, lead.close) - lead.low >= lead.high - Math.max(lead.open, lead.close), tip = down ? lead.low : lead.high;
  const up = `color-mix(in oklab, ${ctx.ink(1)} 70%, var(--surface))`, tone = (r: Candle) => (on && r === lead ? ctx.ink(0) : r.close >= r.open ? up : ctx.rest);

  // which colour is which
  const K = g.append("g").attr("class", "cr-legend").selectAll("g").data([{ t: "closed higher", c: up }, { t: "closed lower", c: ctx.rest }]).join("g").attr("transform", (_k, i) => `translate(${L + i * 104},14)`);
  K.append("rect").attr("width", 7).attr("height", 12).attr("y", -10).attr("rx", 1.5).style("fill", (q) => q.c);
  K.append("text").attr("class", "lab").attr("x", 12).style("font-size", "11px").text((q) => q.t);

  const C = g.append("g").selectAll<SVGGElement, Candle>("g").data(d).join("g").attr("transform", (r) => `translate(${x(r.i)},0)`);
  const wick = C.append("line").attr("y1", (r) => y(r.high)).attr("y2", (r) => y(r.low)).style("stroke", tone).attr("stroke-width", (r) => (on && r === lead ? Math.max(2.4, bw * 0.4) : Math.max(1, Math.min(1.6, bw * 0.3)))).attr("stroke-linecap", "round");
  const bodyY = (r: Candle) => Math.min(y(r.open), y(r.close)), bodyH = (r: Candle) => Math.max(1.6, Math.abs(y(r.open) - y(r.close)));
  const body = C.append("rect").attr("x", -bw / 2).attr("width", bw).attr("rx", Math.min(2, bw / 4)).attr("y", bodyY).attr("height", bodyH).style("fill", tone).style("stroke", edge).attr("stroke-width", 0.6);
  // the whole column answers the pointer, so a thin wick is easy to reach
  C.append("rect").attr("class", "hit").attr("x", -pitch / 2).attr("width", pitch).attr("y", T).attr("height", H - B - T).style("fill", "transparent");

  const word = hint<string>(ctx, "period"), dated = (t: Date) => (span > 0 && span <= 2 ? F.dayTime(t) : F.dayYear(t));
  const name = (r: Candle) => (!r.t ? r.raw : r.n > 1 && r.end && +r.end !== +r.t ? `${dated(r.t)} to ${dated(r.end)}` : `${word ? `${word} ` : ""}${/^\d{4}$/.test(r.raw) ? r.raw : /^\d{4}-\d{2}$/.test(r.raw) ? F.monthYear(r.t) : dated(r.t)}`);
  const info = (r: Candle) => ({ label: name(r), value: `${f.short(r.open)} → ${f(r.close)}`, note: `high ${f.short(r.high)}, low ${f.short(r.low)}` });
  bind(ctx, C, info, (r) => r.i % 8);
  C.on("pointerenter.s", function () { d3.select(this).select(".hit").style("fill", "var(--grid)").style("fill-opacity", 0.5); }).on("pointerleave.s", function () { d3.select(this).select(".hit").style("fill", "transparent"); });

  // the lead's number and date at the end of its long wick, on the clearer side
  const num1 = f.short(tip), when1 = name(lead), size = narrow ? 30 : 34, tw = Math.max(num1.length * size * 0.6, when1.length * 6.4), ty = Math.max(T + size, Math.min(H - B - 18, y(tip) + (down ? 2 : size * 0.8)));
  const crowd = (a: number) => d.filter((r) => r !== lead && x(r.i) + bw / 2 > a && x(r.i) - bw / 2 < a + tw && y(r.low) > ty - size * 0.8 && y(r.high) < ty + 18).length;
  const right = x(lead.i) + bw + 6, left = x(lead.i) - bw - 6 - tw, fits = (a: number) => a >= L && a + tw <= W - R, side = [right, left].filter(fits).sort((a, b) => crowd(a) - crowd(b))[0] ?? Math.max(L, Math.min(W - R - tw, right));
  const N = g.append("g").style("pointer-events", "none").attr("transform", `translate(${side},${ty})`), end1 = side < x(lead.i), ax = end1 ? tw : 0, halo = (s: d3.Selection<SVGTextElement, unknown, null, undefined>) => s.attr("x", ax).attr("text-anchor", end1 ? "end" : "start").style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", "4px").style("stroke-linejoin", "round");
  if (on) {
    halo(N.append("text")).attr("class", "big").style("font-size", `${size}px`).style("fill", ctx.ink(0)).text(num1);
    halo(N.append("text")).attr("class", "lab").attr("y", 16).style("font-size", "12px").text(when1);
  }

  // phones: a candle is thinner than a finger, so Play walks the same candles in up to 12 stretches
  if (narrow && d.length > 12) {
    const per = Math.ceil(d.length / 12), parts = d3.range(0, d.length, per).map((a) => d.slice(a, a + per));
    ctx.play(parts.length, (i) => {
      const s = parts[i], a = s[0], z = s[s.length - 1], has = s.includes(lead);
      C.style("opacity", (r) => (s.includes(r) ? 1 : 0.3)); N.style("opacity", has || i === parts.length - 1 ? 1 : 0.3);
      if (i === parts.length - 1) C.style("opacity", 1);
      ctx.detail({ label: `${name(a)} to ${z.t ? dated(z.end ?? z.t) : z.raw}`, value: `${f.short(a.open)} → ${f(z.close)}`, note: `high ${f.short(d3.max(s, (r) => r.high)!)}, low ${f.short(d3.min(s, (r) => r.low)!)}` });
      if (has && on) ctx.sound.reveal();
    }, parts.map((s) => (s[0].t ? unit === F.month ? F.day(s[0].t) : unit(s[0].t) : s[0].raw)));
  }

  ctx.onEnter(() => {
    // the candles fill in left to right, each growing out of its open; then the lead's long wick runs out to its number
    const each = dur(ctx, 360), gap = Math.min(60, 1300 / d.length), late = dur(ctx, 1500), run = dur(ctx, 750), solid = (r: Candle) => (down ? Math.min(r.open, r.close) : Math.max(r.open, r.close));
    body.attr("y", (r) => y(r.open)).attr("height", 0).transition().duration(each).delay((r) => r.i * gap).ease(d3.easeCubicOut).attr("y", bodyY).attr("height", bodyH);
    wick.attr("y1", (r) => y(r.open)).attr("y2", (r) => y(r.open)).transition().duration(each).delay((r) => r.i * gap).ease(d3.easeCubicOut)
      .attr("y1", (r) => y(on && r === lead && !down ? solid(r) : r.high)).attr("y2", (r) => y(on && r === lead && down ? solid(r) : r.low));
    if (!on) return;
    wick.filter((r) => r === lead).transition("run").duration(run).delay(late).ease(d3.easeCubicIn).attr(down ? "y2" : "y1", y(tip)).on("end", () => ctx.sound.reveal());
    N.style("opacity", 0).transition().duration(dur(ctx, 250)).delay(late + run * 0.85).style("opacity", 1);
  });
};
export default render;
