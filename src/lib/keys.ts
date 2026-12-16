// Keyboard reading for every chart (14 Dec). Each mark a chart passes to bind() (src/lib/kit.ts) can be reached from the
// keyboard: Tab lands on one mark per chart, the arrow keys move between marks, Home and End jump to the first and last,
// Enter or Space shows the mark again, and Escape hides the tooltip. A focused mark shows the same tooltip and detail strip
// as hovering it, and a screen reader hears "label, value, note".
//
// It changes nothing for a mouse or touch reader: no mark is restyled and nothing is added inside the drawing (so data joins,
// exports and videos are untouched). There is no focus ring (Neha, 15 Dec): when the browser says focus came from the
// keyboard (:focus-visible), the focused mark grows slightly and shows its tooltip; it settles back when focus leaves. Roving tabindex: at any moment one mark per chart carries
// tabindex="0" and the others carry none, so a click elsewhere on the drawing doesn't move focus.
//
// Marks are enumerated from the current drawing (the [data-cr-key] marks inside the chart's element, ordered by where they sit),
// never kept in a list, so a redraw or a bar race that replaces marks can't leave stale ones behind. Per-mark state lives in
// a WeakMap; one set of listeners serves the whole page.

const ATTR = "data-cr-key";
type Entry = { root: Element; show: (e: Event) => void; hide: () => void; say: () => string };
const MARKS = new WeakMap<Element, Entry>(), STOP = new WeakMap<Element, Element>(), dirty = new Set<Element>();
let ownFocus = false;

const can = (n: unknown): n is Element => typeof Element !== "undefined" && n instanceof Element;
const live = (root: Element, n: Element) => n.isConnected && root.contains(n);
const sized = (n: Element) => { const r = n.getBoundingClientRect(); return r.width > 0 || r.height > 0; };
const keyed = (n: Element) => n.hasAttribute(ATTR) && MARKS.has(n);

/** The marks a reader can step through now, in document order: visible, and one per label (a bar and its own label bound
 *  separately, or a mark drawn twice, are read once). */
export function marksOf(root: Element): Element[] {
  const out: Element[] = [], seen = new Set<string>();
  for (const n of Array.from(root.querySelectorAll(`[${ATTR}]`))) {
    const m = MARKS.get(n); if (!m || m.root !== root || !sized(n)) continue;
    const s = m.say(); if (s && seen.has(s)) continue; seen.add(s); out.push(n);
  }
  return out;
}

/** Register marks bound by bind(): `show(e)` does what a hover does, `say()` is the text a screen reader hears. */
export function keyMarks(root: Element, nodes: Element[], show: (n: Element, e: Event) => void, hide: () => void, say: (n: Element) => string) {
  if (!can(root)) return; // a test double or a server render: no DOM to key
  for (const n of nodes) {
    if (!can(n)) continue;
    if (n.hasAttribute("tabindex") && !n.hasAttribute(ATTR)) continue; // the chart's own control (a button, a scroll box): leave it
    if (!n.hasAttribute(ATTR)) { n.setAttribute(ATTR, ""); if (n.hasAttribute("aria-label")) n.setAttribute("data-cr-own-label", ""); } // a label the chart wrote stays
    MARKS.set(n, { root, show: (e) => show(n, e), hide, say: () => { try { return say(n); } catch { return ""; } } });
  }
  if (!dirty.size) queueMicrotask(flush); dirty.add(root);
}

function flush() { const all = [...dirty]; dirty.clear(); all.forEach(refresh); }

/** Make sure the chart has exactly one tab stop: the mark last focused while it is still drawn, else the first mark. */
function refresh(root: Element) {
  if (!root.isConnected) return;
  const cur = STOP.get(root), list = marksOf(root);
  const stop = cur && live(root, cur) && keyed(cur) ? cur : order(list, false)[0];
  root.querySelectorAll(`[${ATTR}][tabindex]`).forEach((n) => { if (n !== stop && n !== document.activeElement) n.removeAttribute("tabindex"); });
  if (stop) setStop(root, stop);
  else if (root.querySelector(`[${ATTR}]`)) retry(root); // marks bound before they have a size (they grow in later): look again
}
const tries = new WeakMap<Element, number>();
function retry(root: Element) { const n = tries.get(root) ?? 0; if (n >= 5) return; tries.set(root, n + 1); window.setTimeout(() => { if (root.isConnected && !STOP.get(root)) refresh(root); }, 400 * (n + 1)); }

