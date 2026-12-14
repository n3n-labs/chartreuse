import * as d3 from "d3";
import type { Feel, PhysicsValues } from "./look";
import type { Sound } from "./types";

// Feel: how marks move and react, the same on every chart (the look's `feel`, docs/look-format.md). Two settings:
//   - hover (on by default): a hovered mark leans a little towards the pointer (at most about 2°), swells (at most about 4%)
//     and settles back with no overshoot; its neighbours ripple, barely
//   - springiness (0 = Calm, the default; Lively turns it on): the shared d3 transitions (any chart's .transition() with a
//     cubic, quad, back or similar ease) run on a spring that overshoots at most about 1.5% and settles; entering marks
//     follow each other in a short domino (15 ms a mark at most), each landing with a soft click (sound.tap). On physics
//     charts (meta.physics), once settled, grab and fling a ball, double-tap or shake the phone to shake the chart, and
//     everything springs back into its exact place
// Reduced motion always gets Calm with no hover. Charts never call this file directly.

// ---------- springs ----------
export type Spring = { stiffness: number; damping: number; mass: number };
const zeta = (s: Spring) => s.damping / (2 * Math.sqrt(s.stiffness * s.mass)), omega = (s: Spring) => Math.sqrt(s.stiffness / s.mass);
/** A damped spring's distance from its target after t seconds, starting x0 away with velocity v0. */
export function springX(s: Spring, t: number, x0 = -1, v0 = 0): number {
  const z = zeta(s), w = omega(s);
  if (z < 1) { const wd = w * Math.sqrt(1 - z * z); return Math.exp(-z * w * t) * (x0 * Math.cos(wd * t) + ((v0 + z * w * x0) / wd) * Math.sin(wd * t)); }
  if (z === 1) return (x0 + (v0 + w * x0) * t) * Math.exp(-w * t);
  const q = w * Math.sqrt(z * z - 1), r1 = -z * w + q, r2 = -z * w - q, B = (v0 - r1 * x0) / (r2 - r1);
  return (x0 - B) * Math.exp(r1 * t) + B * Math.exp(r2 * t);
}
/** Seconds until the spring stays within 0.1% of its target. */
export const settleTime = (s: Spring) => { const z = zeta(s), w = omega(s); return z < 1 ? Math.log(1000) / (z * w) : (1.2 * Math.log(1000)) / (w * (z - Math.sqrt(z * z - 1))); };
/** An ease (0 → 1) that follows the spring: it overshoots, rings and settles exactly at t = 1. */
export function springEase(s: Spring) { const T = settleTime(s); return (t: number) => (t >= 1 ? 1 : t <= 0 ? 0 : 1 + springX(s, t * T)); }
/** A kick: from rest it swings out to 1 and rings down to 0 (a damped sine, peak scaled to 1); `T` is how long it rings. */
export function kick(s: Spring) {
  const T = Math.min(1.4, settleTime(s) * 0.7); let peak = 1e-9;
  for (let i = 1; i <= 80; i++) peak = Math.max(peak, Math.abs(springX(s, (i / 80) * T, 0, 1)));
  return { T, at: (t: number) => springX(s, t, 0, 1) / peak };
}
/** The spring behind a feel's springiness (0-1): critically damped at 0, about 1.5% overshoot at 1 (the most it goes). */
export const springOf = (springiness: number): Spring => ({ stiffness: 170, mass: 1, damping: 2 * (1 - 0.2 * Math.max(0, Math.min(1, springiness))) * Math.sqrt(170) });

// ---------- one frame's feel ----------
export type FeelValues = { springiness: number; hover: boolean };
type Live = FeelValues & { viz: HTMLElement; ease: ((t: number) => number) | null; spring: Spring;
  marks: WeakSet<Element>; entering: boolean; beaten: boolean; dead: boolean; raf: number; physical: boolean; phys: PhysicsValues; sound: Sound; playOn: boolean; stops: (() => void)[]; onSettled?: () => void; leaves: (() => void)[]; leaveT: number; said?: boolean; reduced?: boolean };
const LIVE = new WeakMap<Element, Live>();
const liveAt = (n: unknown): Live | undefined => { const f = (n as Element | null)?.closest?.("[data-cr-feel]"); return f ? LIVE.get(f) : undefined; };

