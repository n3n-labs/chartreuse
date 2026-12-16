import * as d3 from "d3";
import type { Ctx, MotionKind } from "./types";
import { fieldFmt, niceDomain, fieldOf, type NumFmt, type NumberFormat } from "./fmt";
import { react } from "./feel";
import { recordMarks } from "./addons";
import { keyMarks } from "./keys";
export { springEase, springOf } from "./feel"; // src/lib/feel.ts

// Shared behaviour, so every chart feels the same: one way to hover, one legend, one axis style.

/** Hover, tap or keyboard-focus a mark: tooltip, the detail strip, a soft pop, and the feel's spring (lean, ripple, jelly squish). `i` picks the pop's pitch. */
export function bind<E extends d3.BaseType, D>(ctx: Ctx, sel: d3.Selection<E, D, any, any>, info: (d: D) => { label: string; value: string; note?: string }, i: (d: D) => number = () => 0) {
  const show = (e: Event, d: D) => { const x = info(d); ctx.tip.say(x.label, x.value, x.note, e); ctx.detail(x); ctx.sound.pop(i(d)); };
  sel.style("cursor", "pointer").on("pointerenter", show).on("pointermove", (e: Event) => ctx.tip.move(e)).on("pointerleave", () => ctx.tip.hide()).on("click", show);
  const nodes = sel.nodes().filter(Boolean) as unknown as Element[];
  react(nodes);
  recordMarks(ctx.el, nodes, info as (d: unknown) => { label: string; value: string }); // add-on callouts find points by these
  // the keyboard reaches the same marks: arrows step through them, focus shows what hover shows (src/lib/keys.ts)
  const datum = (n: Element) => (n as unknown as { __data__: D }).__data__;
  keyMarks(ctx.el, nodes, (n, e) => show(e, datum(n)), () => ctx.tip.hide(), (n) => { const x = info(datum(n)); return [x.label, x.value, x.note].filter(Boolean).join(", "); });
  return sel;
}

/** Sound that follows a motion (Neha, 11 Dec: "the sound should be in sync with the motion"). Call it when the motion
 *  starts, with the same numbers the transitions use: `ms` how long it all moves (from now; pass dur(ctx, …) values),
 *  `at` a delay before it starts, `pos(p)` how far the motion has got at time p (0..1 of ms; usually the transition's ease),
 *  `value(p)` what the pen is drawing (0..1, for kind "pen"). Its loudness follows how fast things move (the change in pos),
 *  its brightness follows pos (or value): one voice from the first movement to the last, at the chart's playback speed. */
export function motionSound(ctx: Ctx, o: { ms: number; at?: number; pos?: (p: number) => number; value?: (p: number) => number; kind?: MotionKind; chord?: "a" | "b" | "c"; x?: number; vol?: number }) {
  if (!o.ms || ctx.reduced) return;
  const N = 48, pos = o.pos ?? ((p: number) => p), P = d3.range(N + 1).map((i) => pos(i / N));
  const v = d3.range(N).map((i) => Math.abs(P[i + 1] - P[i])), vmax = d3.max(v) || 1;
  const loud = v.map((x) => +(x / vmax).toFixed(3)), bright = d3.range(N).map((i) => +Math.max(0, Math.min(1, o.value ? o.value(i / (N - 1)) : P[i + 1])).toFixed(3));
  ctx.sound.appear({ dur: o.ms / 1000, at: (o.at ?? 0) / 1000, loud, bright, kind: o.kind, chord: o.chord, x: o.x, vol: o.vol });
}
/** How far a staggered entry has got at time p (0..1 of its whole length): n marks, each `each` ms with ease, `gap` ms apart. */
export const staggerPos = (n: number, each: number, gap: number, ease: (t: number) => number = d3.easeCubicOut) => {
  const total = each + gap * Math.max(0, n - 1);
  return (p: number) => { const t = p * total; let s = 0; for (let i = 0; i < n; i++) s += ease(Math.max(0, Math.min(1, (t - i * gap) / each))); return s / n; };
};

/** A d3 tween that plays the entry sound (appear: the paper roll where a chart picks it) so it ends as a `ms`-long draw ends:
 *  it starts about `lead` ms before the end, from the middle of the draw on. Use as .tween("cr-roll", rollToEnd(ctx, ms)). */
