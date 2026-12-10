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
  const col = (t: { i: number; source: string }) => (t.i < 6 ? ctx.ink(t.i) : ctx.rest);

  // Drawn like a treasure map in a 2D cartoon: flat parchment, rhumb lines from a compass rose, a bold coastline with
  // echoing water lines, a few small islands, and a dotted trail that walks the capitals from the biggest realm to the smallest.
  const uid = Math.round(rand() * 1e9);
  const defs = g.append("defs");
  const vig = defs.append("radialGradient").attr("id", `km-vig-${uid}`).attr("cx", "50%").attr("cy", "48%").attr("r", "75%");
  vig.append("stop").attr("offset", "55%").style("stop-color", "var(--surface)").style("stop-opacity", 0);
  vig.append("stop").attr("offset", "100%").style("stop-color", ctx.ink(4)).style("stop-opacity", 0.22);
  g.append("rect").attr("width", W).attr("height", H).attr("rx", 14).style("fill", "var(--surface)");
  g.append("rect").attr("width", W).attr("height", H).attr("rx", 14).style("fill", `url(#km-vig-${uid})`);
  // rhumb lines and range rings, centred on the compass rose
  const roseX = narrow ? W - 40 : W - 58, roseY = narrow ? 46 : 58, roseR = narrow ? 24 : 34;
  defs.append("clipPath").attr("id", `km-pg-${uid}`).append("rect").attr("width", W).attr("height", H).attr("rx", 14);
  const rhumb = g.append("g").attr("clip-path", `url(#km-pg-${uid})`).style("opacity", 0.35).style("pointer-events", "none");
  d3.range(16).forEach((k) => { const a = (k / 16) * Math.PI * 2; rhumb.append("line").attr("x1", roseX).attr("y1", roseY).attr("x2", roseX + Math.cos(a) * 900).attr("y2", roseY + Math.sin(a) * 900).style("stroke", "var(--line)").attr("stroke-width", k % 2 ? 0.6 : 1); });
  [W * 0.42, W * 0.78].forEach((r) => rhumb.append("circle").attr("cx", roseX).attr("cy", roseY).attr("r", r).style("fill", "none").style("stroke", "var(--line)").attr("stroke-dasharray", "4 5"));
  // small islands offshore: decoration only (seeded noise), no data
  const isles = g.append("g").style("pointer-events", "none");
  const isle = (ix: number, iy: number, ir: number, seed: number) => { const nz = createNoise2D(rng(seed));
    const pts: [number, number][] = d3.range(0, Math.PI * 2, Math.PI / 24).map((a) => { const k = 1 + 0.35 * nz(Math.cos(a) * 1.4, Math.sin(a) * 1.4); return [ix + Math.cos(a) * ir * k, iy + Math.sin(a) * ir * 0.7 * k]; });
    if (pts.some((q) => d3.polygonContains(coastPts, q) || q[0] < 8 || q[0] > W - 8 || q[1] < 8 || q[1] > H - 26)) return;
    const dd = d3.line().curve(d3.curveCatmullRomClosed)(pts)!;
    isles.append("path").attr("d", dd).style("fill", "none").style("stroke", ctx.ink(0)).attr("stroke-width", 7).style("opacity", 0.12);
    isles.append("path").attr("d", dd).attr("transform", "translate(2,3)").style("fill", "var(--fg)").style("opacity", 0.08);
    isles.append("path").attr("d", dd).style("fill", "var(--hl)").style("stroke", "var(--fg-2)").attr("stroke-width", 1.4); };
  const spots = narrow ? [[44, 58, 14], [60, H - 70, 12], [W - 50, H - 92, 13]] : [[70, 64, 22], [58, H - 82, 16], [W - 64, H - 70, 20], [W - 40, H / 2 + 10, 11], [W / 2 - 40, 26, 10]];
  spots.forEach(([x, y, r], k) => isle(x, y, r, 31 + k));
  // anchors where there is open sea
  const anchor = (x: number, y: number) => { const a = g.append("g").attr("transform", `translate(${x},${y})`).style("opacity", 0.55).style("pointer-events", "none").style("fill", "none").style("stroke", "var(--fg-2)").attr("stroke-width", 1.3).attr("stroke-linecap", "round");
    a.append("circle").attr("cy", -7).attr("r", 2); a.append("path").attr("d", "M0,-5 V6 M-4,-2 H4 M-6,2 Q-6,7 0,7 Q6,7 6,2"); };
  const freeSea = (x: number, y: number) => !d3.polygonContains(coastPts, [x, y]) && Math.hypot(x - cx, (y - cy) * rx / ry) > rx * 1.22;
  (narrow ? [[28, H / 2], [W - 26, H / 2 + 40]] : [[36, H / 2 - 20], [W - 120, H - 34], [150, 34]]).forEach(([x, y]) => { if (freeSea(x, y)) anchor(x, y); });
  // waves: small cartoon swells that bob gently
  const waves = g.append("g").style("pointer-events", "none");
  const wavePts = (narrow ? [[30, 110], [W - 60, 150], [40, H - 130], [W - 30, H - 40]] : [[130, 110], [96, H - 40], [W - 150, 120], [W - 40, H - 140], [230, H - 22], [W / 2 + 120, 22]]).filter(([x, y]) => freeSea(x, y));
  const wv = waves.selectAll("path").data(wavePts).join("path").attr("transform", ([x, y]) => `translate(${x},${y})`).attr("d", "M-10,0 q5,-5 10,0 q5,-5 10,0").style("fill", "none").style("stroke", ctx.ink(0)).attr("stroke-width", 1.6).attr("stroke-linecap", "round").style("opacity", 0.55);
  const coast = d3.line().curve(d3.curveCatmullRomClosed)(coastPts)!;
  // water lines echo the coast, then a soft drop shadow, then the land
  [26, 16, 8].forEach((w, k) => g.append("path").attr("d", coast).style("fill", "none").style("stroke", ctx.ink(0)).attr("stroke-width", w).attr("stroke-linejoin", "round").style("opacity", 0.07 + k * 0.03));
  g.append("path").attr("d", coast).attr("transform", "translate(4,6)").style("fill", "var(--fg)").style("opacity", 0.1);
  g.append("path").attr("d", coast).style("fill", "var(--surface)").style("stroke", "var(--muted)").attr("stroke-width", 1.4);
  const clipId = `km-${Math.round(rand() * 1e9)}`;
  g.append("clipPath").attr("id", clipId).append("path").attr("d", coast);
  const map = g.append("g").attr("clip-path", `url(#${clipId})`);
  const T = map.selectAll("g.t").data(terr).join("g").attr("class", "t");
  const fill = T.append("path").attr("d", (t) => t.d).style("fill", col).style("opacity", 0.82);
  // borders: dashed, like an old atlas
  T.append("path").attr("d", (t) => t.d).style("fill", "none").style("stroke", "var(--surface)").attr("stroke-width", 2.2);
  T.append("path").attr("d", (t) => t.d).style("fill", "none").style("stroke", "var(--fg)").attr("stroke-width", 0.8).attr("stroke-dasharray", "1 3").style("opacity", 0.55);
  g.append("path").attr("d", coast).style("fill", "none").style("stroke", "var(--fg)").attr("stroke-width", 2.4).attr("stroke-linejoin", "round").style("opacity", 0.85);
  // the trail: dotted, from the open sea to the crowned (largest) realm, where an X marks the spot
  const top = terr.find((t) => t.i === 0) || terr[0];
  const ang = Math.atan2((top.ly - cy) / ry, (top.lx - cx) / rx), far = 1.32;
  const from: [number, number] = [Math.max(16, Math.min(W - 16, cx + Math.cos(ang) * rx * far)), Math.max(16, Math.min(H - 30, cy + Math.sin(ang) * ry * far))];
  const end: [number, number] = [top.lx, top.ly + (top.room > 30 ? 32 : 26)];
  const mx = (from[0] + end[0]) / 2, my = (from[1] + end[1]) / 2, nx = -(end[1] - from[1]), ny = end[0] - from[0], nl = Math.hypot(nx, ny) || 1;
  const trailD = `M${from[0]},${from[1]} Q${mx + (nx / nl) * 46},${my + (ny / nl) * 46} ${end[0]},${end[1]}`;
  const trailPts = [from, end];
  const trail = g.append("path").attr("d", trailD).style("fill", "none").style("stroke", "var(--fg)").attr("stroke-width", 2.8).attr("stroke-linecap", "round").attr("stroke-dasharray", "0.1 7").style("opacity", 0.75).style("pointer-events", "none");
  // a little ship where the trail sets out
  const ship = g.append("g").attr("transform", `translate(${from[0]},${from[1]})`).style("pointer-events", "none");
  ship.append("path").attr("d", "M-11,0 L11,0 L7,6 L-7,6Z").style("fill", "var(--fg-2)").style("stroke", "var(--fg)").attr("stroke-width", 1).attr("stroke-linejoin", "round");
  ship.append("path").attr("d", "M0,-1 V-17 M0,-16 L9,-4 L0,-4Z").style("fill", "var(--surface)").style("stroke", "var(--fg)").attr("stroke-width", 1.1).attr("stroke-linejoin", "round");
  ship.append("path").attr("d", "M0,-17 L-6,-14 L0,-12").style("fill", ctx.ink(1)).style("stroke", "none");
  const xMark = g.append("g").attr("transform", `translate(${end[0]},${end[1]})`).style("pointer-events", "none");
  xMark.append("circle").attr("r", 11).style("fill", "none").style("stroke", "var(--fg)").attr("stroke-dasharray", "2 3").style("opacity", 0.6);
  xMark.append("path").attr("d", "M-6,-6 L6,6 M6,-6 L-6,6").style("stroke", "var(--fg)").attr("stroke-width", 3.4).attr("stroke-linecap", "round");
  // capitals and names, typed by code
  const name = (t: (typeof terr)[number]) => (t.source.startsWith("Oil") ? "Oil & other" : t.source);
  const fits = (t: (typeof terr)[number]) => !narrow || name(t).length * (t.room > 30 ? 10.5 : 8.5) <= 2 * t.room + 18;
  const lab = g.append("g").selectAll("g").data(terr.filter(fits)).join("g").attr("transform", (t) => `translate(${t.lx},${t.ly})`).style("pointer-events", "none");
  lab.filter((t) => t.i === 0).append("path").attr("d", "M-9,-16 L-9,-24 L-4.5,-20 L0,-27 L4.5,-20 L9,-24 L9,-16Z").style("fill", "var(--surface)").style("stroke", "var(--fg)").attr("stroke-width", 1);
  lab.filter((t) => t.i > 0).append("path").attr("d", "M-5,-14 L-5,-20 L-2.5,-17.5 L0,-21 L2.5,-17.5 L5,-20 L5,-14Z").style("fill", "var(--surface)").style("opacity", 0.9);
  lab.append("text").attr("class", "lab").attr("text-anchor", "middle").attr("y", 0).style("font-weight", 700).style("fill", "var(--fg)").style("font-size", (t) => `${t.room > 30 ? 15 : 12}px`).style("letter-spacing", "0.06em").text((t) => name(t).toUpperCase());
  lab.append("text").attr("class", "v").attr("text-anchor", "middle").attr("y", (t) => (t.room > 30 ? 16 : 13)).style("font-size", "11px").text((t) => f.short(t.share));
  // a compass rose: an eight-point star in a ring, with N, E, S and W
  const rose = g.append("g").attr("transform", `translate(${roseX},${roseY})`).style("pointer-events", "none");
  const spin = rose.append("g");
  spin.append("circle").attr("r", roseR).style("fill", "var(--surface)").style("stroke", "var(--fg-2)").attr("stroke-width", 1.2);
  spin.append("circle").attr("r", roseR - 4).style("fill", "none").style("stroke", "var(--fg-2)").attr("stroke-dasharray", "1 3");
  const star = (r: number, w: number, a0: number) => d3.range(4).map((k) => { const a = a0 + (k * Math.PI) / 2, c = Math.cos(a), s2 = Math.sin(a), pc = Math.cos(a + Math.PI / 2), ps = Math.sin(a + Math.PI / 2);
    return `M0,0 L${pc * w},${ps * w} L${c * r},${s2 * r}Z M0,0 L${-pc * w},${-ps * w} L${c * r},${s2 * r}Z`; }).join(" ");
  spin.append("path").attr("d", star(roseR * 0.72, roseR * 0.12, Math.PI / 4)).style("fill", "var(--muted)").style("opacity", 0.7);
  spin.append("path").attr("d", star(roseR * 1.05, roseR * 0.16, -Math.PI / 2)).style("fill", "var(--fg-2)").style("stroke", "var(--surface)").attr("stroke-width", 0.6);
  spin.append("circle").attr("r", 2.6).style("fill", "var(--surface)").style("stroke", "var(--fg)");
  ([["N", 0, -1], ["E", 1, 0], ["S", 0, 1], ["W", -1, 0]] as const).forEach(([t, x, y]) => rose.append("text").attr("class", "lab").attr("x", x * (roseR + 9)).attr("y", y * (roseR + 9) + 4).attr("text-anchor", "middle").style("font-size", "11px").style("font-weight", 700).text(t));
  g.append("text").attr("class", "lab").attr("x", 12).attr("y", H - 12).style("font-style", "italic").text(`${realm ? `The Realm of ${realm}` : "The Realm"}, ${year}`);

  const info = (t: (typeof terr)[number]) => ({ label: t.source, value: f(t.share), note: `${f.format === "percent" ? "" : `${ofAll(t.share)} · `}rank ${t.i + 1} of ${terr.length} in ${year}` });
  bind(ctx, T, info, (t) => t.i);
  T.on("pointerenter.hl", (_e, t) => fill.style("opacity", (o) => (o === t ? 1 : 0.45))).on("pointerleave.hl", () => fill.style("opacity", 0.82));
  // territories spread out from their capitals, biggest kingdom first
  ctx.onEnter(() => {
    if (ctx.reduced) return;
    T.each(function (t) { const id = `${clipId}-${t.i}`; const c = map.append("clipPath").attr("id", id).append("circle").attr("cx", t.lx).attr("cy", t.ly).attr("r", 0);
      d3.select(this).attr("clip-path", `url(#${id})`); c.transition().delay(t.i * 160).duration(dur(ctx, 900)).ease(d3.easeCubicOut).attr("r", 420).on("start", () => ctx.sound.pop(t.i)).on("end", () => d3.select(this).attr("clip-path", null)); });
    lab.style("opacity", 0).transition().delay((t) => t.i * 160 + 400).duration(dur(ctx, 400)).style("opacity", 1);
    // the compass swings and settles like a spring; then the trail is walked and the X lands with a bounce
    spin.attr("transform", "rotate(-160)").transition().duration(dur(ctx, 1400)).ease(d3.easeElasticOut.amplitude(1).period(0.45)).attr("transform", "rotate(0)");
    const len = 1, after = terr.length * 160 + 500;
    if (len) { const mask = defs.append("clipPath").attr("id", `km-tr-${uid}`).append("rect").attr("x", -10).attr("y", -10).attr("width", 0).attr("height", H + 20);
      trail.attr("clip-path", `url(#km-tr-${uid})`);
      const xs = trailPts.map((q) => q[0]), goesRight = xs[xs.length - 1] >= xs[0];
      if (goesRight) mask.transition().delay(after).duration(dur(ctx, 1100)).ease(d3.easeCubicInOut).attr("width", W + 20).on("end", () => trail.attr("clip-path", null));
      else mask.attr("x", W + 10).transition().delay(after).duration(dur(ctx, 1100)).ease(d3.easeCubicInOut).attr("x", -10).attr("width", W + 20).on("end", () => trail.attr("clip-path", null)); }
    xMark.attr("transform", `translate(${end[0]},${end[1]}) scale(0)`).transition().delay(after + 1050).duration(dur(ctx, 700)).ease(d3.easeElasticOut.amplitude(1.1).period(0.35)).attr("transform", `translate(${end[0]},${end[1]}) scale(1)`).on("start", () => ctx.sound.done?.());
  });
  // the swells bob, quietly, until the chart goes away
  let raf = 0; const t0 = performance.now();
  if (!ctx.reduced) { const bob = (t: number) => { wv.attr("transform", ([x, y], k) => `translate(${x},${y + Math.sin((t - t0) / 700 + k * 1.7) * 2})`);
      ship.attr("transform", `translate(${from[0]},${from[1] + Math.sin((t - t0) / 600) * 1.6}) rotate(${Math.sin((t - t0) / 900) * 4})`); raf = requestAnimationFrame(bob); }; raf = requestAnimationFrame(bob); }
  return () => cancelAnimationFrame(raf);
};
export default render;
