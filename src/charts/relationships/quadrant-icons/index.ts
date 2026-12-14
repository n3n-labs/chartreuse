import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, domainFor, hint, fillH, clip } from "../../../lib/kit";
import { noteStyles } from "../../../lib/annotate";

// A quadrant chart whose points are small line icons, each with its name hand-written beside it.
// `icon` per row: a name from ICONS below, or the row's own SVG (shape elements only, cleaned by iconShapes); anything else draws a plain dot.

// Icons from Lucide (https://lucide.dev), ISC licence, (c) Lucide contributors: 24x24 stroke icons copied as plain SVG, so the
// chart needs no icon package. Add another by name here, or put its SVG in the row.
export const ICONS: Record<string, string> = {
  beef: '<path d="M16.4 13.7A6.5 6.5 0 1 0 6.28 6.6c-1.1 3.13-.78 3.9-3.18 6.08A3 3 0 0 0 5 18c4 0 8.4-1.8 11.4-4.3"/><path d="m18.5 6 2.19 4.5a6.48 6.48 0 0 1-2.29 7.2C15.4 20.2 11 22 7 22a3 3 0 0 1-2.68-1.66L2.4 16.5"/><circle cx="12.5" cy="8.5" r="2.5"/>',
  ham: '<path d="M13.144 21.144A7.274 10.445 45 1 0 2.856 10.856"/><path d="M13.144 21.144A7.274 4.365 45 0 0 2.856 10.856a7.274 4.365 45 0 0 10.288 10.288"/><path d="M16.565 10.435 18.6 8.4a2.501 2.501 0 1 0 1.65-4.65 2.5 2.5 0 1 0-4.66 1.66l-2.024 2.025"/><path d="m8.5 16.5-1-1"/>',
  drumstick: '<path d="M15.4 15.63a7.875 6 135 1 1 6.23-6.23 4.5 3.43 135 0 0-6.23 6.23"/><path d="m8.29 12.71-2.6 2.6a2.5 2.5 0 1 0-1.65 4.65A2.5 2.5 0 1 0 8.7 18.3l2.59-2.59"/>',
  fish: '<path d="M6.5 12c.94-3.46 4.94-6 8.5-6 3.56 0 6.06 2.54 7 6-.94 3.47-3.44 6-7 6s-7.56-2.53-8.5-6Z"/><path d="M18 12v.5"/><path d="M16 17.93a9.77 9.77 0 0 1 0-11.86"/><path d="M7 10.67C7 8 5.58 5.97 2.73 5.5c-1 1.5-1 5 .23 6.5-1.24 1.5-1.24 5-.23 6.5C5.58 18.03 7 16 7 13.33"/><path d="M10.46 7.26C10.2 5.88 9.17 4.24 8 3h5.8a2 2 0 0 1 1.98 1.67l.23 1.4"/><path d="m16.01 17.93-.23 1.4A2 2 0 0 1 13.8 21H9.5a5.96 5.96 0 0 0 1.49-3.98"/>',
  shrimp: '<path d="M11 12h.01"/><path d="M13 22c.5-.5 1.12-1 2.5-1-1.38 0-2-.5-2.5-1"/><path d="M14 2a3.28 3.28 0 0 1-3.227 1.798l-6.17-.561A2.387 2.387 0 1 0 4.387 8H15.5a1 1 0 0 1 0 13 1 1 0 0 0 0-5H12a7 7 0 0 1-7-7V8"/><path d="M14 8a8.5 8.5 0 0 1 0 8"/><path d="M16 16c2 0 4.5-4 4-6"/>',
  egg: '<path d="M12 22c6.23-.05 7.87-5.57 7.5-10-.36-4.34-3.95-9.96-7.5-10-3.55.04-7.14 5.66-7.5 10-.37 4.43 1.27 9.95 7.5 10z"/>',
  milk: '<path d="M8 2h8"/><path d="M9 2v2.789a4 4 0 0 1-.672 2.219l-.656.984A4 4 0 0 0 7 10.212V20a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2v-9.789a4 4 0 0 0-.672-2.219l-.656-.984A4 4 0 0 1 15 4.788V2"/><path d="M7 15a6.472 6.472 0 0 1 5 0 6.47 6.47 0 0 0 5 0"/>',
  coffee: '<path d="M10 2v2"/><path d="M14 2v2"/><path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/><path d="M6 2v2"/>',
  candy: '<path d="M10 7v10.9"/><path d="M14 6.1V17"/><path d="M16 7V3a1 1 0 0 1 1.707-.707 2.5 2.5 0 0 0 2.152.717 1 1 0 0 1 1.131 1.131 2.5 2.5 0 0 0 .717 2.152A1 1 0 0 1 21 8h-4"/><path d="M16.536 7.465a5 5 0 0 0-7.072 0l-2 2a5 5 0 0 0 0 7.07 5 5 0 0 0 7.072 0l2-2a5 5 0 0 0 0-7.07"/><path d="M8 17v4a1 1 0 0 1-1.707.707 2.5 2.5 0 0 0-2.152-.717 1 1 0 0 1-1.131-1.131 2.5 2.5 0 0 0-.717-2.152A1 1 0 0 1 3 16h4"/>',
  nut: '<path d="M12 4V2"/><path d="M5 10v4a7.004 7.004 0 0 0 5.277 6.787c.412.104.802.292 1.102.592L12 22l.621-.621c.3-.3.69-.488 1.102-.592A7.003 7.003 0 0 0 19 14v-4"/><path d="M12 4C8 4 4.5 6 4 8c-.243.97-.919 1.952-2 3 1.31-.082 1.972-.29 3-1 .54.92.982 1.356 2 2 1.452-.647 1.954-1.098 2.5-2 .595.995 1.151 1.427 2.5 2 1.31-.621 1.862-1.058 2.5-2 .629.977 1.162 1.423 2.5 2 1.209-.548 1.68-.967 2-2 1.032.916 1.683 1.157 3 1-1.297-1.036-1.758-2.03-2-3-.5-2-4-4-8-4Z"/>',
  wheat: '<path d="M2 22 16 8"/><path d="M3.47 12.53 5 11l1.53 1.53a3.5 3.5 0 0 1 0 4.94L5 19l-1.53-1.53a3.5 3.5 0 0 1 0-4.94Z"/><path d="M7.47 8.53 9 7l1.53 1.53a3.5 3.5 0 0 1 0 4.94L9 15l-1.53-1.53a3.5 3.5 0 0 1 0-4.94Z"/><path d="M11.47 4.53 13 3l1.53 1.53a3.5 3.5 0 0 1 0 4.94L13 11l-1.53-1.53a3.5 3.5 0 0 1 0-4.94Z"/><path d="M20 2h2v2a4 4 0 0 1-4 4h-2V6a4 4 0 0 1 4-4Z"/><path d="M11.47 17.47 13 19l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L5 19l1.53-1.53a3.5 3.5 0 0 1 4.94 0Z"/><path d="M15.47 13.47 17 15l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L9 15l1.53-1.53a3.5 3.5 0 0 1 4.94 0Z"/><path d="M19.47 9.47 21 11l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L13 11l1.53-1.53a3.5 3.5 0 0 1 4.94 0Z"/>',
  bean: '<path d="M10.165 6.598C9.954 7.478 9.64 8.36 9 9c-.64.64-1.521.954-2.402 1.165A6 6 0 0 0 8 22c7.732 0 14-6.268 14-14a6 6 0 0 0-11.835-1.402Z"/><path d="M5.341 10.62a4 4 0 1 0 5.279-5.28"/>',
  apple: '<path d="M12 20.94c1.5 0 2.75 1.06 4 1.06 3 0 6-8 6-12.22A4.91 4.91 0 0 0 17 5c-2.22 0-4 1.44-5 2-1-.56-2.78-2-5-2a4.9 4.9 0 0 0-5 4.78C2 14 5 22 8 22c1.25 0 2.5-1.06 4-1.06Z"/><path d="M10 2c1 .5 2 2 2 5"/>',
  banana: '<path d="M4 13c3.5-2 8-2 10 2a5.5 5.5 0 0 1 8 5"/><path d="M5.15 17.89c5.52-1.52 8.65-6.89 7-12C11.55 4 11.5 2 13 2c3.22 0 5 5.5 5 8 0 6.5-4.2 12-10.49 12C5.11 22 2 22 2 20c0-1.5 1.14-1.55 3.15-2.11Z"/>',
  carrot: '<path d="M2.27 21.7s9.87-3.5 12.73-6.36a4.5 4.5 0 0 0-6.36-6.37C5.77 11.84 2.27 21.7 2.27 21.7zM8.64 14l-2.05-2.04M15.34 15l-2.46-2.46"/><path d="M22 9s-1.33-2-3.5-2C16.86 7 15 9 15 9s1.33 2 3.5 2S22 9 22 9z"/><path d="M15 2s-2 1.33-2 3.5S15 9 15 9s2-1.84 2-3.5C17 3.33 15 2 15 2z"/>',
  wine: '<path d="M8 22h8"/><path d="M7 10h10"/><path d="M12 15v7"/><path d="M12 15a5 5 0 0 0 5-5c0-2-.5-4-2-8H9c-1.5 4-2 6-2 8a5 5 0 0 0 5 5Z"/>',
  citrus: '<path d="M21.66 17.67a1.08 1.08 0 0 1-.04 1.6A12 12 0 0 1 4.73 2.38a1.1 1.1 0 0 1 1.61-.04z"/><path d="M19.65 15.66A8 8 0 0 1 8.35 4.34"/><path d="m14 10-5.5 5.5"/><path d="M14 17.85V10H6.15"/>',
};