function setStop(root: Element, n: Element) {
  const old = STOP.get(root); if (old && old !== n && old !== document.activeElement) old.removeAttribute("tabindex");
  STOP.set(root, n); n.setAttribute("tabindex", "0"); label(n);
  (n as HTMLElement).style?.setProperty("outline", "none"); // no focus ring (Neha, 15 Dec: "not needed"): keyboard focus grows the mark instead (grow below)
  // the drawing holds marks a reader can reach, so it is a group of marks now, not one picture (role="img" hides its children)
  const svg = n.closest("svg[role='img']"); if (svg && root.contains(svg)) { svg.setAttribute("role", "group"); svg.setAttribute("aria-roledescription", "chart"); }
}

function label(n: Element) {
  const m = MARKS.get(n); if (!m) return; const s = m.say();
  if (!n.hasAttribute("role")) n.setAttribute("role", "img");
  if (s && !n.hasAttribute("data-cr-own-label")) n.setAttribute("aria-label", s);
}

/** Where a keyboard "pointer" sits on a mark: the middle of its top edge, so the tooltip lands just above it. */
function at(n: Element): Event {
  const r = n.getBoundingClientRect(); // just right of the mark, so the tooltip never covers the mark it reads
  return { type: "focus", clientX: r.right + 2, clientY: r.top + 30, currentTarget: n, target: n, pointerType: "keyboard" } as unknown as Event;
}

function focus(n: Element) {
  const m = MARKS.get(n); if (!m) return;
  setStop(m.root, n);
  ownFocus = true; try { (n as HTMLElement).focus({ preventScroll: false }); } finally { ownFocus = false; }
  onFocus(n, true);
}

function onFocus(n: Element, keyboard: boolean) {
  const m = MARKS.get(n); if (!m) return;
  STOP.set(m.root, n); label(n);
  let visible = keyboard; try { visible = visible || n.matches(":focus-visible"); } catch { /* old browser */ }
  if (!visible) return; // a click put focus here: the hover already showed the tooltip
  grow(n);
  // focus may have scrolled the mark into view, and a scroll pauses the tooltip (src/lib/ctx.ts): show it once the page is still
  requestAnimationFrame(() => requestAnimationFrame(() => { if (document.activeElement === n) m.show(at(n)); }));
}

/** The focused mark grows slightly (Neha, 15 Dec: "make it grow slightly", after a ring and a glow were turned down): 8% about
 *  its own centre, with a quick springy ease; at once under reduced motion; plus a thin border (white-ish on dark pages, a darker shade on light ones). Its earlier
 *  values come back on blur. Nothing else changes.
 *  Light pages (Neha, 15 Dec: "make it look like it is raised up") get a darker same-hue edge and a small same-hue shadow. */
