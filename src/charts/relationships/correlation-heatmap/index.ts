import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, clip, fillH, hint } from "../../../lib/kit";

type Row = Record<string, number> & { country: any };
const MAX = 15; // the most measures the grid lays out; past it the rest are left out and the chart says so
// a key as a name: lifeExp → "Life exp"
const pretty = (k: string) => { const s = k.replace(/[_-]+/g, " ").replace(/([a-z\d])([A-Z])/g, "$1 $2").replace(/([a-z])(\d)/g, "$1 $2").toLowerCase().trim(); return s.charAt(0).toUpperCase() + s.slice(1); };
type Measure = { k: string; name: string; log: boolean; f: ReturnType<typeof num> };

// Spearman's rank correlation: Pearson on ranks (ties share the mean rank).
const rank = (a: number[]) => { const s = a.map((v, i) => [v, i]).sort((p, q) => p[0] - q[0]), r = Array(a.length); let i = 0;
  while (i < s.length) { let j = i; while (j + 1 < s.length && s[j + 1][0] === s[i][0]) j++; for (let k = i; k <= j; k++) r[s[k][1]] = (i + j) / 2; i = j + 1; } return r as number[]; };
const pearson = (a: number[], b: number[]) => { const ma = d3.mean(a)!, mb = d3.mean(b)!; let s = 0, sa = 0, sb = 0; a.forEach((v, i) => { s += (v - ma) * (b[i] - mb); sa += (v - ma) ** 2; sb += (b[i] - mb) ** 2; }); return s / Math.sqrt(sa * sb); };

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[];
  // the measures: every number key in the rows but the item's own fields; the meta's first, in its order, then the rest as they come.
  // Names from hints.names, else the key; a log scale when a measure is all above zero and spans 3+ orders of magnitude (or hints.log)
  const own = new Set(ctx.meta.fields.filter((fl) => !fl.series).map((fl) => fl.name)), seen: string[] = [];
  for (const r of d.slice(0, 300)) for (const k of Object.keys(r)) if (!own.has(k) && !seen.includes(k) && typeof r[k] === "number") seen.push(k);
  const order = ctx.meta.fields.map((fl) => fl.name), keys = [...order.filter((k) => seen.includes(k)), ...seen.filter((k) => !order.includes(k))];
  const names = hint<Record<string, string>>(ctx, "names") ?? {}, logs = hint<string[]>(ctx, "log") ?? [];
  const M: Measure[] = keys.filter((k) => d.filter((r) => Number.isFinite(r[k])).length > 1).slice(0, MAX).map((k) => {
    const vs = d.map((r) => r[k]).filter(Number.isFinite), lo = d3.min(vs)!, hi = d3.max(vs)!;
    return { k, name: clip(names[k] ?? pretty(k), 18), log: lo > 0 && (logs.includes(k) || hi / lo >= 1000), f: num(ctx, k) };
  });
  const n = M.length, left = keys.length - n;
  if (n < 2) return;
  const ranks = M.map((m) => rank(d.map((r) => r[m.k])));
  type Cell = { i: number; j: number; r: number };
  const cells: Cell[] = [];
  for (let i = 1; i < n; i++) for (let j = 0; j < i; j++) cells.push({ i, j, r: pearson(ranks[i], ranks[j]) });
  // phones (docs/mobile.md): a 340-wide drawing, the key and the mini scatter under the matrix instead of beside it
  // ts: how much the core's 11 px text floor (src/lib/textfit.ts) grows text on a phone narrower than the drawing; fs(n) is the
  // size an n-unit label shows at in drawing units. On phones a long name wraps to two lines, so the name column is only as wide as
  // its longest line; the column names' length sets where the key goes, and each r shows as many decimals as fit its square
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, ts = narrow ? Math.max(1, 340 / ctx.width) : 1, fs = (k: number) => (narrow ? Math.max(k, 11 * ts) : k);
  const lines = (m: Measure) => (narrow && m.name.length > 12 && m.name.includes(" ") ? split2(m.name) : [m.name]), nw = (t: string) => t.length * 0.56 * fs(10);
  const L = narrow ? Math.max(60, 10 + d3.max(M.slice(1), (m) => d3.max(lines(m), nw)!)!) : 118;
  const S = Math.min(40, narrow ? (W - L - 2) / (n - 1) : (W - L - 168) / (n - 1)), T = 8;
  const MB = T + (n - 1) * S + (narrow ? 6 + d3.max(M.slice(0, -1), (m) => m.name.length * 0.5 * fs(10))! + 14 : 96);
  const dec = !narrow || 4 * 0.62 * fs(10) <= S - 4 ? 2 : 1; // phones: r to one decimal when two don't fit the square (tap for two)
  const rTxt = (r: number) => (dec === 2 ? (r >= 0 ? "" : "−") + Math.abs(r).toFixed(2).replace(/^0/, "") : Math.abs(r) < 0.05 ? "0" : (r >= 0 ? "" : "−") + Math.abs(r).toFixed(1).replace(/^0/, ""));
  const H = narrow ? Math.round(Math.max(MB + 60 + 230, fillH(ctx, 340, MB + 290))) : MB, g = ctx.svg(W, H);
  const cx = (j: number) => L + j * S, cy = (i: number) => T + (i - 1) * S;
  // row labels (measures 1..n-1) and column labels (0..n-2), angled under the columns
  const rl = g.append("g").selectAll("text").data(M.slice(1)).join("text").attr("class", "lab").attr("x", L - 8).attr("y", (m, i) => cy(i + 1) + S / 2 + 4 - (lines(m).length - 1) * fs(10) * 0.5).attr("text-anchor", "end").style("font-size", S < 26 ? "10px" : "11.5px");
  if (narrow) rl.selectAll("tspan").data((m) => lines(m)).join("tspan").attr("x", L - 8).attr("dy", (_t, i) => (i ? fs(10) * 1.0 : 0)).text((t) => t); else rl.text((m) => m.name);
  g.append("g").selectAll("text").data(M.slice(0, -1)).join("text").attr("class", "lab").style("font-size", S < 26 ? "10px" : "11.5px").attr("text-anchor", "end")
    .attr("transform", (_m, j) => (narrow ? `translate(${cx(j) + S / 2 + 4},${cy(n - 1) + S + 6}) rotate(-90)` : `translate(${cx(j) + S / 2 + 4},${cy(n - 1) + S + 10}) rotate(-40)`)).text((m) => m.name);
  const op = (r: number) => 0.12 + 0.88 * Math.abs(r);
  const cell = g.append("g").selectAll("g").data(cells).join("g").attr("transform", (c) => `translate(${cx(c.j)},${cy(c.i)})`);
  const sq = cell.append("rect").attr("x", 1.5).attr("y", 1.5).attr("width", S - 3).attr("height", S - 3).attr("rx", 6)
    .style("fill", (c) => (c.r >= 0 ? ctx.ink(0) : ctx.ink(1))).style("fill-opacity", (c) => op(c.r));
  cell.append("text").attr("class", "v").attr("x", S / 2).attr("y", S / 2 + 4).attr("text-anchor", "middle").style("font-size", S < 26 ? "8.5px" : S < 34 ? "10px" : narrow ? "12.5px" : "11px").style("pointer-events", "none")
    .style("fill", (c) => (Math.abs(c.r) > 0.55 ? "var(--surface)" : "var(--fg)")).text((c) => rTxt(c.r));
  // key
  const PX = narrow ? 6 : L + (n - 1) * S + 18, KY = narrow ? MB + 4 : T + 8, key = g.append("g").attr("transform", `translate(${PX},${KY})`);
  key.append("text").style("font-size", "11px").text("Spearman's r");
  const kp = narrow ? Math.max(26, 4 * 0.62 * fs(9.5) + 6) : 26; // phones: key steps wide enough for "+0.5" at the size it shows at
  [-1, -0.5, 0, 0.5, 1].forEach((v, i) => { key.append("rect").attr("x", i * kp).attr("y", 8).attr("width", 24).attr("height", 12).attr("rx", 3).style("fill", v >= 0 ? ctx.ink(0) : ctx.ink(1)).style("fill-opacity", op(v));
    key.append("text").attr("class", "v").attr("x", i * kp + 12).attr("y", narrow ? 20 + fs(9.5) + 2 : 32).attr("text-anchor", "middle").style("font-size", "9.5px").text(v > 0 ? `+${v}` : `${v}`); });
  if (left > 0) g.append("text").attr("x", narrow ? 6 : W - 6).attr("y", H - 6).attr("text-anchor", narrow ? "start" : "end").style("font-size", "10px").style("fill", "var(--muted)").text(`the first ${n} of ${keys.length} measures`);
  // a mini scatter of the chosen pair, top right
  const P = narrow ? { x: 6, y: KY + 62, w: W - 12, h: H - KY - 62 - 22 } : { x: PX, y: T + 76, w: W - PX - 6, h: 170 };
  const mini = g.append("g").attr("transform", `translate(${P.x},${P.y})`);
  mini.append("rect").attr("width", P.w).attr("height", P.h).attr("rx", 8).style("fill", "none").style("stroke", "var(--grid)");
  const mt = mini.append("text").attr("class", "lab").attr("y", -8).attr("x", 0).style("font-size", "11px").style("font-weight", 600);
  const mx = mini.append("text").attr("x", P.w).attr("y", P.h + 14).attr("text-anchor", "end").style("font-size", "10px");
  const mdots = mini.append("g").selectAll("circle").data(d).join("circle").attr("r", narrow ? 3.2 : 2.4).style("fill", ctx.ink(0)).style("fill-opacity", 0.6);
  bind(ctx, mdots, (r) => ({ label: String(r.country), value: M.map((m) => `${m.name} ${m.f(r[m.k])}`).slice(0, 3).join(" · ") }));
  const scaleFor = (m: Measure, range: [number, number]) => { const ext = d3.extent(d, (r) => r[m.k]) as [number, number]; return m.log ? d3.scaleLog().domain(ext).range(range) : d3.scaleLinear().domain(ext).range(range); };
  const show = (c: Cell) => {
    const a = M[c.j], b = M[c.i], sx = scaleFor(a, [6, P.w - 6]), sy = scaleFor(b, [P.h - 6, 6]);
    mt.text(`↑ ${b.name}`); mx.text(`${a.name.toLowerCase()}${a.log ? " (log)" : ""} →`);
    mdots.transition().duration(dur(ctx, 500)).attr("cx", (r) => sx(r[a.k])).attr("cy", (r) => sy(r[b.k])).style("fill", c.r >= 0 ? ctx.ink(0) : ctx.ink(1));
    sq.style("stroke", (k) => (k === c ? "var(--fg)" : "none")).attr("stroke-width", 2);
  };
  const info = (c: Cell) => ({ label: `${M[c.i].name} and ${M[c.j].name.toLowerCase()}`, value: `r = ${c.r >= 0 ? "+" : "−"}${Math.abs(c.r).toFixed(2)}`, note: Math.abs(c.r) < 0.2 ? "almost no relationship" : c.r > 0 ? "rise together" : "one rises as the other falls" });
  bind(ctx, cell, info, (c) => Math.round(Math.abs(c.r) * 5));
  cell.on("pointerenter.mini", (_e, c) => show(c)).on("click.mini", (_e, c) => show(c));
  const strongest = cells.slice().sort((p, q) => Math.abs(q.r) - Math.abs(p.r));
  show(strongest[0]);
  const steps = [...strongest.slice(0, 5), strongest[strongest.length - 1]];
  ctx.onEnter(() => {
    sq.attr("transform", `translate(${S / 2},${S / 2}) scale(0) translate(${-S / 2},${-S / 2})`).transition().duration(dur(ctx, 450)).delay((c) => (c.i + c.j) * 55).ease(d3.easeBackOut)
      .attr("transform", `translate(${S / 2},${S / 2}) scale(1) translate(${-S / 2},${-S / 2})`);
    d3.timeout(() => ctx.sound.chime(), dur(ctx, 700));
  });
};
// a name into two lines at the space nearest its middle
function split2(s: string) { const sp = [...s].map((c, i) => (c === " " ? i : -1)).filter((i) => i > 0), at = sp.sort((a, b) => Math.abs(a - s.length / 2) - Math.abs(b - s.length / 2))[0]; return [s.slice(0, at), s.slice(at + 1)]; }
export default render;
