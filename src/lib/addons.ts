// Add-ons: two reusable accessories any chart can carry, declared in data rather than drawn by the chart.
//   { "type": "callout", "at": "2024", "text": "the warmest year on record" }   an arrow draws itself to a data point, then the note fades in
//   { "type": "underline", "words": "warmest", "in": "title", "ink": 1 }       a hand-drawn underline in a theme colour under words of the title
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
type Group = { nodes: Element[]; info: (d: any) => { label: string; value: string; note?: string } };
type Reg = { groups: Group[]; anchor?: AnchorFn };
const REG = new WeakMap<Element, Reg>();
const reg = (el: Element) => { let r = REG.get(el); if (!r) REG.set(el, (r = { groups: [] })); return r; };
/** Called by bind(): remember the marks and how they read, so add-ons and the Studio can find a point. */
export function recordMarks(el: Element, nodes: Element[], info: Group["info"]) { reg(el).groups.push({ nodes, info }); }
/** Called by ctx.anchor(). */
export function setAnchor(el: Element, fn: AnchorFn) { reg(el).anchor = fn; }
/** Forget a drawing's marks (a redraw into the same element). */
export function resetMarks(el: Element) { REG.delete(el); }

const norm = (s: unknown) => String(s).trim().toLowerCase();
const visible = (n: Element) => { try { const b = (n as SVGGraphicsElement).getBBox(); return b.width > 0 || b.height > 0; } catch { return false; } };
/** The mark for `at` in a drawing: [node, its label] or null. */
export function findMark(viz: Element, at: string | number, data?: unknown): { node: Element; label: string; value: string } | null {
  const r = REG.get(viz); if (!r) return null;
  const all = r.groups.flatMap((g) => g.nodes.map((n) => ({ n, g })));
  const read = (x: { n: Element; g: Group }) => { try { return x.g.info((x.n as any).__data__); } catch { return null; } };
  const key = norm(at);
  for (const x of all) { const i = read(x); if (i && norm(i.label) === key && visible(x.n)) return { node: x.n, label: i.label, value: i.value }; }
  for (const x of all) { const d = (x.n as any).__data__; if (d && typeof d === "object" && Object.values(d).some((v) => (typeof v === "string" || typeof v === "number") && norm(v) === key) && visible(x.n)) { const i = read(x); return { node: x.n, label: i?.label ?? String(at), value: i?.value ?? "" }; } }
  if (typeof at === "number" && Array.isArray(data)) { const row = data[at]; for (const x of all) if ((x.n as any).__data__ === row && visible(x.n)) { const i = read(x); return { node: x.n, label: i?.label ?? String(at), value: i?.value ?? "" }; } }
  return null;
}
/** The mark under a page element (the Studio's "pick a point"): its label and value. */
export function markFor(viz: Element, target: Element): { at: string; label: string; value: string } | null {
  const r = REG.get(viz); if (!r) return null;
  for (let n: Element | null = target; n && n !== viz; n = n.parentElement)
    for (const g of r.groups) if (g.nodes.includes(n)) { try { const i = g.info((n as any).__data__); return { at: i.label, label: i.label, value: i.value }; } catch { return null; } }
  return null;
}

/** Every mark's label and value in a drawing (the Studio's list of points; duplicates once), up to `max`. */
export function markLabels(viz: Element, max = 400): { label: string; value: string }[] {
  const r = REG.get(viz), seen = new Set<string>(), out: { label: string; value: string }[] = []; if (!r) return out;
  for (const g of r.groups) for (const n of g.nodes) { if (out.length >= max) return out; try { const i = g.info((n as any).__data__); if (i?.label && !seen.has(i.label)) { seen.add(i.label); out.push({ label: i.label, value: i.value }); } } catch { /* skip */ } }
  return out;
}

// where an arrow should land on a mark, in the units of the svg it sits in: a bound group points at its main shape (a row's
// bar, not its full-width band); a long horizontal shape at its end, anything else at its top centre
function pointOf(node: Element): { svg: SVGSVGElement; p: Pt } | null {
  const svg = (node as SVGElement).ownerSVGElement; if (!svg) return null;
  const vw = svg.viewBox.baseVal?.width || 600;
  let el = node as SVGGraphicsElement;
  const gw = el.tagName.toLowerCase() === "g" ? el.getBBox().width : 0;
  if (gw > vw * 0.35) {
    let best: SVGGraphicsElement | null = null, area = -1;
    const root = getComputedStyle(document.documentElement), plain = new Set(["none", "transparent", "rgba(0, 0, 0, 0)"]);
    const bg = ["--grid", "--surface", "--paper", "--rest"].map((v) => root.getPropertyValue(v).trim().toLowerCase()).filter(Boolean);
    const backdrop = (c: Element) => { const cs = getComputedStyle(c), f = cs.fill.toLowerCase(); // hit areas and bands behind the data
      return (plain.has(f) && plain.has(cs.stroke)) || +cs.opacity < 0.35 || +cs.fillOpacity < 0.35 || bg.some((b) => f === b) || /hit|band|bg|track/.test(c.getAttribute("class") || ""); };
    el.querySelectorAll("rect, circle, ellipse, path, polygon, line").forEach((c) => { if (backdrop(c)) return; try { const q = (c as SVGGraphicsElement).getBBox(), A = Math.max(q.width, 1) * Math.max(q.height, 1);
      if (q.width < gw * 0.9 && (q.width > 0 || q.height > 0) && A > area) { area = A; best = c as SVGGraphicsElement; } } catch { /* not drawn */ } });
    if (best) el = best;
  }
  const b = el.getBBox(), m = el.getScreenCTM(), s = svg.getScreenCTM(); if (!m || !s) return null;
  const wide = b.width > 12 && b.width > b.height * 1.5 && el.tagName.toLowerCase() === "rect";
  const pt = new DOMPoint(wide ? b.x + b.width : b.x + b.width / 2, wide ? b.y + b.height / 2 : b.y).matrixTransform(m).matrixTransform(s.inverse());
  return { svg, p: [pt.x, pt.y] };
}

