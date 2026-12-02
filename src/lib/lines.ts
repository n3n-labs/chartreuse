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
const INK = /^var\(--c([1-6])\)$/, LINE = /^var\(--c([1-6])-line, var\(--c\1\)\)$/, PAT = /^var\(--c([1-6])-pattern, var\(--c\1\)\)$/;
const line = (n: string) => `var(--c${n}-line, var(--c${n}))`, ink = (n: string) => `var(--c${n})`, pat = (n: string) => `var(--c${n}-pattern, var(--c${n}))`;
const SMALL = 3;
export const PATTERN_KINDS = ["hatch", "dots", "cross"] as const;

/** Which inks (1-6) the theme gives a pattern fill or a dash. */
export type Encoding = { pattern: Set<string>; dash: Set<string> };
const NONE: Encoding = { pattern: new Set(), dash: new Set() };
let enc: Encoding | null = null;
const roots = new Set<Element>();
function readEncoding(): Encoding {
  if (typeof getComputedStyle === "undefined" || typeof document === "undefined") return NONE;
  const cs = getComputedStyle(document.documentElement), o: Encoding = { pattern: new Set(), dash: new Set() };
  for (let n = 1; n <= 6; n++) {
    const p = cs.getPropertyValue(`--c${n}-pattern`).trim(), d = cs.getPropertyValue(`--c${n}-dash`).trim();
    if (p && p !== "none") o.pattern.add(String(n));
    if (d && d !== "none") o.dash.add(String(n));
  }
  if (o.pattern.size) ensureDefs();
  return o;
}
const encoding = () => (enc ??= readEncoding());

/** The paint servers: for every ink N, cr-hatch-N, cr-dots-N and cr-cross-N (6 px tiles in user space). */
export function patternDefs(): string {
  const out: string[] = [];
  for (let n = 1; n <= 6; n++) {
    const bg = `<rect width="6" height="6" fill="var(--c${n})"/>`, mk = `stroke="var(--surface)" stroke-width="1.6"`;
    out.push(`<pattern id="cr-hatch-${n}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">${bg}<line x1="3" y1="0" x2="3" y2="6" ${mk}/></pattern>`,
      `<pattern id="cr-dots-${n}" width="6" height="6" patternUnits="userSpaceOnUse">${bg}<circle cx="3" cy="3" r="1.35" fill="var(--surface)"/></pattern>`,
      `<pattern id="cr-cross-${n}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">${bg}<line x1="3" y1="0" x2="3" y2="6" ${mk}/><line x1="0" y1="3" x2="6" y2="3" ${mk}/></pattern>`);
  }
  return out.join("");
}
function ensureDefs() {
  if (document.getElementById("cr-patterns")) return;
  const host = document.createElement("div");
  // not display:none: paint servers inside a display:none svg don't render
  host.innerHTML = `<svg id="cr-patterns" aria-hidden="true" width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden"><defs>${patternDefs()}</defs></svg>`;
  document.body.appendChild(host.firstElementChild!);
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
  return e.pattern.has(n) ? pat(n) : ink(n);
}
/** Is this a line-like mark (for dashes): line or polyline, or any shape whose fill is none? */
export function lineLike(tag: string, fill: string | null | undefined): boolean {
  return tag === "line" || tag === "polyline" || (fill || "").trim() === "none";
}
function fix(el: Element) {
  const st = (el as SVGElement).style, e = encoding();
  let strokeInk = "";
  for (const prop of ["stroke", "fill"] as const) {
    for (const where of ["attr", "style"] as const) {
      const v = (where === "attr" ? el.getAttribute(prop) : st?.getPropertyValue(prop))?.trim();
      if (!v) continue;
      const m = v.match(INK) || v.match(LINE) || v.match(PAT); if (!m) continue;
      if (prop === "stroke") strokeInk = m[1];
      const w = want(prop, small(el), m[1], e);
      if (w === v) continue;
      if (where === "attr") el.setAttribute(prop, w); else st.setProperty(prop, w);
    }
  }
  if (!st) return;
  // dashes: only ours (data-cr-dash), never over a dash the chart set (draw-on animations set and clear their own)
  const ours = el.getAttribute("data-cr-dash"), dashN = strokeInk && e.dash.has(strokeInk) && lineLike(el.tagName.toLowerCase(), st.getPropertyValue("fill") || el.getAttribute("fill")) ? strokeInk : "";
  if (dashN && !el.hasAttribute("stroke-dasharray") && (!st.getPropertyValue("stroke-dasharray") || ours)) {
    if (ours !== dashN) { st.setProperty("stroke-dasharray", `var(--c${dashN}-dash)`); el.setAttribute("data-cr-dash", dashN); }
  } else if (ours && (!dashN || el.hasAttribute("stroke-dasharray"))) { st.removeProperty("stroke-dasharray"); el.removeAttribute("data-cr-dash"); }
}
const all = (root: Element) => { fix(root); root.querySelectorAll("*").forEach(fix); };

/** Re-read the theme's patterns and dashes and re-apply them to every watched chart (after a theme change). */
export function refreshPatterns() {
  enc = null;
  for (const r of roots) { if (!r.isConnected) { roots.delete(r); continue; } r.querySelectorAll("svg").forEach(all); }
}

/** Start watching a chart's element (once per element); returns nothing, the watcher lives as long as the element. */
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
  mo.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ["stroke", "fill", "style", "r", "rx", "ry", "width", "height", "stroke-dasharray"] });
  host.__crLines = mo;
}
