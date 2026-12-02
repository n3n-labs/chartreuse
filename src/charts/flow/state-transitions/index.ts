import * as d3 from "d3";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, dur, num, hint, fillRow } from "../../../lib/kit";

type Data = { place: string; years: [number, number]; states: string[]; definitions: string[]; days: number[]; counts: number[][] };
type Edge = { a: number; b: number; n: number; p: number; d: string; lx: number; ly: number; head: string };

// phones (docs/mobile.md): the same transitions as a grid, one row per state (where a day starts) and one column per next state; each cell's
// ink is as strong as the share, the number inside; the days in each state sit at the row's end
function phone(ctx: Ctx, D: Data) {
  const S = D.states, n = S.length, W = 340, fd = num(ctx, "days"), step = hint<string>(ctx, "step") ?? "step", out = (a: number) => d3.sum(D.counts[a]);
  const L = 74, top = 54, cw = (W - L - 4) / n, ch = fillRow(ctx, W, n, top + 74, Math.max(48, cw * 0.8), 120), H = top + n * ch + 74, g = ctx.svg(W, H);
  g.append("text").attr("class", "lab").attr("x", L + (n * cw) / 2).attr("y", 14).attr("text-anchor", "middle").style("font-size", "12px").style("fill", "var(--muted)").text(`next ${step} →`);
  g.selectAll("text.col").data(S).join("text").attr("class", "lab").attr("x", (_s, j) => L + j * cw + cw / 2).attr("y", top - 10).attr("text-anchor", "middle").style("font-size", "12px").style("font-weight", 700).style("fill", (_s, j) => ctx.ink(j)).text((s) => s);
  const row = g.selectAll("g.r").data(S).join("g").attr("class", "r").attr("transform", (_s, i) => `translate(0,${top + i * ch})`);
  row.append("text").attr("class", "lab").attr("x", L - 8).attr("y", ch / 2 - 2).attr("text-anchor", "end").style("font-size", "12px").style("font-weight", 700).style("fill", (_s, i) => ctx.ink(i)).text((s) => s);
  row.append("text").attr("class", "v").attr("x", L - 8).attr("y", ch / 2 + 13).attr("text-anchor", "end").style("font-size", "11px").style("fill", "var(--muted)").text((_s, i) => fd.short(D.days[i]));
  const cells = S.flatMap((_s, a) => S.map((_t, b) => ({ a, b, n: D.counts[a][b], p: D.counts[a][b] / (out(a) || 1) })));
  const cell = g.append("g").selectAll("g").data(cells).join("g").attr("transform", (c) => `translate(${L + c.b * cw},${top + c.a * ch})`);
  cell.append("rect").attr("x", 2).attr("y", 2).attr("width", cw - 4).attr("height", ch - 4).attr("rx", 6).style("fill", (c) => `color-mix(in oklab, ${ctx.ink(c.a)} ${Math.round(8 + c.p * 92)}%, var(--surface))`);
  cell.append("text").attr("class", "v").attr("x", cw / 2).attr("y", ch / 2 + 5).attr("text-anchor", "middle").style("font-size", "14px").style("font-weight", 700).style("pointer-events", "none")
    .style("fill", (c) => (c.p > 0.5 ? "var(--surface)" : "var(--fg)")).text((c) => (c.n ? `${Math.round(c.p * 100)}%` : "–"));
  const note = [`Each row adds up to 100%: after a ${S[0].toLowerCase()} ${step},`, `the next is ${S[0].toLowerCase()} ${Math.round((D.counts[0][0] / out(0)) * 100)}% of the time`];
  note.forEach((t, i) => g.append("text").attr("x", 2).attr("y", top + n * ch + 26 + i * 18).style("font-size", "12px").text(t));
  const say = (c: (typeof cells)[number]) => ({ label: `${S[c.a]} → ${S[c.b]}`, value: `${Math.round(c.p * 100)}% of the time`, note: `after ${fd.short(out(c.a))} ${S[c.a].toLowerCase()} ${step}s, ${fd.short(c.n)} were followed by a ${S[c.b].toLowerCase()} ${step}` });
  bind(ctx, cell, say, (c) => c.b);
  const light = (a: number | null) => cell.style("opacity", (c) => (a == null || c.a === a ? 1 : 0.3));
  ctx.play(n, (i) => { light(i); const t = cells.filter((c) => c.a === i).sort((x, y) => y.p - x.p);
    ctx.detail({ label: `After a ${S[i].toLowerCase()} ${step}`, value: t.map((c) => `${S[c.b].toLowerCase()} ${Math.round(c.p * 100)}%`).join(" · "), note: D.definitions?.[i] }); ctx.sound.tick(); }, S.map((s) => `After ${s.toLowerCase()}`));
  ctx.onEnter(() => { cell.style("opacity", 0).transition().delay((c) => dur(ctx, c.a * 120 + c.b * 60)).duration(dur(ctx, 400)).style("opacity", 1); ctx.sound.chime(); });
}

