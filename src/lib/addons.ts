// Add-ons: two reusable accessories any chart can carry, declared in data rather than drawn by the chart.
//   { "type": "callout", "at": "2024", "text": "the warmest year on record", "style": "label" }   a note tied to one data point, in one of
//     three styles: label (beside the mark: bars, lines, steps), arrow (a hand-drawn arrow from the note: a mark among others,
//     with room round it), ring (the mark ringed, the note in the quietest corner: dense grids); left out, chosen from the mark
//   { "type": "underline", "words": "warmest", "in": "title", "ink": 1 }       the title's key words in a theme ink (style "ink", the
//     default), or a hand-drawn underline under them (style "underline")
// They come from meta.annotations (each chart's defaults), a look's `addons` (the Studio, `render --look`), or
// `render --callout at=text --underline words`. A look's or a render's list replaces the chart's own (an empty list: none).
// `at` finds a point: a chart can say where its points are with ctx.anchor((at) => [x, y]) in its svg's units; otherwise the
// marks the chart passed to bind() are searched: a mark whose label is `at`, then a mark whose row has a value equal to `at`,
// then (a number) the mark for data row `at`. Text is the caller's: write it from the chart's title and data, never invent.
import * as d3 from "d3";
import type { Ctx } from "./types";
import { noteStyles, markTone, rng, seedOf, type Pt } from "./annotate";

export type { Addon, Callout, Underline } from "./look";
export { addonsOf, checkAddons } from "./look";
import type { Addon, Callout, Underline } from "./look";
export type AnchorFn = (at: string | number) => Pt | null | undefined;
const SVGNS = "http://www.w3.org/2000/svg";

// ---------- where marks are: bind() records them, ctx.anchor overrides ----------
type MarkInfo = (d: any) => { label: string; value: string; note?: string };
type Reg = { marks: WeakMap<Element, MarkInfo>; anchor?: AnchorFn };
const REG = new WeakMap<Element, Reg>();
const reg = (el: Element) => { let r = REG.get(el); if (!r) REG.set(el, (r = { marks: new WeakMap() })); return r; };
// The drawing owns the nodes. Keep only the latest formatter per mark, never a history of play steps.
export function recordMarks(el: Element, nodes: Element[], info: MarkInfo) {
  const { marks } = reg(el);
  for (const node of nodes) marks.set(node, info);
}
function* currentMarks(viz: Element, r: Reg) {
  for (const n of viz.querySelectorAll("*")) {
    const info = r.marks.get(n);
    if (info) yield { n, info };
  }
}
/** Called by ctx.anchor(). */
export function setAnchor(el: Element, fn: AnchorFn) { reg(el).anchor = fn; }
/** Forget a drawing's marks (a redraw into the same element). */
export function resetMarks(el: Element) { REG.delete(el); }

const norm = (s: unknown) => String(s).trim().toLowerCase();
const visible = (n: Element) => { try { const b = (n as SVGGraphicsElement).getBBox(); if (!(b.width > 0 || b.height > 0)) return false;
  const cv = (n as any).checkVisibility; return typeof cv === "function" ? cv.call(n, { opacityProperty: true, visibilityProperty: true }) : true; } catch { return false; } };
/** The mark for `at` in a drawing: [node, its label] or null. */
export function findMark(viz: Element, at: string | number, data?: unknown): { node: Element; label: string; value: string } | null {
  const r = REG.get(viz); if (!r) return null;
  const all = Array.from(currentMarks(viz, r));
  const read = (x: { n: Element; info: MarkInfo }) => { try { return x.info((x.n as any).__data__); } catch { return null; } };
  const key = norm(at);
  for (const x of all) { const i = read(x); if (i && norm(i.label) === key && visible(x.n)) return { node: x.n, label: i.label, value: i.value }; }
  for (const x of all) { const d = (x.n as any).__data__; if (d && typeof d === "object" && Object.values(d).some((v) => (typeof v === "string" || typeof v === "number") && norm(v) === key) && visible(x.n)) { const i = read(x); return { node: x.n, label: i?.label ?? String(at), value: i?.value ?? "" }; } }
  if (typeof at === "number" && Array.isArray(data)) { const row = data[at]; for (const x of all) if ((x.n as any).__data__ === row && visible(x.n)) { const i = read(x); return { node: x.n, label: i?.label ?? String(at), value: i?.value ?? "" }; } }
  return null;
}
// the number in a mark's value as its tooltip writes it ("1.4 billion", "+32.6%", "12k")
const MULT: Record<string, number> = { k: 1e3, thousand: 1e3, m: 1e6, million: 1e6, bn: 1e9, b: 1e9, billion: 1e9, t: 1e12, trillion: 1e12 };
const numOf = (v: string) => { const m = String(v).replace(/−/g, "-").replace(/,/g, "").match(/(-?\d+(?:\.\d+)?)\s*(k|thousand|m|million|bn|b|billion|t|trillion)?\b/i); return m ? +m[1] * (MULT[(m[2] || "").toLowerCase()] ?? 1) : NaN; };
/** The colour of the mark a chart's finding is about: the callout's mark (`at`), else the mark with the highest value; its
 * own fill (a line's stroke), or null when that is grey or none (the caller falls back to ink 0). */
export function markInk(viz: Element, at?: string | number, data?: unknown): string | null {
  const r = REG.get(viz); if (!r) return null;
  let node: Element | null = at != null ? findMark(viz, at, data)?.node ?? null : null;
  if (!node) { let best = -Infinity;
    for (const { n, info } of currentMarks(viz, r)) { if (!visible(n)) continue; let v = NaN; try { v = numOf(info((n as any).__data__).value); } catch { /* no value */ } if (v > best) { best = v; node = n; } } }
  if (!node) return null;
  const shapes = [node, ...node.querySelectorAll("rect, circle, ellipse, path, polygon, line")];
  for (const el of shapes) { if (el.closest(".cr-n")) continue; const cs = getComputedStyle(el);
    for (const c of [cs.fill, cs.stroke]) { if (!c || c === "none" || /^rgba\(.*,\s*0\)$/.test(c)) continue;
      const m = c.match(/\d+(\.\d+)?/g)?.map(Number); if (!m || m.length < 3) continue;
      const [R, G, B] = m, spread = Math.max(R, G, B) - Math.min(R, G, B); if (spread < 24) continue; // grey: the rest, the grid, text
      return c; } }
  return null;
}

/** How many distinct (non-grey) colours a drawing's marks use, up to 6. */
export function markInks(viz: Element): number {
  const r = REG.get(viz); if (!r) return 0; const seen = new Set<string>(); let n = 0;
  for (const { n: node } of currentMarks(viz, r)) { if (n++ > 300 || seen.size >= 6) return seen.size;
    for (const el of [node, ...node.querySelectorAll("rect, circle, ellipse, path, polygon, line")].slice(0, 4)) { if (el.closest(".cr-n")) continue; const cs = getComputedStyle(el);
      for (const c of [cs.fill, cs.stroke]) { const m = c?.match(/\d+(\.\d+)?/g)?.map(Number); if (!m || m.length < 3 || (m.length > 3 && m[3] === 0)) continue;
        if (Math.max(m[0], m[1], m[2]) - Math.min(m[0], m[1], m[2]) >= 24) seen.add(`${Math.round(m[0] / 12)},${Math.round(m[1] / 12)},${Math.round(m[2] / 12)}`); } } }
  return seen.size;
}