/** A feel's working values (missing keys: Calm, hover on); reduced motion is Calm with no hover. */
export function feelValues(f: Partial<Feel> | undefined, reduced: boolean): FeelValues {
  const d = { springiness: 0, hover: true, ...(f ?? {}) };
  return reduced ? { springiness: 0, hover: false } : { springiness: Math.max(0, Math.min(1, d.springiness)), hover: d.hover !== false };
}

let lastTap = 0;
const snapTap = (L: Live, x?: number) => { const now = performance.now(); if (now - lastTap < 90) return; lastTap = now; L.sound.tap(x); };

/** Start a chart frame's feel (makeCtx calls this). Returns the values for ctx.feel, a sound whose done() also marks the
 *  chart finished, and hooks for the frame's entry, its buttons and its cleanup. */
export function startFeel(viz: HTMLElement, o: { feel?: Partial<Feel>; reduced: boolean; sound: Sound; physical: boolean; phys: PhysicsValues; onSettled?: () => void }) {
  patchD3();
  const v = feelValues(o.feel, o.reduced), spring = springOf(v.springiness);
  const L: Live = { ...v, viz, spring, ease: v.springiness > 0 ? springEase(spring) : null, marks: new WeakSet(), entering: false, beaten: false, dead: false, raf: 0,
    physical: o.physical, phys: o.phys, sound: o.sound, playOn: false, stops: [], onSettled: o.onSettled, leaves: [], leaveT: 0, reduced: o.reduced };
  viz.dataset.crFeel = ""; LIVE.set(viz, L);
  const end = (f: () => void) => ({ value: () => { L.said = true; f(); beat(L); } });
  const sound = Object.create(o.sound, { done: end(() => o.sound.done()), chime: end(() => o.sound.chime()) }) as Sound;
  return {
    values: v as FeelValues, sound,
    entered() { L.entering = true; watch(L); },
    button() { if (!L.physical) return; L.playOn = false; L.beaten = false; L.entering = true; L.stops.forEach((f) => f()); L.stops = []; watch(L); },
    stop() { L.dead = true; cancelAnimationFrame(L.raf); clearTimeout(L.leaveT); L.leaves = []; L.stops.forEach((f) => f()); LIVE.delete(viz); },
  };
}

