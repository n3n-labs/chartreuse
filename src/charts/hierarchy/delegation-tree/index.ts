import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint, fillH, clip } from "../../../lib/kit";

// Delegation tree: who hands work to whom, and what came back. Small flat nodes on thin threads, one accent ink, the top
// node largest; a name by each node and nothing else at rest. A node's role, tools and number show in the inspector
// under the tree when it is hovered or tapped. An optional result node gathers the branches that finished; a failed
// branch's thread stops short with a cross. Takes { nodes: [{ id, name, parent?, role?, tools?, status?, value? }],
// result?: { name, role? } }, or a nested { name, children } tree.

type Raw = { id?: string | number; name?: string; parent?: string | number | null; role?: string; tools?: string[] | string; status?: string; value?: number | null; children?: Raw[] };
type Data = { nodes?: Raw[]; result?: { name?: string; role?: string } | null } | Raw | Raw[];
type N = { id: string; name: string; parent: string | null; role: string; tools: string[]; status: "ok" | "fail" | "run" | ""; statusWord: string; value: number | null; kids: N[]; depth: number; x: number; y: number; r: number; i: number; res?: boolean };

let uid = 0;
const FAIL = /^(error|errored|fail|failed|failure|timeout|timed out|no report|lost|blocked|crashed|cancel+ed)$/i, RUN = /^(running|busy|in progress|working|pending|started)$/i;

