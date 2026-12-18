// Annotations: the marker underline, the highlighter, the stat badge, a hand-drawn arrow, a hand-written note and an eyebrow.
// On every chart as `ctx.note`. Each draws its final state at once (the resting chart is complete), then, when the chart comes
// into view, animates once (draws left to right, sweeps, pops) after `delay` ms. Reduced motion gets the final state only.
// Tone-aware with one API: Soft (the default) draws wobbly marker strokes and writes notes in var(--f-hand); Bold draws
// straight, crisp strokes and writes notes in the body font. Both versions are drawn and CSS shows the one for the current
// tone, so switching tone needs no redraw. Everything is drawn in code: no images, no model-made text.
//   ctx.note.underline(textEl, { word: "warmest", ink: 1 })    one per chart
//   ctx.note.highlight(textEl, { word: "+26.6" })               behind words or a region, at most one phrase per chart
//   ctx.note.badge("6.0 billion", "people online", { arrow: "up", x, y })   the single key number
//   ctx.note.arrow([x1, y1], [x2, y2], { curve: 0.3 })          points at a mark
//   ctx.note.callout("the record", [x, y], { to: [mx, my] })     a short note near a mark, with an optional arrow
//   ctx.note.eyebrow("The world online")                         small tracked caps above the title (or meta.eyebrow)
import * as d3 from "d3";
import type { Ctx } from "./types";

type G = d3.Selection<SVGGElement, unknown, null, undefined>;
export type Pt = [number, number];
/** An SVG element (text, rect, group…), a d3 selection of one, or a box in the chart's own units. */
export type NoteTarget = Element | { node(): Element | null } | { x: number; y: number; w: number; h?: number };
/** `ink`: 0–5 for an ink's line shade, or "fg" for the text colour. `in`: the svg or group to draw into (default: the
 *  target's parent, else the chart's first svg). `delay`: ms after the chart comes into view. */
export type NoteOpts = { ink?: number | "fg"; in?: Element | { node(): Element | null }; delay?: number };
export type Drawn = { g: G; remove: () => void };
export type Badge = Drawn & { set: (value: string, label?: string, arrow?: "up" | "down" | null) => void; width: () => number };
export type Annotate = {
  underline: (target: NoteTarget, o?: NoteOpts & { word?: string; offset?: number }) => Drawn;
  highlight: (target: NoteTarget, o?: NoteOpts & { word?: string; pad?: number }) => Drawn;
  badge: (value: string, label: string, o?: NoteOpts & { arrow?: "up" | "down" | null; x?: number; y?: number; anchor?: "start" | "middle" | "end";
    layout?: "stack" | "row"; size?: number; sound?: boolean }) => Badge;
  arrow: (from: Pt, to: Pt, o?: NoteOpts & { curve?: number; head?: boolean }) => Drawn;
  callout: (text: string | string[], at: Pt, o?: NoteOpts & { to?: Pt; anchor?: "start" | "middle" | "end"; size?: number }) => Drawn & { arrow?: Drawn };
  eyebrow: (text: string, o?: { in?: Element | { node(): Element | null }; x?: number; y?: number; anchor?: "start" | "middle" | "end" }) => Element;
};

const SVGNS = "http://www.w3.org/2000/svg";
const node = (t: any): Element | null => (t && typeof t.node === "function" ? t.node() : t instanceof Element ? t : null);
const colour = (ink: number | "fg" | undefined, dflt: number | "fg" = 0) => { const i = ink ?? dflt; if (i === "fg") return "var(--fg)"; const n = ((((i | 0) % 6) + 6) % 6) + 1; return `var(--c${n}-line, var(--c${n}))`; };
const fill = (ink: number | "fg" | undefined) => { const i = ink === "fg" || ink == null ? 0 : ink; const n = ((((i | 0) % 6) + 6) % 6) + 1; return `var(--c${n}-highlight, color-mix(in oklab, var(--c${n}) 30%, transparent))`; };
let uid = 0;

// a small seeded random, so a chart's hand strokes look the same every time it draws (and in every video frame)
function rng(seed: number) { let s = (seed * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 10000) / 10000; }; }
const seedOf = (...n: number[]) => n.reduce((a, b) => (a * 31 + Math.round(b * 10)) | 0, 7);

