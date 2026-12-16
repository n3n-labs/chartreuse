import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, clip, dur, fillH, hint, num } from "../../../lib/kit";

type Row = { word: string; count: number };
type Placed = Row & { rank: number; text: string; size: number; cap: string; capSize: number; cx: number; cy: number; dx: number; base: number; capY: number; w: number; h: number };

const render: ChartRender = (ctx) => {
  const f = num(ctx, "count");
  // a word's lettering covers an area in proportion to its count (size ∝ √count), never a tuned ramp; a word that would be too
  // small to read at that scale is left out, and the drawing says how many were
  const sums = d3.rollup((ctx.data as Row[]).filter((d) => d.count > 0), (v) => d3.sum(v, (d) => d.count), (d) => String(d.word)); // a word given twice counts once, added up
  const all = Array.from(sums, ([word, count]) => ({ word, count })).sort((a, b) => b.count - a.count), top = all[0];
  if (!top) throw new Error("No word has a count above zero, so there is nothing to draw");
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, H = narrow ? fillH(ctx, W, 400, 640) : 380, FOOT = 20, min = narrow ? 16 : 11.5, most = narrow ? 36 : 150, tap = narrow ? 26 : 0;
  const g = ctx.svg(W, H), cloud = g.append("g"), foot = g.append("text").attr("class", "lab").attr("x", W / 2).attr("y", H - 4).attr("text-anchor", "middle").style("font-size", "11px").style("fill", "var(--muted)");
  // a second word to read the top one against (hints.compare), in the text colour with its own number
  const want = hint<string>(ctx, "compare")?.toLowerCase(), pair = want ? all.find((d) => d !== top && d.word.toLowerCase() === want) : undefined;

  const pen = document.createElement("canvas").getContext("2d")!;
  const layout = (): Placed[] => {
    const probe = cloud.append("text").attr("class", "lab").text("a"), fam = getComputedStyle(probe.node()!).fontFamily; probe.remove();
    pen.font = `700 100px ${fam}`;
    const size1 = all.slice(0, most).map((d, rank) => { const text = clip(d.word, 24), m = pen.measureText(text); return { ...d, rank, text, w: m.width / 100, up: Math.max(0.5, m.actualBoundingBoxAscent / 100, narrow ? (m.fontBoundingBoxAscent / 100) * 0.92 : 0), down: Math.max(0, m.actualBoundingBoxDescent / 100, narrow ? (m.fontBoundingBoxDescent / 100) * 0.92 : 0) }; });
    const RH = H - FOOT, r0 = Math.sqrt(top.count);
    const place = (k: number): { done: Placed[]; full: boolean } => {
      const done: Placed[] = [];
      for (const q of size1) {
        const size = k * Math.sqrt(q.count); if (size < min) break;
        const says = q.rank === 0 || q.word === pair?.word, cap = says ? f(q.count) : "", capSize = Math.max(12, size * 0.2), capW = cap.length * capSize * 0.6, pad = 2 + size * 0.07;
        const tw = q.w * size, w = Math.max(tw, capW) + pad * 2, ink = (q.up + q.down) * size + (cap ? capSize * 1.5 : 0) + pad * 2, h = Math.max(tap, ink); // phones: a word's space is at least a fingertip tall
        // out along an ellipse shaped like the frame, until a clear spot
        let spot: [number, number] | null = null;
        for (let t = 0; t < 2600; t++) {
          const a = t * 0.21 + q.rank * 2.4, r = t * 0.0192, cx = W / 2 + Math.cos(a) * r * (W / 50), cy = RH / 2 + Math.sin(a) * r * (RH / 50);
          if (cx - w / 2 < 0 || cx + w / 2 > W || cy - h / 2 < 0 || cy + h / 2 > RH) { if (q.rank === 0) break; continue; }
          if (done.some((o) => Math.abs(o.cx - cx) < (o.w + w) / 2 && Math.abs(o.cy - cy) < (o.h + h) / 2)) continue;
          spot = [cx, cy]; break;
        }
        if (!spot) return { done, full: false };
        const base = -ink / 2 + pad + q.up * size;
        done.push({ word: q.word, count: q.count, rank: q.rank, text: q.text, size, cap, capSize, cx: spot[0], cy: spot[1], dx: -tw / 2, base, capY: base + q.down * size + capSize * 1.25, w, h });
      }
      return { done, full: true };
    };
    // the largest scale at which every readable word finds a place
    // start where the words' boxes could fill the frame at all, so no time goes on scales that can't fit
    const room = (q: number) => d3.sum(size1, (d) => { const z = q * Math.sqrt(d.count); return z < min ? 0 : d.w * z * Math.max(tap, (d.up + d.down) * z); });
    let k = Math.min((W * 0.74) / size1[0].w, RH * 0.42) / r0; while (room(k) > W * RH * 0.62) k *= 0.96;
    let best = place(k);
    for (let i = 0; i < 60 && !best.full; i++) { k *= 0.96; const next = place(k); if (next.full || next.done.length >= best.done.length) best = next; }
    return best.done;
  };

  const rankWord = (i: number) => (i === 0 ? "the most used" : `number ${i + 1} of ${all.length}`);
  const info = (d: Placed) => ({ label: d.word, value: f(d.count), note: d.rank === 0 ? rankWord(0) : `${rankWord(d.rank)}; “${top.word}” comes up ${(top.count / d.count).toFixed(1)}× as often` });
  const at = (d: Placed, s = 1) => `translate(${d.cx},${d.cy}) scale(${s})`;
  const draw = () => {
    const words = layout(), left = all.length - words.length;
    const G = cloud.selectAll<SVGGElement, Placed>("g.w").data(words, (d) => d.word).join((e) => { const n = e.append("g").attr("class", "w"); n.append("rect").attr("class", "hit").style("fill", "transparent"); n.append("text").attr("class", "lab word"); return n; }).attr("transform", (d) => at(d)).style("opacity", 1);
    G.select("rect.hit").attr("x", (d) => -d.w / 2).attr("y", (d) => -d.h / 2).attr("width", (d) => d.w).attr("height", (d) => d.h);
    const tone = (d: Placed) => (d.rank === 0 ? ctx.ink(0) : d.word === pair?.word ? "var(--fg)" : "var(--muted)");
    G.select<SVGTextElement>("text.word").attr("x", (d) => d.dx).attr("y", (d) => d.base).style("font-size", (d) => `${d.size.toFixed(2)}px`).style("font-weight", 700).style("fill", tone).text((d) => d.text);
    G.selectAll<SVGTextElement, Placed>("text.v").data((d) => (d.cap ? [d] : [])).join("text").attr("class", "v").attr("text-anchor", "middle").attr("y", (d) => d.capY).style("font-size", (d) => `${d.capSize.toFixed(2)}px`).style("fill", tone).text((d) => d.cap);
    bind(ctx, G, info, (d) => d.rank % 8);
    foot.text(left > 0 ? `${left} rarer ${left === 1 ? "word" : "words"} left out` : "");
    return G;
  };
  let G = draw(), gone = false;
  // the words were measured in the fallback font if the page's font is still loading: lay out again once it is here
  if (document.fonts?.status === "loading") document.fonts.ready.then(() => { if (gone || !cloud.node()?.isConnected) return; G.interrupt(); G = draw(); });

  ctx.onEnter(() => {
    // the most used word lands first, then the others settle round it in order of rank
    const first = dur(ctx, 600), each = dur(ctx, 420), gap = Math.min(16, 1500 / G.size());
    // the small ones slide in rather than grow: redrawing this many words at a new size every frame is slow
    const from = (d: Placed) => (d.rank ? `translate(${d.cx + (d.cx - W / 2) * 0.08},${d.cy + (d.cy - H / 2) * 0.08}) scale(1)` : at(d, 0.7));
    G.style("opacity", 0).attr("transform", from)
      .transition().duration((d) => (d.rank ? each : first)).delay((d) => (d.rank ? first * 0.8 + d.rank * gap : 0)).ease(d3.easeCubicOut)
      .style("opacity", 1).attr("transform", (d) => at(d)).on("end.s", (d) => { if (!d.rank) ctx.sound.land(0.6, { x: 0.5 }); });
  });
  return () => { gone = true; };
};
export default render;