const render: ChartRender = (ctx) => {
  const D = ctx.data as Data, S = D.states;
  if (ctx.width < 520) return phone(ctx, D);
  const W = 600, H = 480, g = ctx.svg(W, H);
  const C = [300, 250], four = S.length === 4, fd = num(ctx, "days"), step = hint<string>(ctx, "step") ?? "step";
  // four states sit in a diamond; any other number round a circle
  const pos: [number, number][] = four ? [[150, 250], [300, 118], [450, 250], [300, 380]] : S.map((_s, i) => { const a = (i / S.length) * 2 * Math.PI + Math.PI; return [C[0] + Math.cos(a) * 150, C[1] + Math.sin(a) * 132]; });
  const r = d3.scaleSqrt().domain([0, d3.max(D.days)!]).range([0, 50]), rad = (i: number) => Math.max(15, r(D.days[i]));
  const out = (a: number) => d3.sum(D.counts[a]);
  const w = d3.scaleLinear().domain([0, 1]).range([1, 22]);
  const head = (x: number, y: number, ang: number, s: number) => { const k = Math.max(5, s * 0.9); return `M${x},${y}L${x - Math.cos(ang - 0.45) * k * 1.6},${y - Math.sin(ang - 0.45) * k * 1.6}L${x - Math.cos(ang + 0.45) * k * 1.6},${y - Math.sin(ang + 0.45) * k * 1.6}Z`; };
  const edges: Edge[] = [];
  S.forEach((_s, a) => S.forEach((_t, b) => { const n = D.counts[a][b], p = n / out(a); if (!n) return;
    const [ax, ay] = pos[a], sw = w(p);
    if (a === b) { // a loop on the outside of the state, away from the centre
      const ang = Math.atan2(ay - C[1], ax - C[0]), R0 = rad(a), ux = Math.cos(ang), uy = Math.sin(ang), px = -uy, py = ux, L = R0 + 58, s0x = ax + ux * R0 + px * 18, s0y = ay + uy * R0 + py * 18, e0x = ax + ux * (R0 + 4) - px * 18, e0y = ay + uy * (R0 + 4) - py * 18;
      const c1 = [ax + ux * L + px * 54, ay + uy * L + py * 54], c2 = [ax + ux * L - px * 54, ay + uy * L - py * 54];
      edges.push({ a, b, n, p, d: `M${s0x},${s0y}C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${e0x},${e0y}`, lx: ax + ux * (L + 6), ly: ay + uy * (L + 6) + 4, head: head(e0x, e0y, Math.atan2(e0y - c2[1], e0x - c2[0]), sw) }); return; }
    const [bx, by] = pos[b], dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len, nx = uy, ny = -ux, bend = 26;
    const sx = ax + ux * (rad(a) + 3) + nx * 8, sy = ay + uy * (rad(a) + 3) + ny * 8, ex = bx - ux * (rad(b) + 4) + nx * 8, ey = by - uy * (rad(b) + 4) + ny * 8;
    const cx = (sx + ex) / 2 + nx * bend, cy = (sy + ey) / 2 + ny * bend;
    edges.push({ a, b, n, p, d: `M${sx},${sy}Q${cx},${cy} ${ex},${ey}`, lx: (sx + ex) / 4 + cx / 2 + nx * 12, ly: (sy + ey) / 4 + cy / 2 + ny * 12 + 4, head: head(ex, ey, Math.atan2(ey - cy, ex - cx), sw) }); }));

  const eg = g.append("g").selectAll("g").data(edges).join("g");
  const path = eg.append("path").attr("d", (e) => e.d).style("fill", "none").style("stroke", (e) => ctx.ink(e.a)).attr("stroke-width", (e) => w(e.p)).style("stroke-opacity", 0.55).attr("stroke-linecap", "butt");
  const tip = eg.append("path").attr("d", (e) => e.head).style("fill", (e) => ctx.ink(e.a)).style("opacity", 0.8);
  eg.append("path").attr("d", (e) => e.d).style("fill", "none").style("stroke", "transparent").attr("stroke-width", (e) => Math.max(12, w(e.p)));
  const lab = eg.filter((e) => e.p >= 0.04).append("text").attr("class", "v").attr("x", (e) => e.lx).attr("y", (e) => e.ly).attr("text-anchor", "middle").style("font-size", "11px")
    .style("paint-order", "stroke").style("stroke", "var(--surface)").attr("stroke-width", 3).style("pointer-events", "none").text((e) => `${Math.round(e.p * 100)}%`);
  const node = g.append("g").selectAll("g").data(S).join("g").attr("transform", (_s, i) => `translate(${pos[i][0]},${pos[i][1]})`);
  const disc = node.append("circle").attr("r", (_s, i) => rad(i)).style("fill", (_s, i) => ctx.ink(i)).style("stroke", "var(--surface)").attr("stroke-width", 2);
  node.append("text").attr("class", "lab").attr("text-anchor", "middle").attr("y", (_s, i) => (four && i === 1 ? -rad(i) - 22 : rad(i) + 18)).style("font-weight", 700).style("font-size", "13px").text((s) => s);
  node.append("text").attr("class", "v").attr("text-anchor", "middle").attr("y", (_s, i) => (four && i === 1 ? -rad(i) - 9 : rad(i) + 31)).style("font-size", "10.5px").style("fill", "var(--muted)").text((_s, i) => fd(D.days[i]));
  // the label of the bottom state goes beside it, out of the way of its loop
  if (four) node.filter((_s, i) => i === 3).selectAll("text").attr("text-anchor", "start").attr("x", 26).attr("y", (_d, k) => (k === 0 ? 0 : 13));
  if (four) node.filter((_s, i) => i === 1).selectAll("text").attr("text-anchor", "start").attr("x", 44).attr("y", (_d, k) => (k === 0 ? -4 : 9));

  const say = (e: Edge) => ({ label: `${S[e.a]} → ${S[e.b]}`, value: `${Math.round(e.p * 100)}% of the time`, note: `after ${fd.short(out(e.a))} ${S[e.a].toLowerCase()} ${step}s, ${fd.short(e.n)} were followed by a ${S[e.b].toLowerCase()} ${step}` });
  bind(ctx, eg, say, (e) => e.b);
  const light = (on: (e: Edge) => boolean) => { path.style("stroke-opacity", (e) => (on(e) ? 0.9 : 0.06)); tip.style("opacity", (e) => (on(e) ? 1 : 0.1)); lab.style("opacity", (e) => (on(e) ? 1 : 0.15)); };
  const reset = () => { path.style("stroke-opacity", 0.55); tip.style("opacity", 0.8); lab.style("opacity", 1); };
  eg.on("pointerenter.f", (_e, x) => light((e) => e === x)).on("pointerleave.f", reset);
  bind(ctx, node, (s) => { const i = S.indexOf(s), stay = D.counts[i][i] / out(i); return { label: D.definitions?.[i] ? `${s}: ${D.definitions[i]}` : s, value: fd(D.days[i]), note: `the next ${step} is ${s.toLowerCase()} again ${Math.round(stay * 100)}% of the time` }; }, (s) => S.indexOf(s));
  node.on("pointerenter.f", (_e, s) => light((e) => e.a === S.indexOf(s))).on("pointerleave.f", reset);

  ctx.play(S.length, (i) => { light((e) => e.a === i); const top = edges.filter((e) => e.a === i).sort((x, y) => y.p - x.p);
    ctx.detail({ label: `After a ${S[i].toLowerCase()} ${step}`, value: top.map((e) => `${S[e.b].toLowerCase()} ${Math.round(e.p * 100)}%`).join(" · "), note: D.definitions?.[i] }); ctx.sound.tick(); }, S.map((s) => `After ${s.toLowerCase()}`));

  ctx.onEnter(() => {
    disc.attr("r", 0).transition().duration(dur(ctx, 600)).delay((_s, i) => i * 120).ease(d3.easeBackOut).attr("r", (_s, i) => rad(i));
    path.each(function (_e, i) { const p = this as SVGPathElement, L = p.getTotalLength();
      d3.select(p).attr("stroke-dasharray", `${L} ${L}`).attr("stroke-dashoffset", L).transition().delay(dur(ctx, 500 + i * 70)).duration(dur(ctx, 600)).attr("stroke-dashoffset", 0).on("end", () => d3.select(p).attr("stroke-dasharray", null)); });
    tip.style("opacity", 0).transition().delay((_e, i) => dur(ctx, 1000 + i * 70)).duration(dur(ctx, 300)).style("opacity", 0.8);
    ctx.sound.chime(); });
};
export default render;