/** The mark under a page element (the Studio's "pick a point"): its label and value. */
export function markFor(viz: Element, target: Element): { at: string; label: string; value: string } | null {
  const r = REG.get(viz); if (!r) return null;
  if (!viz.contains(target)) return null;
  for (let n: Element | null = target; n && n !== viz; n = n.parentElement) {
    const info = r.marks.get(n);
    if (info) { try { const i = info((n as any).__data__); return { at: i.label, label: i.label, value: i.value }; } catch { return null; } }
  }
  return null;
}

/** Every mark's label and value in a drawing (the Studio's list of points; duplicates once), up to `max`. */
export function markLabels(viz: Element, max = 400): { label: string; value: string }[] {
  const r = REG.get(viz), seen = new Set<string>(), out: { label: string; value: string }[] = []; if (!r) return out;
  for (const { n, info } of currentMarks(viz, r)) { if (out.length >= max) return out; try { const i = info((n as any).__data__); if (i?.label && !seen.has(i.label)) { seen.add(i.label); out.push({ label: i.label, value: i.value }); } } catch { /* skip */ } }
  return out;
}

// where an arrow should land on a mark, in the units of the svg it sits in: a bound group points at its main shape (a row's
// bar, not its full-width band); a long horizontal shape at its end, anything else at its top centre
function pointOf(node: Element): { svg: SVGSVGElement; p: Pt; box?: Box; end?: boolean; shape?: SVGGraphicsElement } | null {
  const svg = (node as SVGElement).ownerSVGElement; if (!svg) return null;
  const vw = svg.viewBox.baseVal?.width || 600;
  let el = node as SVGGraphicsElement;
  const gw = el.tagName.toLowerCase() === "g" ? el.getBBox().width : 0;
  const lineEnd = (c: SVGGraphicsElement) => { // a stroked line: aim at its end, where a series ends and its label sits
    const tag = c.tagName.toLowerCase(), cs = getComputedStyle(c), unfilled = cs.fill === "none" || +cs.fillOpacity === 0;
    if (!(tag === "line" || (unfilled && (tag === "path" || tag === "polyline")))) return null;
    try { const L = (c as SVGGeometryElement).getTotalLength(); if (!(L > 0)) return null; const q = (c as SVGGeometryElement).getPointAtLength(L);
      const m = c.getScreenCTM(), s2 = svg.getScreenCTM(); if (!m || !s2) return null; const r = new DOMPoint(q.x, q.y).matrixTransform(m).matrixTransform(s2.inverse()); return [r.x, r.y] as Pt; } catch { return null; } };
  if (el.tagName.toLowerCase() !== "g") { const e = lineEnd(el); if (e) return { svg, p: e, end: true }; }
  if (el.tagName.toLowerCase() === "g") { // a mark drawn as a group: its dot if it has one, else its line's end
    const plainBg = (c: Element) => { const cs = getComputedStyle(c); return +cs.opacity < 0.35 || +cs.fillOpacity < 0.35 && cs.stroke === "none" || !!c.closest(".cr-n") || /hit|band|bg|track/.test(c.getAttribute("class") || ""); };
    const dots = [...el.querySelectorAll<SVGGraphicsElement>("circle, ellipse")].filter((c) => !plainBg(c) && (() => { try { return c.getBBox().width > 1; } catch { return false; } })());
    if (dots.length) { el = dots.reduce((a, b) => (b.getBBox().width > a.getBBox().width ? b : a)); }
    else {
      // a region drawn as a group (a territory and its stroked borders, a tile and its text): its filled shape, when it fills
      // the group; a closed border around it has no end to aim at
      const gb = el.getBBox(); let area: SVGGraphicsElement | null = null, A = 0;
      el.querySelectorAll<SVGGraphicsElement>("path, polygon, rect, ellipse").forEach((c) => { if (plainBg(c)) return; const cs = getComputedStyle(c); if (cs.fill === "none" || +cs.fillOpacity < 0.35) return;
        try { const q = c.getBBox(); if (q.width * q.height > A) { A = q.width * q.height; area = c; } } catch { /* not drawn */ } });
      if (A < gb.width * gb.height * 0.6) area = null;
      const closed = (c: SVGGraphicsElement) => { try { const g2 = c as unknown as SVGGeometryElement, L = g2.getTotalLength(), a0 = g2.getPointAtLength(0), a1 = g2.getPointAtLength(L); return Math.hypot(a1.x - a0.x, a1.y - a0.y) < 1; } catch { return false; } };
      const all = [...el.querySelectorAll<SVGGraphicsElement>("path, polyline, line")].filter((c) => !plainBg(c)).map((c) => ({ c, e: lineEnd(c) })).filter((x) => x.e);
      const lines = area ? all.filter((x) => !closed(x.c)) : all;
      if (lines.length) return { svg, p: lines.reduce((a, b) => { try { return (b.c as SVGGeometryElement).getTotalLength() > (a.c as SVGGeometryElement).getTotalLength() ? b : a; } catch { return a; } }).e!, end: true };
      if (area && all.length) el = area; } // only borders: the region itself
  }
  if (gw > vw * 0.35 && el === node) {
    let best: SVGGraphicsElement | null = null, area = -1;
    const root = getComputedStyle(document.documentElement), plain = new Set(["none", "transparent", "rgba(0, 0, 0, 0)"]);
    const bg = ["--grid", "--surface", "--paper", "--rest", "--hl"].map((v) => root.getPropertyValue(v).trim().toLowerCase()).filter(Boolean); // --hl: the wash behind a value's text
    const backdrop = (c: Element) => { const cs = getComputedStyle(c), f = cs.fill.toLowerCase(); // hit areas and bands behind the data
      return (plain.has(f) && plain.has(cs.stroke)) || +cs.opacity < 0.35 || +cs.fillOpacity < 0.35 || bg.some((b) => f === b) || /hit|band|bg|track|hl|wash/.test(c.getAttribute("class") || "") || /var\(--(hl|c\d-highlight)/.test((c as SVGElement).style?.fill || c.getAttribute("fill") || "") || !!c.closest(".cr-n"); }; // annotations (highlighter washes, notes) are never the mark
    el.querySelectorAll("rect, circle, ellipse, path, polygon, line").forEach((c) => { if (backdrop(c)) return; try { const q = (c as SVGGraphicsElement).getBBox(), A = Math.max(q.width, 1) * Math.max(q.height, 1);
      if (q.width < gw * 0.9 && (q.width > 0 || q.height > 0) && A > area) { area = A; best = c as SVGGraphicsElement; } } catch { /* not drawn */ } });
    if (best) el = best;
  }
  const b = el.getBBox(), m = el.getScreenCTM(), s = svg.getScreenCTM(); if (!m || !s) return null;
  const wide = b.width > 12 && b.width > b.height * 1.5 && el.tagName.toLowerCase() === "rect";
  const at = (x: number, y: number) => { const q = new DOMPoint(x, y).matrixTransform(m).matrixTransform(s.inverse()); return [q.x, q.y] as Pt; };
  // a long bar: its end; anything else: its centre, and its box, so the arrow can stop at the edge that faces the note
  const q0 = at(b.x, b.y), q1 = at(b.x + b.width, b.y + b.height), box = { x: Math.min(q0[0], q1[0]), y: Math.min(q0[1], q1[1]), w: Math.abs(q1[0] - q0[0]), h: Math.abs(q1[1] - q0[1]) };
  if (wide) { const neg = !!el.closest("[data-neg]") || (el as any).__data__ && typeof (el as any).__data__ === "object" && Object.values((el as any).__data__).some((v) => typeof v === "number" && v < 0) && b.x < (el.ownerSVGElement?.viewBox.baseVal.width || 600) / 2;
    return { svg, p: neg ? at(b.x, b.y + b.height / 2) : at(b.x + b.width, b.y + b.height / 2), end: true, box, shape: el }; } // a negative bar ends on its left
  const tag = el.tagName.toLowerCase(), cs0 = getComputedStyle(el), clear0 = (v: string) => v === "none" || v === "transparent" || v === "rgba(0, 0, 0, 0)";
  const invisible = (clear0(cs0.fill) || +cs0.fillOpacity === 0) && (clear0(cs0.stroke) || +cs0.strokeOpacity === 0) || +cs0.opacity === 0;
  if (invisible) return { svg, p: at(b.x + b.width / 2, b.y + b.height / 2) };
  if ((tag === "path" || tag === "polygon") && b.width > 8 && b.height > 8) { try { const g2 = el as unknown as SVGGeometryElement, L = g2.getTotalLength();
    if (L > 0) { let sx = 0, sy = 0; const N = 32; for (let i = 0; i < N; i++) { const q = g2.getPointAtLength((L * i) / N); sx += q.x; sy += q.y; }
      return { svg, p: at(sx / N, sy / N), box, shape: el }; } } catch { /* fall back to the box */ } }
  return { svg, p: at(b.x + b.width / 2, b.y + b.height / 2), box, shape: el };
}

// ---------- what was placed: read by `chartreuse render --callout-report` and qa/callout-jev.py ----------
// Each drawn callout leaves a record on the drawing's element: `el.__crCallouts` (live elements, to measure in page px) and
// `data-cr-callouts` (JSON, the svg's units). Recording never changes where or how anything is drawn.
export type PlacedCallout = {
  at: string | number; asked: string | null; style: "label" | "arrow" | "ring"; text: string; label: string; value: string;
  svg: SVGSVGElement; note: Element; p: Pt; mbox: Box | null; tip: Pt | null; rings: Element[]; noteBox: Box | null;
  strokes: Element[]; // the arrow's or the ring's drawn lines, to measure where they cross text
};
function record(viz: Element, c: PlacedCallout) {
  const list: PlacedCallout[] = ((viz as any).__crCallouts ??= []); list.push(c);
  const r2 = (n: number) => Math.round(n * 100) / 100, bx = (b: Box | null) => b && { x: r2(b.x), y: r2(b.y), w: r2(b.w), h: r2(b.h) };
  viz.setAttribute("data-cr-callouts", JSON.stringify(list.map((x) => ({ at: x.at, asked: x.asked, style: x.style, text: x.text, label: x.label, value: x.value,
    p: x.p.map(r2), mark: bx(x.mbox), note: bx(x.noteBox), tip: x.tip && x.tip.map(r2), rings: x.rings.length }))));
}
function forget(viz: Element) { (viz as any).__crCallouts = []; viz.removeAttribute("data-cr-callouts"); }

// ---------- drawing ----------
const colour =(ink = 0) => { const n = (((ink | 0) % 6) + 6) % 6 + 1; return `var(--c${n}-line, var(--c${n}))`; };
function wrap(text: string, n = 24): string[] {
  const out: string[] = []; let cur = "";
  for (const w of text.split(/\s+/)) { if (cur && (cur + " " + w).length > n) { out.push(cur); cur = w; } else cur = cur ? `${cur} ${w}` : w; }
  if (cur) out.push(cur); return out.slice(0, 3);
}
type Box = { x: number; y: number; w: number; h: number };
const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/** One callout: the arrow draws itself to the point, then the note fades in beside it, where it covers the fewest marks. */
function callout(ctx: Ctx, a: Callout, delay: number): (() => void) | null {
  const viz = ctx.el, r = REG.get(viz);
  let svg: SVGSVGElement | null = null, p: Pt | null = null, mbox: Box | undefined, end = false, shape: SVGGraphicsElement | undefined;
  let label = String(a.at), value = "";
  const own = r?.anchor?.(a.at); if (own) { svg = viz.querySelector("svg"); p = own; }
  else { const m = findMark(viz, a.at, ctx.data); const t = m && pointOf(m.node); if (t) { svg = t.svg; p = t.p; mbox = t.box; end = !!t.end; shape = t.shape; label = m!.label; value = m!.value; } }
  if (!svg || !p) { console.warn(`chartreuse: callout at "${a.at}" found no drawn mark; nothing drawn`); viz.setAttribute("data-cr-callout-missing", String(a.at)); return null; }
  // {label} and {value} are the mark's own words (what its tooltip says), so a note can quote the data without retyping it
  const text = a.text.replace(/\{label\}/g, label).replace(/\{value\}/g, value).replace(/\s+/g, " ").trim();
  const vb = svg.viewBox.baseVal, W = vb?.width || 600, H = vb?.height || 400, X0 = vb?.x || 0, Y0 = vb?.y || 0, k = W / 600;
  const size = Math.max(11, 14 * Math.min(1.2, k)), lines = wrap(text, W < 450 ? 22 : 34), lh = size * 1.22;
  const g = d3.select(svg).append("g").attr("class", "cr-n cr-addon").attr("pointer-events", "none"); markTone(g as any);
  const t = g.append("text").attr("class", "cr-n-hand").attr("x", 0).attr("y", 0).style("font-size", `${size}px`).style("font-weight", 500)
    .style("paint-order", "stroke").style("stroke", "var(--surface, var(--paper))").style("stroke-width", `${Math.max(3, size * 0.32)}px`).style("stroke-linejoin", "round"); // a halo of the card's colour, so the note reads over marks
  if (a.ink != null) t.style("fill", colour(a.ink));
  lines.forEach((s, i) => t.append("tspan").attr("x", 0).attr("dy", i ? lh : 0).text(s));
  const mb = (t.node() as SVGTextElement).getBBox(), tw = mb.width + 4, th = Math.max(mb.height, lines.length * lh);
  // what the note must not cover: text (never), and marks a little (not the bands and areas that span the chart)
  const texts: Box[] = [], marks: Box[] = [], solid: Box[] = [];
  const bound = (n: Element) => { const r = REG.get(ctx.el); for (let e: Element | null = n; e && e !== svg; e = e.parentElement) if (r?.marks.has(e)) return true; return false; };
  const toSvg = (n: Element): Box | null => { try { const b = (n as SVGGraphicsElement).getBBox(), m = (n as SVGGraphicsElement).getScreenCTM(), s = svg!.getScreenCTM(); if (!m || !s || (!b.width && !b.height)) return null;
    const c = [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]].map(([x, y]) => new DOMPoint(x, y).matrixTransform(m).matrixTransform(s.inverse())); // all four corners: rotated text (a bar's slanted name) too
    const xs = c.map((q) => q.x), ys = c.map((q) => q.y), x0 = Math.min(...xs), y0 = Math.min(...ys);
    return { x: x0, y: y0, w: Math.max(...xs) - x0, h: Math.max(...ys) - y0 }; } catch { return null; } };
  svg.querySelectorAll("text, rect, circle, ellipse, path, polygon").forEach((n) => {
    if (n.closest(".cr-addon")) return; const q = toSvg(n); if (!q) return;
    if (n.tagName.toLowerCase() === "text") { if (q.w * q.h < W * H * 0.2) texts.push(q); } else if (q.w * q.h < W * H * 0.06) marks.push(q);
    else if (bound(n)) solid.push(q); }); // a big data mark (one of two bars) is still a mark: the note shouldn't sit on it
  const onMarks = marks.concat(solid);
  // the style: as asked, else a label beside the mark, or a ring and a note in the quietest corner where the spot is crowded
  // (many marks near the point); `end` (a bar's or a line's end) keeps the label on the side the mark points to
  const near0 = marks.filter((o) => Math.hypot(o.x + o.w / 2 - p![0], o.y + o.h / 2 - p![1]) < 90 * Math.max(0.8, k)).length;
  const style = a.style ?? (near0 > 24 ? "ring" : "label"); // an arrow only when asked: most marks read best with the note beside them
  if (style !== "arrow") return tied(ctx, svg, g, t, mb, tw, th, size, p, mbox, end, shape, style, texts, marks, { X0, Y0, W, H }, a, delay, text, { label, value });
  const d = 64 * Math.max(0.8, k), ring: [number, number][] = [[1, -1], [-1, -1], [1.4, -0.4], [-1.4, -0.4], [0.3, -1.4], [-0.3, -1.4], [1, 0.9], [-1, 0.9], [1.5, 0.3], [-1.5, 0.3]];
  const cands = [...ring, ...ring.map(([x, y]) => [x * 1.8, y * 1.8] as [number, number]), ...ring.map(([x, y]) => [x * 2.8, y * 2.8] as [number, number])]; // near first, further out when crowded
  // the arrow for a note in box b: from the note's edge nearest the point to the mark's edge (an ellipse in its box), plus a
  // hair of air; a bar end or an anchor point (no box) gets the hair only
  const aim = (b: Box) => {
    const near: Pt = [Math.max(b.x, Math.min(p![0], b.x + b.w)), p![1] < b.y ? b.y - 5 : p![1] > b.y + b.h ? b.y + b.h + 5 : b.y + b.h / 2];
    if (near[1] === b.y + b.h / 2) near[0] = p![0] < b.x ? b.x - 6 : b.x + b.w + 6;
    const dx = p![0] - near[0], dy = p![1] - near[1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
    const edge = mbox && mbox.w > 0 && mbox.h > 0 ? 1 / Math.hypot(ux / (mbox.w / 2), uy / (mbox.h / 2)) : 0;
    const back = Math.min(edge, L * 0.5) + 2, to: Pt = [p![0] - ux * back, p![1] - uy * back];
    return { near, to, curve: (to[0] > near[0]) === (to[1] > near[1]) ? -0.28 : 0.28 };
  };
  // how far that arrow (its curve as annotate.ts draws it, and its head) would run over the chart's text, with room for the
  // hand's wobble: an arrow never lands through a label
  const crossing = (b: Box) => { const { near: a0, to, curve } = aim(b), dx = to[0] - a0[0], dy = to[1] - a0[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, kk = curve * L;
    const c1: Pt = [a0[0] + dx * 0.3 + nx * kk, a0[1] + dy * 0.3 + ny * kk], c2: Pt = [a0[0] + dx * 0.75 + nx * kk * 0.7, a0[1] + dy * 0.75 + ny * kk * 0.7];
    const m = 1.5 + L * 0.02, inText = (x: number, y: number) => texts.some((o) => x > o.x - m && x < o.x + o.w + m && y > o.y - m && y < o.y + o.h + m);
    let run = 0; const n = Math.max(8, Math.ceil(L / 2));
    for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t, x = u * u * u * a0[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * to[0], y = u * u * u * a0[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * to[1];
      if (inText(x, y)) run += L / n; }
    const ta = Math.atan2(to[1] - c2[1], to[0] - c2[0]);
    for (const sp of [-0.5, 0.5]) for (let j = 1; j <= 9; j++) if (inText(to[0] - j * Math.cos(ta + sp), to[1] - j * Math.sin(ta + sp))) run += 1;
    return run > 3 ? run : 0; };
  let best: { box: Box; anchor: "start" | "end"; score: number; hits: number; cover: number; cross: number } | null = null;
  for (const [cx, cy] of cands) {
    const right = cx >= 0, nx = p[0] + cx * d, ny = p[1] + cy * d;
    const box: Box = { x: right ? nx : nx - tw, y: cy < 0 ? ny - th : ny, w: tw, h: th };
    const out = Math.max(0, X0 + 2 - box.x) + Math.max(0, box.x + box.w - (X0 + W - 2)) + Math.max(0, Y0 + 2 - box.y) + Math.max(0, box.y + box.h - (Y0 + H - 2));
    const pad = { x: box.x - 6, y: box.y - 5, w: box.w + 12, h: box.h + 10 }; // a little air round the note
    const hits = texts.reduce((s, o) => s + overlap(pad, o), 0) + out * 50, cross = crossing(box);
    const cover = onMarks.reduce((s, o) => s + overlap({ x: box.x - 3, y: box.y - 4, w: box.w + 6, h: box.h + 8 }, o), 0);
    const { near: n0, to: t0 } = aim(box), stub = Math.max(0, 28 - Math.hypot(t0[0] - n0[0], t0[1] - n0[1])); // an arrow shorter than ~28 reads as a tick, not an arrow
    const score = hits * 1000 + cross * 2000 + cover * 4 + Math.hypot(cx, cy) * 30 + stub * 40;
    if (!best || score < best.score) best = { box, anchor: right ? "start" : "end", score, hits, cover, cross };
  }
  // crowded round the point (a label in the way, or a note that would sit on the marks): the clearest place anywhere
  if (best && (best.hits > 0 || best.cross > 0 || best.cover > 0)) { // the ring round the point is crowded: the nearest clear place anywhere in the drawing
    for (let y = Y0 + 4; y + th < Y0 + H - 2; y += 12) for (let x = X0 + 4; x + tw < X0 + W - 2; x += 12) {
      const box: Box = { x, y, w: tw, h: th }, pad = { x: x - 6, y: y - 5, w: tw + 12, h: th + 10 };
      if (texts.some((o) => overlap(pad, o) > 0)) continue;
      const cover = onMarks.reduce((s, o) => s + overlap({ x: box.x - 3, y: box.y - 4, w: box.w + 6, h: box.h + 8 }, o), 0), dist = Math.hypot(x + tw / 2 - p[0], y + th / 2 - p[1]);
      const now = best.hits > 0 ? Infinity : best.cross * 2000 + best.cover * 4 + Math.hypot(best.box.x + best.box.w / 2 - p[0], best.box.y + best.box.h / 2 - p[1]) * 2;
      if (cover * 4 + dist * 2 >= now) continue; // the arrow's path is measured only where the place could win
      const { near: n1, to: t1 } = aim(box), stub = Math.max(0, 28 - Math.hypot(t1[0] - n1[0], t1[1] - n1[1]));
      const cross = crossing(box), score = cross * 2000 + cover * 4 + dist * 2 + stub * 40;
      if (score < now) best = { box, anchor: x + tw / 2 >= p[0] ? "start" : "end", score, hits: 0, cover, cross };
    }
  }
  if (!best || best.hits > 0) { g.remove(); return null; } // nowhere clear: no note rather than a note over the labels
  const b = best.box, tx = best.anchor === "start" ? b.x : b.x + b.w;
  t.attr("text-anchor", best.anchor).attr("x", tx).attr("y", b.y - mb.y).selectAll("tspan").attr("x", tx);
  const { near, to, curve } = aim(b);
  const arr = ctx.note.arrow(near, to, { in: g.node()!, ink: a.ink ?? "fg", curve, delay });
  record(viz, { at: a.at, asked: a.style ?? null, style: "arrow", text, label, value, svg, note: t.node()!, p, mbox: mbox ?? null, tip: to, rings: [], noteBox: b, strokes: [...((arr.g as any).node() as Element).querySelectorAll("path")] });
  if (!ctx.reduced) ctx.onEnter(() => t.style("opacity", 0).attr("transform", "translate(0,4)").transition().delay(delay + 640).duration(450).ease(d3.easeCubicOut).style("opacity", 1).attr("transform", "translate(0,0)"));
  return () => { g.remove(); arr.remove(); };
}

/** The title's underline: an overlay on the HTML title, measured from the words' own boxes, so it follows wraps and resizes. */
function underline(ctx: Ctx, a: Underline, delay: number, about?: string | number): (() => void) | null {
  const frame = ctx.el.closest(".cr-frame, .cr-card"), title = frame?.querySelector(".cr-title") as HTMLElement | null;
  if (!title) return null;
  const text = title.textContent || "", at = text.toLowerCase().indexOf(a.words.trim().toLowerCase()); if (at < 0) return null;
  // ink (the default): the words take the theme ink, mixed with the text colour as the cards' titles are on hover, so they
  // keep text contrast; they turn as the chart comes into view. underline: the hand-drawn line below, for the few charts
  // where a gesture is worth it
  // the style when the chart doesn't say: ink when the marks use two or more colours and the finding's mark has one (the
  // words then match that mark); an underline when the chart is one colour or the finding's mark is grey (the colour would
  // tie the words to nothing, the gesture still lifts them)
  const found = a.ink != null ? null : markInk(ctx.el, about, ctx.data);
  const style = a.style ?? (a.ink != null || (found && markInks(ctx.el) >= 2) ? "ink" : "underline");
  if (style === "ink") {
    const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT), w = a.words.trim(); let pos = 0, n: Node | null, start: [Node, number] | null = null, end: [Node, number] | null = null;
    while ((n = walker.nextNode())) { const L = (n.nodeValue || "").length;
      if (!start && at < pos + L) start = [n, at - pos];
      if (start && at + w.length <= pos + L) { end = [n, at + w.length - pos]; break; } pos += L; }
    if (!start || !end) return null;
    const range = document.createRange(); range.setStart(...start); range.setEnd(...end);
    const span = document.createElement("span"); span.className = "cr-n cr-u cr-u-ink";
    // the colour of the mark the finding is about (the callout's, else the highest value), unless an ink is named; kept pastel:
    // mixed with the text colour, as the cards' titles are on hover
    const base = a.ink != null ? colour(a.ink) : found ?? colour(0);
    const tint = `color-mix(in oklab, ${base} 55%, var(--fg))`;
    span.appendChild(range.extractContents()); range.insertNode(span);
    if (ctx.reduced) span.style.color = tint;
    else { span.style.color = "inherit"; span.style.transition = `color 700ms ease ${delay}ms`; ctx.onEnter(() => requestAnimationFrame(() => { span.style.color = tint; })); }
    return () => { if (!span.isConnected) return; span.replaceWith(...span.childNodes); title.normalize(); };
  }
  noteStyles();
  if (getComputedStyle(title).position === "static") title.style.position = "relative";
  const host = document.createElementNS(SVGNS, "svg"); host.setAttribute("class", "cr-n cr-u"); host.setAttribute("aria-hidden", "true");
  Object.assign(host.style, { position: "absolute", left: "0", top: "0", overflow: "visible", pointerEvents: "none" });
  title.appendChild(host); const g = d3.select(host) as any; markTone(g);
  const c = colour(a.ink ?? 0);
  const place = () => {
    if (!host.isConnected) return;
    // the words' boxes, one per line they sit on, in the title's own (untransformed) px
    const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT); let pos = 0, n: Node | null, range = document.createRange(), s = false;
    while ((n = walker.nextNode())) { if (n.parentNode && (n.parentNode as Element).closest?.(".cr-u")) continue; const L = (n.nodeValue || "").length;
      if (!s && at < pos + L) { range.setStart(n, at - pos); s = true; }
      if (s && at + a.words.trim().length <= pos + L) { range.setEnd(n, at + a.words.trim().length - pos); break; } pos += L; }
    const tb = title.getBoundingClientRect(), k = tb.width / (title.offsetWidth || tb.width || 1) || 1;
    const fs = parseFloat(getComputedStyle(title).fontSize) || 20, sw = Math.max(2.4, fs * 0.09);
    const rects = [...range.getClientRects()].filter((r) => r.width > 1).map((r) => ({ x: (r.left - tb.left) / k, y: (r.bottom - tb.top) / k, w: r.width / k }));
    host.setAttribute("width", String(title.offsetWidth)); host.setAttribute("height", String(title.offsetHeight + sw * 3));
    g.selectAll("g").remove();
    rects.forEach((q, i) => {
      const y = q.y - fs * 0.04, R = rng(seedOf(q.x, q.y, q.w, i)), pts: Pt[] = [], m = Math.max(3, Math.round(q.w / 26));
      for (let j = 0; j <= m; j++) { const t = j / m; pts.push([q.x - 2 + t * (q.w + 5) + (j && j < m ? (R() - 0.5) * 4 : 0), y + Math.sin(t * Math.PI) * 1.6 - t * t * 2.2 + (R() - 0.5) * 1.4]); }
      const row = g.append("g");
      row.append("path").attr("class", "cr-n-s").attr("d", d3.line().curve(d3.curveBasis)(pts)).style("fill", "none").style("stroke", c).attr("stroke-width", sw).attr("stroke-linecap", "round");
      row.append("path").attr("class", "cr-n-b").attr("d", `M${q.x},${y + 1} H${q.x + q.w}`).style("fill", "none").style("stroke", c).attr("stroke-width", sw * 0.85);
    });
  };
  place();
  // draws left to right once, line after line, when the chart comes into view (the resting title shows it drawn)
  if (!ctx.reduced) ctx.onEnter(() => host.querySelectorAll("path").forEach((p, i) => { const el = p as SVGPathElement, L = el.getTotalLength(); if (!L) return;
    el.style.strokeDasharray = `${L} ${L}`; el.style.strokeDashoffset = String(L); el.getBoundingClientRect();
    el.style.transition = `stroke-dashoffset 520ms cubic-bezier(.65,0,.35,1) ${delay + Math.floor(i / 2) * 380}ms`; el.style.strokeDashoffset = "0";
    el.addEventListener("transitionend", () => { el.style.strokeDasharray = ""; el.style.transition = ""; }, { once: true }); }));
  const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => { if (!host.isConnected) return ro?.disconnect(); place(); });
  ro?.observe(title); (document as any).fonts?.ready?.then(place);
  return () => { ro?.disconnect(); host.remove(); };
}