// one stylesheet for every annotation: the tone switch, the hand font, the eyebrow
function styles() {
  if (typeof document === "undefined" || document.getElementById("cr-note-css")) return;
  const s = document.createElement("style"); s.id = "cr-note-css";
  s.textContent = `
:root { --cr-note-font: var(--f-hand, "Shantell Sans", "Comic Neue", "Segoe Print", cursive); }
:root[data-tone="bold"], .cr-n[data-cr-tone="bold"] { --cr-note-font: var(--f-body); }
:root[data-tone="bold"] .cr-n-s, :root:not([data-tone]) .cr-n[data-cr-tone="bold"] .cr-n-s { display: none; }
:root:not([data-tone="bold"]) .cr-n:not([data-cr-tone="bold"]) .cr-n-b, :root[data-tone="soft"] .cr-n .cr-n-b { display: none; }
svg text.cr-n-hand, .cr-viz svg text.cr-n-hand { font-family: var(--cr-note-font); fill: var(--fg); }
:root:not([data-tone="bold"]) .cr-n:not([data-cr-tone="bold"]) .cr-n-tilt { transform: rotate(-3deg); transform-box: fill-box; transform-origin: center; }
.cr-n-badge { filter: drop-shadow(0 4px 8px rgb(0 0 0 / .16)); }
svg text.cr-n-bv, .cr-viz svg text.cr-n-bv { font-family: var(--f-display); font-weight: 800; fill: var(--surface); letter-spacing: -.01em; }
svg text.cr-n-bl, .cr-viz svg text.cr-n-bl { font-family: var(--f-body); font-weight: 700; fill: var(--surface); letter-spacing: .16em; }
svg text.cr-n-eye, .cr-viz svg text.cr-n-eye { font-family: var(--f-body); font-weight: 700; fill: var(--muted); letter-spacing: .2em; font-size: 10.5px; }
.cr-n-eyebrow { font: 700 11px/1.2 var(--f-body); letter-spacing: .18em; text-transform: uppercase; color: var(--muted); margin: 0; }
@media (prefers-reduced-motion: reduce) { .cr-n * { transition: none !important; } }`;
  document.head.appendChild(s);
  // the hand font: load Shantell Sans once if the page hasn't (themes may name another in --f-hand); chartreuse.dev declares it
  // itself (index.html, style[data-cr-fonts]), so the site makes no Google Fonts request
  if (!document.querySelector('link[data-cr-hand], style[data-cr-fonts]')) {
    const l = document.createElement("link"); l.rel = "stylesheet"; l.dataset.crHand = "1";
    l.href = "https://fonts.googleapis.com/css2?family=Shantell+Sans:wght@400;500;600&display=swap"; document.head.appendChild(l);
  }
}

// the default tone comes from the theme file's --tone when <html> has no data-tone
function markTone(g: G) {
  const root = document.documentElement;
  if (!root.hasAttribute("data-tone") && getComputedStyle(root).getPropertyValue("--tone").trim() === "bold") g.attr("data-cr-tone", "bold");
}
export { styles as noteStyles, markTone, rng, seedOf };
const tone = (): "soft" | "bold" => { const r = document.documentElement, a = r.getAttribute("data-tone"); return a === "bold" || (!a && getComputedStyle(r).getPropertyValue("--tone").trim() === "bold") ? "bold" : "soft"; };

// re-measure once web fonts arrive (text widths change when Shantell Sans or the display font loads)
function afterFonts(el: Element, fn: () => void) {
  const f = (document as any).fonts; if (!f) return;
  f.ready?.then(() => el.isConnected && fn());
  const on = () => { if (!el.isConnected) f.removeEventListener?.("loadingdone", on); else fn(); };
  f.addEventListener?.("loadingdone", on);
}

