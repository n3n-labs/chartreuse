// Line shades, automatically. Soft themes have light pastel fills (--cN) that are too pale for thin strokes and small
// dots, so each ink has a deeper line shade (--cN-line, >= 3:1 on the surface). This watches a chart's drawing and, with
// no change to any chart: strokes in var(--cN) draw in var(--cN-line); small filled marks (circles r <= 3, rects or
// ellipses <= 3 wide or tall) fill with var(--cN-line); big fills keep the pastel. It re-checks when a mark grows or
// shrinks, so a dot that animates into a bar goes back to the fill. Themes without line shades fall back to --cN.
//
// Secondary encoding, also automatic, only while the theme sets it (the ink preset does for c4-c6): a big fill of an ink
// whose theme sets --cN-pattern (url(#cr-hatch-N) | url(#cr-dots-N) | url(#cr-cross-N)) fills with that pattern, and a
// line (line, polyline, or a path or shape with no fill) in an ink whose theme sets --cN-dash gets that stroke-dasharray,
// unless the chart set its own dash. The patterns are SVG paint servers in one hidden <svg id="cr-patterns"> on the
// page: the ink with var(--surface) stripes, dots or crosses, so they follow the mode and paper. refreshPatterns() re-reads
// the theme (call it after swapping theme CSS; src/lib/themeswitch.ts does).
//
// Depth effects, also automatic and only while the theme sets them (docs/theme-format.md; the nebula preset does):
//   --fx-gradient "<top lift> <base depth> <highlight>": big fills of an ink fill with url(#cr-grad-N), a vertical gradient
//     from the ink (lighter top, the ink or a little deeper at the base); bars (big rects) also get a 1px top highlight;
//   --fx-shadow "<dy> <blur> <opacity>": a soft drop shadow under bars;
//   --fx-glow "<blur> <opacity>": a bloom on lines and small dots in an ink.
// Shadow, highlight and glow are SVG filters (one cr-lift and one cr-glow in the same hidden <svg>); gradients are cheap
// and always apply. Filters are skipped under prefers-reduced-motion and on any chart with more than FX_MAX marks, and
// never replace a filter the chart set itself. Canvas charts get none of it. Cards (--fx-panel) are src/theme.css's.
//
// The seventh ink (optional; Iroshizuku sets it): series 7 (ctx.ink(6)) is var(--c7, var(--c1)), so a six-ink theme, whose
// file unsets --c7, repeats c1 there exactly as before; past seven the six-ink cycle runs on unchanged (inkSlot).
/** The ink number ("1"-"7") for series i: 0-5 are c1-c6, 6 is c7, and from 7 on the six inks repeat as they always did. */
export const inkSlot = (i: number) => ((i | 0) === 6 ? "7" : String(((((i | 0) % 6) + 6) % 6) + 1));
/** CSS for ink n's fill, line shade and pattern; c7 falls back to c1 (and c1's line shade) where a theme has no c7. */
export const ink = (n: string) => (n === "7" ? "var(--c7, var(--c1))" : `var(--c${n})`);
export const line = (n: string) => (n === "7" ? "var(--c7-line, var(--c7, var(--c1-line, var(--c1))))" : `var(--c${n}-line, var(--c${n}))`);
const pat = (n: string) => `var(--c${n}-pattern, ${ink(n)})`;
const INKS = ["1", "2", "3", "4", "5", "6", "7"];
const norm = (v: string) => v.replace(/\s+/g, " ").replace(/\(\s/g, "(").replace(/\s\)/g, ")").replace(/\s*,\s*/g, ", ");
/** Every way a mark can name an ink (fill, line shade, pattern, gradient), to the ink's number. */
const FORMS = new Map<string, string>(INKS.flatMap((n) => [[ink(n), n], [line(n), n], [pat(n), n], [`url(#cr-grad-${n})`, n]]));
const SMALL = 3;
export const PATTERN_KINDS = ["hatch", "dots", "cross"] as const;