/** Draw a chart's add-ons. Runs right after the chart's render (it has drawn its resting frame and registered its marks). */
// label: the note right beside the mark (after a bar's end, past a line's end, next to a dot), the first side that clears
// the chart's text. ring: the mark ringed in the note's ink, the note in the clearest place in the drawing (top-left first),
// led by a small matching ring so the two read as one. Neither draws an arrow.
function tied(ctx: Ctx, svg: SVGSVGElement, g: d3.Selection<SVGGElement, unknown, null, undefined>, t: d3.Selection<SVGTextElement, unknown, null, undefined>,
  mb: DOMRect, tw: number, th: number, size: number, p: Pt, mbox: Box | undefined, end: boolean, shape: SVGGraphicsElement | undefined, style: "label" | "ring", texts: Box[], marks: Box[], f: { X0: number; Y0: number; W: number; H: number }, a: Callout, delay: number, full: string, mk: { label: string; value: string }): (() => void) | null {
  const { X0, Y0, W, H } = f, ink = a.ink != null ? colour(a.ink) : "var(--fg)";
  const inside = (b: Box) => b.x >= X0 + 2 && b.y >= Y0 + 2 && b.x + b.w <= X0 + W - 2 && b.y + b.h <= Y0 + H - 2;
  const hitsText = (b: Box) => texts.some((o) => overlap({ x: b.x - 4, y: b.y - 3, w: b.w + 8, h: b.h + 6 }, o) > 0);
  const cover = (b: Box) => marks.reduce((s, o) => s + overlap(b, o), 0);
  const r0 = mbox && !end ? Math.min(Math.max(mbox.w, mbox.h) / 2, 40) : 0, gap = 8 + r0;
  const boxy = !shape || shape.tagName.toLowerCase() === "rect";
  if (mbox && ((boxy && mbox.w * mbox.h > W * H * 0.35) || Math.max(mbox.w, mbox.h) < 1.5)) { // the whole drawing, or too small to see: a ring would circle nothing
    console.warn(`chartreuse: callout at "${a.at}": the mark is ${Math.max(mbox.w, mbox.h) < 1.5 ? "too small to point at" : "most of the drawing"}; nothing drawn`); ctx.el.setAttribute("data-cr-callout-missing", String(a.at)); g.remove(); return null; }
  let box: Box | null = null, anchor: "start" | "end" = "start";
  if (style === "label") {
    // beside the mark, then a little further out (a pinned label tries harder before it becomes a ring); never on the marks
    for (const gp of a.style === "label" ? [gap, gap + 16, gap + 36] : [gap]) {
      const cands: [Box, "start" | "end"][] = [
        [{ x: p[0] + gp, y: p[1] - th / 2, w: tw, h: th }, "start"], [{ x: p[0] - gp - tw, y: p[1] - th / 2, w: tw, h: th }, "end"],
        [{ x: p[0] - tw / 2, y: p[1] - gp - th, w: tw, h: th }, "start"], [{ x: p[0] - tw / 2, y: p[1] + gp, w: tw, h: th }, "start"]];
      const ok = cands.filter(([b]) => inside(b) && !hitsText(b) && cover(b) < b.w * b.h * 0.15).sort((x, y) => cover(x[0]) - cover(y[0]));
      if (ok.length) { [box, anchor] = ok[0]; if (box.x !== p[0] + gp && box.x !== p[0] - gp - tw) anchor = "start"; break; }
    }
  }
  if (!box) style = "ring"; // a label with no clear side becomes a ring
  const rings: SVGElement[] = [];
  let caption: HTMLElement | null = null;
  if (style === "ring") {
    // the mark's ring (a thin outline round a big tile or block, a small ring on a dot or a line's point) …
    // a bar, tile or block (longer than a dot either way) gets its outline, whichever end its value label sits at; a dot or a
    // line's point gets a small ring
    const outline = mbox && Math.max(mbox.w, mbox.h) > 24 && Math.min(mbox.w, mbox.h) > 1.5;
    // the mark's own outline (a slice, a state, a bar): a copy of its shape, stroked, in the svg's units
    const trace = (s: SVGGraphicsElement | undefined) => () => s && /^(rect|path|polygon|ellipse|circle)$/.test(s.tagName.toLowerCase()) ? (() => { try {
      const m = svg.getScreenCTM()!.inverse().multiply(s.getScreenCTM()!), c = s.cloneNode(false) as SVGElement;
      ["class", "id", "style", "filter", "clip-path", "mask", "opacity", "tabindex", "role", "aria-label", "data-cr-key", "data-cr-own-label"].forEach((k) => c.removeAttribute(k)); c.setAttribute("aria-hidden", "true"); // a drawn ring, not a mark: no tab stop (src/lib/keys.ts)
      c.setAttribute("transform", `matrix(${m.a},${m.b},${m.c},${m.d},${m.e},${m.f})`);
      Object.assign(c.style, { fill: "none", stroke: ink, strokeWidth: "2.5", strokeLinejoin: "round", vectorEffect: "non-scaling-stroke" });
      g.node()!.appendChild(c); return c as unknown as SVGGeometryElement; } catch { return null; } })() : null;
    const rect = (x0: number, y0: number, x1: number, y1: number, rx: number) => () => g.append("rect").attr("x", x0).attr("y", y0).attr("width", x1 - x0).attr("height", y1 - y0).attr("rx", rx)
      .style("fill", "none").style("stroke", ink).style("stroke-width", 2).node()! as SVGGeometryElement;
    const circle = (cx: number, cy: number, r: number) => () => g.append("circle").attr("cx", cx).attr("cy", cy).attr("r", r).style("fill", "none").style("stroke", ink).style("stroke-width", 2).node()! as SVGGeometryElement;
    // how far a drawn line runs over the chart's text (svg units), sampled along its own geometry as the callout check does
    const overText = (el: SVGGeometryElement) => { let L = 0; try { L = el.getTotalLength(); } catch { return 0; } const s = svg.getScreenCTM(), e = el.getScreenCTM(); if (!s || !e || !(L > 0)) return 0;
      const m = s.inverse().multiply(e), k = Math.hypot(m.a, m.b) || 1, n = Math.min(500, Math.ceil(L * k)); let run = 0;
      for (let i = 0; i <= n; i++) { const q = el.getPointAtLength((L * i) / n), r = new DOMPoint(q.x, q.y).matrixTransform(m);
        if (texts.some((o) => r.x > o.x + 0.5 && r.x < o.x + o.w - 0.5 && r.y > o.y + 0.5 && r.y < o.y + o.h - 0.5)) run += (L * k) / n; }
      return run; };
    // the ways to ring this mark, today's first: the first that crosses the chart's text by at most a unit (a touch) is kept, else
    // the one crossing least. A neighbour's label or the mark's own sits close to many marks; a tighter, nudged or trimmed ring often clears it
    const ways: (() => SVGGeometryElement | null)[] = [];
    // a mark drawn as a group (a hex tile and its text): its main shape, when it fills the group
    const main = shape && shape.tagName.toLowerCase() === "g" ? (() => { const gb = shape.getBBox(); let best: SVGGraphicsElement | undefined, A = 0;
      shape.querySelectorAll<SVGGraphicsElement>("rect, path, polygon, ellipse, circle").forEach((c) => { try { const q = c.getBBox(), a2 = q.width * q.height; if (a2 > A) { A = a2; best = c; } } catch { /* not drawn */ } });
      return best && A >= gb.width * gb.height * 0.6 ? best : undefined; })() : undefined;
    // a box pulled in off the text that touches it from outside (a bar's axis letter under it), never into a tenth of the mark
    const trimmed = (pad: number) => { if (!mbox) return null; let x0 = mbox.x - pad, y0 = mbox.y - pad, x1 = mbox.x + mbox.w + pad, y1 = mbox.y + mbox.h + pad; const cx = mbox.x + mbox.w / 2, cy = mbox.y + mbox.h / 2;
      for (const o of texts) { if (o.x >= mbox.x && o.y >= mbox.y && o.x + o.w <= mbox.x + mbox.w && o.y + o.h <= mbox.y + mbox.h) continue; // the mark's own text, inside it
        if (overlap({ x: x0 - 2, y: y0 - 2, w: x1 - x0 + 4, h: y1 - y0 + 4 }, o) <= 0) continue;
        const ox = o.x + o.w / 2 - cx, oy = o.y + o.h / 2 - cy;
        if (Math.abs(oy) / Math.max(1, mbox.h) > Math.abs(ox) / Math.max(1, mbox.w)) { if (oy > 0) y1 = Math.min(y1, o.y - 2); else y0 = Math.max(y0, o.y + o.h + 2); }
        else if (ox > 0) x1 = Math.min(x1, o.x - 2); else x0 = Math.max(x0, o.x + o.w + 2); }
      return x1 - x0 >= Math.max(2, mbox.w * 0.9) && y1 - y0 >= Math.max(2, mbox.h * 0.9) ? rect(x0, y0, x1, y1, Math.min(4, (Math.min(x1 - x0, y1 - y0)) / 2)) : null; };
    const box2 = () => { if (mbox) ways.push(rect(mbox.x - 2, mbox.y - 2, mbox.x + mbox.w + 2, mbox.y + mbox.h + 2, Math.min(6, Math.min(mbox.w, mbox.h) / 2 + 2))); };
    const tighter = () => { if (!mbox) return; ways.push(rect(mbox.x - 1, mbox.y - 1, mbox.x + mbox.w + 1, mbox.y + mbox.h + 1, Math.min(6, Math.min(mbox.w, mbox.h) / 2 + 1)));
      for (const pd of [2, 0]) { const tr = trimmed(pd); if (tr) ways.push(tr); } };
    // a big round mark (a bubble) is ringed like a dot when its traced edge meets text, never boxed
    const round = !!shape && /^(circle|ellipse)$/.test(shape.tagName.toLowerCase()) && !!mbox && Math.abs(mbox.w - mbox.h) < Math.max(mbox.w, mbox.h) * 0.2;
    const dotRings = (rs: number[]) => { // a ring round it, then tighter, then nudged away from the text (still round the whole dot)
      const R = mbox ? Math.max(mbox.w, mbox.h) / 2 : 2.5;
      rs.forEach((r) => ways.push(circle(p[0], p[1], r)));
      for (const r of rs) { const off = r - R - 0.75; if (off < 0.75) continue;
        for (let i = 0; i < 8; i++) { const a2 = (i * Math.PI) / 4; ways.push(circle(p[0] + Math.cos(a2) * off, p[1] + Math.sin(a2) * off, r)); } } };
    const R0 = mbox ? Math.max(mbox.w, mbox.h) / 2 : 2.5;
    if (outline && round) { ways.push(trace(shape)); dotRings([R0 + 3.5, R0 + 2.5]); }
    else if (outline) { ways.push(trace(shape)); box2(); if (main) ways.push(trace(main)); tighter(); }
    else {
      const r0 = Math.min(18, Math.max(7, (mbox ? Math.max(mbox.w, mbox.h) / 2 : 4) + 5));
      dotRings([r0, ...[R0 + 3.5, R0 + 2.5].filter((r) => r < r0 - 0.5)]);
      if (mbox && Math.max(mbox.w, mbox.h) > 3 && Math.max(mbox.w, mbox.h) > Math.min(mbox.w, mbox.h) * 2) { box2(); tighter(); } // a thin bar or a stalk (not a dot): its box
    }
    let kept: SVGGeometryElement | null = null, least = Infinity;
    for (const make of ways) { const el = make(); if (!el) continue; const o = overText(el);
      if (o < least) { kept?.remove(); kept = el; least = o; } else el.remove();
      if (least <= 1) break; }
    // a dot whose own or a neighbour's label box reaches into it (a scatter's names hug their dots): no whole ring clears it, so
    // the ring breaks where the text sits, as a map's halo does, when the break is at most a third of the way round
    if (least > 1 && (!outline || round)) {
      const R = R0, N = 90;
      for (const r of [R + 3.5, R + 2.5, Math.min(18, Math.max(7, R + 5))]) {
        const free = d3.range(N).map((i) => { const a2 = (i / N) * 2 * Math.PI, x = p[0] + Math.cos(a2) * r, y = p[1] + Math.sin(a2) * r;
          return !texts.some((o) => x > o.x - 2 && x < o.x + o.w + 2 && y > o.y - 2 && y < o.y + o.h + 2); });
        const nFree = free.filter(Boolean).length; if (nFree === N || nFree < N * 0.5) continue;
        const s0 = free.findIndex((f, i) => f && !free[(i + N - 1) % N]); if (s0 < 0) continue; // the start of a free run
        let d = ""; for (let j = 0; j < N; ) { const i = (s0 + j) % N; if (!free[i]) { j++; continue; }
          let e = j; while (e + 1 < N && free[(s0 + e + 1) % N]) e++;
          const a0 = ((s0 + j) / N) * 2 * Math.PI, a1 = ((s0 + e) / N) * 2 * Math.PI;
          d += `M${p[0] + Math.cos(a0) * r},${p[1] + Math.sin(a0) * r}A${r},${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${p[0] + Math.cos(a1) * r},${p[1] + Math.sin(a1) * r}`; j = e + 1; }
        const arc = g.append("path").attr("d", d).style("fill", "none").style("stroke", ink).style("stroke-width", 2).style("stroke-linecap", "round").node()! as SVGGeometryElement;
        const o = overText(arc); if (o < least) { kept?.remove(); kept = arc; least = o; } else arc.remove();
        if (least <= 1) break; }
    }
    if (kept) rings.push(kept as unknown as SVGElement);
    // … and the note as a caption under the drawing, led by a matching ring: a crowded chart has no clear place inside it
    t.remove();
    const held = ctx.el.querySelector<HTMLElement>(":scope > .cr-ring-hold"); // the line reserved at mount (drawAddons), so the fitted frame has room
    caption = held ?? document.createElement("p"); caption.className = "cr-n cr-addon cr-ring-note"; caption.textContent = ""; caption.style.visibility = "";
    Object.assign(caption.style, { display: "flex", alignItems: "baseline", gap: "8px", margin: "8px 0 0", font: `500 ${Math.round(size)}px/1.3 var(--f-hand, var(--f-body))`, color: a.ink != null ? colour(a.ink) : "var(--fg)" });
    const dot = document.createElement("span"); Object.assign(dot.style, { flex: "none", width: "10px", height: "10px", borderRadius: "50%", border: `2px solid ${ink}`, transform: "translateY(1px)" });
    caption.append(dot, document.createTextNode(full));
    if (!held) ctx.el.appendChild(caption);
  } else {
    const b = box!, tx = anchor === "start" ? b.x : b.x + b.w;
    t.attr("text-anchor", anchor).attr("x", tx).attr("y", b.y - mb.y).selectAll("tspan").attr("x", tx);
    if (a.ink != null) t.style("fill", colour(a.ink));
  }
  record(ctx.el, { at: a.at, asked: a.style ?? null, style, text: full, label: mk.label, value: mk.value, svg, note: caption ?? t.node()!, p, mbox: mbox ?? null, tip: null, rings, noteBox: box, strokes: rings });
  if (!ctx.reduced) ctx.onEnter(() => { (caption ? d3.select(caption) : t).style("opacity", 0).transition().delay(delay + 200).duration(450).ease(d3.easeCubicOut).style("opacity", 1);
    rings.forEach((c) => d3.select(c).style("opacity", 0).transition().delay(delay).duration(400).style("opacity", 1)); });
  void svg; return () => { g.remove(); if (caption) { caption.textContent = ""; caption.className = "cr-ring-hold"; caption.style.visibility = "hidden"; } };
}