export type Shape = { tag: string; attrs: Record<string, string> };
const TAGS = new Set(["path", "circle", "rect", "line", "polyline", "polygon", "ellipse"]);
const ATTRS = new Set(["d", "cx", "cy", "r", "rx", "ry", "x", "y", "width", "height", "x1", "y1", "x2", "y2", "points"]);
const NUMS = /^[-+0-9.eE,\s]*$/, PATH = /^[-+0-9.eE,\sMmLlHhVvCcSsQqTtAaZz]*$/;
/** An icon's shapes and box: a name from ICONS, the row's own SVG markup, or a bare path `d`. Only the seven shape elements
 *  with plain geometry attributes survive (no script, events, styles, links or references; at most 8,000 characters and
 *  40 shapes); null draws the plain dot. */
export function iconShapes(icon: unknown): { shapes: Shape[]; box: [number, number, number, number] } | null {
  if (typeof icon !== "string" || !icon.trim()) return null;
  const s = Object.prototype.hasOwnProperty.call(ICONS, icon.trim().toLowerCase()) ? ICONS[icon.trim().toLowerCase()] : icon.trim();
  if (s.length > 8000) return null;
  if (!s.includes("<")) return /^[Mm]/.test(s) && PATH.test(s) ? { shapes: [{ tag: "path", attrs: { d: s } }], box: [0, 0, 24, 24] } : null;
  let box: [number, number, number, number] = [0, 0, 24, 24];
  const vb = /<svg\b[^>]*\bviewBox\s*=\s*["']([^"']+)["']/i.exec(s);
  if (vb) { const v = vb[1].trim().split(/[\s,]+/).map(Number); if (v.length === 4 && v.every(Number.isFinite) && v[2] > 0 && v[3] > 0) box = v as typeof box; }
  const shapes: Shape[] = [];
  for (const m of s.matchAll(/<\s*([a-zA-Z]+)\b([^>]*)>/g)) {
    const tag = m[1].toLowerCase(); if (!TAGS.has(tag)) continue;
    const attrs: Record<string, string> = {};
    for (const a of m[2].matchAll(/([a-zA-Z0-9_:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
      const k = a[1], v = a[2] ?? a[3] ?? "";
      if (ATTRS.has(k) && (k === "d" ? PATH : NUMS).test(v)) attrs[k] = v;
    }
    if (Object.keys(attrs).length) shapes.push({ tag, attrs });
    if (shapes.length >= 40) break;
  }
  return shapes.length ? { shapes, box } : null;
}

export type Box = { x: number; y: number; w: number; h: number };
const over = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
type Side = "right" | "left" | "below" | "above";
export type Placed = { text: string; x: number; y: number; box: Box; side: Side; clear: boolean } | null;
/** Every icon gets its name beside it and none is dropped: to the right, else the left (so it flips near the right edge),
 *  nudged up or down, then below or above; then shortened with an ellipsis; last, the spot that overlaps least.
 *  `measure` gives a text's width in the label font; `r` is the icon's radius; labels stay inside `bounds`. `fold` (past
 *  the documented item count) leaves out, as null, a name that finds no clear spot, so the reader can still tap it. */
export function placeLabels(items: { name: string; x: number; y: number }[], o: { fs: number; r: number; measure: (s: string) => number; bounds: Box; taken?: Box[]; maxChars?: number; fold?: boolean }): Placed[] {
  const { fs, r, measure, bounds } = o, h = fs * 1.2, gap = 3;
  const taken: Box[] = [...(o.taken ?? []), ...items.map((p) => ({ x: p.x - r, y: p.y - r, w: 2 * r, h: 2 * r }))];
  const inside = (b: Box) => b.x >= bounds.x && b.y >= bounds.y && b.x + b.w <= bounds.x + bounds.w && b.y + b.h <= bounds.y + bounds.h;
  const spots = (p: { x: number; y: number }, w: number) => {
    const out: { side: Side; box: Box }[] = [];
    for (const dy of [0, -0.55, 0.55, -1.1, 1.1]) {
      out.push({ side: "right", box: { x: p.x + r + gap, y: p.y - h / 2 + dy * h, w, h } });
      out.push({ side: "left", box: { x: p.x - r - gap - w, y: p.y - h / 2 + dy * h, w, h } });
    }
    out.push({ side: "below", box: { x: p.x - w / 2, y: p.y + r + 1, w, h } }, { side: "above", box: { x: p.x - w / 2, y: p.y - r - 1 - h, w, h } });
    return out;
  };
  // crowded icons first, so the ones with room to spare take what is left
  const near = (p: { x: number; y: number }) => items.filter((q) => Math.hypot(q.x - p.x, q.y - p.y) < 70).length;
  const order = items.map((p, i) => ({ p, i, n: near(p) })).sort((a, b) => b.n - a.n || a.i - b.i);
  const out: Placed[] = new Array(items.length);
  for (const { p, i } of order) {
    const cut = (k: number) => clip(p.name, k).replace(/\s+…$/, "…");
    const full = o.maxChars ? cut(o.maxChars) : p.name;
    const texts = [full]; for (let k = full.length - 2; k >= 6; k -= 2) texts.push(cut(k));
    let best: Placed = null, bestCost = Infinity;
    for (const text of texts) {
      const w = measure(text);
      for (const s of spots(p, w)) {
        const b = s.box, ok = inside(b), cost = taken.reduce((c, t) => c + over(t, b), 0);
        if (ok && cost === 0) { best = { text, x: b.x, y: b.y + h * 0.78, box: b, side: s.side, clear: true }; break; }
        // fallback: the least overlap, beside the icon and at full length where it can be, inside the bounds
        const pen = cost + (ok ? 0 : 1e6) + (s.side === "right" || s.side === "left" ? 0 : 50) + (text === full ? 0 : 10);
        if (pen < bestCost) { bestCost = pen; best = { text, x: b.x, y: b.y + h * 0.78, box: b, side: s.side, clear: false }; }
      }
      if (best?.clear) break;
    }
    if (o.fold && !best?.clear) { out[i] = null; continue; }
    out[i] = best; if (best) taken.push(best.box);
  }
  return out;
}

type Row = { food: string; icon?: string; land: number; emissions: number };
// The four corners, clockwise from top right. Ink order follows this list.
// Corner names come from meta hints (q1Name, q1Note … q4Name, q4Note); without them, plain "high/low" names.
const QIDS = ["both", "xonly", "neither", "yonly"];
const HAND = 'var(--f-hand, "Shantell Sans", "Comic Neue", "Segoe Print", cursive)';

const render: ChartRender = (ctx) => {
  noteStyles(); // loads the theme's hand font where the page hasn't
  const d = ctx.data as Row[];
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide drawing that fills the height it is given
  const W = narrow ? 340 : 600, H = narrow ? fillH(ctx, 340, 500) : 480, M = { t: 34, r: 14, b: 40, l: 40 }, g = ctx.svg(W, H);
  const fx = num(ctx, "land"), fy = num(ctx, "emissions");
  const desc = (f: typeof fx, k: string) => (f.field as { description?: string } | undefined)?.description || k;
  // each axis: log when the data spans more than 30 times, with the split (the median item) at the plot's centre so the
  // four corners are the same size: the axis reaches as far past the split on both sides as the data does on its wider side
  const axis = (vals: number[], k: "land" | "emissions", padK: number) => {
    const lo = d3.min(vals)!, hi = d3.max(vals)!, log = lo > 0 && hi / lo > 30, m = d3.median(vals)!;
    if (log) { const t = Math.max(Math.log10(m / lo), Math.log10(hi / m)) || 1; return { log, m, dom: [m / 10 ** (t * (1 + padK)), m * 10 ** (t * (1 + padK))], data: [m / 10 ** t, m * 10 ** t] }; }
    const [a0, a1] = domainFor(ctx, vals, k, { zero: false }), hw = Math.max(m - a0, a1 - m) || 1;
    return { log, m, dom: [m - hw * (1 + padK), m + hw * (1 + padK)], data: [m - hw, m + hw] };
  };
  const ax = axis(d.map((r) => r.land), "land", 0.1), ay = axis(d.map((r) => r.emissions), "emissions", 0.42);
  const x = (ax.log ? d3.scaleLog() : d3.scaleLinear()).domain(ax.dom).range([M.l, W - M.r]);
  const y = (ay.log ? d3.scaleLog() : d3.scaleLinear()).domain(ay.dom).range([H - M.b, M.t]); // headroom above and below for the corner names
  const mx = ax.m, my = ay.m;
  const Q = QIDS.map((id, i) => ({ id, name: hint<string>(ctx, `q${i + 1}Name`) ?? ["High, high", "High, low", "Low, low", "Low, high"][i], hint: hint<string>(ctx, `q${i + 1}Note`) ?? "" }));
  const qOf = (r: Row) => (r.land >= mx ? (r.emissions >= my ? 0 : 1) : r.emissions >= my ? 3 : 2);
  const n = Q.map((_q, i) => d.filter((r) => qOf(r) === i).length);
  const cx = x(mx), cy = y(my), top = y(ay.data[1]), bot = y(ay.data[0]), L = M.l, R = W - M.r;
  // corner panels, faintly tinted
  const panels: [number, number, number, number][] = [[cx, top, R, cy], [cx, cy, R, bot], [L, cy, cx, bot], [L, top, cx, cy]];
  const pan = g.append("g").selectAll("rect").data(panels).join("rect").attr("x", (p) => p[0]).attr("y", (p) => p[1]).attr("width", (p) => p[2] - p[0]).attr("height", (p) => p[3] - p[1])
    .style("fill", (_p, i) => ctx.ink(i)).style("opacity", 0.06);
  // ticks: 1-3-10 steps on a log axis, plain nice steps otherwise
  const ticks = (s: d3.ScaleContinuousNumeric<number, number>, log: boolean, k: number) => { const [a, b] = s.domain(); return log ? d3.range(Math.floor(Math.log10(a)), Math.ceil(Math.log10(b)) + 1).flatMap((e) => [10 ** e, 3 * 10 ** e]).filter((v) => v >= a && v <= b) : s.ticks(k); };
  const xt = ticks(x, ax.log, 6), yt = ticks(y, ay.log, 5).filter((v) => y(v) >= top - 1 && y(v) <= bot + 1);
  g.append("g").selectAll("text").data(xt.length > (narrow ? 4 : 7) ? xt.filter((_v, i) => i % 2 === 0) : xt).join("text").attr("class", "v").attr("x", (v) => x(v)).attr("y", H - M.b + 18).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text((v) => fx.short(v));
  const ytShown = yt.length > 5 ? yt.filter((_v, i) => i % 2 === 0) : yt;
  g.append("g").selectAll("text").data(ytShown).join("text").attr("class", "v").attr("x", M.l - 6).attr("y", (v) => y(v) + 3).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text((v) => fy.short(v));
  // axis names from the fields' descriptions (arrows apart, so the words are the meta's own)
  g.append("text").attr("x", R).attr("y", H - 4).attr("text-anchor", "end").style("font-size", "11px").text(ax.log ? "(log) →" : "→");
  g.append("text").attr("x", R - (ax.log ? 48 : 14)).attr("y", H - 4).attr("text-anchor", "end").style("font-size", "11px").text(narrow ? desc(fx, "land").split(", ")[0] : desc(fx, "land"));
  g.append("text").attr("x", 6).attr("y", 12).style("font-size", "11px").text(ay.log ? "↑ (log)" : "↑");
  g.append("text").attr("x", ay.log ? 52 : 18).attr("y", 12).style("font-size", "11px").text(narrow ? desc(fy, "emissions").split(", ")[0] : desc(fy, "emissions"));
  // the crosshair
  const vline = g.append("line").attr("x1", cx).attr("x2", cx).attr("y1", top).attr("y2", bot).style("stroke", "var(--muted)").attr("stroke-dasharray", "3 4");
  const hline = g.append("line").attr("x1", L).attr("x2", R).attr("y1", cy).attr("y2", cy).style("stroke", "var(--muted)").attr("stroke-dasharray", "3 4");
  // corner labels (also buttons)
  // in the headroom above and below the data, clear of the icons at its edges
  const yTop = M.t + 12, yBot = H - M.b - 16;
  const corner = [[R - 4, yTop, "end"], [R - 4, yBot, "end"], [L + 4, yBot, "start"], [L + 4, yTop, "start"]] as const;
  const cl = g.append("g").selectAll("g").data(Q).join("g").attr("transform", (_q, i) => `translate(${corner[i][0]},${corner[i][1]})`).style("cursor", "pointer");
  const cname = cl.append("text").attr("text-anchor", (_q, i) => corner[i][2]).style("font-size", "13px").style("font-weight", 700).style("fill", (_q, i) => ctx.ink(i)).text((q) => q.name);
  cl.append("text").attr("class", "v").attr("y", (_q, i) => (i === 1 || i === 2 ? -15 : 14)).attr("text-anchor", (_q, i) => corner[i][2]).style("font-size", "10px").text((_q, i) => `${n[i]} of ${d.length}`);
  // icons: a soft tinted disc, the icon's strokes in its corner's line shade (Lucide's 1.75 stroke, round ends), and an
  // invisible 36 px tap target around it
  // past 30 items (the documented range) icons shrink with the crowd and names without room show on tap
  const many = d.length > 30, S = (narrow ? 22 : 24) * (many ? Math.max(0.6, Math.sqrt(30 / d.length)) : 1), RAD = S * 0.66, HIT = 18 * Math.max(1, W / ctx.width);
  // icons that would cover each other are eased apart a little (never across a split line, at most one icon's width
  // from the true point, which keeps a small dot and a hair line back to it)
  const pos = d.map((r) => ({ tx: x(r.land), ty: y(r.emissions), x: x(r.land), y: y(r.emissions) })), minD = RAD * 1.9, maxOff = RAD * 1.3;
  for (let it = 0; it < 80; it++) {
    let moved = false;
    for (let i = 0; i < pos.length; i++) for (let j = i + 1; j < pos.length; j++) {
      const a = pos[i], b = pos[j]; let dx = b.x - a.x, dy = b.y - a.y; const dd = Math.hypot(dx, dy);
      if (dd >= minD) continue;
      if (dd < 1e-6) { dx = Math.cos(i + j); dy = Math.sin(i + j); } else { dx /= dd; dy /= dd; }
      const push = (minD - Math.max(dd, 1e-6)) / 2 * 0.6; a.x -= dx * push; a.y -= dy * push; b.x += dx * push; b.y += dy * push; moved = true;
    }
    for (const p of pos) {
      const ox = p.x - p.tx, oy = p.y - p.ty, o = Math.hypot(ox, oy); if (o > maxOff) { p.x = p.tx + (ox / o) * maxOff; p.y = p.ty + (oy / o) * maxOff; }
      // stay on the true point's side of both split lines, and inside the plot
      p.x = p.tx >= cx ? Math.max(p.x, cx + 2) : Math.min(p.x, cx - 2); p.y = p.ty <= cy ? Math.min(p.y, cy - 2) : Math.max(p.y, cy + 2);
      p.x = Math.max(L + 4, Math.min(R - 4, p.x));
    }
    if (!moved) break;
  }
  const px = (r: Row) => pos[d.indexOf(r)].x, py = (r: Row) => pos[d.indexOf(r)].y;
  const shifted = d.filter((_r, i) => Math.hypot(pos[i].x - pos[i].tx, pos[i].y - pos[i].ty) > 3).map((r) => pos[d.indexOf(r)]);
  const tether = g.append("g").style("pointer-events", "none");
  tether.selectAll("line").data(shifted).join("line").attr("x1", (p) => p.tx).attr("y1", (p) => p.ty).attr("x2", (p) => p.x).attr("y2", (p) => p.y).style("stroke", "var(--muted)").attr("stroke-width", 0.75);
  tether.selectAll("circle").data(shifted).join("circle").attr("cx", (p) => p.tx).attr("cy", (p) => p.ty).attr("r", 1.6).style("fill", "var(--muted)");
  const marks = g.append("g").selectAll("g").data(d).join("g").attr("class", "cr-icon").attr("transform", (r) => `translate(${px(r)},${py(r)})`);
  marks.append("circle").attr("r", HIT).style("fill", "transparent");
  marks.append("circle").attr("r", RAD).style("fill", (r) => `color-mix(in oklab, ${ctx.ink(qOf(r))} 18%, var(--surface))`).style("stroke", (r) => ctx.line(qOf(r))).style("stroke-opacity", 0.4).attr("stroke-width", 0.75);
  marks.append("g").style("pointer-events", "none").each(function (r) {
    const ic = iconShapes(r.icon), el = d3.select(this);
    if (!ic) { el.append("circle").attr("r", S * 0.24).style("fill", ctx.ink(qOf(r))); return; }
    const [bx, by, bw, bh] = ic.box, side = Math.max(bw, bh), k = (S * 0.8) / side;
    const inner = el.append("g").attr("transform", `scale(${k}) translate(${-bx - bw / 2},${-by - bh / 2})`)
      .style("fill", "none").style("stroke", ctx.line(qOf(r))).attr("stroke-width", (1.75 * side) / 24).attr("stroke-linecap", "round").attr("stroke-linejoin", "round");
    for (const s of ic.shapes) { const e = inner.append(s.tag); for (const [a, v] of Object.entries(s.attrs)) e.attr(a, v); }
  });
  bind(ctx, marks, (r) => ({ label: r.food, value: `${fy(r.emissions)} · ${fx(r.land)}`, note: Q[qOf(r)].name }), qOf);
  // names, hand-written beside every icon in the theme's hand font with a paper halo: 13 px, and on phones at least 11 CSS px
  // (11.5 with many items, 13 with few), whatever the screen's scale
  const fs = narrow ? (d.length > 12 ? 11.5 : 13) * Math.max(1, W / ctx.width) : 13;
  const lab = g.append("g").style("pointer-events", "none").selectAll("text").data(d).join("text").attr("class", "lab cr-hand-lab")
    .style("font-family", HAND).style("font-size", `${fs}px`).style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", 3.5).style("stroke-linejoin", "round");
  // widths measured in the same font, size and class as the labels
  const probe = g.append("text").attr("class", "lab").style("font-family", HAND).style("font-size", `${fs}px`).style("visibility", "hidden").attr("aria-hidden", "true");
  const width = (t: SVGTextElement) => { try { return t.getComputedTextLength(); } catch { return 0; } };
  const measure = (s: string) => { probe.text(s); return width(probe.node() as SVGTextElement) || s.length * fs * 0.6; };
  const foldNote = g.append("text").attr("class", "v").attr("x", R).attr("y", 27).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)");
  const layout = () => {
    const taken = cname.nodes().map((t, i) => { const w = width(t as SVGTextElement) || Q[i].name.length * 7.6, c = corner[i]; return { x: c[2] === "end" ? c[0] - w : c[0], y: i === 1 || i === 2 ? c[1] - 27 : c[1] - 12, w, h: 30 }; });
    taken.push(...ytShown.map((v) => ({ x: 0, y: y(v) - 9, w: M.l - 2, h: 14 }))); // the y axis's numbers
    const placed = placeLabels(d.map((r) => ({ name: r.food, x: px(r), y: py(r) })), { fs, r: RAD, measure, taken, maxChars: narrow ? 16 : 28, fold: many, bounds: { x: 2, y: M.t, w: W - 4, h: H - M.b - M.t } });
    lab.attr("x", (_r, i) => placed[i]?.x ?? 0).attr("y", (_r, i) => placed[i]?.y ?? 0).text((_r, i) => placed[i]?.text ?? "");
    const left = placed.filter((p) => !p).length;
    foldNote.text(left ? `${left} more names on tap` : "");
  };
  layout();
  // measure again once the hand font has loaded (the first pass may use a fallback with other widths)
  if (typeof document !== "undefined" && document.fonts && document.fonts.status !== "loaded") document.fonts.ready.then(() => { if ((probe.node() as Element).isConnected) layout(); });
  const show = (i: number | null) => { marks.style("opacity", (r) => (i == null || qOf(r) === i ? 1 : 0.15)); pan.style("opacity", (_p, j) => (i === j ? 0.16 : 0.06)); lab.style("opacity", (r) => (i == null || qOf(r) === i ? 1 : 0.15)); };
  cl.on("pointerenter", (_e, q) => { const i = Q.indexOf(q); show(i); ctx.sound.highlight(i); ctx.detail({ label: q.name, value: `${n[i]} of ${d.length}`, note: q.hint || undefined }); }).on("pointerleave", () => show(null));
  // motion: the crosshair draws, then each icon pops in a little nearer the centre and drifts out to its place; names follow
  ctx.onEnter(() => {
    const ms = dur(ctx, 900), at = dur(ctx, 350), each = dur(ctx, 40);
    vline.attr("y2", top).transition().duration(dur(ctx, 450)).attr("y2", bot);
    hline.attr("x2", L).transition().duration(dur(ctx, 450)).attr("x2", R);
    marks.attr("transform", (r) => `translate(${cx + (px(r) - cx) * 0.8},${cy + (py(r) - cy) * 0.8}) scale(0.01)`)
      .transition().delay((_r, i) => at + i * each).duration(ms).ease(d3.easeBackOut.overshoot(1.4))
      .attr("transform", (r) => `translate(${px(r)},${py(r)}) scale(1)`);
    tether.style("opacity", 0).transition().delay(at + d.length * each + ms * 0.6).duration(dur(ctx, 400)).style("opacity", 1);
    lab.style("opacity", 0).transition().delay(at + d.length * each + ms * 0.6).duration(dur(ctx, 400)).style("opacity", 1);
    if (!ctx.reduced) ctx.sound.appear({ dur: d.length * 40 + 900, at: 350, kind: "scatter" });
  });
};
export default render;
