import * as d3 from "d3";
import type { ChartMeta, Ctx, Detail, MotionKind, Sound } from "./types";
import { sound } from "./sound";
import { watchLines, inkSlot, ink as inkCss, line as lineCss } from "./lines";
import { fitText } from "./textfit";
import { fmt } from "./fmt";
import { makeNote } from "./annotate";
import { resolvePhysics, type Feel, type Physics, type PhysicsValues } from "./look";
import { startFeel } from "./feel";
import { cardSound, recording } from "./soundgate";
import { addonsOf, drawAddons, resetMarks, setAnchor, type Addon } from "./addons";
import { esc } from "./table";
import { motionSound } from "./kit";

const RM = typeof matchMedia !== "undefined" ? matchMedia("(prefers-reduced-motion: reduce)") : ({ matches: false } as MediaQueryList);
export const css = (v: string) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

export { fmt }; // in ./fmt so the Table view and the static pages share it

// entries across the page: the next free moment a chart may fade in (see makeCtx)
const ENTER_GAP = 90; let nextEnter = 0;

// one tooltip for the whole page. It is position: fixed at the pointer, so it belongs to the mark under it only while the
// page stays still. On a phone the click that follows a tap showed it again after pointerleave had hidden it, and nothing
// hid it after that, so it stayed on screen while the page scrolled away under it (iPhone, 11 Dec: a bar-race tip floating
// over the search section). Now on touch it shows only while the finger is down (the detail strip keeps the value), and it
// hides on lift, pointercancel (the browser took the touch for a scroll), a tap outside its mark, the tab going to the
// background, and when its mark leaves the page or the screen (a bar race redraws its bars). Scroll and resize only pause
// it: a mouse still over its mark brings it back on the next move, as before.
let tipEl: HTMLDivElement | null = null, tipAt: Element | null = null, tipWatch = 0, tipWait = 0, touchUp = -1e9;
function tipNode() {
  if (!tipEl) { tipEl = document.createElement("div"); tipEl.className = "cr-tip"; tipEl.setAttribute("role", "status"); document.body.appendChild(tipEl); }
  return tipEl;
}
if (typeof document !== "undefined" && typeof addEventListener === "function") { // from load, so the first tap's lift is seen too
  const off = () => tip.hide(), pause = () => { clearTimeout(tipWait); tipEl?.classList.remove("on"); }, opt = { capture: true, passive: true };
  addEventListener("scroll", pause, opt); addEventListener("resize", pause, opt); addEventListener("pointercancel", off, opt);
  addEventListener("pointerdown", (e) => { if (tipAt && !(e.target instanceof Node && tipAt.contains(e.target))) off(); }, opt);
  addEventListener("pointerup", (e) => { if (e.pointerType === "touch") { touchUp = performance.now(); off(); } }, opt);
  addEventListener("touchend", () => { touchUp = performance.now(); off(); }, opt);
  document.addEventListener("visibilitychange", off);
}
const pt = (e: any) => ({ x: e?.touches?.[0]?.clientX ?? e?.clientX ?? 0, y: e?.touches?.[0]?.clientY ?? e?.clientY ?? 0 });
const anchorOf = (e: any): Element | null => { const a = e?.currentTarget ?? e?.target; return typeof Element !== "undefined" && a instanceof Element ? a : null; };
const offScreen = (el: Element) => { const r = el.getBoundingClientRect(); return r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth; };
export const tip = {
  show(html: string, e: Event) { const t = tipNode(); if (e?.type === "click" && performance.now() - touchUp < 800) return; // the click a tap sends after the finger lifted
    t.innerHTML = html; tipAt = anchorOf(e); this.move(e); // trusted markup only; data goes through say
    clearTimeout(tipWait); if ((e as PointerEvent)?.pointerType === "touch") tipWait = window.setTimeout(() => t.classList.add("on"), 120); else t.classList.add("on"); // touch: no flash on a quick tap or a scroll start
    clearInterval(tipWatch); if (tipAt) tipWatch = window.setInterval(() => { if (tipAt && (!tipAt.isConnected || offScreen(tipAt))) tip.hide(); }, 250); },
  say(label: string, value: string, note: string | undefined, e: Event) { this.show(`${esc(label)}<br><b>${esc(value)}</b>${note ? `<br>${esc(note)}` : ""}`, e); }, // escapes chart data
  move(e: Event) { const t = tipNode(), { x, y } = pt(e), w = t.offsetWidth; if (tipAt && anchorOf(e) === tipAt && (e as PointerEvent)?.pointerType === "mouse") t.classList.add("on"); /* back after a scroll pause */
    t.style.left = Math.min(innerWidth - w - 10, Math.max(10, x + 14)) + "px"; t.style.top = Math.max(10, y - 46) + "px"; },
  hide() { tipEl?.classList.remove("on"); tipAt = null; clearInterval(tipWatch); clearTimeout(tipWait); },
};

