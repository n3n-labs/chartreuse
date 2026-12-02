// Line shades, automatically. Soft themes have light pastel fills (--cN) that are too pale for thin strokes and small
// dots, so each ink has a deeper line shade (--cN-line, >= 3:1 on the surface). This watches a chart's drawing and, with
// no change to any chart: strokes in var(--cN) draw in var(--cN-line); small filled marks (circles r <= 3, rects or
// ellipses <= 3 wide or tall) fill with var(--cN-line); big fills keep the pastel. It re-checks when a mark grows or
// shrinks, so a dot that animates into a bar goes back to the fill. Themes without line shades fall back to --cN.
const INK = /^var\(--c([1-6])\)$/, LINE = /^var\(--c([1-6])-line, var\(--c\1\)\)$/;
const line = (n: string) => `var(--c${n}-line, var(--c${n}))`, ink = (n: string) => `var(--c${n})`;
const SMALL = 3;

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
function fix(el: Element) {
  const st = (el as SVGElement).style;
  for (const prop of ["stroke", "fill"] as const) {
    for (const where of ["attr", "style"] as const) {
      const v = (where === "attr" ? el.getAttribute(prop) : st?.getPropertyValue(prop))?.trim();
      if (!v) continue;
      const m = v.match(INK) || v.match(LINE); if (!m) continue;
      const want = prop === "stroke" || small(el) ? line(m[1]) : ink(m[1]);
      if (want === v) continue;
      if (where === "attr") el.setAttribute(prop, want); else st.setProperty(prop, want);
    }
  }
}
const all = (root: Element) => { fix(root); root.querySelectorAll("*").forEach(fix); };

/** Start watching a chart's element (once per element); returns nothing, the watcher lives as long as the element. */
export function watchLines(el: HTMLElement) {
  const host = el as HTMLElement & { __crLines?: MutationObserver };
  if (host.__crLines || typeof MutationObserver === "undefined") return;
  const mo = new MutationObserver((ms) => {
    for (const m of ms) {
      if (m.type === "attributes") { if (m.target instanceof Element && m.target.closest("svg")) fix(m.target); }
      else m.addedNodes.forEach((n) => { if (n instanceof Element && (n.closest("svg") || n.querySelector("svg"))) all(n); });
    }
  });
  mo.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ["stroke", "fill", "style", "r", "rx", "ry", "width", "height"] });
  host.__crLines = mo;
}
