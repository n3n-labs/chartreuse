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
  const total = d3.sum(d, (s) => s.share), f = num(ctx, "share"), realm = hint<string>(ctx, "realm");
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

  // the sea: faint ripple lines
  const sea = g.append("g").style("opacity", 0.5);
  d3.range(14, H, 22).forEach((y, k) => sea.append("path").attr("d", `M${(k % 2) * 11 + 4},${y} ` + d3.range(0, W, 22).map((x) => `q5.5,-4 11,0 t11,0`).join(" ")).style("fill", "none").style("stroke", "var(--grid)").attr("stroke-width", 1));
  const coast = d3.line().curve(d3.curveCatmullRomClosed)(coastPts)!;
  g.append("path").attr("d", coast).style("fill", "none").style("stroke", ctx.ink(1)).attr("stroke-width", 9).style("opacity", 0.12);
  g.append("path").attr("d", coast).style("fill", "var(--surface)").style("stroke", "var(--muted)").attr("stroke-width", 1.4);
  const clipId = `km-${Math.round(rand() * 1e9)}`;
  g.append("clipPath").attr("id", clipId).append("path").attr("d", coast);
  const map = g.append("g").attr("clip-path", `url(#${clipId})`);
  const T = map.selectAll("g.t").data(terr).join("g").attr("class", "t");
  const fill = T.append("path").attr("d", (t) => t.d).style("fill", col).style("opacity", 0.82);
  // borders: dashed, like an old atlas
  T.append("path").attr("d", (t) => t.d).style("fill", "none").style("stroke", "var(--surface)").attr("stroke-width", 2.2);
  T.append("path").attr("d", (t) => t.d).style("fill", "none").style("stroke", "var(--fg)").attr("stroke-width", 0.8).attr("stroke-dasharray", "1 3").style("opacity", 0.55);
  g.append("path").attr("d", coast).style("fill", "none").style("stroke", "var(--fg-2)").attr("stroke-width", 1.2);
  // capitals and names, typed by code
  const name = (t: (typeof terr)[number]) => (t.source.startsWith("Oil") ? "Oil & other" : t.source);
  const fits = (t: (typeof terr)[number]) => !narrow || name(t).length * (t.room > 30 ? 10.5 : 8.5) <= 2 * t.room + 18;
  const lab = g.append("g").selectAll("g").data(terr.filter(fits)).join("g").attr("transform", (t) => `translate(${t.lx},${t.ly})`).style("pointer-events", "none");
  lab.filter((t) => t.i === 0).append("path").attr("d", "M-9,-16 L-9,-24 L-4.5,-20 L0,-27 L4.5,-20 L9,-24 L9,-16Z").style("fill", "var(--surface)").style("stroke", "var(--fg)").attr("stroke-width", 1);
  lab.filter((t) => t.i > 0).append("path").attr("d", "M-5,-14 L-5,-20 L-2.5,-17.5 L0,-21 L2.5,-17.5 L5,-20 L5,-14Z").style("fill", "var(--surface)").style("opacity", 0.9);
  lab.append("text").attr("class", "lab").attr("text-anchor", "middle").attr("y", 0).style("font-weight", 700).style("fill", "var(--fg)").style("font-size", (t) => `${t.room > 30 ? 15 : 12}px`).style("letter-spacing", "0.06em").text((t) => name(t).toUpperCase());
  lab.append("text").attr("class", "v").attr("text-anchor", "middle").attr("y", (t) => (t.room > 30 ? 16 : 13)).style("font-size", "11px").text((t) => f.short(t.share));
  // a compass rose
  const rose = g.append("g").attr("transform", `translate(${W - 34},${36})`).style("opacity", 0.7);
  rose.append("path").attr("d", "M0,-18 L4,0 L0,18 L-4,0Z M-18,0 L0,4 L18,0 L0,-4Z").style("fill", "none").style("stroke", "var(--muted)");
  rose.append("text").attr("y", -22).attr("text-anchor", "middle").style("font-size", "10px").text("N");
  g.append("text").attr("class", "lab").attr("x", 12).attr("y", H - 12).style("font-style", "italic").text(`${realm ? `The Realm of ${realm}` : "The Realm"}, ${year}`);

  const info = (t: (typeof terr)[number]) => ({ label: t.source, value: f(t.share), note: `${f.format === "percent" ? "" : `${ofAll(t.share)} · `}rank ${t.i + 1} of ${terr.length} in ${year}` });
  bind(ctx, T, info, (t) => t.i);
  T.on("pointerenter.hl", (_e, t) => fill.style("opacity", (o) => (o === t ? 1 : 0.45))).on("pointerleave.hl", () => fill.style("opacity", 0.82));
  ctx.play(terr.length, (i) => { fill.style("opacity", (o) => (o.i === i ? 1 : 0.35)); ctx.detail(info(terr[i])); }, terr.map((t) => t.source));
  // territories spread out from their capitals, biggest kingdom first
  ctx.onEnter(() => {
    if (ctx.reduced) return;
    T.each(function (t) { const id = `${clipId}-${t.i}`; const c = map.append("clipPath").attr("id", id).append("circle").attr("cx", t.lx).attr("cy", t.ly).attr("r", 0);
      d3.select(this).attr("clip-path", `url(#${id})`); c.transition().delay(t.i * 160).duration(dur(ctx, 900)).ease(d3.easeCubicOut).attr("r", 420).on("start", () => ctx.sound.pop(t.i)).on("end", () => d3.select(this).attr("clip-path", null)); });
    lab.style("opacity", 0).transition().delay((t) => t.i * 160 + 400).duration(dur(ctx, 400)).style("opacity", 1);
  });
};
export default render;