// physics: the look's physics settings; onPhysics: told the values the chart starts from (the Studio shows them as "auto")
export type FrameHooks = { setDetail: (d: Detail) => void; setPlay: (p: { steps: number; onStep: (i: number) => void; labels?: string[] } | null) => void; height?: number;
  physics?: Partial<Physics>; onPhysics?: (own: PhysicsValues) => void; feel?: Partial<Feel>; addons?: Addon[] | null }; // feel: the look's feel (src/lib/feel.ts); addons: over meta.annotations's (src/lib/addons.ts)

// the entry's d3 transitions, read straight after the chart's onEnter ran: when the motion starts and ends, and how far it has
// got at each moment (the mean of every scheduled transition's ease). Null when nothing moves through d3.
type Sched = { delay: number; duration: number; ease: (t: number) => number; state: number; tween?: { name: string }[] };
/** How the entry moves, from what its transitions change: "across" (widths, x, a clip opening, a line drawn), "up" (heights,
 *  y, area paths rising) or "scatter" (radius, opacity, transforms: marks popping in). Each kind has its own motion sound. */
/** The same from the chart's own words for its motion (meta.motion), which knows better than its transitions. */
export function motionKindOf(text: string | undefined, strong = true): "across" | "up" | "scatter" | null {
  const t = (text ?? "").toLowerCase();
  if (strong) { // only the plain words: things rising, or a line drawn left to right
    if (/\brises?\b|\brising\b|from the (baseline|floor|bottom)|grows? up|\bswell/.test(t)) return "up";
    if (/draws? (itself |themselves )?on\b|left to right|west to east|from \d{4}|\bsweeps?\b|unroll|\bwipes?\b/.test(t)) return "across";
    return null; }
  if (/\bpops?\b|bubbles?|scatter|burst|springs?|one by one|appear|float|gather/.test(t)) return "scatter";
  if (/climb|fills? up|stack|pours?|drops?|falls?|tower|upward/.test(t)) return "up";
  return null;
}
export function motionKind(root: Element): "across" | "up" | "scatter" | null {
  const all = root.getElementsByTagName("*"), v = { across: 0, up: 0, scatter: 0 };
  for (let i = 0; i < all.length && i < 6000; i++) { const el = all[i], tr = (el as unknown as { __transition?: Record<string, Sched> }).__transition; if (!tr) continue;
    const tag = el.tagName.toLowerCase(); if (tag === "text" || tag === "tspan") continue; // labels fading in say nothing about the marks
    const clip = !!el.closest("clipPath"), w = tag === "g" ? 0.5 : 1;
    for (const k in tr) for (const tw of tr[k].tween ?? []) { const n = tw.name.replace(/^(attr|style)\./, "");
      if (clip && /^(width|x)$/.test(n)) v.across += 50; else if (clip && /^(height|y)$/.test(n)) v.up += 50;
      else if (/^(stroke-dashoffset|stroke-dasharray)$/.test(n)) v.across += 5 * w; // a line being drawn
      else if (/^(width|x|x1|x2)$/.test(n)) v.across += w;
      else if (/^(height|y|y1|y2|d)$/.test(n)) v.up += w;
      else if (/^(r|transform|cx|cy)$/.test(n)) v.scatter += w;
      else if (/^(opacity|fill-opacity)$/.test(n)) v.scatter += 0.25 * w; } } // fades come with every kind of entry
  const best = (Object.keys(v) as (keyof typeof v)[]).sort((a, b) => v[b] - v[a])[0]; return v[best] ? best : null;
}
/** the chart families whose entry sound follows their motion so far (rolled out in batches, each one heard first) */
export const FOLLOW_FAMILIES = new Set<string>(["compare", "parts", "hierarchy", "flow", "time", "spread", "maps", "relationships", "scale", "text"]); // all, since 11 Dec (Neha: "go ahead")
export function entryMotion(root: Element): { at: number; ms: number; pos: (p: number) => number; starts: number[] } | null {
  const all = root.getElementsByTagName("*"), ts: Sched[] = [];
  for (let i = 0; i < all.length && ts.length < 4000; i++) { const tr = (all[i] as unknown as { __transition?: Record<string, Sched> }).__transition; if (!tr) continue;
    for (const k in tr) { const t = tr[k]; if (t && t.duration > 16 && t.state <= 1 && typeof t.ease === "function") ts.push(t); } }
  if (!ts.length) return null;
  const sample = ts.length > 600 ? ts.filter((_t, i) => i % Math.ceil(ts.length / 600) === 0) : ts;
  const t0 = Math.min(...sample.map((t) => t.delay)), t1 = Math.max(...sample.map((t) => t.delay + t.duration));
  const starts = [...new Set(ts.map((t) => Math.round(t.delay / 50) * 50))].sort((a, b) => a - b); // when marks begin to move, to 50 ms
  return { at: t0, ms: t1 - t0, starts, pos: (p) => { const t = t0 + p * (t1 - t0); let s = 0; for (const x of sample) s += x.ease(Math.max(0, Math.min(1, (t - x.delay) / x.duration))); return s / sample.length; } };
}