// ---------- the shared transitions, on a spring ----------
const SPRINGY = new Set<unknown>([d3.easeCubicOut, d3.easeCubicInOut, d3.easeBackOut, d3.easeQuadOut, d3.easeQuadInOut, d3.easeExpOut, d3.easeSinOut, d3.easeCircleOut, d3.easePolyOut]);
const NONNEG = /^(width|height|r|rx|ry|stroke-width)$/;
let patched = false;
const LEAVE = new Set(["pointerleave", "mouseleave", "pointerout", "mouseout"]), ENTER = new Set(["pointerenter", "mouseenter", "pointerover", "mouseover"]), LEAVE_MS = 300;
function flushLeaves(L: Live) { clearTimeout(L.leaveT); const fs = L.leaves; L.leaves = []; fs.forEach((f) => f()); }
function patchD3() {
  if (patched || typeof document === "undefined") return; patched = true;
  const T = d3.transition.prototype as any, S = d3.selection.prototype as any;
  const { ease: ease0, attr: attr0, style: style0, tween: tween0, delay: delay0, attrTween: attrTween0, styleTween: styleTween0 } = T, tr0 = S.transition;
  const live = (t: any): Live | undefined => { const L = liveAt(t.node?.()); return L && L.ease ? L : undefined; };
  // the value a tween writes, with its progress clamped to 0-1 (draw-ons, counters) or kept at 0 and above (sizes)
  const wrap = (t: any, get: any, set: any, name: string, how: "clamp" | "nonneg") => { const f = get.call(t, name); if (typeof f !== "function") return;
    set.call(t, name, function (this: Element, ...a: unknown[]) { const i = f.apply(this, a); if (typeof i !== "function") return i;
      return how === "clamp" ? function (this: Element, u: number) { return i.call(this, Math.max(0, Math.min(1, u))); }
        : function (this: Element, u: number) { const x = i.call(this, u), n = +x; return Number.isFinite(n) && n < 0 ? 0 : x; }; }); };
  S.transition = function (this: any, name?: unknown) {
    const t = tr0.apply(this, arguments as any), L = name == null || typeof name === "string" ? live(t) : undefined; if (!L) return t;
    ease0.call(t, L.ease);
    const n = this.size(); if (n > 1 && n <= 600) { t._crSt = Math.min(15, 260 / n); delay0.call(t, (_d: unknown, i: number) => i * t._crSt); } // a short domino
    if (L.entering) t.on("end.crsnap", function () { if (L.entering) snapTap(L); });
    return t;
  };
  // hover without flicker: a pointer that leaves one mark and crosses a gap to the next used to undim the whole chart for
  // a few frames and dim it again. On chart marks, leave handlers wait LEAVE_MS; the next enter runs them first, in the
  // same frame, so nothing paints in between. Leaving the chart for good runs them after the wait.
  const on0 = S.on;
  S.on = function (this: any, typename: string, listener?: unknown, options?: unknown) {
    if (arguments.length < 2 || typeof listener !== "function" || typeof typename !== "string") return on0.apply(this, arguments as any);
    const types = typename.trim().split(/\s+/).map((t) => t.split(".")[0]), f = listener as (...a: unknown[]) => unknown;
    let w: ((this: Element, ...a: unknown[]) => unknown) | null = null;
    if (types.every((t) => LEAVE.has(t))) w = function (this: Element, ...a: unknown[]) { const L = liveAt(this); if (!L || L.dead) return f.apply(this, a);
      L.leaves.push(() => f.apply(this, a)); clearTimeout(L.leaveT); L.leaveT = window.setTimeout(() => flushLeaves(L), LEAVE_MS); };
    else if (types.every((t) => ENTER.has(t))) w = function (this: Element, ...a: unknown[]) { const L = liveAt(this); if (L) flushLeaves(L); return f.apply(this, a); };
    return w ? on0.call(this, typename, w, options) : on0.apply(this, arguments as any);
  };
  T.ease = function (this: any, f?: unknown) { if (arguments.length && SPRINGY.has(f)) { const L = live(this); if (L) f = L.ease; } return arguments.length ? ease0.call(this, f) : ease0.call(this); };
  T.delay = function (this: any, v?: unknown) { if (!arguments.length) return delay0.call(this); const st = this._crSt;
    return delay0.call(this, st && typeof v !== "function" ? (_d: unknown, i: number) => +(v as number) + i * st : v); };
  T.attr = function (this: any, name: string, _value?: unknown) {
    const r = attr0.apply(this, arguments as any); if (arguments.length < 2) return r; const L = live(this); if (!L) return r;
    if (name === "stroke-dashoffset") wrap(this, attrTween0, attrTween0, name, "clamp");
    else if (NONNEG.test(name)) wrap(this, attrTween0, attrTween0, name, "nonneg");
    return r;
  };
  T.style = function (this: any, name: string, _value?: unknown) {
    const r = style0.apply(this, arguments as any); if (arguments.length < 2) return r; const L = live(this);
    if (L && name === "stroke-dashoffset") wrap(this, styleTween0, styleTween0, name, "clamp");
    return r;
  };
  // counters (.tween("text…"), textTween) never show a number past the real one
  T.tween = function (this: any, name: string, value?: unknown) {
    if (arguments.length >= 2 && typeof value === "function" && /^text/.test(name) && live(this)) { const f = value as (...a: unknown[]) => unknown;
      value = function (this: Element, ...a: unknown[]) { const i = f.apply(this, a); return typeof i === "function" ? function (this: Element, u: number) { return (i as any).call(this, Math.max(0, Math.min(1, u))); } : i; }; }
    return arguments.length >= 2 ? tween0.call(this, name, value) : tween0.call(this, name);
  };
}

