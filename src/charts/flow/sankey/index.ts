import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint } from "../../../lib/kit";

type Country = { country: string } & Record<string, number | string>;
type Data = { year: number; unit: string; sources: string[]; lowCarbon: string[]; countries: Country[] };
type Node = { id: string; col: number; value: number; x: number; y: number; h: number; ink: number | null; inOff: number; outOff: number };
type Link = { s: Node; t: Node; value: number; ink: number; sy: number; ty: number; w: number };

const render: ChartRender = (ctx) => {
  const D = ctx.data as Data, W = 600, H = 460, top = 34, bottom = H - 12, NW = 12, gap = 9;
  const g = ctx.svg(W, H), uid = Math.random().toString(36).slice(2, 8);
  const cols = [96, 330, 486], f = num(ctx, "<source>"), list = (k: string, d: string) => String(hint<string>(ctx, k) ?? d).split(";").map((x) => x.trim());
  const heads = list("heads", "From; Through; Kind"), kinds = list("kinds", "Other; Selected");
  const total = d3.sum(D.countries, (c) => d3.sum(D.sources, (s) => +c[s]));
  // nodes: countries (in their given order), sources, then fossil / low-carbon
  const nodes: Node[] = [];
  const mk = (id: string, col: number, value: number, ink: number | null) => { const n: Node = { id, col, value, x: cols[col], y: 0, h: 0, ink, inOff: 0, outOff: 0 }; nodes.push(n); return n; };
  const cN = D.countries.map((c) => mk(c.country, 0, d3.sum(D.sources, (s) => +c[s]), null));
  const sN = D.sources.map((s, i) => mk(s, 1, d3.sum(D.countries, (c) => +c[s]), i));
  const fossil = D.sources.filter((s) => !D.lowCarbon.includes(s));
  const fN = [mk(kinds[0], 2, d3.sum(fossil, (s) => sN[D.sources.indexOf(s)].value), null), mk(kinds[1] ?? "", 2, d3.sum(D.lowCarbon, (s) => sN[D.sources.indexOf(s)].value), null)];
  // one scale for every column, so a ribbon is as thick at both ends
  const maxPad = Math.max(cN.length, sN.length) - 1, k = (bottom - top - maxPad * gap) / total;
  for (const col of [cN, sN, fN]) { const used = d3.sum(col, (n) => n.value * k), pad = col.length > 1 ? Math.min(gap * 3, (bottom - top - used) / (col.length - 1)) : 0;
    let y = top + (bottom - top - used - pad * (col.length - 1)) / 2; for (const n of col) { n.y = y; n.h = n.value * k; y += n.h + pad; } }
  const links: Link[] = [];
  const add = (s: Node, t: Node, value: number, ink: number) => { if (value <= 0) return; const w = value * k; links.push({ s, t, value, ink, w, sy: s.y + s.outOff + w / 2, ty: t.y + t.inOff + w / 2 }); s.outOff += w; t.inOff += w; };
  // order ribbons so they cross as little as possible: by target position
  D.countries.forEach((c, ci) => D.sources.forEach((s, si) => add(cN[ci], sN[si], +c[s], si)));
  D.sources.forEach((s, si) => add(sN[si], D.lowCarbon.includes(s) ? fN[1] : fN[0], sN[si].value, si));
  const path = (l: Link) => { const x0 = l.s.x + NW, x1 = l.t.x, xm = (x0 + x1) / 2; return `M${x0},${l.sy}C${xm},${l.sy} ${xm},${l.ty} ${x1},${l.ty}`; };

  // column heads
  g.selectAll("text.hd").data(heads).join("text").attr("class", "lab").attr("x", (_d, i) => cols[i] + (i === 0 ? NW : 0)).attr("y", 14)
    .attr("text-anchor", (_d, i) => (i === 0 ? "end" : "start")).style("font-size", "11px").style("letter-spacing", ".06em").style("text-transform", "uppercase").style("fill", "var(--muted)").text((d) => d);

  const clipId = `sk-${uid}`, clipR = g.append("defs").append("clipPath").attr("id", clipId).append("rect").attr("x", 0).attr("y", 0).attr("width", W).attr("height", H);
  const linkG = g.append("g").attr("clip-path", `url(#${clipId})`).style("fill", "none");
  const link = linkG.selectAll("path").data(links).join("path").attr("d", path).style("stroke", (l) => ctx.ink(l.ink)).attr("stroke-width", (l) => Math.max(1, l.w)).style("stroke-opacity", 0.42);
  const node = g.selectAll("rect.n").data(nodes).join("rect").attr("class", "n").attr("x", (n) => n.x).attr("y", (n) => n.y).attr("width", NW).attr("height", (n) => Math.max(1, n.h)).attr("rx", 2)
    .style("fill", (n) => (n.ink == null ? (n === fN[1] ? ctx.ink(4) : "var(--muted)") : ctx.ink(n.ink)));
  // labels: countries left, sources right of the bar with a halo, kinds right
  const lab = g.selectAll("g.l").data(nodes).join("g").attr("class", "l").attr("transform", (n) => `translate(${n.col === 0 ? n.x - 8 : n.x + NW + 8},${n.y + n.h / 2})`).style("pointer-events", "none");
  lab.append("text").attr("class", "lab").attr("text-anchor", (n) => (n.col === 0 ? "end" : "start")).attr("y", (n) => (n.col === 2 ? -4 : 4)).style("font-weight", 600)
    .style("paint-order", "stroke").style("stroke", "var(--surface)").attr("stroke-width", 4).attr("stroke-linejoin", "round").text((n) => n.id);
  lab.filter((n) => n.col === 2).append("text").attr("class", "v").attr("y", 12).style("font-size", "11px").text((n) => `${Math.round((n.value / total) * 100)}%`);
  lab.filter((n) => n.col === 1).select("text").append("tspan").attr("class", "v").attr("dx", 6).style("font-size", "10px").style("font-weight", 500).text((n) => `${Math.round((n.value / total) * 100)}%`);

  const pct = (v: number) => `${((v / total) * 100).toFixed(1)}% of the total`;
  bind(ctx, link, (l) => ({ label: `${l.s.id} → ${l.t.id}`, value: f(l.value), note: pct(l.value) }), (l) => l.ink);
  bind(ctx, node, (n) => ({ label: n.id, value: f(n.value), note: pct(n.value) }), (n) => n.ink ?? 0);
  const light = (on: (l: Link) => boolean) => link.style("stroke-opacity", (l) => (on(l) ? 0.75 : 0.08));
  link.on("pointerenter.f", (_e, l) => light((m) => m === l)).on("pointerleave.f", () => link.style("stroke-opacity", 0.42));
  node.on("pointerenter.f", (_e, n) => light((l) => l.s === n || l.t === n)).on("pointerleave.f", () => link.style("stroke-opacity", 0.42));

  // Play: follow one country's electricity through to its kind
  ctx.play(cN.length, (i) => { const c = cN[i], srcs = new Set(links.filter((l) => l.s === c).map((l) => l.t));
    light((l) => l.s === c || srcs.has(l.s)); link.filter((l) => srcs.has(l.s)).style("stroke-opacity", 0.18);
    const low = d3.sum(links.filter((l) => l.s === c && D.lowCarbon.includes(l.t.id)), (l) => l.value);
    ctx.detail({ label: c.id, value: f(c.value), note: `${Math.round((low / c.value) * 100)}% ${(kinds[1] ?? "").toLowerCase()}` }); ctx.sound.tick(); }, cN.map((n) => n.id));

  ctx.onEnter(() => { ctx.sound.whoosh(); clipR.attr("width", 0).transition().duration(dur(ctx, 1600)).ease(d3.easeCubicInOut).attr("width", W);
    node.style("opacity", 0).transition().duration(dur(ctx, 400)).delay((n) => n.col * 500).style("opacity", 1); });
};
export default render;