// ---------- drawing ----------
const colour = (ink = 0) => { const n = (((ink | 0) % 6) + 6) % 6 + 1; return `var(--c${n}-line, var(--c${n}))`; };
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
  let svg: SVGSVGElement | null = null, p: Pt | null = null;
  let label = String(a.at), value = "";
  const own = r?.anchor?.(a.at); if (own) { svg = viz.querySelector("svg"); p = own; }
  else { const m = findMark(viz, a.at, ctx.data); const t = m && pointOf(m.node); if (t) { svg = t.svg; p = t.p; label = m!.label; value = m!.value; } }
  if (!svg || !p) return null;
  // {label} and {value} are the mark's own words (what its tooltip says), so a note can quote the data without retyping it
  const text = a.text.replace(/\{label\}/g, label).replace(/\{value\}/g, value).replace(/\s+/g, " ").trim();
  const vb = svg.viewBox.baseVal, W = vb?.width || 600, H = vb?.height || 400, X0 = vb?.x || 0, Y0 = vb?.y || 0, k = W / 600;
  const size = Math.max(11, 14 * Math.min(1.2, k)), lines = wrap(text, W < 450 ? 20 : 26), lh = size * 1.22;
  const g = d3.select(svg).append("g").attr("class", "cr-n cr-addon").attr("pointer-events", "none"); markTone(g as any);
  const t = g.append("text").attr("class", "cr-n-hand").attr("x", 0).attr("y", 0).style("font-size", `${size}px`).style("font-weight", 500)
    .style("paint-order", "stroke").style("stroke", "var(--surface, var(--paper))").style("stroke-width", `${Math.max(3, size * 0.32)}px`).style("stroke-linejoin", "round"); // a halo of the card's colour, so the note reads over marks
  if (a.ink != null) t.style("fill", colour(a.ink));
  lines.forEach((s, i) => t.append("tspan").attr("x", 0).attr("dy", i ? lh : 0).text(s));
  const mb = (t.node() as SVGTextElement).getBBox(), tw = mb.width + 4, th = Math.max(mb.height, lines.length * lh);
  // what the note must not cover: text (never), and marks a little (not the bands and areas that span the chart)
  const texts: Box[] = [], marks: Box[] = [];
  const toSvg = (n: Element): Box | null => { try { const b = (n as SVGGraphicsElement).getBBox(), m = (n as SVGGraphicsElement).getScreenCTM(), s = svg!.getScreenCTM(); if (!m || !s || (!b.width && !b.height)) return null;
    const q0 = new DOMPoint(b.x, b.y).matrixTransform(m).matrixTransform(s.inverse()), q1 = new DOMPoint(b.x + b.width, b.y + b.height).matrixTransform(m).matrixTransform(s.inverse());
    return { x: Math.min(q0.x, q1.x), y: Math.min(q0.y, q1.y), w: Math.abs(q1.x - q0.x), h: Math.abs(q1.y - q0.y) }; } catch { return null; } };
  svg.querySelectorAll("text, rect, circle, ellipse, path, polygon").forEach((n) => {
    if (n.closest(".cr-addon")) return; const q = toSvg(n); if (!q) return;
    if (n.tagName.toLowerCase() === "text") { if (q.w * q.h < W * H * 0.2) texts.push(q); } else if (q.w * q.h < W * H * 0.06) marks.push(q); });
  const d = 64 * Math.max(0.8, k), ring: [number, number][] = [[1, -1], [-1, -1], [1.4, -0.4], [-1.4, -0.4], [0.3, -1.4], [-0.3, -1.4], [1, 0.9], [-1, 0.9], [1.5, 0.3], [-1.5, 0.3]];
  const cands = [...ring, ...ring.map(([x, y]) => [x * 1.8, y * 1.8] as [number, number]), ...ring.map(([x, y]) => [x * 2.8, y * 2.8] as [number, number])]; // near first, further out when crowded
  let best: { box: Box; anchor: "start" | "end"; score: number; hits: number } | null = null;
  for (const [cx, cy] of cands) {
    const right = cx >= 0, nx = p[0] + cx * d, ny = p[1] + cy * d;
    const box: Box = { x: right ? nx : nx - tw, y: cy < 0 ? ny - th : ny, w: tw, h: th };
    const out = Math.max(0, X0 + 2 - box.x) + Math.max(0, box.x + box.w - (X0 + W - 2)) + Math.max(0, Y0 + 2 - box.y) + Math.max(0, box.y + box.h - (Y0 + H - 2));
    const pad = { x: box.x - 6, y: box.y - 5, w: box.w + 12, h: box.h + 10 }; // a little air round the note
    const hits = texts.reduce((s, o) => s + overlap(pad, o), 0) + out * 50;
    const cover = marks.reduce((s, o) => s + overlap(box, o), 0);
    const score = hits * 1000 + cover * 4 + Math.hypot(cx, cy) * 30;
    if (!best || score < best.score) best = { box, anchor: right ? "start" : "end", score, hits };
  }
  if (best && best.hits > 0) { // the ring round the point is crowded: the nearest clear place anywhere in the drawing
    for (let y = Y0 + 4; y + th < Y0 + H - 2; y += 12) for (let x = X0 + 4; x + tw < X0 + W - 2; x += 12) {
      const box: Box = { x, y, w: tw, h: th }, pad = { x: x - 6, y: y - 5, w: tw + 12, h: th + 10 };
      if (texts.some((o) => overlap(pad, o) > 0)) continue;
      const cover = marks.reduce((s, o) => s + overlap(box, o), 0), dist = Math.hypot(x + tw / 2 - p[0], y + th / 2 - p[1]);
      const score = cover * 4 + dist * 2; if (best.hits > 0 || score < best.score) best = { box, anchor: x + tw / 2 >= p[0] ? "start" : "end", score, hits: 0 };
    }
  }
  if (!best || best.hits > 0) { g.remove(); return null; } // nowhere clear: no note rather than a note over the labels
  const b = best.box, tx = best.anchor === "start" ? b.x : b.x + b.w;
  t.attr("text-anchor", best.anchor).attr("x", tx).attr("y", b.y - mb.y).selectAll("tspan").attr("x", tx);
  // the arrow: from the note's edge nearest the point to just short of it
  const near: Pt = [Math.max(b.x, Math.min(p[0], b.x + b.w)), p[1] < b.y ? b.y - 5 : p[1] > b.y + b.h ? b.y + b.h + 5 : b.y + b.h / 2];
  if (near[1] === b.y + b.h / 2) near[0] = p[0] < b.x ? b.x - 6 : b.x + b.w + 6;
  const dx = p[0] - near[0], dy = p[1] - near[1], L = Math.hypot(dx, dy) || 1, to: Pt = [p[0] - (dx / L) * 4, p[1] - (dy / L) * 4];
  const arr = ctx.note.arrow(near, to, { in: g.node()!, ink: a.ink ?? "fg", curve: (to[0] > near[0]) === (to[1] > near[1]) ? -0.28 : 0.28, delay });
  if (!ctx.reduced) ctx.onEnter(() => t.style("opacity", 0).attr("transform", "translate(0,4)").transition().delay(delay + 640).duration(450).ease(d3.easeCubicOut).style("opacity", 1).attr("transform", "translate(0,0)"));
  return () => { g.remove(); arr.remove(); };
}