// ---------- effects: a spring-driven transform on one mark (Web Animations, so renders capture them on their clock) ----------
type Pose = { sx?: number; sy?: number; rot?: number; dx?: number; dy?: number; ang?: number };
// the mark's own transform as CSS (a plain translate, or none); null for a rotated or scaled mark (left alone)
function own(el: Element): string | null {
  if ((el as HTMLElement).style?.transform) return null;
  const list = (el as SVGGraphicsElement).transform?.baseVal; if (!list || !list.numberOfItems) return "";
  let m = new DOMMatrix(); for (let i = 0; i < list.numberOfItems; i++) m = m.multiply(DOMMatrix.fromMatrix(list.getItem(i).matrix));
  return Math.abs(m.a - 1) > 1e-6 || Math.abs(m.d - 1) > 1e-6 || Math.abs(m.b) > 1e-6 || Math.abs(m.c) > 1e-6 ? null : `translate(${m.e}px, ${m.f}px) `;
}
function fx(el: Element, pose: (t: number) => Pose, T: number, delay = 0) {
  const b = el instanceof SVGSVGElement ? "" : own(el); if (b == null || typeof (el as any).animate !== "function") return;
  const n = Math.max(8, Math.round(T * 40)), frames: Keyframe[] = [];
  for (let i = 0; i <= n; i++) { const p = pose((i / n) * T), a = p.ang ?? 0;
    frames.push({ transformBox: "fill-box", transformOrigin: "center", transform: `${b}translate(${(p.dx ?? 0).toFixed(2)}px, ${(p.dy ?? 0).toFixed(2)}px) rotate(${(a + (p.rot ?? 0)).toFixed(2)}deg) scale(${(p.sx ?? 1).toFixed(4)}, ${(p.sy ?? 1).toFixed(4)}) rotate(${(-a).toFixed(2)}deg)` } as Keyframe); }
  (el as any).__crFx?.cancel(); (el as any).__crFx = (el as any).animate(frames, { duration: T * 1000, delay, easing: "linear" });
}
const sizeOf = (el: Element) => { try { const b = (el as SVGGraphicsElement).getBBox(); return Math.max(1, b.width, b.height); } catch { return 20; } };

/** Hover: lean towards the pointer (lean -1..1, at most about 2°), swell (at most about 4%) and settle back with no
 *  overshoot; `soft` < 1 for the ripple through neighbours. */
const HOVER_T = 0.6, HOVER_PEAK = 0.11, rise = (t: number) => (t / HOVER_PEAK) * Math.exp(1 - t / HOVER_PEAK); // 0 → 1 → 0, never below 0
function hover(el: Element, lean: number, soft = 1, delay = 0) {
  const z = sizeOf(el), A = Math.min(0.04, 6 / z) * soft, deg = lean * Math.min(2, 80 / z) * soft;
  fx(el, (t) => { const s = rise(t); return { sx: 1 + A * s, sy: 1 + A * s, rot: deg * s }; }, HOVER_T, delay);
}

/** kit.bind: hover reactions on a chart's marks (and the marks the physics play uses). */
export function react(nodes: Element[]) {
  const L = liveAt(nodes[0]); if (!L) return;
  // Rebinding a playing chart must neither pin exiting nodes nor stack hover callbacks.
  for (const node of nodes) L.marks.add(node);
  if (!L.hover) return;
  nodes.forEach((el, i) => {
    d3.select(el).on("pointerenter.cr-feel", (e: PointerEvent) => { if ((el as any).__transition) return;
      const now = performance.now(); if (now - ((el as any).__crHov ?? -1e9) < 300) return; (el as any).__crHov = now; // an edge wobble is not a new hover
      const r = el.getBoundingClientRect(), lean = r.width ? Math.max(-1, Math.min(1, (((e as PointerEvent).clientX - r.left) / r.width - 0.5) * 2)) : 0;
      hover(el, lean); for (const d of [-1, 1]) { const n = nodes[i + d]; if (n && !(n as any).__transition) hover(n, 0, 0.2, 40); } });
  });
}