/** A ring callout's caption goes under the drawing: reserve its line straight after the chart draws (mount calls this), before
 *  anything measures the frame (render fits the drawing to it once), so the caption arriving later never pushes past it. */
export function reserveRing(el: Element, list: Addon[]): HTMLElement | null {
  const maybe = list.some((a) => a.type === "callout" && (a as Callout).style !== "label" && (a as Callout).style !== "arrow");
  if (!maybe || el.querySelector(":scope > .cr-ring-hold, :scope > .cr-ring-note")) return null;
  const hold = document.createElement("p"); hold.className = "cr-ring-hold";
  Object.assign(hold.style, { margin: "8px 0 0", minHeight: "2.6em", font: "500 17px/1.3 var(--f-body)", visibility: "hidden" }); el.appendChild(hold); return hold;
}

export function drawAddons(ctx: Ctx, list: Addon[]): () => void {
  const frame = ctx.el.closest(".cr-frame, .cr-card");
  frame?.querySelectorAll(".cr-title .cr-u").forEach((n) => { if (n.classList.contains("cr-u-ink")) n.replaceWith(...n.childNodes); else n.remove(); }); // a redraw replaces the last ones
  const stops: (() => void)[] = [];
  const about = (list.find((a) => a.type === "callout") as Callout | undefined)?.at;
  list.filter((a) => a.type === "underline").slice(0, 2).forEach((a) => { const s = underline(ctx, a as Underline, ctx.reduced ? 0 : 350, about); if (s) stops.push(s); });
  // the callout comes once the chart has drawn itself (most charts settle within a second)
  // measured once the chart has drawn itself and settled (its marks may grow or drop in), then the arrow draws and the note
  // fades in; under reduced motion, straight away (two frames, so marks placed in the first frame have arrived)
  let dead = false, timer = 0;
  const hold = reserveRing(ctx.el, list);
  // a mark still growing, dropping or settling (a force layout) when the callout is drawn moves away from its arrow: look
  // again until it holds still, and redraw the callout (no second entry) whenever it has moved
  const where = () => list.filter((a) => a.type === "callout").slice(0, 2).map((a) => { const own = REG.get(ctx.el)?.anchor?.((a as Callout).at); if (own) return own;
    const m = findMark(ctx.el, (a as Callout).at, ctx.data), t = m && pointOf(m.node); return t ? t.p : null; });
  let drawn: (() => void)[] = [], last: (Pt | null)[] = [], checks = 0;
  const want = list.filter((a) => a.type === "callout").slice(0, 2).length;
  const draw = (delay: number) => { if (dead || !ctx.el.isConnected) return; drawn.forEach((f) => f()); drawn = []; forget(ctx.el); ctx.el.removeAttribute("data-cr-callout-missing");
    list.filter((a) => a.type === "callout").slice(0, 2).forEach((a, i) => { const s = callout(ctx, a as Callout, delay + i * 500); if (s) drawn.push(s); }); last = where(); };
  const settle = () => { if (dead || !ctx.el.isConnected || checks++ > 12) return; const now = where();
    // moved since drawn, or not there yet when first looked for (a mark still fading in): draw again
    if (now.some((q, i) => q && last[i] && Math.hypot(q[0] - last[i]![0], q[1] - last[i]![1]) > 2) || (drawn.length < want && now.some((q) => q))) draw(0);
    timer = window.setTimeout(settle, 500); };
  if (ctx.reduced) requestAnimationFrame(() => requestAnimationFrame(() => draw(0)));
  // first draw: wait (from 1.1 s, up to about 4 s) until the marks have held still for 200 ms, so a bar still growing at
  // 1.1 s doesn't get an arrow that is then wiped and drawn again; settle() still follows later movement
  else ctx.onEnter(() => { let prev: (Pt | null)[] | null = null, tries = 0;
    const first = () => { if (dead || !ctx.el.isConnected) return; const now = where();
      const still = prev != null && now.every((q, i) => !q || !prev![i] || Math.hypot(q[0] - prev![i]![0], q[1] - prev![i]![1]) <= 1);
      if (still || tries++ >= 14) { draw(0); timer = window.setTimeout(settle, 500); return; }
      prev = now; timer = window.setTimeout(first, 200); };
    timer = window.setTimeout(first, 1100); });
  stops.push(() => { clearTimeout(timer); drawn.forEach((f) => f()); ctx.el.querySelector(":scope > .cr-ring-hold, :scope > .cr-ring-note")?.remove(); void hold; });
  return () => { dead = true; stops.forEach((f) => f()); };
}
