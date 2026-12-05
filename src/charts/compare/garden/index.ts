import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num } from "../../../lib/kit";

type Row = { country: string; code: string; total: number } & Record<string, number>;
const OLD = ["gold", "silver", "bronze"]; // the example's series keep their order; a buyer's own number keys follow

const render: ChartRender = (ctx) => {
  const raw = ctx.data as Row[], names: Record<string, string> = (ctx.meta as any).hints?.names ?? {};
  // the series: every number key bar the total, the example's first; the first sets the flowers, the total (or their sum) the height
  const KEYS = [...new Set(raw.flatMap((r) => Object.keys(r).filter((k) => k !== "country" && k !== "code" && k !== "total" && typeof r[k] === "number")))].sort((a, b) => (OLD.indexOf(a) + 1 || 99) - (OLD.indexOf(b) + 1 || 99));
  const K0 = KEYS[0], REST = KEYS.slice(1);
  const d = raw.map((r) => { const o: any = { ...r }; KEYS.forEach((k) => (o[k] = Math.max(0, +o[k] || 0))); o.total = typeof r.total === "number" ? Math.max(0, r.total) : d3.sum(KEYS, (k) => o[k]); return o as Row; });
  const low = (k: string) => (names[k] ?? k.replace(/([a-z])([A-Z])/g, (_m, a, b) => `${a} ${b.toLowerCase()}`).replace(/[_-]+/g, " ")).toLowerCase();
  const W = 600, H = 440, ground = H - 58, g = ctx.svg(W, H);
  const y = d3.scaleLinear().domain([0, d3.max(d, (r) => r.total) || 1]).range([0, ground - 58]);
  const fg = num(ctx, "gold"), ft = num(ctx, "total");
  const guide = y.ticks(5).filter((v) => v > 0), gx = Math.max(14, d3.max(guide, (v) => ft.short(v).length * 5.4 + 2) || 0); // room for the guide labels
  const x = d3.scaleBand<string>().domain(d.map((r) => r.code)).range([gx + 8, W - 10]).padding(0.1);
  // one flower is a round amount, so the biggest spike holds about 40 flowers (one gold each for the example)
  const per = Math.max(1e-9, (d3.max(d, (r) => r[K0]) || 1) / 40), p10 = 10 ** Math.floor(Math.log10(per));
  const PER = fg.format === "count" && per <= 1 ? 1 : [1, 2, 2.5, 5, 10].map((m) => m * p10).find((v) => v >= per * 0.98)!;
  const flowers = (v: number) => Math.max(0, Math.round(v / PER));
  const one = (w: string) => (PER === 1 ? w.replace(/s$/, "") : w);
  // soil and a faint height guide
  guide.forEach((v) => { g.append("line").attr("x1", gx + 4).attr("x2", W - 8).attr("y1", ground - y(v)).attr("y2", ground - y(v)).style("stroke", "var(--grid)").attr("stroke-dasharray", "1 5");
    g.append("text").attr("x", gx).attr("y", ground - y(v) + 3).attr("text-anchor", "end").style("font-size", "9px").style("font-family", "var(--f-mono)").text(ft.short(v)); });
  g.append("rect").attr("x", 0).attr("y", ground).attr("width", W).attr("height", 14).attr("rx", 7).style("fill", "var(--rest)").style("opacity", 0.55);
  d3.range(8, W, 13).forEach((px, k) => g.append("circle").attr("cx", px + (k % 3) * 2).attr("cy", ground + 4 + (k % 4) * 2.4).attr("r", 1.1).style("fill", "var(--muted)").style("opacity", 0.5));

  const P = g.selectAll("g.p").data(d).join("g").attr("class", "p").attr("transform", (r) => `translate(${x(r.code)! + x.bandwidth() / 2},${ground})`);
  // hit area
  P.append("rect").attr("x", -x.bandwidth() / 2).attr("y", (r) => -y(r.total) - 14).attr("width", x.bandwidth()).attr("height", (r) => y(r.total) + 54).style("fill", "transparent");
  const sway = P.append("g").attr("class", "sway");
  const stem = sway.append("path").attr("d", (r) => `M0,0 C3,${-y(r.total) * 0.35} -3,${-y(r.total) * 0.7} 0,${-y(r.total)}`).style("fill", "none").style("stroke", ctx.ink(2)).attr("stroke-width", 2.4).attr("stroke-linecap", "round");
  // leaves: one pair every 22px of stem, so taller plants are leafier
  const leaves = sway.selectAll("path.leaf").data((r) => d3.range(14, y(r.total) - 10, 22).map((h, i) => ({ h, s: i % 2 ? 1 : -1 }))).join("path").attr("class", "leaf")
    .attr("d", (l) => `M0,${-l.h} q${8 * l.s},-2 ${12 * l.s},-10 q${-7 * l.s},0 ${-12 * l.s},10Z`).style("fill", ctx.ink(2)).style("opacity", 0.55);
  // blossoms: one flower per unit of the first series (a gold medal in the example), a spike from the top of the stem
  const petals = (r: number) => d3.range(5).map((k) => { const a = (k / 5) * Math.PI * 2 - Math.PI / 2; return `M${Math.cos(a) * r * 0.9},${Math.sin(a) * r * 0.9} m-${r * 0.55},0 a${r * 0.55},${r * 0.55} 0 1,0 ${r * 1.1},0 a${r * 0.55},${r * 0.55} 0 1,0 -${r * 1.1},0`; }).join(" ");
  const bloom = sway.selectAll("g.f").data((r) => d3.range(flowers(r[K0])).map((k) => ({ k, r, x: (k % 2 ? 1 : -1) * (k === 0 ? 0 : 5.5), yy: -y(r.total) + Math.floor((k + 1) / 2) * 7.4 }))).join("g").attr("class", "f").attr("transform", (f) => `translate(${f.x},${f.yy})`);
  bloom.append("path").attr("d", petals(4.3)).style("fill", ctx.ink(0)).style("stroke", "var(--surface)").attr("stroke-width", 0.6);
  bloom.append("circle").attr("r", 1.6).style("fill", ctx.ink(4));
  // labels: total above the plant, the code in the soil
  P.append("text").attr("class", "v").attr("y", (r) => -y(r.total) - 10).attr("text-anchor", "middle").style("font-size", "11px").text((r) => ft.short(r.total));
  P.append("text").attr("class", "lab").attr("y", 32).attr("text-anchor", "middle").style("font-weight", 700).style("font-size", "11px").text((r) => r.code);
  P.append("text").attr("y", 45).attr("text-anchor", "middle").style("font-size", "10px").style("fill", ctx.ink(0)).text((r) => `${fg.short(r[K0])}✿`);
  // key
  const k = g.append("g").attr("transform", `translate(${W - 210},18)`);
  k.append("path").attr("d", petals(5)).attr("transform", "translate(6,-4)").style("fill", ctx.ink(0));
  k.append("text").attr("class", "lab").attr("x", 18).text(PER === 1 ? `one flower = one ${one(low(K0))}${fg.word ? " " + one(fg.word) : ""}` : `one flower = ${fg.short(PER)} ${low(K0)}${fg.word ? " " + fg.word : ""}`);
  k.append("text").attr("x", 18).attr("y", 16).style("font-size", "11px").text(`plant height = total${ft.word ? " " + ft.word : ""}`);
  // the key keeps inside the frame: moved left when its words run past the right edge (long names, or the larger type that
  // src/lib/textfit.ts sets on phones a frame after drawing, hence measured again then)
  const fitKey = () => { const kw = d3.max(k.selectAll<SVGTextElement, unknown>("text").nodes(), (n) => 18 + (n.getComputedTextLength?.() || 0)) || 0;
    k.attr("transform", `translate(${W - 210 + kw > W - 4 ? Math.max(gx + 8, W - 4 - kw) : W - 210},18)`); };
  fitKey(); const kt = setTimeout(fitKey, 120);

  const info = (r: Row) => ({ label: r.country, value: `${fg.short(r[K0])} ${low(K0)}, ${ft(r.total)} in all`, note: REST.map((k) => `${fg.short(r[k])} ${low(k)}`).join(", ") });
  bind(ctx, P, info, (r) => d.indexOf(r));
  P.on("pointerenter.hl", (_e, r) => P.style("opacity", (o) => (o === r ? 1 : 0.4))).on("pointerleave.hl", () => P.style("opacity", 1));
  // a breeze: a quiet ambient sway, stopped on cleanup
  let raf = 0;
  ctx.onEnter(() => {
    stem.each(function () { const p = this as SVGPathElement, n = p.getTotalLength(); d3.select(p).attr("stroke-dasharray", `${n} ${n}`).attr("stroke-dashoffset", n).transition().duration(dur(ctx, 900)).attr("stroke-dashoffset", 0); });
    leaves.style("opacity", 0).transition().delay(dur(ctx, 500)).duration(dur(ctx, 500)).style("opacity", 0.55);
    bloom.attr("transform", (f) => `translate(${f.x},${f.yy}) scale(0.01)`).transition().delay((f) => dur(ctx, 800) + d.indexOf(f.r) * 90 + f.k * 18).duration(dur(ctx, 380)).ease(d3.easeBackOut.overshoot(2))
      .attr("transform", (f) => `translate(${f.x},${f.yy}) scale(1)`).on("start", (f) => { if (f.k === 0) ctx.sound.pop(d.indexOf(f.r)); });
    if (!ctx.reduced) { const t0 = performance.now(); const tick = (t: number) => { const s = (t - t0) / 1000; sway.attr("transform", (_r, i) => `rotate(${Math.sin(s * 0.9 + i * 0.7) * 0.9})`); raf = requestAnimationFrame(tick); }; raf = requestAnimationFrame(tick); }
  });
  return () => { cancelAnimationFrame(raf); clearTimeout(kt); };
};
export default render;