/** The box of a target in its parent's units; with `word`, only that word of a text element. */
function boxOf(t: NoteTarget, word?: string): { x: number; y: number; w: number; h: number } {
  const el = node(t);
  if (!el) { const b = t as { x: number; y: number; w: number; h?: number }; return { x: b.x, y: b.y, w: b.w, h: b.h ?? 0 }; }
  const g = el as SVGGraphicsElement, bb = g.getBBox();
  if (word && "getExtentOfChar" in el) {
    const tc = el as SVGTextContentElement, s = (el.textContent || "").indexOf(word);
    if (s >= 0 && tc.getNumberOfChars() >= s + word.length) {
      try { const a = tc.getExtentOfChar(s), b = tc.getExtentOfChar(s + word.length - 1); return { x: a.x, y: Math.min(a.y, bb.y), w: b.x + b.width - a.x, h: Math.max(a.height, bb.height) }; } catch { /* not laid out */ }
    }
  }
  return { x: bb.x, y: bb.y, w: bb.width, h: bb.height };
}

export function makeNote(ctx: Ctx): Annotate {
  styles();
  const later: (() => void)[] = []; let entered = false;
  ctx.onEnter(() => { entered = true; later.splice(0).forEach((f) => f()); });
  const onEnter = (f: () => void) => { if (ctx.reduced) return; if (entered) f(); else later.push(f); };
  const ms = (n: number) => (ctx.reduced ? 0 : n);

  // where to draw: an explicit parent, the target's parent (inserted next to it), or the chart's first svg
  function host(o: NoteOpts, target?: Element | null, before = false): G {
    const parent = node(o.in) ?? target?.parentNode as Element | null ?? ctx.el.querySelector("svg");
    if (!parent) throw new Error("ctx.note: draw the chart's svg first");
    const g = document.createElementNS(SVGNS, "g"); g.setAttribute("class", "cr-n"); g.setAttribute("pointer-events", "none");
    if (target && target.parentNode === parent) parent.insertBefore(g, before ? target : target.nextSibling); else parent.appendChild(g);
    const sel = d3.select(g) as G; markTone(sel); return sel;
  }
  const drawOn = (p: d3.Selection<SVGPathElement, unknown, null, undefined>, delay: number, t: number) => onEnter(() => {
    const n = p.node()!, L = n.getTotalLength(); if (!L) return;
    // hidden until its own draw starts: at full offset a round line cap still paints a dot where the stroke begins
    p.style("opacity", 0).attr("stroke-dasharray", `${L} ${L}`).attr("stroke-dashoffset", L).transition().delay(delay).duration(t).ease(d3.easeCubicInOut)
      .on("start", () => p.style("opacity", null)).attr("stroke-dashoffset", 0).on("end", () => p.attr("stroke-dasharray", null));
  });

  // a hand stroke along y from x0 to x1: soft wobbles and lifts at the end; bold is straight
  function stroke(x0: number, x1: number, y: number, r: () => number) {
    const w = x1 - x0, n = Math.max(3, Math.round(w / 26)), pts: Pt[] = [];
    for (let i = 0; i <= n; i++) { const t = i / n; pts.push([x0 + t * w + (i && i < n ? (r() - 0.5) * 4 : 0), y + Math.sin(t * Math.PI) * 1.6 - t * t * 2.2 + (r() - 0.5) * 1.4]); }
    return d3.line().curve(d3.curveBasis)(pts)!;
  }

  function underline(target: NoteTarget, o: NoteOpts & { word?: string; offset?: number } = {}): Drawn {
    const el = node(target), g = host(o, el), c = colour(o.ink);
    const s = g.append("path").attr("class", "cr-n-s").style("fill", "none").style("stroke", c).attr("stroke-width", 3.2).attr("stroke-linecap", "round");
    const b = g.append("path").attr("class", "cr-n-b").style("fill", "none").style("stroke", c).attr("stroke-width", 2.6).attr("stroke-linecap", "butt");
    const place = () => { const k = boxOf(target, o.word), y = k.y + k.h + (o.offset ?? 0), r = rng(seedOf(k.x, k.y, k.w));
      s.attr("d", stroke(k.x - 3, k.x + k.w + 5, y, r)); b.attr("d", `M${k.x},${y} H${k.x + k.w}`); };
    place(); afterFonts(g.node()!, place);
    const d = o.delay ?? 0; drawOn(s, d, ms(520)); drawOn(b, d, ms(420));
    return { g, remove: () => g.remove() };
  }

  function highlight(target: NoteTarget, o: NoteOpts & { word?: string; pad?: number } = {}): Drawn {
    const el = node(target), g = host(o, el, true), f = fill(o.ink), id = `cr-n-clip-${++uid}`;
    const clip = g.append("clipPath").attr("id", id).append("rect");
    const s = g.append("path").attr("class", "cr-n-s").style("fill", f).attr("clip-path", `url(#${id})`);
    const b = g.append("rect").attr("class", "cr-n-b").attr("rx", 2).style("fill", f).attr("clip-path", `url(#${id})`);
    let box = { x: 0, y: 0, w: 0, h: 0 };
    const place = () => {
      const k = boxOf(target, o.word), p = o.pad ?? 3, x0 = k.x - p - 1, x1 = k.x + k.w + p + 1, y0 = k.y + k.h * 0.12, y1 = k.y + k.h * 0.98, r = rng(seedOf(k.x, k.y, k.w, 3));
      box = { x: x0 - 4, y: y0 - 4, w: x1 - x0 + 8, h: y1 - y0 + 8 };
      // a marker swipe: slanted ends, edges that wander a little, slightly fuller in the middle
      const n = Math.max(3, Math.round((x1 - x0) / 14)), top: Pt[] = [], bot: Pt[] = [];
      for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + t * (x1 - x0); top.push([x, y0 + (r() - 0.5) * 2.2 - Math.sin(t * Math.PI) * 0.8]); bot.push([x, y1 + (r() - 0.5) * 2.2 + Math.sin(t * Math.PI) * 0.6]); }
      top[0][0] += 3; bot[n][0] -= 3; // the nib's slant
      s.attr("d", `M${top.map((q) => q.join(",")).join("L")}L${bot.reverse().map((q) => q.join(",")).join("L")}Z`);
      b.attr("x", x0 + 1).attr("y", y0 + 1).attr("width", x1 - x0 - 2).attr("height", y1 - y0 - 2);
      clip.attr("x", box.x).attr("y", box.y).attr("height", box.h).attr("width", box.w);
    };
    place(); afterFonts(g.node()!, place);
    onEnter(() => clip.attr("width", 0).transition().delay(o.delay ?? 0).duration(ms(480)).ease(d3.easeCubicOut).attr("width", box.w));
    return { g, remove: () => g.remove() };
  }

  function badge(value: string, label: string, o: Parameters<Annotate["badge"]>[2] = {}): Badge {
    const g = host(o), x = o.x ?? 0, y = o.y ?? 0, anchor = o.anchor ?? "middle", stack = (o.layout ?? "stack") === "stack", size = o.size ?? (stack ? 30 : 15);
    const pop = g.append("g").attr("transform", `translate(${x},${y})`);
    const shift = pop.append("g"), card = shift.append("g").attr("class", "cr-n-tilt cr-n-badge"); // anchor shift (attr) and the Soft tilt (CSS) on separate groups
    const rect = card.append("rect").attr("rx", stack ? 12 : 999).style("fill", "var(--fg)");
    const icon = card.append("path").style("fill", "none").style("stroke", "var(--surface)").attr("stroke-width", stack ? 3 : 2.2).attr("stroke-linecap", "round").attr("stroke-linejoin", "round");
    const v = card.append("text").attr("class", "cr-n-bv").style("font-size", `${size}px`);
    const l = card.append("text").attr("class", "cr-n-bl").style("font-size", `${stack ? 10 : 10.5}px`);
    let dir: "up" | "down" | null = o.arrow ?? null, w = 0;
    const lay = () => {
      const vw = (v.node() as SVGTextElement).getComputedTextLength(), lw = (l.node() as SVGTextElement).getComputedTextLength(), ic = dir ? (stack ? 22 : 14) : 0;
      // the arrow is a drawn icon (a shaft and a chevron), never a typed glyph
      const arrowAt = (cx: number, cy: number, s: number) => dir === "up" ? `M${cx},${cy + s / 2} V${cy - s / 2} M${cx - s * 0.42},${cy - s * 0.08} L${cx},${cy - s / 2} L${cx + s * 0.42},${cy - s * 0.08}`
        : dir === "down" ? `M${cx},${cy - s / 2} V${cy + s / 2} M${cx - s * 0.42},${cy + s * 0.08} L${cx},${cy + s / 2} L${cx + s * 0.42},${cy + s * 0.08}` : "";
      let h: number;
      if (stack) { const pad = 22, top = 16, base = top + (dir ? ic + 8 : 0) + size * 0.78, lab = base + 19; w = Math.max(vw, lw) + pad * 2; h = lab + 15;
        icon.attr("d", arrowAt(0, top + ic / 2, ic));
        v.attr("text-anchor", "middle").attr("x", 0).attr("y", base);
        l.attr("text-anchor", "middle").attr("x", 0).attr("y", lab);
        rect.attr("x", -w / 2).attr("y", 0).attr("width", w).attr("height", h); }
      else { const pad = 13, gap = 7; h = Math.max(30, size + 14); w = pad + (ic ? ic + gap : 0) + vw + (lw ? gap + lw : 0) + pad;
        icon.attr("d", arrowAt(-w / 2 + pad + ic / 2, h / 2, ic));
        v.attr("text-anchor", "start").attr("x", -w / 2 + pad + (ic ? ic + gap : 0)).attr("y", h / 2 + size * 0.36);
        l.attr("text-anchor", "start").attr("x", -w / 2 + pad + (ic ? ic + gap : 0) + vw + gap).attr("y", h / 2 + 3.8);
        rect.attr("x", -w / 2).attr("y", 0).attr("width", w).attr("height", h); }
      shift.attr("transform", `translate(${anchor === "start" ? w / 2 : anchor === "end" ? -w / 2 : 0},0)`);
    };
    const set = (val: string, lab = label, a: "up" | "down" | null = dir) => { label = lab; dir = a; v.text(val); l.text(lab.toUpperCase()); lay(); };
    set(value, label, dir); afterFonts(g.node()!, lay);
    onEnter(() => {
      const t = `translate(${x},${y})`; pop.style("opacity", 0).attr("transform", `${t} scale(0.6)`)
        .transition().delay(o.delay ?? 0).duration(ms(520)).ease(d3.easeBackOut.overshoot(2.2)).style("opacity", 1).attr("transform", `${t} scale(1)`)
        .on("start", () => { if (o.sound !== false) ctx.sound.pop(6); });
    });
    return { g, remove: () => g.remove(), set, width: () => w };
  }

  // a curve from a to b, bowed sideways by `curve` (a share of the distance); soft adds a hand's wobble
  function arrowPath(a: Pt, b: Pt, curve: number, wobble: boolean, r: () => number) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, k = curve * L;
    const c1: Pt = [a[0] + dx * 0.3 + nx * k, a[1] + dy * 0.3 + ny * k], c2: Pt = [a[0] + dx * 0.75 + nx * k * 0.7, a[1] + dy * 0.75 + ny * k * 0.7];
    const j = (p: Pt): Pt => (wobble ? [p[0] + (r() - 0.5) * L * 0.06, p[1] + (r() - 0.5) * L * 0.06] : p);
    const s = wobble ? j(a) : a;
    return { d: `M${s[0]},${s[1]} C${j(c1).join(",")} ${j(c2).join(",")} ${b[0]},${b[1]}`, tangent: Math.atan2(b[1] - c2[1], b[0] - c2[0]) };
  }
  function arrow(from: Pt, to: Pt, o: NoteOpts & { curve?: number; head?: boolean } = {}): Drawn {
    const g = host(o), c = o.ink == null ? "var(--fg)" : colour(o.ink), curve = o.curve ?? 0.25, d = o.delay ?? 0;
    for (const [cls, wob, sw] of [["cr-n-s", true, 1.8], ["cr-n-b", false, 1.6]] as const) {
      const r = rng(seedOf(from[0], from[1], to[0], to[1])), p = arrowPath(from, to, curve, wob, r), a = p.tangent, hl = 9, sp = wob ? 0.5 + (r() - 0.5) * 0.12 : 0.45;
      const sub = g.append("g").attr("class", cls);
      const line = sub.append("path").attr("d", p.d).style("fill", "none").style("stroke", c).attr("stroke-width", sw).attr("stroke-linecap", "round");
      const head = sub.append("path").attr("d", o.head === false ? "" : `M${to[0] - hl * Math.cos(a - sp)},${to[1] - hl * Math.sin(a - sp)} L${to[0]},${to[1]} L${to[0] - hl * Math.cos(a + sp)},${to[1] - hl * Math.sin(a + sp)}`)
        .style("fill", "none").style("stroke", c).attr("stroke-width", sw).attr("stroke-linecap", "round").attr("stroke-linejoin", "round");
      drawOn(line, d, ms(620));
      onEnter(() => head.style("opacity", 0).transition().delay(d + ms(560)).duration(ms(140)).style("opacity", 1));
    }
    return { g, remove: () => g.remove() };
  }

  function callout(text: string | string[], at: Pt, o: NoteOpts & { to?: Pt; anchor?: "start" | "middle" | "end"; size?: number } = {}): Drawn & { arrow?: Drawn } {
    const g = host(o), lines = Array.isArray(text) ? text : [text], size = o.size ?? 15, anchor = o.anchor ?? "start";
    const t = g.append("text").attr("class", "cr-n-hand").attr("x", at[0]).attr("y", at[1]).attr("text-anchor", anchor).style("font-size", `${size}px`).style("font-weight", 500);
    if (o.ink != null && o.ink !== "fg") t.style("fill", colour(o.ink));
    lines.forEach((s, i) => t.append("tspan").attr("x", at[0]).attr("dy", i ? size * 1.2 : 0).text(s));
    let arr: Drawn | undefined;
    if (o.to) { // start the arrow at the edge of the note nearest the mark
      const bb = (t.node() as SVGTextElement).getBBox(), to = o.to, cx = Math.max(bb.x, Math.min(to[0], bb.x + bb.width)), cy = Math.max(bb.y, Math.min(to[1], bb.y + bb.height));
      const from: Pt = to[1] > bb.y + bb.height ? [cx, bb.y + bb.height + 6] : to[1] < bb.y ? [cx, bb.y - 6] : [to[0] > cx ? bb.x + bb.width + 6 : bb.x - 6, cy];
      arr = arrow(from, to, { in: g.node()!, ink: o.ink, delay: (o.delay ?? 0) + ms(250), curve: to[0] > from[0] === to[1] > from[1] ? -0.25 : 0.25 });
    }
    onEnter(() => t.style("opacity", 0).attr("transform", "translate(0,4)").transition().delay(o.delay ?? 0).duration(ms(450)).ease(d3.easeCubicOut).style("opacity", 1).attr("transform", "translate(0,0)"));
    return { g, arrow: arr, remove: () => g.remove() };
  }

  function eyebrow(text: string, o: { in?: Element | { node(): Element | null }; x?: number; y?: number; anchor?: "start" | "middle" | "end" } = {}): Element {
    const svgHost = node(o.in);
    if (svgHost) { // inside a drawing: an SVG line of tracked caps
      const t = d3.select(svgHost).append("text").attr("class", "cr-n-eye").attr("x", o.x ?? 0).attr("y", o.y ?? 0).attr("text-anchor", o.anchor ?? "start").text(text.toUpperCase());
      return t.node()!;
    }
    // frame-level: above the title in the chart's header (mount() and the site's frame), else at the top of the chart
    const frame = ctx.el.closest(".cr-frame, .cr-card"), head = frame?.querySelector(".cr-head");
    frame?.querySelectorAll(".cr-n-eyebrow").forEach((n) => n.remove());
    const p = document.createElement("p"); p.className = "cr-n-eyebrow"; p.textContent = text;
    const title = head?.querySelector(".cr-title");
    if (head && title) head.insertBefore(p, title); else if (head) head.prepend(p); else ctx.el.prepend(p);
    return p;
  }

  return { underline, highlight, badge, arrow, callout, eyebrow };
}
export { tone };