/** The theme's depth effects, parsed (null: not set). */
export type Fx = { glow: [number, number] | null; gradient: [number, number, number] | null; shadow: [number, number, number] | null };
export const FX_MAX = 400;
/** Read --fx-* values ("3 0.55" etc.); anything unparsable or "none" is off. */
export function parseFx(get: (k: string) => string): Fx {
  const nums = (k: string, n: number) => { const v = get(k).trim(); if (!v || v === "none") return null; const a = v.split(/[\s,]+/).map(Number); return a.length >= n && a.slice(0, n).every(Number.isFinite) ? a.slice(0, n) : null; };
  return { glow: nums("--fx-glow", 2) as Fx["glow"], gradient: nums("--fx-gradient", 3) as Fx["gradient"], shadow: nums("--fx-shadow", 3) as Fx["shadow"] };
}
/** Which inks (1-7) the theme gives a pattern fill or a dash, and its depth effects (optional). */
export type Encoding = { pattern: Set<string>; dash: Set<string>; fx?: Fx };
const NONE: Encoding = { pattern: new Set(), dash: new Set() };
let enc: Encoding | null = null;
const roots = new Set<Element>();
function readEncoding(): Encoding {
  if (typeof getComputedStyle === "undefined" || typeof document === "undefined") return NONE;
  const cs = getComputedStyle(document.documentElement), o: Encoding = { pattern: new Set(), dash: new Set(), fx: parseFx((k) => cs.getPropertyValue(k)) };
  for (let n = 1; n <= 7; n++) {
    const p = cs.getPropertyValue(`--c${n}-pattern`).trim(), d = cs.getPropertyValue(`--c${n}-dash`).trim();
    if (p && p !== "none") o.pattern.add(String(n));
    if (d && d !== "none") o.dash.add(String(n));
  }
  const f = o.fx!;
  if (!f.glow && !f.gradient && !f.shadow) o.fx = undefined;
  if (o.pattern.size || o.fx) ensureDefs(o.fx); else document.getElementById("cr-fx")?.replaceChildren();
  return o;
}
const encoding = () => (enc ??= readEncoding());

/** The paint servers: for every ink N, cr-hatch-N, cr-dots-N and cr-cross-N (6 px tiles in user space). */
export function patternDefs(): string {
  const out: string[] = [];
  for (let n = 1; n <= 7; n++) {
    const bg = `<rect width="6" height="6" fill="${ink(String(n))}"/>`, mk = `stroke="var(--surface)" stroke-width="1.6"`;
    out.push(`<pattern id="cr-hatch-${n}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">${bg}<line x1="3" y1="0" x2="3" y2="6" ${mk}/></pattern>`,
      `<pattern id="cr-dots-${n}" width="6" height="6" patternUnits="userSpaceOnUse">${bg}<circle cx="3" cy="3" r="1.35" fill="var(--surface)"/></pattern>`,
      `<pattern id="cr-cross-${n}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">${bg}<line x1="3" y1="0" x2="3" y2="6" ${mk}/><line x1="0" y1="3" x2="6" y2="3" ${mk}/></pattern>`);
  }
  return out.join("");
}
/** The depth paint servers and filters for these effects: cr-grad-N per ink, cr-lift (shadow + top highlight), cr-glow. */
export function fxDefs(fx: Fx | undefined): string {
  if (!fx) return "";
  const out: string[] = [];
  if (fx.gradient) {
    const [lift, depth] = fx.gradient, pc = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * 100);
    for (let n = 1; n <= 7; n++) { const c = ink(String(n)); out.push(`<linearGradient id="cr-grad-${n}" x1="0" y1="0" x2="0" y2="1">`
      + `<stop offset="0" style="stop-color:color-mix(in oklab, ${c} ${100 - pc(lift)}%, white)"/>`
      + `<stop offset="0.55" style="stop-color:${c}"/>`
      + `<stop offset="1" style="stop-color:color-mix(in oklab, ${c} ${100 - pc(depth)}%, black)"/></linearGradient>`); }
  }
  if (fx.gradient || fx.shadow) {
    const parts: string[] = [], merge: string[] = [];
    if (fx.shadow) { const [dy, blur, op] = fx.shadow; parts.push(`<feDropShadow in="SourceGraphic" dx="0" dy="${dy}" stdDeviation="${blur / 2}" flood-color="#000" flood-opacity="${op}" result="sh"/>`); merge.push("sh"); }
    else merge.push("SourceGraphic");
    if (fx.gradient && fx.gradient[2] > 0) { parts.push(`<feOffset in="SourceAlpha" dy="1" result="dn"/><feComposite in="SourceAlpha" in2="dn" operator="out" result="edge"/>`
      + `<feFlood flood-color="#fff" flood-opacity="${fx.gradient[2]}"/><feComposite in2="edge" operator="in" result="hi"/>`); merge.push("hi"); }
    out.push(`<filter id="cr-lift" x="-20%" y="-20%" width="140%" height="160%" color-interpolation-filters="sRGB">${parts.join("")}<feMerge>${merge.map((m) => `<feMergeNode in="${m}"/>`).join("")}</feMerge></filter>`);
  }
  if (fx.glow) { const [blur, op] = fx.glow;
    out.push(`<filter id="cr-glow" x="-50%" y="-50%" width="200%" height="200%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation="${blur}" result="b"/>`
      + `<feComponentTransfer in="b" result="g"><feFuncA type="linear" slope="${op}"/></feComponentTransfer><feMerge><feMergeNode in="g"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`); }
  return out.join("");
}
function ensureDefs(fx?: Fx) {
  let svg = document.getElementById("cr-patterns");
  if (!svg) {
    const host = document.createElement("div");
    // not display:none: paint servers inside a display:none svg don't render
    host.innerHTML = `<svg id="cr-patterns" aria-hidden="true" width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden"><defs>${patternDefs()}</defs><defs id="cr-fx"></defs></svg>`;
    svg = document.body.appendChild(host.firstElementChild!) as HTMLElement;
  }
  const d = svg.querySelector("#cr-fx"); if (d) d.innerHTML = fxDefs(fx); // rebuilt on every theme read
}