// The shape that grows and gets the border: the mark itself, or the first shape inside a mark that is a group (a bar race row is
// a <g> with a translate, a bar and its labels: the bar grows, the labels stay, and the group's own transform is never touched).
const GROWN = new WeakMap<Element, { el: Element; was: string[] }>();
const RM = typeof matchMedia !== "undefined" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
const PROPS = ["scale", "transform-box", "transform-origin", "transition", "stroke", "stroke-width", "vector-effect", "stroke-opacity", "filter"];
const SHAPE = /^(rect|circle|ellipse|path|polygon)$/i;
function grow(n: Element) {
  if (GROWN.has(n)) return;
  const el = SHAPE.test(n.tagName) ? n : n.querySelector("rect, circle, ellipse, path, polygon") ?? (n.tagName.toLowerCase() === "g" ? null : n);
  const st = (el as HTMLElement | null)?.style; if (!el || !st) return;
  GROWN.set(n, { el, was: PROPS.map((k) => st.getPropertyValue(k)) });
  st.setProperty("transform-box", "fill-box"); st.setProperty("transform-origin", "center");
  st.setProperty("transition", RM?.matches ? "none" : "scale 180ms cubic-bezier(.34, 1.56, .64, 1)"); // a small overshoot: a spring
  st.setProperty("scale", "1.08");
  // and a thin border on its edge (Neha, 15 Dec): on a dark page a white-ish one (its own ink mixed far toward white); on a light
  // page a 1px darker shade of its own ink and a faint tight shadow, so the mark looks slightly raised. Never black.
  if (SHAPE.test(el.tagName)) {
    const f = getComputedStyle(el).fill, ink = f && f !== "none" && !f.startsWith("url") ? f : "";
    const light = lightPage(el);
    st.setProperty("stroke", light ? `color-mix(in oklab, ${ink || "gray"} 82%, black)` : `color-mix(in oklab, ${ink || "white"} 20%, white)`);
    st.setProperty("stroke-width", light ? "1px" : "2px"); st.setProperty("vector-effect", "non-scaling-stroke"); st.setProperty("stroke-opacity", "1");
    // light: a clean, barely-there lift like iOS (Neha: "no crazy border shadows"): 1px edge, a tight soft shadow just below
    if (light) st.setProperty("filter", `drop-shadow(0 1px 1.5px color-mix(in oklab, color-mix(in oklab, ${ink || "gray"} 50%, black) 22%, transparent))`);
  }
}
/** Is the page behind this mark light? From the theme's paper colour (its luminance), so it follows every theme and the Studio's. */
function lightPage(el: Element): boolean {
  const cs = getComputedStyle(el), v = (cs.getPropertyValue("--paper") || cs.getPropertyValue("--surface")).trim() || getComputedStyle(document.body).backgroundColor;
  const m = /^#([0-9a-f]{6})$/i.exec(v); let rgb: number[] | null = m ? [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)) : null;
  if (!rgb) { const k = /rgba?\(([^)]+)\)/.exec(v); if (k) rgb = k[1].split(/[ ,/]+/).slice(0, 3).map(Number); }
  if (!rgb) return document.documentElement.dataset.theme === "light";
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2] > 140;
}
function ungrow(n: Element) {
  const g = GROWN.get(n); if (!g) return; GROWN.delete(n);
  const st = (g.el as HTMLElement).style, put = (k: string) => { const v = g.was[PROPS.indexOf(k)]; if (v) st.setProperty(k, v); else st.removeProperty(k); };
  PROPS.forEach((k) => { if (k !== "transition") put(k); });
  if (RM?.matches) put("transition"); else window.setTimeout(() => { if (!GROWN.has(n)) put("transition"); }, 200); // shrink back with the same ease
}

/** Marks in the order they sit on screen: left to right (then top to bottom), by centre, for Left/Right, Home and End; top to bottom
 *  (then left to right) for Up/Down. A bar list reads down its rows, a scatter across its x axis, columns across. */
function order(list: Element[], vertical: boolean) {
  // by centre: the focused mark grows about its centre, so its centre (unlike its edges) doesn't move
  const at = new Map(list.map((n) => { const r = n.getBoundingClientRect(); return [n, [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)]] as const; }));
  const [a, b] = vertical ? [1, 0] : [0, 1];
  return list.slice().sort((p, q) => { const P = at.get(p)!, Q = at.get(q)!; return P[a] - Q[a] || P[b] - Q[b]; });
}

const NEXT: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

if (typeof document !== "undefined" && typeof addEventListener === "function") {
  document.addEventListener("keydown", (e) => {
    const n = e.target; if (!can(n) || !keyed(n) || e.altKey || e.ctrlKey || e.metaKey) return;
    const m = MARKS.get(n)!;
    if (e.key === "Escape") { m.hide(); return; } // the tooltip goes; focus stays on the mark
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); m.show(at(n)); return; }
    let to: Element | undefined;
    if (e.key in NEXT || e.key === "Home" || e.key === "End") {
      const list = order(marksOf(m.root), e.key === "ArrowUp" || e.key === "ArrowDown"); if (!list.length) return;
      const i = list.indexOf(n);
      to = e.key === "Home" ? list[0] : e.key === "End" ? list[list.length - 1] : list[Math.max(0, Math.min(list.length - 1, (i < 0 ? 0 : i + NEXT[e.key])))];
    }
    if (!to) return;
    e.preventDefault(); // the page doesn't scroll while a reader steps through marks
    if (to !== n) focus(to); else m.show(at(n));
  });
  document.addEventListener("focusin", (e) => { const n = e.target; if (!ownFocus && can(n) && keyed(n)) onFocus(n, false); });
  document.addEventListener("focusout", (e) => {
    const n = e.target; if (!can(n) || !keyed(n)) return;
    ungrow(n);
    const m = MARKS.get(n); if (m && STOP.get(m.root) !== n) n.removeAttribute("tabindex"); // one tab stop per chart
    const next = (e as FocusEvent).relatedTarget; if (!(can(next) && keyed(next))) MARKS.get(n)?.hide();
  });
}