export function rollToEnd(ctx: Ctx, ms: number, lead = 600) {
  return () => { let on = false; const at = Math.max(0.5, 1 - lead / Math.max(1, ms)); return (k: number) => { if (!on && k >= at) { on = true; ctx.sound.appear(); } }; };
}

/** Fill the height a host gives (ctx.height, set by portrait and video renders; docs/mobile.md): the viewBox height for a
 *  drawing W units wide, never below H0 and at most `max`. Without ctx.height it is H0. */
export function fillH(ctx: Ctx, W: number, H0: number, max = H0 * 3) { return ctx.height ? Math.round(Math.max(H0, Math.min(max, (ctx.height * W) / ctx.width - 6))) : H0; }
/** Row pitch that fills ctx.height: `n` rows plus `extra` units of headers and axes, between `rh0` and `max`. */
export function fillRow(ctx: Ctx, W: number, n: number, extra: number, rh0: number, max = rh0 * 2.2) { return ctx.height ? Math.max(rh0, Math.min(max, ((ctx.height * W) / ctx.width - 6 - extra) / n)) : rh0; }

/** Fade every mark but the one under the pointer. */
export function focusOnHover<E extends d3.BaseType, D>(sel: d3.Selection<E, D, any, any>, rest = 0.25) {
  sel.on("pointerenter.focus", function () { sel.style("opacity", rest); d3.select(this as any).style("opacity", 1); }).on("pointerleave.focus", () => sel.style("opacity", 1));
}

/** A row of colour keys. */
export function legend(ctx: Ctx, g: d3.Selection<any, any, any, any>, items: string[], x = 0, y = 0, gap = 150) {
  const L = g.append("g").attr("class", "cr-legend").attr("transform", `translate(${x},${y})`).selectAll("g").data(items).join("g").attr("transform", (_d, i) => `translate(${i * gap},0)`);
  L.append("rect").attr("width", 10).attr("height", 10).attr("rx", 3).attr("y", -9).style("fill", (_d, i) => ctx.ink(i));
  L.append("text").attr("class", "lab").attr("x", 15).text((d) => clip(d, Math.floor(gap / 7)));
  return L;
}

/** Where a wrapping colour key puts each item: swatch + name, left to right, a new row when the next one would pass `width`.
 *  Positions are text baselines; `height` is the units the key takes from the top of its first row to under its last. */
export function keyLayout(items: string[], width: number, size = 11, rowH = 17) {
  let cx = 0, row = 0;
  const at = items.map((t) => { const w = 15 + clip(t, 28).length * size * 0.58; if (cx > 0 && cx + w > width) { cx = 0; row++; } const p: [number, number] = [cx, row * rowH]; cx += w + 16; return p; });
  return { at, height: row * rowH + 14 };
}
/** The colour key for a chart whose series are also switched on and off with chips. The chips are controls, and exports
 *  (the PNG button, `chartreuse render` MP4/GIF/PNG) leave controls out, so the key has to live in the drawing as well:
 *  without it a multi-series export has no way to tell the colours apart. Wraps inside `width` (keyLayout); `set(i, on)`
 *  dims a series that is switched off. Class cr-legend, so the Studio's Legend toggle shows and hides it. */
export function seriesKey(ctx: Ctx, g: d3.Selection<any, any, any, any>, items: string[], o: { x?: number; y?: number; width?: number; ink?: (i: number) => string; size?: number } = {}) {
  const { x = 0, y = 0, width = 600, ink = (i: number) => ctx.ink(i), size = 11 } = o, { at, height } = keyLayout(items, width, size);
  const K = g.append("g").attr("class", "cr-legend").attr("transform", `translate(${x},${y})`).style("pointer-events", "none");
  const it = K.selectAll("g").data(items).join("g").attr("transform", (_d, i) => `translate(${at[i][0]},${at[i][1]})`);
  it.append("rect").attr("width", 10).attr("height", 10).attr("rx", 3).attr("y", -9).style("fill", (_d, i) => ink(i));
  it.append("text").attr("class", "lab").attr("x", 15).style("font-size", `${size}px`).text((d) => clip(d, 28));
  return { node: K, height, set: (i: number, on: boolean) => { it.filter((_d, j) => j === i).style("opacity", on ? 1 : 0.35); } };
}