export function makeCtx(el: HTMLElement, controls: HTMLElement, meta: ChartMeta, data: unknown, hooks: FrameHooks): Ctx {
  const stopLines = watchLines(el); resetMarks(el); // strokes and small dots in var(--cN) draw in the deeper line shade (src/lib/lines.ts)
  const stopText = fitText(el); // on narrow screens SVG text never renders below 11 CSS px (src/lib/textfit.ts)
  const enter: (() => void)[] = []; let seen = false;
  // Sound in sync with the motion (Neha, 11 Dec), for every chart: while the entry runs, a plain appear (or whoosh) is held;
  // then the entry's own d3 transitions are read (each mark's delay, duration and ease) and one motionSound plays from the
  // first movement to the last, loudest where most marks move. A chart that calls motionSound itself keeps its own; a chart
  // with no d3 transitions (canvas, own loops) gets its held sounds back as they were.
  let hold: { calls: unknown[][]; own: boolean } | null = null, quietTill = 0; // plain appears during the followed motion are its own

  const held = (k: "appear" | "whoosh", a: unknown[]) => { if (hold && !a.length) { hold.calls.push(a); return; } if (!a.length && performance.now() < quietTill) return; if (hold && a.length) hold.own = true; (F.sound as any)[k](...a); };
  // which sound: the Studio's pick (data-motion-sound on the frame), else the chart's own (meta.motionDir, chosen per chart from
  // the sound table, 11 Dec), else a guess from how it moves. "none": the entry is silent.
  const follow = (h: { calls: unknown[][]; own: boolean } | null) => {
    const sp = (el.closest("[data-motion-sound]") as HTMLElement | null)?.dataset.motionSound, pick = sp && sp !== "auto" ? sp : meta.motionDir;
    if (!h || h.own) { h?.calls.forEach((a) => F.sound.appear(...(a as []))); return; }
    if (pick === "none") { quietTill = performance.now() + 4000; return; }
    if (!FOLLOW_FAMILIES.has(meta.family) && !pick) { h.calls.forEach((a) => F.sound.appear(...(a as []))); return; }
    const m = entryMotion(el);
    if (m && m.ms >= 250) {
      let kind: MotionKind = (pick as MotionKind) ?? motionKindOf(meta.motion) ?? motionKind(el) ?? motionKindOf(meta.motion, false) ?? "across", chord: "a" | "b" | "c" | undefined;
      if (kind === "across" && meta.family === "flow") kind = "roll"; // rolling: flows only
      if (kind.startsWith("chord-")) { chord = kind.slice(6) as "a" | "b" | "c"; kind = "chord"; } else if (kind === "across") { kind = "chord"; chord = "a"; } // left to right: Chord A
      el.dataset.crMotion = chord ? `chord-${chord}` : kind; motionSound(ctx, { ms: m.ms, at: m.at, pos: m.pos, kind, chord }); quietTill = performance.now() + m.at + m.ms + 150;
      // a rendered video: also a soft pop as each wave of marks appears (charts whose other sounds wait for a hover), pitched up in order
      if (recording()) { let lastAt = -1e9, n = 0; for (const at of m.starts) if (at - lastAt >= 300) { lastAt = at; const i = n++; window.setTimeout(() => F.sound.pop(i), at); } }
      return; }
    h.calls.forEach((a) => F.sound.appear(...(a as []))); };
  // feel (src/lib/feel.ts): springs, reactive marks, the finishing beat; Calm under reduced motion
  // this chart's sound (src/lib/soundgate.ts): quiet while it draws itself, in a step, or while dragged on a dense chart; its own mute
  const G = cardSound(sound, el, meta, RM.matches);
  const F = startFeel(el, { feel: hooks.feel, reduced: RM.matches, sound: G.sound, onSettled: G.settled, physical: !!meta.physics?.length, phys: resolvePhysics(hooks.physics, meta.physics, { restitution: 0.6, drag: 0.01 }) });
  // the drawing stays hidden (CSS: .cr-viz[data-cr-enter]) until it is in view, then fades in as its entry motion starts, so a
  // chart never paints its finished state and then jumps back to the start (a second render). Charts that arrive together
  // fade in one after another (ENTER_GAP apart), so a page fills in calmly.
  let gone = false, tm = 0;
  if (!RM.matches) el.dataset.crEnter = "wait";
  const fire = () => { if (gone || seen) return; seen = true; io.disconnect(); removeEventListener("scroll", check);
    if (RM.matches) { delete el.dataset.crEnter; return; }
    const now = performance.now(), at = Math.max(now, nextEnter); nextEnter = at + ENTER_GAP;
    const go = () => { if (gone) return; el.dataset.crEnter = "in"; G.entered(); hold = { calls: [], own: false }; enter.splice(0).forEach((f) => f()); const h = hold; hold = null; follow(h); F.entered(); };
    if (at - now < 4) go(); else tm = window.setTimeout(go, at - now); };
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) fire(); }), { threshold: 0.3 });
  // fallback for views that never deliver observer callbacks: check the position after drawing and on scroll
  const check = () => { const r = el.getBoundingClientRect(); if (r.top < innerHeight * 0.85 && r.bottom > innerHeight * 0.15) fire(); };
  io.observe(el); addEventListener("scroll", check, { passive: true }); const fallback = window.setTimeout(check, 60);
  // ink6/line6: the seventh ink where the theme has one, else c1 (as series 7 has always been)
  const tokens = () => Object.fromEntries([0, 1, 2, 3, 4, 5].flatMap((i) => [[`ink${i}`, css(`--c${i + 1}`)], [`line${i}`, css(`--c${i + 1}-line`) || css(`--c${i + 1}`)]])
    .concat([["ink6", css("--c7") || css("--c1")], ["line6", css("--c7-line") || css("--c7") || css("--c1-line") || css("--c1")]]).concat([["fg", css("--fg")], ["muted", css("--muted")], ["grid", css("--grid")], ["rest", css("--rest")], ["surface", css("--surface")], ["paper", css("--paper")], ["fail", css("--fail")]]));
  const ctx: Ctx = {
    el, data, meta, width: el.clientWidth || 600, height: hooks.height, reduced: RM.matches,
    ink: (i: number) => inkCss(inkSlot(i)), line: (i: number) => lineCss(inkSlot(i)), rest: "var(--rest)", // series 7 is c7 (c1 without one)
    get tokens() { return tokens(); },
    fmt,
    svg: (w, h) => d3.select(el).append("svg").attr("viewBox", `0 0 ${w} ${h}`).attr("width", "100%").attr("role", "img").attr("aria-label", meta.title).style("overflow", "visible") as any,
    canvas: (w, h) => { const cv = document.createElement("canvas"), dpr = Math.min(2, devicePixelRatio || 1); cv.width = w * dpr; cv.height = h * dpr; cv.style.width = "100%"; cv.style.aspectRatio = `${w}/${h}`;
      cv.setAttribute("role", "img"); cv.setAttribute("aria-label", meta.title); el.appendChild(cv); const g = cv.getContext("2d")!; g.scale(dpr, dpr); return { cv, g }; },
    tip, detail: hooks.setDetail, feel: F.values,
    sound: Object.create(F.sound, { appear: { value: (...a: unknown[]) => held("appear", a) }, whoosh: { value: (...a: unknown[]) => held("whoosh", a) } }) as Sound,
    play: (steps, onStep, labels) => hooks.setPlay({ steps, onStep: G.step(steps, onStep), labels }),
    controls,
    button: (label, onClick, pressed) => { const b = document.createElement("button"); b.type = "button"; b.className = "cr-chip"; b.textContent = label;
      if (pressed != null) b.setAttribute("aria-pressed", String(pressed)); b.addEventListener("click", () => { F.button(); onClick(b); }); controls.appendChild(b); return b; },
    onEnter: (fn) => { if (!seen) enter.push(fn); else if (!RM.matches) fn(); }, // late callers (add-ons) still get their entry
    anchor: (fn) => setAnchor(el, fn),
    note: null as unknown as Ctx["note"],
    physics: (d = {}) => { hooks.onPhysics?.(resolvePhysics(undefined, meta.physics, d)); return resolvePhysics(hooks.physics, meta.physics, d); },
  };
  ctx.note = makeNote(ctx); if (meta.eyebrow) ctx.note.eyebrow(meta.eyebrow);
  // add-ons (callout, title underline) draw right after the chart's render, which runs straight after makeCtx
  let stopAddons = () => {}; const list = hooks.addons ?? addonsOf(meta.annotations);
  if (list.length) queueMicrotask(() => { if (!gone && el.isConnected) try { stopAddons = drawAddons(ctx, list); } catch (e) { console.warn("add-ons:", e); } });
  (ctx as unknown as { _stop: () => void })._stop = () => {
    if (gone) return;
    gone = true;
    enter.length = 0;
    clearTimeout(tm);
    clearTimeout(fallback);
    io.disconnect();
    removeEventListener("scroll", check);
    stopLines?.();
    stopText?.();
    stopAddons();
    F.stop();
    G.stop();
    d3.select(el).interrupt().selectAll("*").interrupt();
    resetMarks(el);
  };
  return ctx;
}
