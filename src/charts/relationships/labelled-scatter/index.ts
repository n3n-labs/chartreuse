import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Row = { country: string; men: number; women: number; year: number };
type Lab = { r: Row; px: number; py: number; x: number; y: number; w: number; h: number };

// Place every label: start just above-right of its dot, then relax: labels push each other apart,
// get pushed off other dots, and are pulled back towards their own dot. Deterministic, ~300 rounds.
function relax(labs: Lab[], dots: { x: number; y: number }[], fixed: { x: number; y: number; w: number; h: number }[], box: { x0: number; y0: number; x1: number; y1: number }) {
  const pad = 2;
  for (let it = 0; it < 600; it++) {
    const pull = it < 300 ? 0.05 : 0; // settle near the dot first, then only separate
    for (let i = 0; i < labs.length; i++) {
      const a = labs[i];
      for (let j = i + 1; j < labs.length; j++) {
        const b = labs[j], ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) + pad, oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) + pad;
        if (ox > 0 && oy > 0) { if (ox < oy) { const s = (a.x < b.x ? -1 : 1) * ox / 2; a.x += s; b.x -= s; } else { const s = (a.y < b.y ? -1 : 1) * oy / 2; a.y += s; b.y -= s; } }
      }
      for (const f of fixed) {
        const ox = Math.min(a.x + a.w, f.x + f.w) - Math.max(a.x, f.x) + pad, oy = Math.min(a.y + a.h, f.y + f.h) - Math.max(a.y, f.y) + pad;
        if (ox > 0 && oy > 0) { if (ox < oy) a.x += a.x + a.w / 2 < f.x + f.w / 2 ? -ox : ox; else a.y += a.y + a.h / 2 < f.y + f.h / 2 ? -oy : oy; }
      }
      for (const p of dots) {
        const ox = Math.min(a.x + a.w, p.x + 4) - Math.max(a.x, p.x - 4), oy = Math.min(a.y + a.h, p.y + 4) - Math.max(a.y, p.y - 4);
        if (ox > 0 && oy > 0) { if (ox < oy) a.x += a.x + a.w / 2 < p.x ? -ox : ox; else a.y += a.y + a.h / 2 < p.y ? -oy : oy; }
      }
      // spring back to a spot just right of the dot
      a.x += (a.px + 6 - a.x) * pull; a.y += (a.py - a.h / 2 - a.y) * pull;
      a.x = Math.max(box.x0, Math.min(box.x1 - a.w, a.x)); a.y = Math.max(box.y0, Math.min(box.y1 - a.h, a.y));
    }
  }
}

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[];
  const W = 600, H = 520, M = { t: 26, r: 12, b: 40, l: 40 }, g = ctx.svg(W, H);
  const x = d3.scaleLinear().domain([147, 171]).range([M.l, W - M.r]);
  const y = d3.scaleLinear().domain([157, 185]).range([H - M.b, M.t]);
  g.append("g").selectAll("line").data(y.ticks(6)).join("line").attr("x1", M.l).attr("x2", W - M.r).attr("y1", (v) => y(v)).attr("y2", (v) => y(v)).style("stroke", "var(--grid)");
  g.append("g").selectAll("text").data(y.ticks(6)).join("text").attr("class", "v").attr("x", M.l - 6).attr("y", (v) => y(v) + 3).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text((v) => v);
  g.append("g").selectAll("text").data(x.ticks(6)).join("text").attr("class", "v").attr("x", (v) => x(v)).attr("y", H - M.b + 16).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text((v) => v);
  g.append("text").attr("x", W - M.r).attr("y", H - 4).attr("text-anchor", "end").style("font-size", "11px").text("women's mean height, cm →");
  g.append("text").attr("x", 6).attr("y", 12).style("font-size", "11px").text("↑ men's mean height, cm");
  // gap guides: men taller by 10 and by 14 cm
  const guide = (gap: number) => { const a = Math.max(x.domain()[0], y.domain()[0] - gap), b = Math.min(x.domain()[1], y.domain()[1] - gap); return [a, b]; };
  const fixed: { x: number; y: number; w: number; h: number }[] = [{ x: M.l, y: M.t, w: 170, h: 46 }];
  [10, 14].forEach((gap) => { const [a, b] = guide(gap); fixed.push({ x: x(b) - 4 - 100, y: y(b + gap) + (gap === 14 ? -6 : 14) - 10, w: 100, h: 12 });
    g.append("line").attr("x1", x(a)).attr("y1", y(a + gap)).attr("x2", x(b)).attr("y2", y(b + gap)).style("stroke", "var(--muted)").attr("stroke-dasharray", "2 5");
    g.append("text").attr("x", x(b) - 4).attr("y", y(b + gap) + (gap === 14 ? -6 : 14)).attr("text-anchor", "end").style("font-size", "10px").text(`men ${gap} cm taller`); });
  const gapOf = (r: Row) => r.men - r.women, ext = d3.extent(d, gapOf) as [number, number];
  const col = (r: Row) => (gapOf(r) >= 13.5 ? 0 : gapOf(r) <= 10 ? 2 : 1);
  const dots = g.append("g").selectAll("circle").data(d).join("circle").attr("cx", (r) => x(r.women)).attr("cy", (r) => y(r.men)).attr("r", 4.5).style("fill", (r) => ctx.ink(col(r))).style("stroke", "var(--surface)").attr("stroke-width", 1);
  // labels
  const labs: Lab[] = d.map((r) => { const w = r.country.length * 6 + 2; return { r, px: x(r.women), py: y(r.men), x: x(r.women) + 6, y: y(r.men) - 6, w, h: 12 }; });
  relax(labs, d.map((r) => ({ x: x(r.women), y: y(r.men) })), fixed, { x0: M.l, y0: M.t, x1: W - M.r, y1: H - M.b });
  const far = (l: Lab) => { const cx = Math.max(l.x, Math.min(l.px, l.x + l.w)), cy = Math.max(l.y, Math.min(l.py, l.y + l.h)); return Math.hypot(cx - l.px, cy - l.py) > 7; };
  const leads = g.append("g").selectAll("line").data(labs.filter(far)).join("line").attr("x1", (l) => l.px).attr("y1", (l) => l.py)
    .attr("x2", (l) => Math.max(l.x, Math.min(l.px, l.x + l.w))).attr("y2", (l) => Math.max(l.y, Math.min(l.py, l.y + l.h))).style("stroke", "var(--muted)").attr("stroke-width", 0.7);
  const txt = g.append("g").selectAll("text").data(labs).join("text").attr("class", "lab").attr("x", (l) => l.x + 1).attr("y", (l) => l.y + l.h - 2).style("font-size", "10.5px").text((l) => l.r.country);
  const info = (r: Row) => ({ label: r.country, value: `men ${r.men} cm · women ${r.women} cm`, note: `men ${gapOf(r).toFixed(1)} cm taller (born ${r.year})` });
  bind(ctx, dots, info, col);
  bind(ctx, txt, (l) => info(l.r), (l) => col(l.r));
  // key for the three colours
  const key = g.append("g").attr("transform", `translate(${M.l + 8},${M.t + 10})`);
  ["men 13.5 cm or more taller", "10 to 13.5 cm", "10 cm or less"].forEach((t, i) => { key.append("circle").attr("cx", 4).attr("cy", i * 16 - 4).attr("r", 4).style("fill", ctx.ink([0, 1, 2][i]));
    key.append("text").attr("x", 13).attr("y", i * 16).style("font-size", "10.5px").text(t); });
  const order = d.slice().sort((a, b) => b.men + b.women - (a.men + a.women));
  ctx.play(order.length, (i) => { const r = order[i]; dots.style("opacity", (k) => (k === r ? 1 : 0.2)); txt.style("opacity", (l) => (l.r === r ? 1 : 0.2)); ctx.detail(info(r)); }, order.map((r) => r.country));
  ctx.detail({ label: "Gap between men and women", value: `${ext[0].toFixed(1)} to ${ext[1].toFixed(1)} cm`, note: `across these ${d.length} countries` });
  ctx.onEnter(() => {
    dots.attr("r", 0).transition().duration(dur(ctx, 500)).delay((_r, i) => i * 25).ease(d3.easeBackOut.overshoot(2)).attr("r", 4.5);
    txt.style("opacity", 0).transition().delay((_l, i) => dur(ctx, 400) + i * 25).duration(dur(ctx, 300)).style("opacity", 1);
    leads.style("opacity", 0).transition().delay(dur(ctx, 1200)).duration(dur(ctx, 300)).style("opacity", 1);
    d3.timeout(() => ctx.sound.chime(), dur(ctx, 1200));
  });
};
export default render;