function small(el: Element): boolean {
  const n = (a: string) => parseFloat(el.getAttribute(a) || "NaN");
  switch (el.tagName.toLowerCase()) {
    case "circle": return n("r") <= SMALL;
    case "ellipse": return n("rx") <= SMALL || n("ry") <= SMALL;
    case "rect": return n("width") <= SMALL || n("height") <= SMALL;
    case "line": case "polyline": return true;
    default: return false;
  }
}
/** What a fill or stroke in an ink should become (pure: the tests use it). */
export function want(prop: "fill" | "stroke", isSmall: boolean, n: string, e: Encoding): string {
  if (prop === "stroke" || isSmall) return line(n);
  return e.pattern.has(n) ? pat(n) : e.fx?.gradient ? `url(#cr-grad-${n})` : ink(n);
}
/** Which filter a mark should get (pure): "lift" for bars (big rects in an ink) when the theme sets a shadow or gradient,
 *  "glow" for lines and small dots in an ink when it sets a glow, else "". Off when reduced or dense. */
export function fxFilter(tag: string, isSmall: boolean, fillInk: boolean, strokeInk: boolean, fx: Fx | undefined, reduced: boolean, dense: boolean): "" | "lift" | "glow" {
  if (!fx || reduced || dense) return "";
  if (tag === "rect" && fillInk && !isSmall && (fx.shadow || (fx.gradient && fx.gradient[2] > 0))) return "lift";
  if (fx.glow && ((fillInk && isSmall && tag !== "rect") || (strokeInk && tag !== "line"))) return "glow";
  return "";
}
const RM = typeof matchMedia !== "undefined" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
const counts = new WeakMap<Element, { n: number; t: number }>();
/** More than FX_MAX marks in this chart's svg? (cached for 150 ms: d3 joins add marks one by one) */
function dense(el: Element): boolean {
  const svg = el.closest("svg"); if (!svg) return false;
  const now = typeof performance !== "undefined" ? performance.now() : Date.now(), c = counts.get(svg);
  if (c && now - c.t < 150) return c.n > FX_MAX;
  const n = svg.querySelectorAll("rect,circle,ellipse,path,line,polyline,polygon").length;
  counts.set(svg, { n, t: now });
  if (n > FX_MAX) svg.querySelectorAll("[data-cr-fx]").forEach(unFx); // a chart that grew past the limit drops them all
  return n > FX_MAX;
}
function unFx(el: Element) { (el as SVGElement).style?.removeProperty("filter"); el.removeAttribute("data-cr-fx"); }
/** A glow on a mark with a zero-width or zero-height box would hide it (filter regions are relative to the box). */
function flat(el: Element): boolean {
  try { const b = (el as SVGGraphicsElement).getBBox(); return b.width < 1 || b.height < 1; } catch { return true; }
}
/** Is this a line-like mark (for dashes): line or polyline, or any shape whose fill is none? */
export function lineLike(tag: string, fill: string | null | undefined): boolean {
  return tag === "line" || tag === "polyline" || (fill || "").trim() === "none";
}
function fix(el: Element) {
  const st = (el as SVGElement).style, e = encoding();
  let strokeInk = "", fillInk = "";
  for (const prop of ["stroke", "fill"] as const) {
    for (const where of ["attr", "style"] as const) {
      const v = (where === "attr" ? el.getAttribute(prop) : st?.getPropertyValue(prop))?.trim().replace(/^url\("(#cr-grad-[1-7])"\)$/, "url($1)"); // the style API reads url(#x) back as url("#x")
      if (!v) continue;
      const n = FORMS.get(v) ?? FORMS.get(norm(v)); if (!n) continue;
      if (prop === "stroke") strokeInk = n; else fillInk = n;
      const w = want(prop, small(el), n, e);
      if (w === v) continue;
      if (where === "attr") el.setAttribute(prop, w); else st.setProperty(prop, w);
    }
  }
  if (!st) return;
  // depth filters: only ours (data-cr-fx), never over a filter the chart set
  const tag = el.tagName.toLowerCase(), isSmall = small(el);
  const want_ = fxFilter(tag, isSmall, !!fillInk, !!strokeInk, e.fx, !!RM?.matches, false);
  const ourFx = el.getAttribute("data-cr-fx");
  const free = ourFx || (!st.getPropertyValue("filter") && !el.hasAttribute("filter"));
  if (want_ && free && !dense(el) && (ourFx === want_ || want_ !== "glow" || !flat(el))) {
    if (ourFx !== want_) { st.setProperty("filter", `url(#cr-${want_})`); el.setAttribute("data-cr-fx", want_); }
  } else if (ourFx) unFx(el);
  // dashes: only ours (data-cr-dash), never over a dash the chart set (draw-on animations set and clear their own)
  const ours = el.getAttribute("data-cr-dash"), dashN = strokeInk && e.dash.has(strokeInk) && lineLike(el.tagName.toLowerCase(), st.getPropertyValue("fill") || el.getAttribute("fill")) ? strokeInk : "";
  if (dashN && !el.hasAttribute("stroke-dasharray") && (!st.getPropertyValue("stroke-dasharray") || ours)) {
    if (ours !== dashN) { st.setProperty("stroke-dasharray", `var(--c${dashN}-dash)`); el.setAttribute("data-cr-dash", dashN); }
  } else if (ours && (!dashN || el.hasAttribute("stroke-dasharray"))) { st.removeProperty("stroke-dasharray"); el.removeAttribute("data-cr-dash"); }
}
const all = (root: Element) => { fix(root); root.querySelectorAll("*").forEach(fix); };

/** Re-read the theme's patterns and dashes and re-apply them to every watched chart (after a theme change). */
export function refreshPatterns() {
  enc = null; encoding(); // rebuilds the fx defs for the new theme (or empties them)
  for (const r of roots) { if (!r.isConnected) { roots.delete(r); continue; } r.querySelectorAll("svg").forEach(all); }
}

/** Release the root on teardown, even when the reader never switches themes. */
export function watchLines(el: HTMLElement) {
  const host = el as HTMLElement & { __crLines?: MutationObserver };
  if (host.__crLines || typeof MutationObserver === "undefined") return;
  roots.add(el);
  const mo = new MutationObserver((ms) => {
    for (const m of ms) {
      if (m.type === "attributes") { if (m.target instanceof Element && m.target.closest("svg")) fix(m.target); }
      else m.addedNodes.forEach((n) => { if (n instanceof Element && (n.closest("svg") || n.querySelector("svg"))) all(n); });
    }
  });
  mo.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ["stroke", "fill", "style", "r", "rx", "ry", "width", "height", "stroke-dasharray", "filter"] });
  host.__crLines = mo;
  return () => {
    mo.disconnect();
    if (host.__crLines !== mo) return;
    delete host.__crLines;
    roots.delete(el);
  };
}
