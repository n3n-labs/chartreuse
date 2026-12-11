import * as d3 from "d3";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, dur, num, hint, fillH, motionSound } from "../../../lib/kit";

type Country = { country: string } & Record<string, number | string>;
type Data = { year: number; unit: string; sources: string[]; lowCarbon: string[]; countries: Country[] };
type Node = { id: string; col: number; value: number; x: number; y: number; h: number; ink: number | null; inOff: number; outOff: number };
type Link = { s: Node; t: Node; value: number; ink: number; sy: number; ty: number; w: number };

const render: ChartRender = (ctx) => {
  if (Array.isArray((ctx.data as { links?: unknown }).links)) return flow(ctx); // the generic shape: { nodes?, links }
  // phones (docs/mobile.md): two columns (countries to sources) at 340 wide, and the third column as one split bar under them
  const D = ctx.data as Data, narrow = ctx.width < 520, W = narrow ? 340 : 600, H = narrow ? fillH(ctx, W, 520, 720) : 460, top = 34, bottom = H - (narrow ? 92 : 12), NW = 12, gap = 9;
  const g = ctx.svg(W, H), uid = Math.random().toString(36).slice(2, 8);
  const cols = narrow ? [94, 196, 1e4] : [96, 330, 486], f = num(ctx, "<source>"), list = (k: string, d: string) => String(hint<string>(ctx, k) ?? d).split(";").map((x) => x.trim());
  const heads = list("heads", "From; Through; Kind"), kinds = list("kinds", "Other; Selected");
  const total = d3.sum(D.countries, (c) => d3.sum(D.sources, (s) => +c[s]));
  // nodes: countries (in their given order), sources, then fossil / low-carbon
  const nodes: Node[] = [];
  const mk = (id: string, col: number, value: number, ink: number | null) => { const n: Node = { id, col, value, x: cols[col], y: 0, h: 0, ink, inOff: 0, outOff: 0 }; nodes.push(n); return n; };
  const cN = D.countries.map((c) => mk(c.country, 0, d3.sum(D.sources, (s) => +c[s]), null));
  const sN = D.sources.map((s, i) => mk(s, 1, d3.sum(D.countries, (c) => +c[s]), i));
  const paint = (i: number) => (i < 6 ? ctx.ink(i) : ctx.rest);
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
  g.selectAll("text.hd").data(narrow ? heads.slice(0, 2) : heads).join("text").attr("class", "lab").attr("x", (_d, i) => cols[i] + (i === 0 ? NW : 0)).attr("y", 14)
    .attr("text-anchor", (_d, i) => (i === 0 ? "end" : "start")).style("font-size", "11px").style("letter-spacing", ".06em").style("text-transform", "uppercase").style("fill", "var(--muted)").text((d) => d);

  const clipId = `sk-${uid}`, clipR = g.append("defs").append("clipPath").attr("id", clipId).append("rect").attr("x", 0).attr("y", 0).attr("width", W).attr("height", H);
  const linkG = g.append("g").attr("clip-path", `url(#${clipId})`).style("fill", "none");
  const link = linkG.selectAll("path").data(narrow ? links.filter((l) => l.t.col < 2) : links).join("path").attr("d", path).style("stroke", (l) => paint(l.ink)).attr("stroke-width", (l) => Math.max(1, l.w)).style("stroke-opacity", 0.42);
  const node = g.selectAll("rect.n").data(narrow ? nodes.filter((n) => n.col < 2) : nodes).join("rect").attr("class", "n").attr("x", (n) => n.x).attr("y", (n) => n.y).attr("width", NW).attr("height", (n) => Math.max(1, n.h)).attr("rx", 2)
    .style("fill", (n) => (n.ink == null ? (n === fN[1] ? ctx.ink(4) : "var(--muted)") : paint(n.ink)));
  // labels: countries left, sources right of the bar with a halo, kinds right
  const lab = g.selectAll("g.l").data(narrow ? nodes.filter((n) => n.col < 2) : nodes).join("g").attr("class", "l").attr("transform", (n) => `translate(${n.col === 0 ? n.x - 8 : n.x + NW + 8},${n.y + n.h / 2})`).style("pointer-events", "none");
  lab.append("text").attr("class", "lab").attr("text-anchor", (n) => (n.col === 0 ? "end" : "start")).attr("y", (n) => (n.col === 2 ? -4 : 4)).style("font-weight", 600)
    .style("paint-order", "stroke").style("stroke", "var(--surface)").attr("stroke-width", 4).attr("stroke-linejoin", "round").text((n) => (narrow ? n.id.replace(/ and other$/, " +").replace(/^Rest of world$/, "Rest") : n.id));
  lab.filter((n) => n.col === 2).append("text").attr("class", "v").attr("y", 12).style("font-size", "11px").text((n) => `${Math.round((n.value / total) * 100)}%`);
  lab.filter((n) => n.col === 1).select("text").append("tspan").attr("class", "v").attr("dx", 6).style("font-size", narrow ? "12px" : "10px").style("font-weight", 500).text((n) => `${Math.round((n.value / total) * 100)}%`);

  if (narrow) { const by = bottom + 34, bw = W - 4, k0 = fN[0].value / total, kb = g.append("g").attr("transform", `translate(2,${by})`);
    kb.append("text").attr("class", "lab").attr("y", -10).style("font-size", "11px").style("letter-spacing", ".06em").style("text-transform", "uppercase").style("fill", "var(--muted)").text(heads[2] ?? "");
    const part = kb.selectAll("g").data(fN).join("g").attr("transform", (_n, i) => `translate(${i ? bw * k0 : 0},0)`);
    part.append("rect").attr("width", (n) => Math.max(2, (bw * n.value) / total - (fN.indexOf(n) ? 0 : 2))).attr("height", 22).attr("rx", 4).style("fill", (n) => (n === fN[1] ? ctx.ink(4) : "var(--muted)"));
    part.append("text").attr("class", "lab").attr("x", (n) => (n === fN[1] ? (bw * n.value) / total : 0)).attr("y", 40).attr("text-anchor", (n) => (n === fN[1] ? "end" : "start")).style("font-weight", 600)
      .text((n) => `${n.id} ${Math.round((n.value / total) * 100)}%`);
    bind(ctx, part, (n) => ({ label: n.id, value: f(n.value), note: `${((n.value / total) * 100).toFixed(1)}% of the total` }), (n) => fN.indexOf(n)); }
  const pct = (v: number) => `${((v / total) * 100).toFixed(1)}% of the total`;
  bind(ctx, link, (l) => ({ label: `${l.s.id} → ${l.t.id}`, value: f(l.value), note: pct(l.value) }), (l) => Math.min(5, l.ink));
  bind(ctx, node, (n) => ({ label: n.id, value: f(n.value), note: pct(n.value) }), (n) => Math.min(5, n.ink ?? 0));
  const light = (on: (l: Link) => boolean) => link.style("stroke-opacity", (l) => (on(l) ? 0.75 : 0.08));
  link.on("pointerenter.f", (_e, l) => light((m) => m === l)).on("pointerleave.f", () => link.style("stroke-opacity", 0.42));
  node.on("pointerenter.f", (_e, n) => light((l) => l.s === n || l.t === n)).on("pointerleave.f", () => link.style("stroke-opacity", 0.42));

  // Play: follow one country's electricity through to its kind

  ctx.onEnter(() => { clipR.attr("width", 0).transition().duration(dur(ctx, 1600)).ease(d3.easeCubicInOut).attr("width", W);
    motionSound(ctx, { ms: dur(ctx, 1600), pos: d3.easeCubicInOut }); // the paper unrolls exactly as the ribbons reveal: loudest mid-sweep, silent as they settle
    node.style("opacity", 0).transition().duration(dur(ctx, 400)).delay((n) => n.col * 500).style("opacity", 1); });
};