// ---------- finishing: watch the frame's transitions; when they stop, the beat ----------
const busy = (root: Element) => { const all = root.getElementsByTagName("*"); for (let i = 0; i < all.length; i++) if ((all[i] as any).__transition) return true; return false; };
function watch(L: Live) {
  cancelAnimationFrame(L.raf); let seen = false, quiet = 0, f = 0; const t0 = performance.now();
  const tick = () => { if (L.dead || L.beaten) return; const el = performance.now() - t0;
    if (++f % 4 === 0) { if (busy(L.viz)) { seen = true; quiet = 0; } else if (seen && ++quiet >= 3) return beat(L); }
    if ((!seen && el > 3000) || el > 20000) return; // nothing moved by d3 (canvas, own loops): those charts call sound.done()
    L.raf = requestAnimationFrame(tick); };
  L.raf = requestAnimationFrame(tick);
}
function beat(L: Live) {
  if (L.dead || L.beaten) return; L.beaten = true; L.entering = false; cancelAnimationFrame(L.raf); L.onSettled?.();
  // the finish (back by Neha's ask, 11 Dec; it was dropped with the Toy box on 2 Dec, 49600e1): a soft swell runs across
  // the marks left to right, and a chart that hasn't sounded its own ending gets the set's done sound
  if (!L.reduced) finish(L); // the swell only: a closing sound only where the chart's own ending means something (Neha, 11 Dec)
  if (L.physical && L.springiness > 0 && !L.playOn) { L.playOn = true; const svg = L.viz.querySelector("svg"); if (svg) L.stops.push(play(L, svg)); }
}

const FIN_T = 0.5, fin = (t: number) => Math.sin(Math.PI * Math.min(1, Math.max(0, t / FIN_T))) ** 2; // 0 → 1 → 0, no overshoot
function finish(L: Live) {
  let ms = Array.from(L.viz.querySelectorAll("*")).filter((m) => L.marks.has(m) && m.isConnected); if (!ms.length) return;
  if (ms.length > 600) { const st = ms.length / 600; ms = d3.range(600).map((i) => ms[Math.floor(i * st)]); }
  const xs = ms.map((m) => { try { const b = (m as SVGGraphicsElement).getBBox(); return b.x + b.width / 2; } catch { return 0; } }), order = d3.range(ms.length).sort((a, b) => xs[a] - xs[b]);
  const gap = Math.min(16, 480 / ms.length);
  order.forEach((i, r) => { const A = Math.min(0.06, 4 / sizeOf(ms[i])); fx(ms[i], (t) => { const k = fin(t); return { sx: 1 + A * k, sy: 1 + A * k }; }, FIN_T, r * gap); });
}

