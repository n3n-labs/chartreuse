import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint, fillRow } from "../../../lib/kit";

type Ep = { type: string; start: string; end: string; seasons: number; peak: number; ongoing: boolean };
type Data = { last: string; episodes: Ep[] };

// dates at any grain: "2026", "2026-09", "2026-09-14" or an ISO date-time; a date names its whole year, month or day
const UNITS = [["second", d3.utcSecond, 1e3], ["minute", d3.utcMinute, 6e4], ["hour", d3.utcHour, 36e5], ["day", d3.utcDay, 864e5], ["month", d3.utcMonth, 2.63e9], ["year", d3.utcYear, 3.156e10]] as const;
const grain = (s: string) => (/^\d{4}$/.test(s) ? 5 : /^\d{4}-\d\d$/.test(s) ? 4 : /^\d{4}-\d\d-\d\d$/.test(s) ? 3 : 0);
const parse = (v: string | number) => { const s = String(v).trim().replace(" ", "T"), k = grain(s);
  return new Date(k === 5 ? `${s}-01-01T00:00:00Z` : k === 4 ? `${s}-01T00:00:00Z` : k === 3 ? `${s}T00:00:00Z` : /[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s : `${s}Z`); };
const after = (v: string | number) => { const k = grain(String(v).trim()); return k ? UNITS[k][1].offset(parse(v), 1) : parse(v); }; // the end of the period it names

const render: ChartRender = (ctx) => {
  const { last, episodes } = ctx.data as Data;
  // kinds in order of first appearance: the first in ink 1, the second in ink 0 (El Niño, La Niña in the example); past six they share ctx.rest
  const types = [...new Set(episodes.map((e) => e.type))], tInk = (k: number) => (k >= 6 ? ctx.rest : ctx.ink(k === 0 ? 1 : k === 1 ? 0 : k));
  const eps = episodes.map((e, i) => ({ ...e, i, a: parse(e.start), b: after(e.end), k: types.indexOf(e.type) }));
  const f = num(ctx, "peak"), fs = num(ctx, "seasons"), both = d3.min(eps, (e) => e.peak)! < 0 && d3.max(eps, (e) => e.peak)! > 0;
  const sg = (v: number) => `${both && v > 0 ? "+" : ""}${f.short(v)}`; // a + only when the values run both sides of zero
  // the finest grain in the data; the timeline starts at a hinted date (1990 in the example) or the start of the first item's year
  const G = d3.min([...episodes.flatMap((e) => [e.start, e.end]), ...(last ? [last] : [])], (v) => grain(String(v).trim()))!;
  const a0 = d3.min(eps, (e) => e.a)!, lastT = last ? parse(last) : d3.max(eps, (e) => e.b)!, end = last ? after(last) : lastT;
  const span0 = +end - +a0, yearly = span0 >= 3 * 3.156e10, hs = hint<string>(ctx, "start"), h0 = hs ? parse(hs) : null;
  // the hinted start counts only when it falls just before the data (another dataset keeps the example's 1990)
  const from = h0 && +h0 <= +a0 && +a0 - +h0 < span0 ? h0 : yearly ? d3.utcYear.floor(a0) : a0, span = +end - +from;
  // the duration word: the finest unit the data has that keeps the span under 1,500 of them (months in the example, seconds for a short log)
  const U = UNITS.find((u, k) => k >= G && span / u[2] <= 1500) ?? UNITS[5];
  const count = (a: Date, b: Date) => (U[2] > 864e5 ? U[1].count(a, b) : Math.round((+b - +a) / U[2]));
  // a little room after the latest date for the trailing "so far" line: half a year for monthly data
  const x1 = G === 4 && last ? d3.utcMonth.offset(lastT, 6) : new Date(+lastT + span / 72);
  const narrow = ctx.width < 520; // phones (docs/mobile.md): 340 wide, rows fill the height, the share of time on its own line, a year every decade
  const labLen = d3.max(eps, (e) => `${sg(e.peak)}${e.ongoing ? " so far" : ""}`.length)!;
  const R = narrow ? Math.max(60, 44 + 6.6 * labLen) : Math.max(100, 40 + 6.2 * labLen);
  // the key: two kinds share a line with the share of time (desktop); more wrap onto lines of their own
  const keys = types.slice(0, 6).map((t, k) => ({ k, t: hint<string>(ctx, t) ? `${t} (${hint<string>(ctx, t)})` : t })).concat(types.length > 6 ? [{ k: 6, t: "other" }] : []);
  const per = narrow ? 2 : keys.length <= 2 ? 2 : 4, kRows = Math.ceil(keys.length / per), own = narrow || keys.length > 2, kw = narrow ? 150 : keys.length <= 2 ? 120 : 130;
  const T = (narrow ? 56 : 42) + (kRows - 1) * 16 + (own && !narrow ? 20 : 0), rowH = narrow ? fillRow(ctx, 340, eps.length, T + 30, 22, 34) : 19, L = narrow ? 56 : 74, H = T + eps.length * rowH + 30, W = narrow ? 340 : 600, g = ctx.svg(W, H);
  const x = d3.scaleUtc().domain([from, x1]).range([L, W - R]);
  const col = (e: { k: number }) => tInk(e.k);
  // key and share of time (overlapping items count once)
  const merged: [Date, Date][] = []; eps.slice().sort((p, q) => +p.a - +q.a).forEach((e) => { const m = merged[merged.length - 1]; if (m && +e.a <= +m[1]) { if (+e.b > +m[1]) m[1] = e.b; } else merged.push([e.a, e.b]); });
  const covered = d3.sum(merged, ([a, b]) => count(a, b)), total = count(from, end), word = `${U[0]}${total === 1 ? "" : "s"}`, inWord = hint<string>(ctx, "covered") ?? "covered";
  const fmY = (t: Date) => (yearly ? `${t.getUTCFullYear()}` : fm(t));
  const key = g.append("g").attr("transform", `translate(${narrow ? 6 : L},14)`);
  keys.forEach((k, i) => { const kx = (i % per) * kw, ky = Math.floor(i / per) * 16; key.append("rect").attr("x", kx).attr("y", ky - 9).attr("width", 12).attr("height", 10).attr("rx", 3).style("fill", tInk(k.k)); key.append("text").attr("class", "lab").attr("x", kx + 17).attr("y", ky).style("font-size", "11px").text(k.t); });
  key.append("text").attr("class", "v").attr("x", own ? 0 : W - L - 8).attr("y", own ? (kRows - 1) * 16 + 20 : 0).attr("text-anchor", own ? "start" : "end").style("font-size", "11px").style("font-weight", 700).text(narrow ? `${covered} of ${total} ${word} ${inWord}` : `${covered} of ${total} ${word} since ${fmY(from)} ${inWord}`);
  // time down the page: whole years over spans of three years or more (every 5 or 10 in the example), else the scale's own ticks
  const yStep = [1, 2, 5, 10, 20, 50, 100, 200, 500].find((k) => d3.utcYear.every(k)!.range(from, x.domain()[1]).length <= (narrow ? 4 : 8)) ?? 1000;
  const ticks = yearly ? d3.utcYear.range(from, x.domain()[1]).filter((t) => t.getUTCFullYear() % yStep === 0) : x.ticks(narrow ? 3 : 6);
  const tf = d3.utcFormat(yearly ? "%Y" : span >= 120 * 864e5 ? "%b %Y" : span >= 2 * 864e5 ? "%-d %b" : span >= 2 * 36e5 ? "%H:%M" : "%H:%M:%S");
  g.append("g").selectAll("line").data(ticks).join("line").attr("x1", (t) => x(t)).attr("x2", (t) => x(t)).attr("y1", T - 6).attr("y2", H - 26).style("stroke", "var(--grid)");
  g.append("g").selectAll("text").data(ticks).join("text").attr("class", "v").attr("x", (t) => x(t)).attr("y", H - 10).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text(tf);
  const rows = g.selectAll("g.r").data(eps).join("g").attr("class", "r").attr("transform", (e) => `translate(0,${T + e.i * rowH})`);
  // a row is named by its years ("1991–92"), or by its start when the whole chart spans less than three years
  const rf = d3.utcFormat(span >= 120 * 864e5 ? (narrow ? "%b ’%y" : "%b %Y") : span >= 2 * 864e5 ? "%-d %b" : span >= 2 * 36e5 ? "%H:%M" : "%H:%M:%S");
  const lastIn = (e: { a: Date; b: Date }) => (G ? new Date(+e.b - 1) : e.b);
  const yrLab = (e: (typeof eps)[number]) => { if (!yearly) return rf(e.a); const a = e.a.getUTCFullYear(), b = lastIn(e).getUTCFullYear(); return a === b ? `${a}` : `${a}–${String(b).slice(2)}`; };
  rows.append("text").attr("class", "v").attr("x", L - 8).attr("y", rowH / 2 + 3).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--fg-2)").text(yrLab);
  // stronger peaks darker; the top quarter of the range in bold
  const [s0, s1] = d3.extent(eps, (e) => Math.abs(e.peak)) as [number, number], strong = 0.75 * s1;
  const strength = d3.scaleLinear().domain([s0, s1 > s0 ? s1 : s0 + 1]).range([0.45, 1]).clamp(true);
  const bars = rows.append("rect").attr("x", (e) => x(e.a)).attr("y", 3).attr("height", rowH - 6).attr("rx", 4).attr("width", (e) => Math.max(3, x(e.b) - x(e.a)))
    .style("fill", col).style("opacity", (e) => strength(Math.abs(e.peak)));
  // ongoing episodes trail off: the end is not known yet
  rows.filter((e) => e.ongoing).append("path").attr("d", (e) => `M${x(e.b)},${rowH / 2} h26`).style("stroke", (e) => col(e)).attr("stroke-width", 3).attr("stroke-dasharray", "3 3");
  rows.append("text").attr("class", "v").attr("x", (e) => x(e.b) + (e.ongoing ? 32 : 6)).attr("y", rowH / 2 + 3).style("font-size", "10px").style("fill", (e) => (Math.abs(e.peak) >= strong ? "var(--fg)" : "var(--muted)")).style("font-weight", (e) => (Math.abs(e.peak) >= strong ? 700 : 400))
    .text((e) => `${sg(e.peak)}${e.ongoing ? " so far" : ""}`);
  // dates in the tooltip at the data's own grain
  function fm(t: Date) { return d3.utcFormat(G === 5 ? "%Y" : G === 4 ? "%b %Y" : G === 3 ? "%-d %b %Y" : span >= 864e5 ? "%-d %b %H:%M:%S" : "%H:%M:%S")(t); }
  bind(ctx, rows, (e) => ({ label: `${e.type}, ${yrLab(e)}`, value: `${fm(e.a)} to ${e.ongoing ? "now" : fm(lastIn(e))}, ${fs(e.seasons)}`, note: `peak ${sg(e.peak).startsWith("+") ? "+" : ""}${f(e.peak)}${e.ongoing ? "; still going in the latest data" : ""}` }), (e) => (e.k === 0 ? 6 : 2 + Math.min(6, e.k)));
  rows.on("pointerenter.f", function () { rows.style("opacity", 0.35); d3.select(this).style("opacity", 1); }).on("pointerleave.f", () => rows.style("opacity", 1));
  ctx.play(eps.length, (i) => { rows.style("opacity", (e) => (e.i === i ? 1 : e.i < i ? 0.55 : 0.15)); const e = eps[i]; ctx.detail({ label: `${e.type}, ${yrLab(e)}`, value: `${fs(e.seasons)}, peak ${sg(e.peak).startsWith("+") ? "+" : ""}${f(e.peak)}` }); }, eps.map(yrLab));
  ctx.onEnter(() => bars.attr("width", 0).transition().delay((e) => e.i * dur(ctx, 55)).duration(dur(ctx, 500)).ease(d3.easeCubicOut).attr("width", (e) => Math.max(3, x(e.b) - x(e.a))));
};
export default render;
