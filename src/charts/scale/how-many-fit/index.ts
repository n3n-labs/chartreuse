import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num } from "../../../lib/kit";

type Row = { small: string; big: string; smallKm: number; bigKm: number | null; count: number };

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[];
  // phones (docs/mobile.md): the circle on top of a 340-wide drawing, the count, the unit to scale and the list under it
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, avail = narrow && ctx.height ? (ctx.height * W) / ctx.width - 8 : Infinity;
  const R = narrow ? Math.max(90, Math.min(150, (avail - 234 - d.length * 30) / 2)) : 172, cx = narrow ? W / 2 : 200, cy = narrow ? R + 28 : 206, oy = narrow ? 2 * R + 20 : 0;
  const H = narrow ? oy + 214 + d.length * 30 : 400, g = ctx.svg(W, H);
  const fk = num(ctx, "bigKm"), fc = num(ctx, "count"), nf = (v: number) => fc.short(v);
  // one dot per body, or per a round 10, 100, 1,000 … when there would be more than 2,000 dots
  const unitOf = (r: Row) => (r.count > 2000 ? 10 ** Math.ceil(Math.log10(r.count / 2000)) : 1);
  // hex-packed spots inside the big circle, filled from the bottom up like pouring
  const spots = (n: number) => { let s = (1.95 * R) / Math.sqrt(Math.max(n, 1)), pts: [number, number][] = [];
    for (let k = 0; k < 40; k++) { pts = [];
      for (let y = -R, row = 0; y <= R; y += (s * Math.sqrt(3)) / 2, row++) for (let x = -R + (row % 2) * (s / 2); x <= R; x += s) if (Math.hypot(x, y) <= R - s * 0.55) pts.push([x, y]);
      if (pts.length >= n) break; s *= 0.97; }
    pts.sort((a, b) => b[1] - a[1] || a[0] - b[0]); return { pts: pts.slice(0, n), r: s * 0.46 }; };
  const big = g.append("circle").attr("cx", cx).attr("cy", cy).attr("r", R).style("fill", "var(--hl)").style("stroke", ctx.ink(1)).attr("stroke-width", 2);
  const dots = g.append("g").attr("transform", `translate(${cx},${cy})`);
  const bigName = g.append("text").attr("class", "lab").attr("x", cx).attr("y", cy - R - 10).attr("text-anchor", "middle").style("font-weight", 700).style("font-size", "13px");
  // the right panel: the count, the unit to scale, and the list of comparisons
  const px = narrow ? 4 : 400;
  const count = g.append("text").attr("class", "big").attr("x", px).attr("y", oy + 56).style("font-size", "34px");
  const what = g.append("text").attr("class", "lab").attr("x", px).attr("y", oy + 78).style("font-size", "12px");
  const unitNote = g.append("text").attr("x", px).attr("y", oy + 96).style("font-size", "10.5px");
  const scaleG = g.append("g").attr("transform", `translate(${px},${oy + 152})`);
  const scaleDot = scaleG.append("circle").attr("cx", 48).style("fill", ctx.ink(0));
  const scaleTxt = scaleG.append("text").attr("x", 104).attr("y", narrow ? -6 : -2).style("font-size", narrow ? "12px" : "10.5px");
  const scaleTxt2 = scaleG.append("text").attr("x", 104).attr("y", narrow ? 14 : 12).style("font-size", narrow ? "12px" : "10.5px");
  const list = g.append("g").attr("transform", `translate(${px},${oy + 228})`).selectAll("g").data(d).join("g").attr("transform", (_r, i) => `translate(0,${i * (narrow ? 30 : 28)})`);
  list.append("rect").attr("x", narrow ? -4 : -8).attr("y", -18).attr("width", W - px).attr("height", 28).attr("rx", 8).style("fill", "transparent");
  const lt = list.append("text").attr("class", "lab").style("font-size", "11.5px").text((r) => `${r.small}s in ${r.big}`);
  list.append("text").attr("class", "v").attr("x", W - px - 14).attr("text-anchor", "end").style("font-size", "11px").text((r) => nf(r.count >= 100 ? Math.round(r.count) : r.count));
  let cur = 0;
  const show = (i: number, animate: boolean) => {
    cur = i; const r = d[i], u = unitOf(r), n = Math.floor(r.count / u), { pts, r: dr } = spots(n);
    bigName.text(r.big); what.text(`${r.small}s inside ${r.big === "Sun" ? "the Sun" : r.big}, by volume`);
    unitNote.text(u > 1 ? `each dot here is ${nf(u)} ${r.small}s` : `each dot is one ${r.small}`);
    // the unit drawn to the same scale as the big circle
    const ratio = Math.cbrt(Math.max(1, r.count)); scaleDot.attr("r", Math.min(48, Math.max(0.8, R / ratio))); scaleTxt.text(`one ${r.small}, to scale`); scaleTxt2.text(`${ratio.toFixed(1)}× narrower`);
    lt.style("font-weight", (_r, j) => (j === i ? 700 : 400)).style("fill", (_r, j) => (j === i ? "var(--fg)" : null));
    const sel = dots.selectAll<SVGCircleElement, [number, number]>("circle").data(pts).join("circle").attr("cx", (p) => p[0]).attr("cy", (p) => p[1]).attr("r", dr).style("fill", ctx.ink(0)).style("opacity", 0.85);
    ctx.detail({ label: `${r.small}s inside ${r.big === "Sun" ? "the Sun" : r.big}`, value: `${nf(r.count)} ${r.small}s`, note: r.bigKm ? `${r.big} is ${fk(r.bigKm)} wide, ${r.small} ${fk(r.smallKm)}` : `${r.big === "Sun" ? "the Sun's" : `${r.big}'s`} volume is ${nf(r.count)} times ${r.small}'s` });
    if (!animate || ctx.reduced) { count.text(nf(r.count)); return; }
    const T = Math.min(1600, 400 + n * 2);
    sel.attr("r", 0).transition().delay((_p, k) => (k / n) * T).duration(220).attr("r", dr);
    count.transition().duration(T).tween("text", () => { const f = d3.interpolateNumber(0, r.count); return (t) => count.text(nf(t < 1 ? Math.round(f(t)) : r.count)); }).on("end", () => ctx.sound.chime());
  };
  show(0, false);
  bind(ctx, list, (r) => ({ label: `${r.small}s inside ${r.big === "Sun" ? "the Sun" : r.big}`, value: `${nf(r.count)}`, note: "by volume" }), (r) => d.indexOf(r));
  list.on("click.go", (_e, r) => show(d.indexOf(r), true));
  bind(ctx, big, () => { const r = d[cur]; return { label: r.big === "Sun" ? "The Sun" : r.big, value: `holds ${nf(r.count)} ${r.small}s`, note: r.bigKm ? `${fk(r.bigKm)} wide` : `volume ${nf(r.count)} × ${r.small}'s` }; });
  ctx.play(d.length, (i) => show(i, true), d.map((r) => `${r.small}s in ${r.big}`));
  ctx.onEnter(() => show(cur, true));
  return () => { dots.selectAll("circle").interrupt(); count.interrupt(); };
};
export default render;
