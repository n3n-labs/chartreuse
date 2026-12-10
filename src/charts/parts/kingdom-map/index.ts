import * as d3 from "d3";
import { createNoise2D } from "simplex-noise";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint, fillH } from "../../../lib/kit";

type Src = { source: string; share: number };
type Data = { year: number; sources: Src[] };

// A seeded random, so the land and its borders look the same on every visit.
const rng = (s: number) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)), ((s ^= s >>> 16) >>> 0) / 4294967296);

const render: ChartRender = (ctx) => {
  const { year, sources } = ctx.data as Data;
  const d = sources.slice().sort((a, b) => b.share - a.share);
  const total = d3.sum(d, (s) => s.share);
  if (!(total > 0)) throw new Error("nothing to draw: every share is zero");
  const f = num(ctx, "share"), realm = hint<string>(ctx, "realm");
  const ofAll = (v: number) => `${d3.format(".3~g")((v / (total || 1)) * 100)}% of the total`;
  // phones (docs/mobile.md): a 340-wide, taller island that fills the height it is given; names only where they fit (tap the rest)
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, H = narrow ? fillH(ctx, 340, 500, 640) : 430, g = ctx.svg(W, H), noise = createNoise2D(rng(11)), rand = rng(5);
  const cx = W / 2, cy = H / 2 + 6, rx = narrow ? 146 : 262, ry = narrow ? H / 2 - 50 : 172;
  // the continent: a noisy oval
  const coastPts: [number, number][] = d3.range(0, Math.PI * 2, Math.PI / 90).map((a) => {
    const k = 1 + 0.13 * noise(Math.cos(a) * 1.6, Math.sin(a) * 1.6) + 0.05 * noise(Math.cos(a) * 5, Math.sin(a) * 5);
    return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k];
  });
  // land cells on a 4px grid
  const S = 4, gw = Math.ceil(W / S), gh = Math.ceil(H / S);
  const land: number[] = [];
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) if (d3.polygonContains(coastPts, [i * S + S / 2, j * S + S / 2])) land.push(j * gw + i);
  // sites: one capital per source, then a weighted (power) diagram tuned until each area matches its share
  const sites = d.map((s, i) => { let x = 0, y = 0; do { x = cx + (rand() - 0.5) * rx * 1.6; y = cy + (rand() - 0.5) * ry * 1.5; } while (!d3.polygonContains(coastPts, [x, y])); return { ...s, i, x, y, w: 0, target: (s.share / total) * land.length }; });
  const owner = new Int16Array(gw * gh).fill(-1);
  const assign = () => { for (const c of land) { const px = (c % gw) * S + S / 2, py = Math.floor(c / gw) * S + S / 2; let best = 0, bd = Infinity;
    for (const s of sites) { const v = (px - s.x) ** 2 + (py - s.y) ** 2 - s.w; if (v < bd) { bd = v; best = s.i; } } owner[c] = best; } };
  for (let it = 0; it < 90; it++) {
    assign();
    const area = new Float64Array(sites.length), sx = new Float64Array(sites.length), sy = new Float64Array(sites.length);
    for (const c of land) { const o = owner[c]; area[o]++; sx[o] += (c % gw) * S + S / 2; sy[o] += Math.floor(c / gw) * S + S / 2; }
    const lr = 14 * (1 - it / 110);
    sites.forEach((s) => { if (area[s.i]) { s.x += (sx[s.i] / area[s.i] - s.x) * 0.5; s.y += (sy[s.i] / area[s.i] - s.y) * 0.5; } s.w += lr * (s.target - area[s.i]); });
  }
  assign();
  // each territory: blur its mask a little and contour it, so borders are soft and hand-drawn
  const contour = d3.contours().size([gw, gh]).thresholds([0.5]);
  const path = d3.geoPath(d3.geoIdentity().scale(S));
  const blur = (m: Float64Array) => { const o = new Float64Array(m.length); for (let j = 1; j < gh - 1; j++) for (let i = 1; i < gw - 1; i++) { let t = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) t += m[(j + b) * gw + i + a]; o[j * gw + i] = t / 9; } return o; };
  const terr = sites.map((s) => { const m = new Float64Array(gw * gh); let n = 0, mx = 0, my = 0;
    for (const c of land) if (owner[c] === s.i) { m[c] = 1; n++; mx += (c % gw) * S + S / 2; my += Math.floor(c / gw) * S + S / 2; }
    // the label sits at the cell farthest from any border (the territory's heart)
    let lx = mx / n, ly = my / n, bestD = -1;
    for (const c of land) if (owner[c] === s.i) { const i = c % gw, j = Math.floor(c / gw); let r = 1;
      while (r < 40) { let edge = false; for (const [a, b] of [[r, 0], [-r, 0], [0, r], [0, -r], [r, r], [-r, -r], [r, -r], [-r, r]]) { const k = (j + b) * gw + i + a; if (i + a < 0 || i + a >= gw || j + b < 0 || j + b >= gh || owner[k] !== s.i) { edge = true; break; } } if (edge) break; r++; }
      if (r > bestD) { bestD = r; lx = i * S + S / 2; ly = j * S + S / 2; } }
    return { ...s, d: path(contour(Array.from(blur(m)))[0] as any) || "", lx, ly, room: bestD * S, cells: n };
  });
  // Drawn as an old treasure map, cleaned up: aged parchment, brown ink coastlines with echo lines, hatched hills, a few
  // islands and anchors, faint rhumb lines and range rings, and a dotted trail from the open sea to an X on the crowned realm.
  // Every colour is the theme's own inks mixed into sepia, so it follows light, dark and any theme.
  const SEP = "color-mix(in oklab, var(--c2) 55%, var(--c5))";
  const INK = "color-mix(in oklab, var(--c2) 28%, var(--fg))";
  const PAPER = "color-mix(in oklab, var(--c5) 20%, var(--surface))";
  const n0 = Math.max(1, terr.length - 1);
  const col = (t: { i: number }) => `color-mix(in oklab, ${SEP} ${Math.round(70 - (t.i / n0) * 44)}%, var(--surface))`;
  const uid = Math.round(rand() * 1e9);
  const defs = g.append("defs");
  defs.append("clipPath").attr("id", `km-pg-${uid}`).append("rect").attr("width", W).attr("height", H).attr("rx", 14);
  // parchment, with stains and grain made by noise filters
  const stain = defs.append("filter").attr("id", `km-st-${uid}`).attr("x", 0).attr("y", 0).attr("width", "100%").attr("height", "100%");
  stain.append("feTurbulence").attr("type", "fractalNoise").attr("baseFrequency", 0.011).attr("numOctaves", 3).attr("seed", 7).attr("result", "n");
  stain.append("feColorMatrix").attr("in", "n").attr("type", "matrix").attr("values", "0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.4 1.25").attr("result", "a");
  stain.append("feFlood").style("flood-color", SEP).attr("result", "c");
  stain.append("feComposite").attr("in", "c").attr("in2", "a").attr("operator", "in");
  const grain = defs.append("filter").attr("id", `km-gr-${uid}`).attr("x", 0).attr("y", 0).attr("width", "100%").attr("height", "100%");
  grain.append("feTurbulence").attr("type", "fractalNoise").attr("baseFrequency", 0.9).attr("numOctaves", 2).attr("seed", 3).attr("result", "n");
  grain.append("feColorMatrix").attr("in", "n").attr("type", "matrix").attr("values", "0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.6 1").attr("result", "a");
  grain.append("feFlood").style("flood-color", INK).attr("result", "c");
  grain.append("feComposite").attr("in", "c").attr("in2", "a").attr("operator", "in");
  g.append("rect").attr("width", W).attr("height", H).attr("rx", 14).style("fill", PAPER);
  const vig = defs.append("radialGradient").attr("id", `km-vig-${uid}`).attr("cx", "50%").attr("cy", "48%").attr("r", "72%");
  vig.append("stop").attr("offset", "50%").style("stop-color", SEP).style("stop-opacity", 0);
  vig.append("stop").attr("offset", "100%").style("stop-color", SEP).style("stop-opacity", 0.45);
  g.append("rect").attr("width", W).attr("height", H).attr("rx", 14).style("fill", `url(#km-vig-${uid})`);
  g.append("rect").attr("width", W).attr("height", H).attr("rx", 14).attr("filter", `url(#km-st-${uid})`).style("opacity", 0.32).style("pointer-events", "none");
  // rhumb lines and range rings from a hub low on the right, as on a portolan chart
  const hubX = W * 0.82, hubY = H * 0.86;
  const rhumb = g.append("g").attr("clip-path", `url(#km-pg-${uid})`).style("pointer-events", "none").style("opacity", 0.32);
  d3.range(32).forEach((k) => { const a = (k / 32) * Math.PI * 2; rhumb.append("line").attr("x1", hubX).attr("y1", hubY).attr("x2", hubX + Math.cos(a) * 1200).attr("y2", hubY + Math.sin(a) * 1200).style("stroke", INK).attr("stroke-width", k % 4 ? 0.35 : 0.7); });
  [0.18, 0.4, 0.7].forEach((r) => rhumb.append("circle").attr("cx", hubX).attr("cy", hubY).attr("r", W * r).style("fill", "none").style("stroke", INK).attr("stroke-width", 0.8));
  [[W * 0.2, H * 0.18, 34], [W * 0.62, H * 0.12, 26]].forEach(([x, y, r]) => rhumb.append("circle").attr("cx", x).attr("cy", y).attr("r", r).style("fill", "none").style("stroke", INK).attr("stroke-dasharray", "3 4").style("opacity", 1.6));
  const coast = d3.line().curve(d3.curveCatmullRomClosed)(coastPts)!;
  const about = (k: number) => `translate(${cx},${cy}) scale(${k}) translate(${-cx},${-cy})`;
  // small islands offshore: decoration only (seeded noise), no data
  const isles = g.append("g").style("pointer-events", "none");
  const isle = (ix: number, iy: number, ir: number, seed: number) => { const nz = createNoise2D(rng(seed));
    const pts: [number, number][] = d3.range(0, Math.PI * 2, Math.PI / 24).map((a) => { const k = 1 + 0.38 * nz(Math.cos(a) * 1.4, Math.sin(a) * 1.4); return [ix + Math.cos(a) * ir * k, iy + Math.sin(a) * ir * 0.7 * k]; });
    if (pts.some((q) => d3.polygonContains(coastPts, q) || Math.hypot(q[0] - cx, (q[1] - cy) * rx / ry) < rx * 1.1 || q[0] < 8 || q[0] > W - 8 || q[1] < 8 || q[1] > H - 26)) return;
    const dd = d3.line().curve(d3.curveCatmullRomClosed)(pts)!;
    isles.append("path").attr("d", dd).style("fill", "none").style("stroke", INK).attr("stroke-width", 0.7).attr("transform", `translate(${ix},${iy}) scale(1.25) translate(${-ix},${-iy})`).style("opacity", 0.45);
    isles.append("path").attr("d", dd).style("fill", col({ i: Math.ceil(n0 / 2) })).style("stroke", INK).attr("stroke-width", 1.3); };
  const spots = narrow ? [[44, 58, 14], [60, H - 70, 12], [W - 50, H - 92, 13]] : [[70, 64, 22], [58, H - 82, 16], [W - 64, H - 70, 20], [W - 40, H / 2 + 10, 11], [W / 2 - 40, 26, 10], [W - 70, 52, 14]];
  spots.forEach(([x, y, r], k) => isle(x, y, r, 31 + k));
  const freeSea = (x: number, y: number) => !d3.polygonContains(coastPts, [x, y]) && Math.hypot(x - cx, (y - cy) * rx / ry) > rx * 1.2;
  const anchor = (x: number, y: number) => { const a = g.append("g").attr("transform", `translate(${x},${y})`).style("pointer-events", "none").style("fill", "none").style("stroke", INK).attr("stroke-width", 1.4).attr("stroke-linecap", "round").style("opacity", 0.8);
    a.append("circle").attr("cy", -7).attr("r", 2); a.append("path").attr("d", "M0,-5 V6 M-4,-2 H4 M-6,2 Q-6,7 0,7 Q6,7 6,2"); };
  (narrow ? [[28, H / 2], [W - 26, H / 2 + 40]] : [[36, H / 2 - 20], [W - 120, H - 34], [150, 34], [W - 30, H / 2 - 60]]).forEach(([x, y]) => { if (freeSea(x, y)) anchor(x, y); });
  // the coast: echo lines in the water, a soft shadow inside the shore, then a firm brown ink line
  [1.07, 1.035].forEach((k, j) => g.append("path").attr("d", coast).attr("transform", about(k)).style("fill", "none").style("stroke", INK).attr("stroke-width", 0.8).attr("stroke-dasharray", j ? "none" : "2 3").style("opacity", 0.5));
  g.append("path").attr("d", coast).style("fill", col({ i: n0 })).style("stroke", "none");
  const clipId = `km-${Math.round(rand() * 1e9)}`;
  g.append("clipPath").attr("id", clipId).append("path").attr("d", coast);
  const map = g.append("g").attr("clip-path", `url(#${clipId})`);
  const T = map.selectAll("g.t").data(terr).join("g").attr("class", "t");
  const fill = T.append("path").attr("d", (t) => t.d).style("fill", col).style("opacity", 1);
  // borders: dotted ink, like an old atlas
  T.append("path").attr("d", (t) => t.d).style("fill", "none").style("stroke", INK).attr("stroke-width", 1.1).attr("stroke-dasharray", "1.5 3").attr("stroke-linecap", "round").style("opacity", 0.8);
  // hatched hills, scattered where no name sits (decoration)
  const hills = map.append("g").style("pointer-events", "none").style("fill", "none").style("stroke", INK).attr("stroke-linecap", "round").attr("stroke-linejoin", "round");
  const hr = rng(19), placed: [number, number][] = [];
  for (let k = 0, tries = 0; k < (narrow ? 9 : 16) && tries < 400; tries++) { const c = land[Math.floor(hr() * land.length)], x = (c % gw) * S, y = Math.floor(c / gw) * S;
    if (terr.some((t) => Math.abs(x - t.lx) < 46 && y - t.ly > -34 && y - t.ly < 40) || placed.some(([px, py]) => Math.hypot(px - x, py - y) < 34) || !d3.polygonContains(coastPts, [x - 12, y + 6]) || !d3.polygonContains(coastPts, [x + 12, y + 6])) continue;
    placed.push([x, y]); k++; const s2 = 0.8 + hr() * 0.5;
    const h = hills.append("g").attr("transform", `translate(${x},${y}) scale(${s2})`).style("opacity", 0.55);
    h.append("path").attr("d", "M-11,5 L-4,-5 L1,1 L5,-3 L11,5").attr("stroke-width", 1.2);
    h.append("path").attr("d", "M-4,-5 L-2,4 M5,-3 L6,4 M-6,-2 L-5,4").attr("stroke-width", 0.6); }
  // inner shore shadow and the coastline
  map.append("path").attr("d", coast).style("fill", "none").style("stroke", INK).attr("stroke-width", 10).style("opacity", 0.12).style("pointer-events", "none");
  g.append("path").attr("d", coast).style("fill", "none").style("stroke", INK).attr("stroke-width", 1.8).attr("stroke-linejoin", "round");
  // aged grain over everything
  g.append("rect").attr("width", W).attr("height", H).attr("rx", 14).attr("filter", `url(#km-gr-${uid})`).style("opacity", 0.12).style("pointer-events", "none");
  // the trail: dotted, from the open sea to the crowned (largest) realm, where an X marks the spot
  const top = terr.find((t) => t.i === 0) || terr[0];
  const ang = Math.atan2((top.ly - cy) / ry, (top.lx - cx) / rx), far = 1.32;
  const from: [number, number] = [Math.max(16, Math.min(W - 16, cx + Math.cos(ang) * rx * far)), Math.max(16, Math.min(H - 30, cy + Math.sin(ang) * ry * far))];
  const end: [number, number] = [top.lx, top.ly + (top.room > 30 ? 32 : 26)];
  const mx = (from[0] + end[0]) / 2, my = (from[1] + end[1]) / 2, nx = -(end[1] - from[1]), ny = end[0] - from[0], nl = Math.hypot(nx, ny) || 1;
  const trailD = `M${from[0]},${from[1]} Q${mx + (nx / nl) * 46},${my + (ny / nl) * 46} ${end[0]},${end[1]}`;
  const trail = g.append("path").attr("d", trailD).style("fill", "none").style("stroke", INK).attr("stroke-width", 3).attr("stroke-linecap", "round").attr("stroke-dasharray", "0.1 7.5").style("pointer-events", "none");
  const xMark = g.append("g").attr("transform", `translate(${end[0]},${end[1]})`).style("pointer-events", "none");
  xMark.append("circle").attr("r", 12).style("fill", "none").style("stroke", INK).attr("stroke-dasharray", "2 3");
  xMark.append("path").attr("d", "M-7,-7 L7,7 M7,-7 L-7,7").style("stroke", INK).attr("stroke-width", 3.6).attr("stroke-linecap", "round");
  // capitals and names, typed by code
  const name = (t: (typeof terr)[number]) => (t.source.startsWith("Oil") ? "Oil & other" : t.source);
  const fits = (t: (typeof terr)[number]) => !narrow || name(t).length * (t.room > 30 ? 10.5 : 8.5) <= 2 * t.room + 18;
  const lab = g.append("g").selectAll("g").data(terr.filter(fits)).join("g").attr("transform", (t) => `translate(${t.lx},${t.ly})`).style("pointer-events", "none");
  lab.filter((t) => t.i === 0).append("path").attr("d", "M-9,-16 L-9,-24 L-4.5,-20 L0,-27 L4.5,-20 L9,-24 L9,-16Z").style("fill", PAPER).style("stroke", INK).attr("stroke-width", 1.1);
  lab.append("text").attr("class", "lab").attr("text-anchor", "middle").attr("y", 0).style("font-weight", 700).style("fill", "var(--fg)").style("font-size", (t) => `${t.room > 30 ? 15 : 12}px`).style("letter-spacing", "0.08em").text((t) => name(t).toUpperCase());
  lab.append("text").attr("class", "v").attr("text-anchor", "middle").attr("y", (t) => (t.room > 30 ? 16 : 13)).style("font-size", "11px").text((t) => f.short(t.share));
  g.append("text").attr("class", "lab").attr("x", 14).attr("y", H - 14).style("font-style", "italic").text(`${realm ? `The Realm of ${realm}` : "The Realm"}, ${year}`);

  const info = (t: (typeof terr)[number]) => ({ label: t.source, value: f(t.share), note: `${f.format === "percent" ? "" : `${ofAll(t.share)} · `}rank ${t.i + 1} of ${terr.length} in ${year}` });
  bind(ctx, T, info, (t) => t.i);
  T.on("pointerenter.hl", (_e, t) => fill.style("opacity", (o) => (o === t ? 1 : 0.55))).on("pointerleave.hl", () => fill.style("opacity", 1));
  // territories spread out from their capitals, biggest kingdom first; then the trail is walked and the X lands with a bounce
  ctx.onEnter(() => {
    if (ctx.reduced) return;
    T.each(function (t) { const id = `${clipId}-${t.i}`; const c = map.append("clipPath").attr("id", id).append("circle").attr("cx", t.lx).attr("cy", t.ly).attr("r", 0);
      d3.select(this).attr("clip-path", `url(#${id})`); c.transition().delay(t.i * 160).duration(dur(ctx, 900)).ease(d3.easeCubicOut).attr("r", 420).on("start", () => ctx.sound.pop(t.i)).on("end", () => d3.select(this).attr("clip-path", null)); });
    lab.style("opacity", 0).transition().delay((t) => t.i * 160 + 400).duration(dur(ctx, 400)).style("opacity", 1);
    const after = terr.length * 160 + 500, right = end[0] >= from[0];
    const mask = defs.append("clipPath").attr("id", `km-tr-${uid}`).append("rect").attr("x", right ? -10 : W + 10).attr("y", -10).attr("width", 0).attr("height", H + 20);
    trail.attr("clip-path", `url(#km-tr-${uid})`);
    (right ? mask : mask.attr("x", W + 10)).transition().delay(after).duration(dur(ctx, 1100)).ease(d3.easeCubicInOut).attr("x", -10).attr("width", W + 20).on("end", () => trail.attr("clip-path", null));
    xMark.attr("transform", `translate(${end[0]},${end[1]}) scale(0)`).transition().delay(after + 1050).duration(dur(ctx, 700)).ease(d3.easeElasticOut.amplitude(1.1).period(0.35)).attr("transform", `translate(${end[0]},${end[1]}) scale(1)`).on("start", () => ctx.sound.done?.());
  });
};
export default render;
