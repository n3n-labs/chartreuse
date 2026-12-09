import * as d3 from "d3";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, dur, fillH, hint, keyLayout, seriesKey } from "../../../lib/kit";
import { esc } from "../../../lib/table";

type Data = { methods: string[]; cols?: string[]; rows: [string, number, number, number, number?][] };
// yardsticks drawn as rings (hints.references: { name, x, y }), axis titles and tooltip words from hints, else the data's column names
type Ref = { name: string; x: number; y: number };
const W0 = (narrow: boolean) => (narrow ? 340 : 600);
const inkOf = (ctx: Ctx, i: number) => (i < 6 ? ctx.ink(i) : ctx.rest); // six inks, then the resting colour

const render: ChartRender = (ctx) => {
  const D = ctx.data as Data;
  const pts = D.rows.map(([name, m, period, mass, year]) => ({ name, m, period, mass, year })).filter((p) => D.methods[p.m] != null && p.period > 0 && p.mass > 0);
  const col = D.cols ?? [], xT = hint<string>(ctx, "xTitle") ?? col[2] ?? "x", yT = hint<string>(ctx, "yTitle") ?? col[3] ?? "y";
  const xU = hint<string>(ctx, "xUnit"), yU = hint<string>(ctx, "yUnit"), noun = hint<string>(ctx, "noun") ?? "points", by = hint<string>(ctx, "groupPrefix");
  const REF = (hint<Ref[]>(ctx, "references") ?? []).filter((r) => r.x > 0 && r.y > 0);
  const fx = (v: number) => d3.format(",.3~r")(v), both = (p: (typeof pts)[number]) => `${yU ? `${fx(p.mass)} ${yU}` : `${yT} ${fx(p.mass)}`} · ${xU ? `${fx(p.period)} ${xU}` : `${xT} ${fx(p.period)}`}`;
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide drawing that fills the height it is given
  // the colour key sits in the drawing, above the plot, so a PNG or video export carries it (the chips below are controls)
  const KH = keyLayout(D.methods, W0(narrow) - 8).height + 8;
  const W = W0(narrow), H = narrow ? fillH(ctx, 340, 440 + KH) : 420 + KH, M = { t: 24 + KH, r: 14, b: 40, l: 46 }, g = ctx.svg(W, H);
  const key = seriesKey(ctx, g, D.methods, { x: 6, y: 12, width: W - 8, ink: (i) => inkOf(ctx, i) });
  // log axes over the data's own range (positive values), with the yardsticks kept in view
  const ext = (vs: number[]) => { const p = vs.filter((v) => v > 0); return [(d3.min(p) ?? 1) / 2, (d3.max(p) ?? 10) * 2] as [number, number]; };
  const x = d3.scaleLog().domain(ext([...pts.map((p) => p.period), ...REF.map((r) => r.x)])).range([M.l, W - M.r]).clamp(true);
  const y = d3.scaleLog().domain(ext([...pts.map((p) => p.mass), ...REF.map((r) => r.y)])).range([H - M.b, M.t]).clamp(true);
  const pow = (s: typeof x, every: number) => { const [a, b] = s.domain(), t = d3.range(Math.ceil(Math.log10(a)), Math.floor(Math.log10(b)) + 1).map((e) => 10 ** e); const k = Math.max(every, Math.ceil(t.length / 7)); return t.filter((_v, i) => i % k === 0); };
  const gx = pow(x, 2), gy = pow(y, 1);
  g.append("g").selectAll("line").data(gy).join("line").attr("x1", M.l).attr("x2", W - M.r).attr("y1", (v) => y(v)).attr("y2", (v) => y(v)).style("stroke", "var(--grid)");
  g.append("g").selectAll("text").data(gy).join("text").attr("class", "v").attr("x", M.l - 6).attr("y", (v) => y(v) + 3).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text((v) => (v < 1 ? `${v}` : d3.format("~s")(v)));
  g.append("g").selectAll("text").data(gx).join("text").attr("class", "v").attr("x", (v) => x(v)).attr("y", H - M.b + 16).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text((v) => (v < 1 ? `${v}` : d3.format("~s")(v)));
  g.append("text").attr("x", W - M.r).attr("y", H - 4).attr("text-anchor", "end").style("font-size", "11px").text(`${xT} (log) →`);
  g.append("text").attr("x", 6).attr("y", 12 + KH).style("font-size", "11px").text(`↑ ${yT} (log)`);
  // groups drawn biggest first, so the rare ones sit on top of the crowd; all but the two biggest drawn larger and solid
  const counts = D.methods.map((_m, i) => pts.filter((p) => p.m === i).length);
  const order = d3.range(D.methods.length).sort((a, b) => counts[b] - counts[a] || a - b), rare = (m: number) => order.indexOf(m) >= 2, sorted = pts.slice().sort((a, b) => order.indexOf(a.m) - order.indexOf(b.m));
  const rOf = (p: (typeof pts)[number]) => (rare(p.m) ? (narrow ? 4.6 : 3.6) : narrow ? 3.2 : 2.4);
  const dots = g.append("g").selectAll("circle").data(sorted).join("circle").attr("cx", (p) => x(p.period)).attr("cy", (p) => y(p.mass)).attr("r", rOf)
    .style("fill", (p) => inkOf(ctx, p.m)).style("fill-opacity", (p) => (rare(p.m) ? 0.95 : 0.5));
  bind(ctx, dots, (p) => ({ label: p.name, value: both(p), note: `${by ? by + D.methods[p.m].toLowerCase() : D.methods[p.m]}${p.year != null ? `, ${p.year}` : ""}` }), (p) => p.m);
  // the yardsticks (Earth and Jupiter in the example)
  const ref = g.append("g").selectAll("g").data(REF).join("g").attr("transform", (p) => `translate(${x(p.x)},${y(p.y)})`).style("pointer-events", "none");
  ref.append("circle").attr("r", 7).style("fill", "var(--surface)").style("stroke", "var(--fg)").attr("stroke-width", 2);
  ref.append("circle").attr("r", 2).style("fill", "var(--fg)");
  ref.append("text").attr("x", 11).attr("y", 4).style("font-size", "11.5px").style("font-weight", 700).style("fill", "var(--fg)").style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", 3).text((p) => p.name);
  // filter chips, one per method, with live counts
  const on = D.methods.map(() => true);
  const apply = () => {
    dots.transition().duration(dur(ctx, 380)).attr("r", (p) => (on[p.m] ? rOf(p) : 0));
    on.forEach((v, i) => key.set(i, v));
    const n = d3.sum(counts.filter((_c, i) => on[i]));
    ctx.detail({ label: "Showing", value: `${d3.format(",")(n)} of ${d3.format(",")(pts.length)} ${noun}`, note: D.methods.filter((_m, i) => on[i]).join(", ") || `nothing: turn a ${hint<string>(ctx, "groupWord") ?? "group"} back on` });
  };
  D.methods.forEach((m, i) => {
    const b = ctx.button(m, (bt) => { on[i] = !on[i]; bt.setAttribute("aria-pressed", String(on[i])); apply(); ctx.sound.pop(i); }, true);
    b.innerHTML = `<span style="color:${inkOf(ctx, i)}">●</span> ${esc(m)} <span style="opacity:.7">${d3.format(",")(counts[i])}</span>`;
  });
  const only = (i: number) => { on.forEach((_v, j) => (on[j] = j === i)); ctx.controls.querySelectorAll("button").forEach((b, j) => j < on.length && b.setAttribute("aria-pressed", String(on[j]))); apply(); };
  ctx.play(D.methods.length, (i) => only(i), D.methods);
  ctx.onEnter(() => {
    dots.attr("r", 0).transition().duration(dur(ctx, 500)).delay((p) => order.indexOf(p.m) * 300 + Math.random() * 300).attr("r", rOf);
    ref.style("opacity", 0).transition().delay(dur(ctx, 1600)).duration(dur(ctx, 400)).style("opacity", 1);
    order.forEach((m, k) => d3.timeout(() => ctx.sound.pop(m), dur(ctx, k * 300)));
  });
};
export default render;