/** The title's underline: an overlay on the HTML title, measured from the words' own boxes, so it follows wraps and resizes. */
function underline(ctx: Ctx, a: Underline, delay: number): (() => void) | null {
  const frame = ctx.el.closest(".cr-frame, .cr-card"), title = frame?.querySelector(".cr-title") as HTMLElement | null;
  if (!title) return null;
  const text = title.textContent || "", at = text.toLowerCase().indexOf(a.words.trim().toLowerCase()); if (at < 0) return null;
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
export function drawAddons(ctx: Ctx, list: Addon[]): () => void {
  const frame = ctx.el.closest(".cr-frame, .cr-card");
  frame?.querySelectorAll(".cr-title .cr-u").forEach((n) => n.remove()); // a redraw replaces the last ones
  const stops: (() => void)[] = [];
  list.filter((a) => a.type === "underline").slice(0, 2).forEach((a) => { const s = underline(ctx, a as Underline, ctx.reduced ? 0 : 350); if (s) stops.push(s); });
  // the callout comes once the chart has drawn itself (most charts settle within a second)
  // measured once the chart has drawn itself and settled (its marks may grow or drop in), then the arrow draws and the note
  // fades in; under reduced motion, straight away (two frames, so marks placed in the first frame have arrived)
  let dead = false, timer = 0;
  const draw = (delay: number) => { if (dead || !ctx.el.isConnected) return;
    list.filter((a) => a.type === "callout").slice(0, 2).forEach((a, i) => { const s = callout(ctx, a as Callout, delay + i * 500); if (s) stops.push(s); }); };
  if (ctx.reduced) requestAnimationFrame(() => requestAnimationFrame(() => draw(0)));
  else ctx.onEnter(() => { timer = window.setTimeout(() => draw(0), 1100); });
  stops.push(() => clearTimeout(timer));
  return () => { dead = true; stops.forEach((f) => f()); };
}
