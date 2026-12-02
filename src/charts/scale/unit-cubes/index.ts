import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num } from "../../../lib/kit";

type Row = { method: string; planets: number };

const SIDE = 5; // towers are 5 × 5 cubes per layer

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[];
  const total = d3.sum(d, (r) => r.planets), f = num(ctx, "planets"), nf = (v: number) => f.short(v);
  // one cube = a round 1, 2 or 5 × 10ⁿ, so the biggest tower has at most about 500 cubes (10 in the example)
  const step = (d3.max(d, (r) => r.planets) || 1) / 500, e = 10 ** Math.floor(Math.log10(step)), PER = [1, 2, 5, 10].map((m) => m * e).find((u) => u >= step * 0.999)!;
  const in100 = (v: number) => { const p = (v / total) * 100; return `${p >= 10 ? Math.round(p) : p >= 1 ? p.toFixed(1) : p.toFixed(2)} in every 100`; };
  // phones (docs/mobile.md): a 340-wide drawing with smaller cubes, two-word names in two lines, counts without their word
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, H = narrow ? 380 : 420, g = ctx.svg(W, H);
  const s = narrow ? 6.8 : 8.5, cx = s * 0.866, cy = s * 0.5, base = H - 70;
  const colW = W / d.length;
  // each tower: cubes stacked layer by layer, painted back to front
  const towers = d.map((r, ti) => { const n = Math.round(r.planets / PER), ox = colW * ti + colW / 2, cubes: { ti: number; k: number; x: number; y: number; z: number }[] = [];
    for (let k = 0; k < n; k++) { const z = Math.floor(k / (SIDE * SIDE)), rem = k % (SIDE * SIDE); const order = d3.cross(d3.range(SIDE), d3.range(SIDE)).sort((a, b) => a[0] + a[1] - (b[0] + b[1]) || a[0] - b[0])[rem];
      const [i, j] = order; cubes.push({ ti, k, x: ox + (i - j) * cx, y: base - SIDE * cy * 2 + (i + j) * cy - z * s, z }); }
    return { ...r, ti, n, ox, cubes, layers: Math.ceil(n / (SIDE * SIDE)) }; });
  const face = (c: { x: number; y: number }) => ({ top: `M${c.x},${c.y - cy}L${c.x + cx},${c.y}L${c.x},${c.y + cy}L${c.x - cx},${c.y}Z`, left: `M${c.x - cx},${c.y}L${c.x},${c.y + cy}L${c.x},${c.y + cy + s}L${c.x - cx},${c.y + s}Z`, right: `M${c.x},${c.y + cy}L${c.x + cx},${c.y}L${c.x + cx},${c.y + s}L${c.x},${c.y + cy + s}Z` });
  const T = g.selectAll("g.t").data(towers).join("g").attr("class", "t");
  // a floor tile under each tower
  T.append("path").attr("d", (t) => { const y = base - SIDE * cy * 2 + s; return `M${t.ox},${y - cy}L${t.ox + SIDE * cx + 4},${y + (SIDE - 1) * cy}L${t.ox},${y + (SIDE * 2 - 1) * cy + 4}L${t.ox - SIDE * cx - 4},${y + (SIDE - 1) * cy}Z`; }).style("fill", "var(--hl)");
  const C = T.selectAll("g.c").data((t) => t.cubes).join("g").attr("class", "c");
  C.append("path").attr("d", (c) => face(c).left).style("fill", (c) => ctx.ink(c.ti)).style("fill-opacity", 0.6);
  C.append("path").attr("d", (c) => face(c).right).style("fill", (c) => ctx.ink(c.ti)).style("fill-opacity", 0.82);
  C.append("path").attr("d", (c) => face(c).top).style("fill", (c) => ctx.ink(c.ti));
  C.selectAll("path").style("stroke", "var(--surface)").attr("stroke-width", 0.5);
  // labels under each tower; counts on top
  const two = (m: string) => (narrow && m.includes(" ") ? [m.slice(0, m.indexOf(" ")), m.slice(m.indexOf(" ") + 1)] : [m]);
  T.append("text").attr("class", "lab").attr("y", base + 36).attr("text-anchor", "middle").style("font-weight", 600).style("font-size", "11.5px")
    .each(function (t) { const el = d3.select(this); two(t.method).forEach((l, i) => el.append("tspan").attr("x", t.ox).attr("dy", i ? 13 : 0).text(l)); });
  T.append("text").attr("class", "v").attr("x", (t) => t.ox).attr("y", base + (narrow ? 64 : 51)).attr("text-anchor", "middle").style("font-size", "10.5px").text((t) => (narrow ? nf(t.planets) : f(t.planets)));
  const topY = (t: (typeof towers)[number]) => (d3.min(t.cubes, (c) => c.y) ?? base - SIDE * cy * 2 + s) - cy - 8;
  T.append("text").attr("class", "v").attr("x", (t) => t.ox).attr("y", topY).attr("text-anchor", "middle").style("font-size", "10.5px").style("fill", "var(--muted)").text((t) => `${t.n} cubes`);
  const count = g.append("text").attr("class", "big").attr("x", 14).attr("y", 40).style("font-size", "34px").text(nf(total));
  g.append("text").attr("class", "lab").attr("x", 14).attr("y", 60).text(f.word ? `${f.word} in all` : "in all");
  const k = g.append("g").attr("transform", `translate(${W - 150},34)`);
  const kc = face({ x: 0, y: 0 }); k.append("path").attr("d", kc.left).style("fill", "var(--fg-2)").style("fill-opacity", 0.6); k.append("path").attr("d", kc.right).style("fill", "var(--fg-2)").style("fill-opacity", 0.8); k.append("path").attr("d", kc.top).style("fill", "var(--fg-2)");
  k.append("text").attr("x", 14).attr("y", 6).style("font-size", "11px").text(`one cube = ${f(PER)}`);

  const info = (t: (typeof towers)[number]) => ({ label: t.method, value: f(t.planets), note: `${in100(t.planets)} · ${t.n} cubes in ${t.layers} layers` });
  bind(ctx, T, info, (t) => t.ti);
  T.on("pointerenter.hl", (_e, t) => T.style("opacity", (o) => (o === t ? 1 : 0.35))).on("pointerleave.hl", () => T.style("opacity", 1));
  ctx.play(towers.length, (i) => { T.style("opacity", (_t, j) => (j === i ? 1 : 0.3)); ctx.detail(info(towers[i])); }, towers.map((t) => t.method));
  // cubes drop in layer by layer while the counter climbs
  ctx.onEnter(() => {
    if (ctx.reduced) return;
    const maxL = d3.max(towers, (t) => t.layers)!, T0 = dur(ctx, 2400);
    C.attr("transform", "translate(0,-30)").style("opacity", 0).transition().delay((c) => (c.z / maxL) * T0 + (c.k % 25) * 6).duration(320).ease(d3.easeBounceOut).attr("transform", "translate(0,0)").style("opacity", 1);
    count.transition().duration(T0 + 300).tween("n", () => { const f = d3.interpolateRound(0, total); return (t) => count.text(nf(f(t))); }).on("end", () => ctx.sound.chime());
    towers.forEach((t, i) => setTimeout(() => ctx.sound.pop(i), (i * T0) / towers.length));
  });
};
export default render;