const render: ChartRender = (ctx) => {
  const D = ctx.data as Data, id = `dt${++uid}`;
  let raw: Raw[] = [];
  const flat = (r: Raw, parent: string | null, path: string) => { const k = String(r.id ?? r.name ?? path); raw.push({ ...r, id: k, parent: r.parent ?? parent }); (r.children ?? []).forEach((c, j) => flat(c, k, `${path}.${j}`)); };
  if (Array.isArray(D)) raw = D; else if ((D as any).nodes) raw = (D as any).nodes; else if ((D as Raw).name != null || (D as Raw).children) flat(D as Raw, null, "0");
  const res = !Array.isArray(D) && (D as any).result ? (D as any).result as { name?: string; role?: string } : null;
  const byId = new Map<string, N>();
  raw.forEach((r, i) => { if (!r || (r.id == null && r.name == null)) return; const k = String(r.id ?? r.name); if (byId.has(k)) return;
    const st = String(r.status ?? "").trim(), tools = Array.isArray(r.tools) ? r.tools.map(String) : r.tools ? String(r.tools).split(/[,;|]/).map((s) => s.trim()) : [];
    byId.set(k, { id: k, name: String(r.name ?? k), parent: r.parent != null && r.parent !== "" ? String(r.parent) : null, role: r.role ? String(r.role) : "", tools: tools.filter(Boolean),
      status: !st ? "" : FAIL.test(st) ? "fail" : RUN.test(st) ? "run" : "ok", statusWord: st, value: r.value != null && Number.isFinite(+r.value) ? +r.value : null, kids: [], depth: 0, x: 0, y: 0, r: 0, i }); });
  const all = [...byId.values()];
  all.forEach((n) => { if (n.parent && (!byId.has(n.parent) || n.parent === n.id)) n.parent = null; });
  const root = all.find((n) => !n.parent), narrow = ctx.width < 520;
  if (!root || all.length < 2) { const g = ctx.svg(narrow ? 360 : 600, 180); g.append("text").attr("class", "lab").attr("x", narrow ? 180 : 300).attr("y", 90).attr("text-anchor", "middle").text("A delegation tree needs a top node and at least one node under it"); return; }
  all.forEach((n) => { if (n !== root && !n.parent) n.parent = root.id; });
  all.forEach((n) => { if (n.parent) byId.get(n.parent)!.kids.push(n); });
  const seen = new Set<string>(); const visit = (n: N, d: number) => { seen.add(n.id); n.depth = d; n.kids = n.kids.filter((k) => !seen.has(k.id)); n.kids.forEach((k) => visit(k, d + 1)); };
  visit(root, 0); all.filter((n) => !seen.has(n.id)).forEach((n) => { n.parent = root.id; root.kids.push(n); visit(n, 1); });
  const nodes: N[] = []; const order = (n: N) => { nodes.push(n); n.kids.forEach(order); }; order(root);
  const leaves = nodes.filter((n) => !n.kids.length), maxDepth = d3.max(nodes, (n) => n.depth)!;
  const ok = leaves.filter((l) => l.status !== "fail"), failed = leaves.filter((l) => l.status === "fail");
  const fV = num(ctx, "nodes[].value"), noun = hint<string>(ctx, "noun") ?? "branches", doneWord = hint<string>(ctx, "doneWord") ?? "finished";
  const accent = ctx.ink(0), failInk = "var(--fail)";

  // layout: top-down when every leaf gets ~84 units for its name; else an indented list (phones, wide teams)
  const wide = !!ctx.height && ctx.height < ctx.width * 0.8 && !narrow;
  const W = narrow ? 360 : wide ? 900 : 600, pad = 12, insH = narrow ? 112 : 96;
  const perLeaf = (W - 2 * pad) / leaves.length, stacked = narrow || perLeaf < 84;
  const rRoot = stacked ? 14 : 22, rNode = stacked ? 8 : 11;
  let H: number;
  const R = res ? ({ id: "__result", name: String(res.name ?? "Result"), role: res.role ? String(res.role) : "", tools: [], kids: [], status: "", statusWord: "", value: null, depth: maxDepth + 1, parent: null, x: 0, y: 0, r: 0, i: -1, res: true } as N) : null;
  if (!stacked) {
    const levels = maxDepth + 1 + (R ? 1 : 0), H0 = 44 + levels * 100 + insH;
    H = fillH(ctx, W, H0, H0 * 1.8);
    const step = (H - insH - 76) / Math.max(1, levels - 1);
    leaves.forEach((l, j) => (l.x = pad + perLeaf * (j + 0.5)));
    const place = (n: N): number => (n.kids.length ? (n.x = d3.mean(n.kids.map(place))!) : n.x); place(root);
    nodes.forEach((n) => { n.y = 44 + n.depth * step; n.r = n === root ? rRoot : rNode; });
    if (R) { R.x = W / 2; R.y = 44 + (maxDepth + 1) * step; R.r = rRoot * 0.8; }
  } else {
    const rows = nodes.length + (R ? 1 : 0), H0 = 24 + rows * 40 + insH;
    H = fillH(ctx, W, H0, H0 * 1.7);
    const rh = Math.min(64, (H - insH - 30) / rows), ind = 26;
    nodes.forEach((n, j) => { n.x = pad + 16 + n.depth * ind; n.y = 22 + j * rh; n.r = n === root ? rRoot : rNode; });
    if (R) { R.x = pad + 16; R.y = 22 + nodes.length * rh; R.r = rRoot * 0.85; }
  }
  const g = ctx.svg(W, H), defs = g.append("defs");
  defs.append("filter").attr("id", `${id}-glow`).attr("x", "-300%").attr("y", "-300%").attr("width", "700%").attr("height", "700%").append("feGaussianBlur").attr("stdDeviation", 4);

  // threads: thin curves, parent to child; then each leaf into the result; a failed leaf's thread stops with a cross
  type E = { from: N; to: N | null; fail: boolean; d: string; el?: SVGPathElement };
  const curve = (a: { x: number; y: number }, b: { x: number; y: number }) => { const m = (a.y + b.y) / 2; return `M${a.x},${a.y}C${a.x},${m} ${b.x},${m} ${b.x},${b.y}`; };
  const elbow = (a: { x: number; y: number }, b: { x: number; y: number }) => `M${a.x},${a.y}V${b.y - 8}Q${a.x},${b.y} ${a.x + 8},${b.y}H${b.x}`;
  const edges: E[] = nodes.flatMap((n) => n.kids.map((k) => ({ from: n, to: k, fail: false,
    d: stacked ? elbow({ x: n.x, y: n.y + n.r }, { x: k.x - k.r, y: k.y }) : curve({ x: n.x, y: n.y + n.r }, { x: k.x, y: k.y - k.r }) })));
  const busX = W - pad - 4;
  const inEdges: E[] = R ? leaves.map((l) => ({ from: l, to: null, fail: l.status === "fail",
    d: stacked ? `M${l.x + l.r + 4 + Math.min(150, l.name.length * 6.6) + 10},${l.y}H${busX}V${R.y}H${R.x + R.r + 4 + Math.min(150, R.name.length * 7.4) + 10}` : curve({ x: l.x, y: l.y + l.r + 28 }, { x: R.x + (l.x - R.x) * 0.12, y: R.y - R.r - 4 }) })) : [];
  const drawn = [...edges, ...inEdges];
  const TG = g.append("g").style("pointer-events", "none");
  const thread = TG.selectAll<SVGPathElement, E>("path.t").data(drawn).join("path").attr("class", "t").attr("d", (e) => e.d).style("fill", "none")
    .style("stroke", (e) => (e.fail ? failInk : accent)).attr("stroke-width", (e) => (e.from === root ? 1.3 : 1)).style("stroke-opacity", (e) => (e.fail ? 0.75 : 0.5)).attr("stroke-linecap", "round")
    .each(function (e) { e.el = this; });
  const frac = (L: number) => Math.min(0.42, 26 / Math.max(1, L));
  thread.filter((e) => e.fail).each(function () { const L = this.getTotalLength?.() ?? 0; if (L) d3.select(this).style("stroke-dasharray", `${(L * frac(L)).toFixed(1)} ${L.toFixed(1)}`); });
  const crosses = inEdges.filter((e) => e.fail).map((e) => { const L = e.el?.getTotalLength?.() ?? 0; return L ? e.el!.getPointAtLength(L * frac(L)) : null; }).filter(Boolean) as DOMPoint[];
  TG.selectAll("path.x").data(crosses).join("path").attr("class", "x").attr("transform", (p) => `translate(${p.x},${p.y})`).attr("d", "M-3.5,-3.5L3.5,3.5M-3.5,3.5L3.5,-3.5").style("stroke", failInk).attr("stroke-width", 1.6).attr("stroke-linecap", "round");
  // small bright joints where a thread leaves or meets a node
  const joints = drawn.flatMap((e) => { const L = e.el?.getTotalLength?.() ?? 0; if (!L) return []; const a = e.el!.getPointAtLength(0), b = e.el!.getPointAtLength(L); return e.fail ? [{ p: a, fail: true }] : [{ p: a, fail: false }, { p: b, fail: false }]; });
  TG.selectAll("circle.j").data(joints).join("circle").attr("class", "j").attr("cx", (j) => j.p.x).attr("cy", (j) => j.p.y).attr("r", 1.7).style("fill", (j) => (j.fail ? failInk : accent));

  // nodes: flat dots in the accent ink, the top node and the result largest; a failed node a hollow ring with a cross in the
  // fail ink. Glow is kept for what moves: the orbs of the replay
  const big0 = (n: N) => n === root || !!n.res;
  const NG = g.append("g").selectAll<SVGGElement, N>("g").data(R ? [...nodes, R] : nodes).join("g").attr("transform", (n) => `translate(${n.x},${n.y})`).style("cursor", "pointer");
  NG.append("circle").attr("class", "core").attr("r", (n) => n.r).style("fill", (n) => (n.status === "fail" || n.status === "run" ? "var(--surface)" : big0(n) ? accent : `color-mix(in oklab, ${accent} 78%, var(--surface))`))
    .style("stroke", (n) => (n.status === "fail" ? failInk : n.status === "run" ? accent : "none")).attr("stroke-width", 1.6);
  NG.filter((n) => n.status === "fail").append("path").attr("d", (n) => { const k = n.r * 0.42; return `M${-k},${-k}L${k},${k}M${-k},${k}L${k},${-k}`; }).style("stroke", failInk).attr("stroke-width", 1.6).attr("stroke-linecap", "round");
  NG.filter((n) => n.status === "run").append("circle").attr("r", (n) => n.r * 0.4).style("fill", accent);
  // the result: a ring round a lit core, so it reads as the place things gather
  NG.filter((n) => !!n.res).append("circle").attr("r", (n) => n.r + 4).style("fill", "none").style("stroke", accent).style("stroke-opacity", 0.6).attr("stroke-width", 1);
  // names: under the node (tree) or beside it (list); the top node and the result in bold; the top node's name above it
  const nameChars = stacked ? 30 : Math.max(7, Math.floor((perLeaf - 8) / 6.8));
  NG.append("text").attr("class", "lab").style("font-size", (n) => (big0(n) ? "13.5px" : "12px")).style("font-weight", (n) => (big0(n) ? 700 : 500))
    .attr("x", (n) => (stacked ? n.r + 8 : 0)).attr("y", (n) => (stacked ? 4.5 : n === root ? -n.r - 12 : n.r + 18 + (n.res ? 4 : 0))).attr("text-anchor", stacked ? "start" : "middle")
    .style("fill", (n) => (n.status === "fail" ? "var(--muted)" : "var(--fg)"))
    .text((n) => clip(n.name, big0(n) ? 40 : nameChars));

  // the inspector, under the tree: at rest the finding (how many came back); on hover or tap a node's role, tools and number
  const iy = H - insH + (narrow ? 14 : 18), I = g.append("g").attr("transform", `translate(${pad},${iy})`);
  I.append("line").attr("x1", 0).attr("x2", W - 2 * pad).attr("y1", -8).attr("y2", -8).style("stroke", "var(--grid)");
  const rest = I.append("g"), insp = I.append("g").style("opacity", 0);
  const big = rest.append("text").attr("class", "big").attr("x", 0).attr("y", 34).style("font-size", narrow ? "26px" : "30px").text(`${ok.length} of ${leaves.length}`);
  const note = rest.append("text").attr("class", "lab").attr("y", 22).style("font-size", narrow ? "12px" : "13px");
  note.append("tspan").text(`${noun} ${doneWord}`);
  note.append("tspan").attr("dy", 17).style("fill", failed.length ? failInk : "var(--muted)").text(failed.length ? clip(`${failed.length} did not: ${failed.map((f) => f.name).join(", ")}`, narrow ? 40 : 64) : `${nodes.length} nodes over ${maxDepth + 1} levels`);
  const placeNote = () => { let w = 0; try { w = (big.node() as SVGTextElement).getComputedTextLength(); } catch { /* no layout */ } const xx = (w > 0 ? w : 70) + 12; note.attr("x", xx); note.selectAll("tspan").attr("x", xx); };
  placeNote(); if (typeof document !== "undefined" && document.fonts?.status === "loading") document.fonts.ready.then(placeNote);
  const statusLine = (n: N) => (n.res ? `from ${ok.length} of ${leaves.length}` : [n.statusWord, n.value != null ? fV(n.value) : ""].filter(Boolean).join(" · "));
  const show = (n: N | null) => {
    if (!n) { insp.style("opacity", 0); rest.style("opacity", 1); return; }
    insp.selectAll("*").remove();
    insp.append("text").attr("class", "lab").attr("x", 0).attr("y", 14).style("font-size", "14px").style("font-weight", 700).text(clip(n.name, narrow ? 24 : 40));
    insp.append("text").attr("class", "v").attr("x", W - 2 * pad).attr("y", 14).attr("text-anchor", "end").style("font-size", "11.5px").style("fill", n.status === "fail" ? failInk : "var(--muted)").text(statusLine(n));
    if (n.role) insp.append("text").attr("class", "lab").attr("x", 0).attr("y", 33).style("font-size", "12px").style("fill", "var(--muted)").text(clip(n.role, narrow ? 50 : 88));
    let cx = 0; const cy = n.role ? 44 : 26, fs = 10.5;
    for (const tool of n.tools) { const w = tool.length * fs * 0.64 + 12; if (cx + w > W - 2 * pad) break;
      const c = insp.append("g").attr("transform", `translate(${cx},${cy})`);
      c.append("rect").attr("width", w).attr("height", 17).attr("rx", 8.5).style("fill", `color-mix(in oklab, ${accent} 14%, var(--surface))`).style("stroke", accent).style("stroke-opacity", 0.4).attr("stroke-width", 0.8);
      c.append("text").attr("class", "v").attr("x", w / 2).attr("y", 12.2).attr("text-anchor", "middle").style("font-size", `${fs}px`).text(tool); cx += w + 5; }
    rest.style("opacity", 0); insp.style("opacity", 1); };

  // hover and tap: the node's chain up and down stays lit and the inspector fills
  const chain = (n: N) => { const s = new Set<string>([n.id]);
    if (n.res) { ok.forEach((l) => { let p: string | null = l.id; while (p) { s.add(p); p = byId.get(p)!.parent; } }); return s; }
    let p = n.parent; while (p) { s.add(p); p = byId.get(p)!.parent; }
    const down = (m: N) => { if (!m.kids.length && m.status !== "fail") s.add("__result"); m.kids.forEach((k) => { s.add(k.id); down(k); }); }; down(n); return s; };
  bind(ctx, NG, (n) => ({ label: n.name, value: statusLine(n) || n.role || `${n.kids.length} under it`,
    note: [n.role, n.tools.length ? `tools: ${n.tools.join(", ")}` : "", n.kids.length ? `hands work to ${n.kids.map((k) => k.name).join(", ")}` : ""].filter(Boolean).join("; ") }), (n) => Math.min(5, n.depth));
  NG.on("pointerenter.l", (_e, n) => { const keep = chain(n); NG.style("opacity", (m) => (keep.has(m.id) ? 1 : 0.25)); thread.style("opacity", (e) => (keep.has(e.from.id) && (e.to ? keep.has(e.to.id) : keep.has("__result")) ? 1 : 0.1)); show(n); })
    .on("pointerleave.l", () => { NG.style("opacity", 1); thread.style("opacity", 1); show(null); });

  // motion: nodes light up level by level; an orb runs down each thread (the hand-off), then from each finished leaf into
  // the result (the report); a failed branch's orb fades at its cross
  const OG = g.append("g").style("pointer-events", "none");
  let timers: d3.Timer[] = [];
  const orb = (e: E, ms: number, delay: number, upto = 1) => { const el = e.el!, len = el.getTotalLength?.() ?? 0; if (!len) return;
    const ink = e.fail ? failInk : accent, halo = OG.append("circle").attr("r", 5).style("fill", ink).style("opacity", 0).attr("filter", `url(#${id}-glow)`), core = OG.append("circle").attr("r", 2).style("fill", ink).style("opacity", 0);
    const t = d3.timer((el2) => { const u = (el2 - delay) / ms; if (u < 0) return; if (u >= 1) { t.stop(); halo.remove(); core.remove(); return; }
      const p = el.getPointAtLength(d3.easeSinInOut(u) * len * upto), a = Math.min(1, u * 6, (1 - u) * 5); halo.attr("cx", p.x).attr("cy", p.y).style("opacity", 0.9 * a); core.attr("cx", p.x).attr("cy", p.y).style("opacity", a); });
    timers.push(t); };
  const stopAll = () => { timers.forEach((t) => t.stop()); timers = []; OG.selectAll("*").remove(); };
  const run = () => {
    if (ctx.reduced) return; stopAll();
    NG.style("opacity", 0).transition().delay((n) => n.depth * 220).duration(dur(ctx, 380)).style("opacity", 1);
    thread.style("opacity", 0).transition().delay((e) => (e.to ? e.from.depth * 220 + 160 : (maxDepth + 1) * 220)).duration(dur(ctx, 380)).style("opacity", 1);
    const t0 = (maxDepth + 2) * 220 + 200, leg = 700;
    edges.forEach((e) => orb(e, leg, t0 + e.from.depth * leg));
    inEdges.forEach((e, j) => orb(e, leg, t0 + maxDepth * leg + 150 + j * 80, e.fail ? frac(e.el?.getTotalLength?.() ?? 1) : 1));
    d3.range(maxDepth + 2).forEach((d) => d3.timeout(() => ctx.sound.pop(Math.min(5, d)), d * 220));
    d3.timeout(() => { ctx.sound.land(0.5); ctx.sound.done(); }, t0 + (maxDepth + 1) * leg + 300);
  };
  const b = ctx.button("Replay", () => run());
  if (ctx.reduced) b.style.display = "none";
  ctx.onEnter(() => { ctx.sound.appear(); run(); });
  return () => stopAll();
};
export default render;
