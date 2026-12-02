import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, domainFor, fillH } from "../../../lib/kit";

type Row = { country: string; mm: number; year: number };

const rng = (s: number) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)), ((s ^= s >>> 16) >>> 0) / 4294967296);

const render: ChartRender = (ctx) => {
  const D = (ctx.data as Row[]).slice().sort((a, b) => b.mm - a.mm);
  // phones (docs/mobile.md): the gauges in two rows on a 340-wide drawing so names fit under them, the height filled
  const narrow = ctx.width < 520, H = narrow ? fillH(ctx, 340, 600, 900) : 450, top = 118, bottom = narrow ? top + (H - 240) / 2 : 368, cloudY = 66;
  const f = num(ctx, "mm"), dom = domainFor(ctx, D.map((d) => d.mm), "mm");
  const y = d3.scaleLinear().domain(dom).range([bottom, top]), tks = y.ticks(7);
  // the scale's labels set the left margin (44 in the example), so long numbers stay inside
  const W = narrow ? 340 : 600, left = Math.max(44, 14 + (narrow ? 7 : 6.2) * d3.max(tks, (v) => f.short(v).length)!), per = narrow ? Math.ceil(D.length / 2) : D.length;
  const step = (W - left) / per, cw = Math.min(38, step - 4), rowOff = bottom - top + 74;
  const cx = (i: number) => left + (i % per) * step + step / 2, off = (i: number) => Math.floor(i / per) * rowOff;
  const g = ctx.svg(W, H), rand = rng(9), driest = D[D.length - 1], wettest = D[0];

  // a cloud bank across the top, drawn from overlapping circles
  const cloud = g.append("g").style("fill", "var(--line)");
  for (let i = 0; i < 26; i++) cloud.append("circle").attr("cx", left - 10 + i * ((W - left + 20) / 25)).attr("cy", cloudY - 10 + Math.sin(i * 1.7) * 6).attr("r", 15 + ((i * 7) % 5) * 2.2);
  cloud.append("rect").attr("x", left - 20).attr("y", cloudY - 8).attr("width", W - left + 30).attr("height", 18).attr("rx", 9);
  const caption = (f.field as { description?: string } | undefined)?.description || f.word;
  if (caption) g.append("text").attr("class", "lab").attr("x", 0).attr("y", 16).style("font-size", "11px").style("fill", "var(--muted)").text(caption);
  if (D[0].year) g.append("text").attr("class", "v").attr("x", W).attr("y", 16).attr("text-anchor", "end").style("font-size", "11px").style("fill", "var(--muted)").text(String(D[0].year));

  // scale at the left
  [0, ...(narrow ? [rowOff] : [])].forEach((o) => tks.forEach((v) => { g.append("text").attr("class", "v").attr("x", left - 8).attr("y", y(v) + 3 + o).attr("text-anchor", "end").style("font-size", narrow ? "11px" : "10px").style("fill", "var(--muted)").text(f.short(v)); }));

  const cyl = g.selectAll("g.c").data(D).join("g").attr("class", "c").attr("transform", (_d, i) => `translate(${cx(i)},${off(i)})`);
  const water = cyl.append("rect").attr("x", -cw / 2 + 2).attr("width", cw - 4).attr("y", (d) => y(d.mm)).attr("height", (d) => bottom - y(d.mm)).style("fill", ctx.ink(0)).style("opacity", 0.55);
  const surf = cyl.append("ellipse").attr("rx", cw / 2 - 2).attr("ry", 3).attr("cy", (d) => y(d.mm)).style("fill", ctx.ink(0)).style("opacity", 0.9);
  // glass, graduations, base
  cyl.append("path").attr("d", `M${-cw / 2},${top - 8} L${-cw / 2},${bottom} Q${-cw / 2},${bottom + 6} ${-cw / 2 + 6},${bottom + 6} L${cw / 2 - 6},${bottom + 6} Q${cw / 2},${bottom + 6} ${cw / 2},${bottom} L${cw / 2},${top - 8}`).style("fill", "none").style("stroke", "var(--muted)").attr("stroke-width", 1.6);
  cyl.selectAll("line.t").data(tks.filter((v) => v > dom[0])).join("line").attr("class", "t").attr("x1", -cw / 2).attr("x2", (_v, i) => -cw / 2 + (i % 2 ? 11 : 6)).attr("y1", (v) => y(v)).attr("y2", (v) => y(v)).style("stroke", "var(--muted)");
  cyl.append("rect").attr("x", -cw / 2 - 5).attr("y", bottom + 6).attr("width", cw + 10).attr("height", 5).attr("rx", 2).style("fill", "var(--line)");
  const val = cyl.append("text").attr("class", "v").attr("text-anchor", "middle").attr("y", (d) => Math.min(y(d.mm), bottom) - 8).style("font-size", "11px").style("font-weight", 700).text((d) => f.short(d.mm));
  cyl.append("text").attr("class", "lab").attr("text-anchor", "middle").attr("y", bottom + 28).style("font-size", "11px").style("font-weight", 600)
    .each(function (d) { const w = d.country.split(" "), s = d3.select(this); if (w.length > 1) { s.append("tspan").attr("x", 0).text(w[0]); s.append("tspan").attr("x", 0).attr("dy", 13).text(w.slice(1).join(" ")); } else s.text(d.country); });
  const info = (d: Row) => ({ label: d.country, value: f(d.mm), note: d === driest ? (d.mm > 0 ? `1/${Math.round(wettest.mm / d.mm)} of ${wettest.country}'s` : undefined) : driest.mm > 0 ? `${Math.round(d.mm / driest.mm)} times ${driest.country}'s` : undefined });
  bind(ctx, cyl, info, (d) => D.indexOf(d));
  ctx.play(D.length, (i) => { cyl.style("opacity", (_d, j) => (j === i ? 1 : 0.3)); ctx.detail(info(D[i])); ctx.sound.plink(0.2 + (wettest.mm ? (D[i].mm / wettest.mm) * 0.8 : 0)); }, D.map((d) => d.country));

  // the shower: drops fall from the cloud while each gauge fills; heavier rain where the value is bigger
  const rainPath = g.append("path").style("fill", "none").style("stroke", ctx.ink(0)).attr("stroke-width", 1.6).attr("stroke-linecap", "round").style("opacity", 0.8);
  let raf = 0;
  ctx.onEnter(() => {
    const T = dur(ctx, 2800); if (!T) return;
    const t0 = performance.now(), drops: { i: number; x: number; y: number; v: number }[] = [], acc = D.map(() => 0); let last = t0;
    water.attr("y", bottom).attr("height", 0); surf.attr("cy", bottom); val.style("opacity", 0); ctx.sound.whoosh();
    const frame = (now: number) => {
      const u = Math.min(1, (now - t0) / T), e = d3.easeCubicInOut(u), dt = Math.min(50, now - last); last = now;
      const lvl = (d: Row) => y(d.mm * e);
      water.attr("y", lvl).attr("height", (d) => bottom - lvl(d)); surf.attr("cy", lvl);
      if (u < 0.92) D.forEach((d, i) => { acc[i] += Math.max(0.45, (d.mm / wettest.mm) * 28) * (dt / 1000); while (acc[i] >= 1) { acc[i] -= 1; drops.push({ i, x: cx(i) + (rand() - 0.5) * (cw - 12), y: (off(i) ? off(i) + top - 30 : cloudY + 8), v: 0.25 + rand() * 0.1 }); } });
      let p = "";
      for (let k = drops.length - 1; k >= 0; k--) { const q = drops[k]; q.y += q.v * dt; const stop = lvl(D[q.i]) + off(q.i); if (q.y >= stop) { drops.splice(k, 1); continue; } p += `M${q.x.toFixed(1)},${q.y.toFixed(1)}l0,${-7}`; }
      rainPath.attr("d", p || null);
      if (u >= 1 && !drops.length) { val.transition().duration(300).style("opacity", 1); ctx.sound.chime(); return; }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  });
  return () => cancelAnimationFrame(raf);
};
export default render;
