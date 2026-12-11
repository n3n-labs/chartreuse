import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint, fillH, clip, keyLayout } from "../../../lib/kit";

// Context-window budget: one stacked bar per call (or turn), split by what filled the context (code, instructions, history,
// tool results, the reply), against the model's limit. Resets (a new chat, a compaction) are marked under the bars. The
// part that leads (hints.lead, else the first part) keeps its ink; the rest recede.

type Turn = Record<string, unknown> & { turn?: number | string; phase?: string | null };
type Data = { limit?: number | null; parts?: string[]; turns?: Turn[]; events?: { turn: number | string; kind?: string; label?: string }[] };

const render: ChartRender = (ctx) => {
  const D = (Array.isArray(ctx.data) ? { turns: ctx.data } : ctx.data) as Data;
  const narrow = ctx.width < 520, wide = !!ctx.height && ctx.height < ctx.width * 0.8 && !narrow, W = narrow ? 360 : wide ? 900 : 600;
  const turns = (D.turns ?? []).filter((t) => t && typeof t === "object");
  // parts: the listed ones, else every numeric key but the turn number
  const skip = { has: (k: string) => /^(turn|phase|step|label|at|t)$/.test(k) };
  const parts = (D.parts?.length ? D.parts.map(String) : [...new Set(turns.flatMap((t) => Object.keys(t).filter((k) => !skip.has(k) && typeof t[k] === "number")))]).filter((p) => turns.some((t) => Number.isFinite(Number(t[p]))));
  if (!turns.length || !parts.length) { const g = ctx.svg(W, 200); g.append("text").attr("class", "lab").attr("x", W / 2).attr("y", 100).attr("text-anchor", "middle").text("No turns with token counts to draw"); return; }
  const P = parts.length > 6 ? [...parts.slice(0, 5), "Other"] : parts;
  const val = (t: Turn, p: string) => { if (p === "Other" && parts.length > 6) return d3.sum(parts.slice(5), (q) => Math.max(0, Number(t[q]) || 0)); const v = Number(t[p]); return Number.isFinite(v) ? Math.max(0, v) : 0; };
  const rows = turns.map((t, i) => { const vs = P.map((p) => val(t, p)); return { i, label: t.turn != null ? String(t.turn) : String(i + 1), phase: t.phase != null ? String(t.phase) : "", step: t.step != null ? String(t.step) : "", vs, total: d3.sum(vs) }; });
  const leadName = hint<string>(ctx, "lead"), lead = Math.max(0, leadName && P.includes(leadName) ? P.indexOf(leadName) : 0);
  const limit = Number.isFinite(Number(D.limit)) && Number(D.limit) > 0 ? Number(D.limit) : null;
  const fT = num(ctx, `turns[].${parts[0]}`, { unit: "tokens", format: "count" }), noun = hint<string>(ctx, "noun") ?? "calls", all = d3.sum(rows, (r) => r.total), leadAll = d3.sum(rows, (r) => r.vs[lead]);
  const peak = rows.reduce((a, b) => (b.total > a.total ? b : a));

  // frame: the key and the headline number, phase bands, bars, the axis, the reset marks
  const H = fillH(ctx, W, narrow ? 520 : 420, 1300), g = ctx.svg(W, H);
  const order = [lead, ...P.map((_p, i) => i).filter((i) => i !== lead)], ink = (k: number) => (P[k] === "Other" ? ctx.rest : ctx.ink(k === lead ? 0 : order.indexOf(k)));
  const size = narrow ? 11 : 11.5, keyItems = order.map((k) => P[k]), KL = keyLayout(keyItems, W - (narrow ? 16 : 190), size + 1.2);
  const headH = narrow ? 62 : 30, keyH = KL.height + 8, top = keyH + headH + 30, left = narrow ? 38 : 50, right = W - 10, axisB = H - 40;
  const x = d3.scaleBand<number>().domain(rows.map((r) => r.i)).range([left, right]).paddingInner(rows.length > 80 ? 0.1 : 0.22);
  const yMax = Math.max(limit ?? 0, peak.total) * 1.06, y = d3.scaleLinear().domain([0, yMax || 1]).nice().range([axisB, top]);

  const K = g.append("g").attr("class", "cr-legend").attr("transform", `translate(8,18)`), it = K.selectAll("g").data(order).join("g").attr("transform", (_k, i) => `translate(${KL.at[i][0]},${KL.at[i][1]})`);
  it.append("rect").attr("width", 10).attr("height", 10).attr("rx", 2).attr("y", -9).style("fill", (k) => ink(k)).style("opacity", (k) => (k === lead ? 1 : 0.6));
  it.append("text").attr("class", "lab").attr("x", 15).style("font-size", `${size}px`).style("font-weight", (k) => (k === lead ? 700 : 400)).text((k) => clip(P[k], 22));
  // the headline: the lead part's share of every token in the run
  const share = all ? leadAll / all : 0, hx = narrow ? 8 : W - 8, hy = narrow ? keyH + 40 : 36;
  const big = g.append("text").attr("class", "big").attr("x", hx).attr("y", hy).attr("text-anchor", narrow ? "start" : "end").style("font-size", narrow ? "30px" : "34px").style("fill", ink(lead)).text(d3.format(".0%")(share));
  g.append("text").attr("class", "lab").attr("x", hx).attr("y", hy + 17).attr("text-anchor", narrow ? "start" : "end").style("font-size", "11.5px").style("fill", "var(--muted)").text(`of ${fT(all)} were ${clip(P[lead], 18)}`);

  // grid and axis
  const ticks = y.ticks(narrow ? 4 : 5);
  g.append("g").selectAll("line").data(ticks).join("line").attr("x1", left).attr("x2", right).attr("y1", (v) => y(v)).attr("y2", (v) => y(v)).style("stroke", "var(--grid)");
  g.append("g").selectAll("text").data(ticks).join("text").attr("class", "v").attr("x", left - 6).attr("y", (v) => y(v)).attr("dy", "0.35em").attr("text-anchor", "end").style("font-size", "11px").style("fill", "var(--muted)").text((v) => fT.short(v));

  // phase bands: runs of turns with the same phase, alternately shaded and named where they fit
  const bands: { phase: string; a: number; b: number }[] = [];
  rows.forEach((r) => { const last = bands[bands.length - 1]; if (last && last.phase === r.phase) last.b = r.i; else bands.push({ phase: r.phase, a: r.i, b: r.i }); });
  const bx = (b: { a: number; b: number }) => [x(b.a)! - (x.step() * x.paddingInner()) / 2, x(b.b)! + x.bandwidth() + (x.step() * x.paddingInner()) / 2];
  if (bands.some((b) => b.phase)) {
    const BG = g.append("g").style("pointer-events", "none");
    BG.selectAll("rect").data(bands).join("rect").attr("x", (b) => bx(b)[0]).attr("width", (b) => bx(b)[1] - bx(b)[0]).attr("y", top - 22).attr("height", axisB - top + 22).style("fill", "var(--fg)").style("opacity", (_b, i) => (i % 2 ? 0.035 : 0));
    // a phase that returns is named once, at its longest stretch
    const longest = new Map<string, (typeof bands)[number]>(); bands.forEach((b) => { const L = longest.get(b.phase); if (!L || b.b - b.a > L.b - L.a) longest.set(b.phase, b); });
    BG.selectAll("text").data(bands.filter((b) => b.phase && longest.get(b.phase) === b)).join("text").attr("class", "lab").attr("x", (b) => (bx(b)[0] + bx(b)[1]) / 2).attr("y", top - 8).attr("text-anchor", "middle").style("font-size", "11px").style("fill", "var(--muted)")
      .text((b) => { const w = bx(b)[1] - bx(b)[0]; return w > 26 ? clip(b.phase, Math.max(3, Math.floor(w / 6.2))) : ""; });
  }

  // bars: the lead part at the bottom so its height reads from zero
  type Seg = { r: (typeof rows)[number]; k: number; y0: number; y1: number };
  const segs: Seg[] = rows.flatMap((r) => { let acc = 0; return order.map((k) => { const s = { r, k, y0: acc, y1: acc + r.vs[k] }; acc += r.vs[k]; return s; }); });
  const barG = g.append("g");
  const seg = barG.selectAll<SVGRectElement, Seg>("rect").data(segs).join("rect").attr("x", (s) => x(s.r.i)!).attr("width", x.bandwidth())
    .attr("y", (s) => y(s.y1)).attr("height", (s) => Math.max(0, y(s.y0) - y(s.y1))).style("fill", (s) => ink(s.k)).style("opacity", (s) => (s.k === lead ? 1 : 0.55));
  // the limit
  if (limit) { const ly = y(limit);
    g.append("line").attr("x1", left).attr("x2", right).attr("y1", ly).attr("y2", ly).style("stroke", "var(--fg)").attr("stroke-width", 1.4).attr("stroke-dasharray", "5 4").style("opacity", 0.8);
    g.append("text").attr("class", "lab").attr("x", left + 4).attr("y", ly - 6).style("font-size", "11.5px").style("font-weight", 700).text(`limit ${fT(limit)}`);
    g.append("text").attr("class", "v").attr("x", right).attr("y", narrow ? ly + 15 : ly - 6).attr("text-anchor", "end").style("font-size", "11px").style("fill", "var(--muted)").text(`peak ${fT(peak.total)}, ${d3.format(".0%")(peak.total / limit)} of it`); }

  // resets under the bars
  const ev = (D.events ?? []).map((e) => ({ ...e, r: rows.find((r) => r.label === String(e.turn)) })).filter((e) => e.r);
  if (ev.length) { const EG = g.append("g").style("pointer-events", "none");
    EG.selectAll("path").data(ev).join("path").attr("d", (e) => { const cx = x(e.r!.i)! + x.bandwidth() / 2; return `M${cx},${axisB + 4}l-3.5,6h7z`; }).style("fill", "var(--muted)");
    const kinds = [...new Set(ev.map((e) => e.kind ?? "reset"))];
    g.append("text").attr("class", "lab").attr("x", left).attr("y", H - 8).style("font-size", "11px").style("fill", "var(--muted)").text(`▲ ${clip(kinds.join(", "), 30)}: the context starts again (${ev.length})`); }
  g.append("text").attr("class", "lab").attr("x", right).attr("y", H - 8).attr("text-anchor", "end").style("font-size", "11px").style("fill", "var(--muted)").text(`${rows.length} ${noun}`);

  // hover: one bar at a time
  const hit = barG.selectAll<SVGRectElement, (typeof rows)[number]>("rect.hit").data(rows).join("rect").attr("class", "hit").attr("x", (r) => x(r.i)! - (x.step() * x.paddingInner()) / 2).attr("width", x.step()).attr("y", top).attr("height", axisB - top).style("fill", "transparent");
  bind(ctx, hit, (r) => ({ label: `${noun.replace(/s$/, "")} ${r.label}${r.step || r.phase ? ` · ${r.step || r.phase}` : ""}`, value: `${fT(r.total)}${limit ? `, ${d3.format(".0%")(r.total / limit)} of the limit` : ""}`,
    note: order.filter((k) => r.vs[k]).map((k) => `${P[k]} ${fT.short(r.vs[k])}`).join(" · ") }), (r) => r.i % 6);
  hit.on("pointerenter.l", (_e, r) => seg.style("opacity", (s) => (s.r === r ? 1 : s.k === lead ? 0.35 : 0.2))).on("pointerleave.l", () => seg.style("opacity", (s) => (s.k === lead ? 1 : 0.55)));

  // the entry: the calls fill in left to right, each bar rising part by part; the share counts up as the lead part arrives
  let timer: d3.Timer | null = null, taps = 0; // at most three taps, however many resets
  const grow = () => { taps = 0;
    if (ctx.reduced) return; timer?.stop();
    const T = Math.max(3000, Math.min(7000, rows.length * 110)), per = T / rows.length;
    seg.attr("y", axisB).attr("height", 0);
    let shown = -1, seenLead = 0;
    timer = d3.timer((e) => {
      const k = Math.min(rows.length - 1, Math.floor(e / per));
      while (shown < k) { shown++; const r = rows[shown]; seenLead += r.vs[lead];
        seg.filter((s) => s.r === r).transition().duration(dur(ctx, 380)).ease(d3.easeCubicOut).attr("y", (s) => y(s.y1)).attr("height", (s) => Math.max(0, y(s.y0) - y(s.y1)));
        if (ev.some((x2) => x2.r === r) && taps < 3) { taps++; ctx.sound.tap(r.i / rows.length); }
        big.text(d3.format(".0%")(all ? seenLead / all : 0)); }
      if (shown >= rows.length - 1) { timer?.stop(); timer = null; big.text(d3.format(".0%")(share)); ctx.sound.done(); }
    });
  };
  const b = ctx.button("Replay", () => grow());
  if (ctx.reduced) b.style.display = "none";
  ctx.onEnter(() => { ctx.sound.appear(); grow(); });
  return () => { timer?.stop(); };
};
export default render;