/** Bottom and left axes in the house style (no domain line, mono ticks). */
export function axisX(g: d3.Selection<any, any, any, any>, scale: d3.AxisScale<any>, y: number, ticks = 6, format?: (v: any) => string) {
  // phone layouts (a viewBox under 520 wide; docs/mobile.md): at most 4 ticks
  const vb = (g.node() as SVGElement | null)?.ownerSVGElement?.viewBox?.baseVal ?? (g.node() as any)?.viewBox?.baseVal; if (vb && vb.width && vb.width < 520) ticks = Math.min(ticks, 4);
  const a = g.append("g").attr("class", "axis").attr("transform", `translate(0,${y})`).call(d3.axisBottom(scale).ticks(ticks).tickSize(0).tickPadding(8).tickFormat(format as any)); a.select(".domain").remove(); return a;
}
export function gridY(g: d3.Selection<any, any, any, any>, scale: d3.AxisScale<any>, x: number, width: number, ticks = 4, format?: (v: any) => string) {
  const a = g.append("g").attr("class", "gridl").attr("transform", `translate(${x},0)`).call(d3.axisLeft(scale).ticks(ticks).tickSize(-width).tickPadding(6).tickFormat(format as any)); a.select(".domain").remove(); return a;
}

export const clip = (s: string, n: number) => (s.length > n ? s.slice(0, Math.max(1, n - 1)) + "…" : s);
export const ease = d3.easeCubicOut;
/** Duration in ms, 0 when the viewer prefers less motion. */
export const dur = (ctx: Ctx, ms = 650) => (ctx.reduced ? 0 : ms);

/** A formatter for a number field, from the chart's effective meta (units and formats travel with the data, not the example):
 *  num(ctx, "share")(34) → "34%" or "34 orders"; .short(v) without the unit word for ticks; .unit, .word, .format. */
export const num = (ctx: Ctx, field: string, fallback?: { unit?: string; format?: NumberFormat }): NumFmt => fieldFmt(ctx.meta, field, fallback);
/** A nice domain from the data itself. { zero } (default true) includes 0; { whole } allows 0–100, only for a percent field whose
 *  values all fit. Never pass the example's maxima. */
export const domainFor = (ctx: Ctx, values: Iterable<number>, field: string, opts?: { zero?: boolean; whole?: boolean; nice?: boolean }) => niceDomain(values, fieldOf(ctx.meta, field), opts);
/** An optional design hint a buyer can set in meta (e.g. a reference line); undefined when absent, so the chart skips it. */
export const hint = <T = number>(ctx: Ctx, key: string): T | undefined => (ctx.meta as any).hints?.[key];
/** Places text just right of another text (a big number), measured rather than at a fixed offset, so "100.0%" never runs into
 *  the words beside it. Measures again once web fonts load (the first pass may use a fallback font). `guess`: the width to use
 *  where text can't be measured (no layout, e.g. a server-side snapshot). Assumes text-anchor start. */
export function afterText(big: SVGTextElement | null, place: (x: number) => void, gap = 10, guess = 0) {
  if (!big) return;
  const run = () => { let w = 0; try { w = big.getComputedTextLength(); } catch { /* no layout */ } place(+(big.getAttribute("x") || 0) + (w > 0 ? w : guess) + gap); };
  run();
  if (typeof document !== "undefined" && document.fonts?.status === "loading") document.fonts.ready.then(() => { if (big.isConnected) run(); });
}

/** Edge for a filled mark: none (Neha, 16 Dec: no borders at all on filled shapes, not even a darker shade of the fill;
 *  11 Dec: no black borders). Use as `.style("stroke", edge)` after the fill is set. Text halos, lines and gradients keep the
 *  page colour. */
export const edge: any = function (this: any): string {
  const tag = this.tagName?.toLowerCase();
  const f = (this as SVGElement).style?.fill || this.getAttribute?.("fill") || "";
  if (!f || f === "none" || f.startsWith("url") || tag === "text" || tag === "tspan" || tag === "line" || tag === "polyline") return "var(--surface)";
  return "none";
}