// ---------- physics play (Lively): grab, fling, bump, shake, and back into place ----------
type Ball = { el: SVGCircleElement; i: number; hx: number; hy: number; x: number; y: number; vx: number; vy: number; r: number; on: 0 | 1 | 2; t: number; sq: number };
function play(L: Live, svg: SVGSVGElement): () => void {
  const P = L.phys, g = 900 * P.gravity, e = Math.min(0.96, Math.max(0.2, P.restitution)), drag = Math.min(0.05, Math.max(0.002, P.drag)), sp = L.spring;
  let balls: Ball[] = [], byEl = new Map<Element, Ball>(), raf = 0, grab: Ball | null = null, since = 0, lastLand = 0, clock = 0, maxR = 4;
  const box = { l: 0, r: 0, f: 0, top: 0 }, gp = { x: 0, y: 0, vx: 0, vy: 0, t: 0 };
  const scan = () => {
    balls = []; byEl = new Map();
    for (const n of svg.querySelectorAll("circle")) { if (!L.marks.has(n) || !(n instanceof SVGCircleElement) || !n.isConnected) continue; const r = n.r.baseVal.value;
      if (!(r > 0 && r <= 30) || getComputedStyle(n).opacity === "0" || ((n as any).__on as { type: string }[] | undefined)?.some((o) => /^(mousedown|pointerdown|touchstart)$/.test(o.type))) continue;
      const x = n.cx.baseVal.value, y = n.cy.baseVal.value, b: Ball = { el: n, i: balls.length, hx: x, hy: y, x, y, vx: 0, vy: 0, r, on: 0, t: 0, sq: -1e9 };
      balls.push(b); byEl.set(n, b); n.style.touchAction = "none"; }
    if (!balls.length) return;
    box.l = d3.min(balls, (b) => b.hx - b.r)!; box.r = d3.max(balls, (b) => b.hx + b.r)!; box.f = d3.max(balls, (b) => b.hy + b.r)!; box.top = d3.min(balls, (b) => b.hy - b.r)! - 260; maxR = d3.max(balls, (b) => b.r)!;
  };
  const local = (b: Ball, ev: PointerEvent) => { const m = (b.el.parentNode as SVGGraphicsElement).getScreenCTM(); if (!m) return { x: b.x, y: b.y }; const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(m.inverse()); return { x: p.x, y: p.y }; };
  const hit = (b: Ball, speed: number, _angle: number) => {
    if (speed > 90 && clock - lastLand > 0.07) { lastLand = clock; L.sound.land(Math.min(1, speed / 900), { x: (b.x - box.l) / Math.max(1, box.r - box.l) }); }
  };
  const step = () => {
    const dt = 1 / 60; clock += dt; since += dt;
    if (grab) { grab.vx = gp.vx; grab.vy = gp.vy; grab.x = gp.x; grab.y = gp.y; }
    for (const b of balls) {
      if (b.on === 1 && b !== grab) {
        b.vy += g * dt; b.vx *= 1 - drag; b.vy *= 1 - drag; b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.x < box.l + b.r) { b.x = box.l + b.r; if (b.vx < 0) { hit(b, -b.vx, 0); b.vx = -b.vx * e; } }
        if (b.x > box.r - b.r) { b.x = box.r - b.r; if (b.vx > 0) { hit(b, b.vx, 0); b.vx = -b.vx * e; } }
        if (b.y > box.f - b.r) { b.y = box.f - b.r; if (b.vy > 0) { hit(b, b.vy, 90); b.vy = -b.vy * e; b.vx *= 0.97; } }
        if (b.y < box.top) { b.y = box.top; if (b.vy < 0) b.vy = -b.vy * e; }
      } else if (b.on === 2 && clock >= b.t) { // springing home
        const ax = -sp.stiffness * (b.x - b.hx) - sp.damping * b.vx, ay = -sp.stiffness * (b.y - b.hy) - sp.damping * b.vy;
        b.vx += ax * dt; b.vy += ay * dt; b.x += b.vx * dt; b.y += b.vy * dt;
        if (Math.abs(b.x - b.hx) + Math.abs(b.y - b.hy) < 0.3 && Math.hypot(b.vx, b.vy) < 6) { b.x = b.hx; b.y = b.hy; b.vx = b.vy = 0; b.on = 0; b.el.setAttribute("cx", String(b.hx)); b.el.setAttribute("cy", String(b.hy)); snapTap(L, (b.x - box.l) / Math.max(1, box.r - box.l)); }
      }
    }
    // bumps: a grid of cells one ball across; only moving balls test their neighbours
    const c = 2 * maxR, key = (x: number, y: number) => Math.floor(x / c) * 100003 + Math.floor(y / c), grid = new Map<number, Ball[]>();
    for (const b of balls) { const k = key(b.x, b.y); const a = grid.get(k); if (a) a.push(b); else grid.set(k, [b]); }
    for (const a of balls) {
      if (a.on !== 1) continue; const cx = Math.floor(a.x / c), cy = Math.floor(a.y / c);
      for (let ix = -1; ix <= 1; ix++) for (let iy = -1; iy <= 1; iy++) for (const b of grid.get((cx + ix) * 100003 + cy + iy) ?? []) {
        if (b === a || (b.on === 1 && b.i < a.i && b !== grab && a !== grab)) continue;
        const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy, rr = a.r + b.r; if (d2 >= rr * rr || d2 < 1e-9) continue;
        const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, over = rr - d, rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (b.on !== 1 && (a === grab || -rv > 140)) { b.on = 1; b.vx = b.vy = 0; } // a hard knock (or the hand) wakes a resting ball
        const ang = (Math.atan2(ny, nx) * 180) / Math.PI;
        if (b.on !== 1) { a.x -= nx * over; a.y -= ny * over; if (rv < 0) { a.vx += (1 + e) * rv * nx; a.vy += (1 + e) * rv * ny; if (-rv > 80) hit(a, -rv, ang); } continue; } // off a resting ball
        const wa = a === grab ? 0 : b === grab ? 1 : 0.5, wb = 1 - wa;
        a.x -= nx * over * wa; a.y -= ny * over * wa; b.x += nx * over * wb; b.y += ny * over * wb;
        if (rv < 0) { const j = -(1 + e) * rv; a.vx -= j * nx * wa; a.vy -= j * ny * wa; b.vx += j * nx * wb; b.vy += j * ny * wb; if (-rv > 80) { hit(a, -rv, ang); hit(b, -rv, ang); } }
      }
    }
    // after the play: everything that moved springs home, in a short domino from left to right
    const free = balls.filter((b) => b.on === 1);
    if (!grab && free.length && ((since > 1.6 && free.every((b) => Math.hypot(b.vx, b.vy) < 60)) || since > 3.2)) {
      free.sort((p, q) => p.hx - q.hx).forEach((b, r) => { b.on = 2; b.t = clock + Math.min(0.4, r * 0.012); });
    }
    for (const b of balls) if (b.on) { b.el.setAttribute("cx", b.x.toFixed(2)); b.el.setAttribute("cy", b.y.toFixed(2)); }
    raf = grab || balls.some((b) => b.on) ? requestAnimationFrame(step) : 0;
  };
  const run = () => { if (!raf) raf = requestAnimationFrame(step); };
  const down = (ev: PointerEvent) => {
    if (!L.playOn) return; if (!raf) scan(); const b = byEl.get(ev.target as Element); if (!b) return;
    ev.preventDefault(); grab = b; b.on = 1; for (const o of balls) if (o.on === 2) o.on = 1;
    const p = local(b, ev); Object.assign(gp, { x: p.x, y: p.y, vx: 0, vy: 0, t: performance.now() }); since = 0;
    try { svg.setPointerCapture(ev.pointerId); } catch {}
    run();
  };
  const move = (ev: PointerEvent) => { if (!grab) return; const p = local(grab, ev), now = performance.now(), dt = Math.max(8, now - gp.t) / 1000;
    gp.vx = 0.5 * gp.vx + (0.5 * (p.x - gp.x)) / dt; gp.vy = 0.5 * gp.vy + (0.5 * (p.y - gp.y)) / dt; gp.x = p.x; gp.y = p.y; gp.t = now; };
  const up = () => { if (!grab) return; const cap = 1600; grab.vx = Math.max(-cap, Math.min(cap, gp.vx)); grab.vy = Math.max(-cap, Math.min(cap, gp.vy)); grab = null; since = 0; };
  // shake: the chart jolts and the balls jump, then settle back
  let lastShake = -1e9, ax0 = 0;
  const shake = () => {
    const now = performance.now(); if (!L.playOn || now - lastShake < 900) return; lastShake = now;
    const s = { stiffness: 900, damping: 9, mass: 1 }, k = kick(s); fx(svg, (t) => ({ dx: 7 * k.at(t), rot: 0.6 * k.at(t + 0.02) }), k.T);
    if (!raf) scan(); const pick = d3.shuffle(balls.slice()).slice(0, 360);
    pick.forEach((b) => { b.on = 1; b.vy = -(240 + 380 * Math.random()) * Math.sqrt(P.gravity); b.vx = (Math.random() - 0.5) * 320; });
    since = 0; L.sound.land(0.8); run();
  };
  const motion = (ev: DeviceMotionEvent) => { const a = ev.accelerationIncludingGravity; if (!a) return; const m = Math.hypot(a.x ?? 0, a.y ?? 0, a.z ?? 0); if (Math.abs(m - ax0) > 14 && ax0) shake(); ax0 = m; };
  svg.addEventListener("pointerdown", down); svg.addEventListener("pointermove", move); svg.addEventListener("pointerup", up); svg.addEventListener("pointercancel", up); svg.addEventListener("dblclick", shake);
  if (typeof window !== "undefined") window.addEventListener("devicemotion", motion);
  return () => { cancelAnimationFrame(raf); raf = 0; svg.removeEventListener("pointerdown", down); svg.removeEventListener("pointermove", move); svg.removeEventListener("pointerup", up);
    svg.removeEventListener("pointercancel", up); svg.removeEventListener("dblclick", shake); window.removeEventListener("devicemotion", motion);
    for (const b of balls) if (b.on) { b.el.setAttribute("cx", String(b.hx)); b.el.setAttribute("cy", String(b.hy)); } };
}