type GNode = { id: string; label?: string; stage?: number | string };
type GData = { nodes?: GNode[]; links: { source: string; target: string; value: number }[] };
type FNode = { id: string; name: string; c: number; i: number; value: number; x: number; y: number; h: number; ink: number | null; ins: FLink[]; outs: FLink[] };
type FLink = { s: FNode; t: FNode; value: number; w: number; sy: number; ty: number };

// any process flow: columns come from the link graph (a node's longest path from a start), or from each node's own `stage` (a
// column number, or a column name in order of first use); nodes keep their given order within a column. Ribbons take the
// colour of where they go; starts are muted, like the example's countries.
const flow = (ctx: Ctx) => {
  const D = ctx.data as GData, narrow = ctx.width < 520, W = narrow ? 340 : 600, H = narrow ? fillH(ctx, W, 520, 720) : 460, bottom = H - 12, NW = narrow ? 10 : 12, gap = 9;
  const g = ctx.svg(W, H), uid = Math.random().toString(36).slice(2, 8), f = num(ctx, "links[].value"), fs = narrow ? 10.5 : 11;
  const L = D.links.filter((l) => +l.value > 0 && String(l.source) !== String(l.target)), given = new Map((D.nodes ?? []).map((n) => [String(n.id), n]));
  const ids = [...new Set([...(D.nodes ?? []).map((n) => String(n.id)), ...L.flatMap((l) => [String(l.source), String(l.target)])])];
  const depth = new Map(ids.map((id) => [id, 0])), named = [...new Set((D.nodes ?? []).map((n) => n.stage).filter((s): s is string => typeof s === "string"))];
  for (let k = 0; k < ids.length; k++) { let moved = false; // longest path; a loop stops growing after ids.length rounds
    for (const l of L) { const d = depth.get(String(l.source))! + 1; if (d > depth.get(String(l.target))!) { depth.set(String(l.target), d); moved = true; } } if (!moved) break; }
  const stage = (id: string) => { const s = given.get(id)?.stage; return typeof s === "number" ? s : typeof s === "string" ? named.indexOf(s) : depth.get(id)!; };
  const cs = [...new Set(ids.map(stage))].sort(d3.ascending), nC = cs.length;
  const nodes: FNode[] = ids.map((id, i) => ({ id, name: String(given.get(id)?.label ?? id), c: cs.indexOf(stage(id)), i, value: 0, x: 0, y: 0, h: 0, ink: null, ins: [], outs: [] }));
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const links: FLink[] = L.map((l) => { const s = byId.get(String(l.source))!, t = byId.get(String(l.target))!, x: FLink = { s, t, value: +l.value, w: 0, sy: 0, ty: 0 }; s.outs.push(x); t.ins.push(x); return x; });
  nodes.forEach((n) => (n.value = Math.max(d3.sum(n.ins, (l) => l.value), d3.sum(n.outs, (l) => l.value))));
  // inks in column order for every node something flows into; ctx.rest past six
  let ii = 0; d3.sort(nodes, (n) => n.c).forEach((n) => { if (n.ins.length) n.ink = ii++; });
  const paint = (n: FNode) => (n.ink == null ? "var(--muted)" : n.ink < 6 ? ctx.ink(n.ink) : ctx.rest);
  const total = d3.sum(nodes.filter((n) => !n.ins.length), (n) => n.value) || d3.max(nodes, (n) => n.value)!;
  const heads = String(hint<string>(ctx, "stages") ?? (named.length === nC ? named.join(";") : "")).split(";").map((x) => x.trim()).filter(Boolean), top = heads.length ? 34 : 12;
  // columns: on phones every label sits right of its bar; wider, the first column's sit left
  const x0 = narrow ? 2 : 104, xN = W - NW - (narrow ? W / nC - NW : 96), step = nC > 1 ? (xN - x0) / (nC - 1) : 0, room = (c: number) => (!narrow && c === 0 ? 96 : c === nC - 1 ? W - xN - NW - 8 : step - NW - 10);
  const colN = d3.range(nC).map((c) => nodes.filter((n) => n.c === c));
  const k = d3.min(colN, (col) => (bottom - top - (col.length - 1) * gap) / (d3.sum(col, (n) => n.value) || 1))!;
  for (const col of colN) { const used = d3.sum(col, (n) => n.value * k), pad = col.length > 1 ? Math.min(gap * 3, (bottom - top - used) / (col.length - 1)) : 0;
    let y = top + (bottom - top - used - pad * (col.length - 1)) / 2; for (const n of col) { n.x = x0 + n.c * step; n.y = y; n.h = n.value * k; y += n.h + pad; } }
  // ribbons stack at each end in the order of the node at their other end, so they cross as little as possible
  for (const n of nodes) { let o = n.y; for (const l of n.outs.sort((a, b) => a.t.y - b.t.y)) { l.w = l.value * k; l.sy = o + l.w / 2; o += l.w; }
    o = n.y; for (const l of n.ins.sort((a, b) => a.s.y - b.s.y)) { l.ty = o + l.value * k / 2; o += l.value * k; } }
  // ribbons are filled bands, not thick strokes: close columns and steep drops would fold a stroke over itself
  const path = (l: FLink) => { const a = l.s.x + NW, b = l.t.x, m = (a + b) / 2, h = l.w / 2;
    return `M${a},${l.sy - h}C${m},${l.sy - h} ${m},${l.ty - h} ${b},${l.ty - h}V${l.ty + h}C${m},${l.ty + h} ${m},${l.sy + h} ${a},${l.sy + h}Z`; };

  g.selectAll("text.hd").data(heads.slice(0, nC)).join("text").attr("class", "lab").attr("x", (_d, i) => x0 + i * step + (i === 0 && !narrow ? NW : 0)).attr("y", 14)
    .attr("text-anchor", (_d, i) => (i === 0 && !narrow ? "end" : "start")).style("font-size", "11px").style("letter-spacing", ".06em").style("text-transform", "uppercase").style("fill", "var(--muted)").text((d) => d);
  const clipId = `skf-${uid}`, clipR = g.append("defs").append("clipPath").attr("id", clipId).append("rect").attr("width", W).attr("height", H);
  const link = g.append("g").attr("clip-path", `url(#${clipId})`).selectAll("path").data(links).join("path").attr("d", path)
    .style("fill", (l) => paint(l.t)).style("fill-opacity", 0.42);
  const node = g.selectAll("rect.n").data(nodes).join("rect").attr("class", "n").attr("x", (n) => n.x).attr("y", (n) => n.y).attr("width", NW).attr("height", (n) => Math.max(1, n.h)).attr("rx", 2).style("fill", paint);
  // labels: name wrapped to the room before the next column, the share of the total under it
  const wrap = (s: string, w: number) => { const max = Math.max(6, Math.floor(w / (fs * 0.55))), out: string[] = [];
    for (const word of s.split(/\s+/)) { const last = out.length - 1; if (last >= 0 && (out[last] + " " + word).length <= max) out[last] += " " + word; else out.push(word); } return out; };
  const left = (n: FNode) => !narrow && n.c === 0;
  const lab = g.selectAll("g.l").data(nodes).join("g").attr("class", "l").attr("transform", (n) => `translate(${left(n) ? n.x - 8 : n.x + NW + 6},${n.y + n.h / 2})`).style("pointer-events", "none");
  lab.each(function (n) { const lines = [...wrap(n.name, room(n.c)), `${Math.round((n.value / total) * 100)}%`], lh = fs * 1.15;
    d3.select(this).selectAll("text").data(lines).join("text").attr("class", (_d, i) => (i === lines.length - 1 ? "v" : "lab")).attr("text-anchor", left(n) ? "end" : "start")
      .attr("y", (_d, i) => (i - (lines.length - 1) / 2) * lh + fs * 0.35).style("font-size", `${fs}px`).style("font-weight", (_d, i) => (i === lines.length - 1 ? 500 : 600))
      .style("paint-order", "stroke").style("stroke", "var(--surface)").attr("stroke-width", 4).attr("stroke-linejoin", "round").text((d) => d); });
  const pct = (v: number) => `${((v / total) * 100).toFixed(1)}% of the total`;
  bind(ctx, link, (l) => ({ label: `${l.s.name} → ${l.t.name}`, value: f(l.value), note: pct(l.value) }), (l) => Math.min(5, l.t.ink ?? 0));
  bind(ctx, node, (n) => ({ label: n.name, value: f(n.value), note: pct(n.value) }), (n) => Math.min(5, n.ink ?? 0));
  const light = (on: (l: FLink) => boolean) => link.style("fill-opacity", (l) => (on(l) ? 0.75 : 0.08)), rest = () => link.style("fill-opacity", 0.42);
  link.on("pointerenter.f", (_e, l) => light((m) => m === l)).on("pointerleave.f", rest);
  node.on("pointerenter.f", (_e, n) => light((l) => l.s === n || l.t === n)).on("pointerleave.f", rest);
  ctx.onEnter(() => { clipR.attr("width", 0).transition().duration(dur(ctx, 1600)).ease(d3.easeCubicInOut).attr("width", W);
    motionSound(ctx, { ms: dur(ctx, 1600), pos: d3.easeCubicInOut }); // the paper unrolls exactly as the ribbons reveal: loudest mid-sweep, silent as they settle
    node.style("opacity", 0).transition().duration(dur(ctx, 400)).delay((n) => (n.c * 1600) / Math.max(1, nC)).style("opacity", 1); });
};
export default render;
