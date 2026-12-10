import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint, fillH, clip } from "../../../lib/kit";

// A dependency graph (a DAG): tasks and the tasks they wait for, laid out in layers, with the critical path (the chain of
// tasks that decides when everything is done) drawn as a lit thread. Each link is a thin thread; when a task finishes a
// glowing orb runs down every thread leaving it, like an impulse along a nerve.

type Raw = { id?: string | number; label?: string; group?: string; duration?: number | null; after?: (string | number)[] | string | null };
type Data = { tasks?: Raw[]; nodes?: Raw[]; edges?: [string | number, string | number][]; links?: { source: string | number; target: string | number }[] } | Raw[];
type T = { id: string; label: string; group: string; d: number; after: string[]; next: string[]; layer: number; es: number; ef: number; ls: number; slack: number; crit: boolean; x: number; y: number; w: number; i: number };

let uid = 0;
const wrap = (s: string, n: number, max = 2) => {
  const out: string[] = []; let cur = "";
  for (const w of s.split(/\s+/)) { if (cur && (cur + " " + w).length > n) { out.push(cur); cur = w; } else cur = cur ? cur + " " + w : w; }
  if (cur) out.push(cur);
  return (out.length > max ? [...out.slice(0, max - 1), out.slice(max - 1).join(" ")] : out).map((l) => clip(l, n));
};

const render: ChartRender = (ctx) => {
  const D = ctx.data as Data, id = `tg${++uid}`;
  // tasks with `after` lists; or nodes plus edges / links
  const rows: Raw[] = Array.isArray(D) ? D : D.tasks ?? D.nodes ?? [];
  const extra: [string, string][] = Array.isArray(D) ? [] : [...(D.edges ?? []).map(([a, b]) => [String(a), String(b)] as [string, string]), ...(D.links ?? []).map((l) => [String(l.source), String(l.target)] as [string, string])];
  const byId = new Map<string, T>();
  rows.forEach((r, i) => { if (r == null || r.id == null) return; const k = String(r.id); if (byId.has(k)) return;
    const d = Number(r.duration); const after = r.after == null ? [] : Array.isArray(r.after) ? r.after.map(String) : String(r.after).split(/[,;|]/).map((s) => s.trim()).filter(Boolean);
    byId.set(k, { id: k, label: r.label != null && String(r.label) !== "" ? String(r.label) : k, group: r.group != null ? String(r.group) : "", d: Number.isFinite(d) && d > 0 ? d : 0, after, next: [], layer: 0, es: 0, ef: 0, ls: 0, slack: 0, crit: false, x: 0, y: 0, w: 0, i }); });
  extra.forEach(([a, b]) => { const t = byId.get(b); if (t && byId.has(a) && !t.after.includes(a)) t.after.push(a); });
  const tasks = [...byId.values()];
  tasks.forEach((t) => { t.after = [...new Set(t.after.filter((a) => byId.has(a) && a !== t.id))]; });
  const narrow = ctx.width < 520, wide = !!ctx.height && ctx.height < ctx.width * 0.8 && !narrow;
  const W = narrow ? 360 : wide ? 920 : 600;
  if (tasks.length < 2) { const g = ctx.svg(W, 200); g.append("text").attr("class", "lab").attr("x", W / 2).attr("y", 100).attr("text-anchor", "middle").text("A task graph needs at least two tasks"); return; }

  // topological order (Kahn); links that close a loop are dropped so the drawing still stands
  const indeg = new Map(tasks.map((t) => [t.id, t.after.length])), order: T[] = [], queue = tasks.filter((t) => !t.after.length);
  tasks.forEach((t) => t.after.forEach((a) => byId.get(a)!.next.push(t.id)));
  while (queue.length) { const t = queue.shift()!; order.push(t); for (const n of t.next) { indeg.set(n, indeg.get(n)! - 1); if (indeg.get(n) === 0) queue.push(byId.get(n)!); } }
  if (order.length < tasks.length) { const seen = new Set(order.map((t) => t.id)); for (const t of tasks) if (!seen.has(t.id)) { t.after = t.after.filter((a) => seen.has(a)); order.push(t); seen.add(t.id); }
    tasks.forEach((t) => (t.next = [])); tasks.forEach((t) => t.after.forEach((a) => byId.get(a)!.next.push(t.id))); }
  // the schedule: earliest start and finish forward, latest start backward; slack 0 = on the critical path
  for (const t of order) { t.es = d3.max(t.after, (a) => byId.get(a)!.ef) ?? 0; t.ef = t.es + t.d; t.layer = (d3.max(t.after, (a) => byId.get(a)!.layer) ?? -1) + 1; }
  const end = d3.max(tasks, (t) => t.ef) ?? 0;
  for (const t of [...order].reverse()) { const lf = t.next.length ? d3.min(t.next, (n) => byId.get(n)!.ls)! : end; t.ls = lf - t.d; t.slack = Math.max(0, t.ls - t.es); }
  // one chain, not every tie: walk from the last finisher back through the predecessor that finishes latest
  const eps = 1e-9; let cur: T | undefined = tasks.filter((t) => !t.next.length).sort((a, b) => b.ef - a.ef || a.i - b.i)[0];
  const path: T[] = [];
  while (cur) { cur.crit = true; path.unshift(cur); const c: T = cur; cur = c.after.map((a) => byId.get(a)!).filter((p) => Math.abs(p.ef - c.es) < eps).sort((a, b) => b.ef - a.ef || a.i - b.i)[0]; }
  const critSet = new Set(path.map((t) => t.id)), critEdge = (a: T, b: T) => critSet.has(a.id) && critSet.has(b.id) && path.indexOf(b) === path.indexOf(a) + 1;
  const work = d3.sum(tasks, (t) => t.d), fD = num(ctx, "tasks[].duration"), noun = hint<string>(ctx, "noun") ?? "tasks";
  const hasD = work > 0;
  // a short duration for the pills: "8 min", "3 h"; other units print in full
  const SHORT: Record<string, string> = { minutes: "min", minute: "min", seconds: "s", second: "s", hours: "h", hour: "h", days: "d", day: "d", milliseconds: "ms" };
  const short = (v: number) => { const u = (fD.unit ?? "").toLowerCase(); return SHORT[u] ? `${fD.short(v)} ${SHORT[u]}` : fD(v); };

  // layers: one row (columns on wide frames) per depth; within a layer the critical task sits in the middle and the rest
  // are ordered by the mean slot of what they wait for (a few sweeps cut crossings)
  const L = d3.max(tasks, (t) => t.layer)! + 1, layers: T[][] = d3.range(L).map((l) => tasks.filter((t) => t.layer === l));
  const slot = new Map<string, number>();
  layers.forEach((ly) => ly.forEach((t, i) => slot.set(t.id, i - (ly.length - 1) / 2)));
  for (let sweep = 0; sweep < 4; sweep++) layers.forEach((ly, l) => { if (!l) return;
    const bc = (t: T) => (t.after.length ? d3.mean(t.after, (a) => slot.get(a)!)! : 0);
    const others = ly.filter((t) => !t.crit).sort((a, b) => bc(a) - bc(b)), c = ly.find((t) => t.crit);
    const seq = c ? (() => { const left = others.filter((t) => bc(t) <= bc(c)), right = others.filter((t) => bc(t) > bc(c)); while (left.length > right.length + 1) right.unshift(left.pop()!); while (right.length > left.length + 1) left.push(right.shift()!); return [...left, c, ...right]; })() : others;
    seq.forEach((t, i) => slot.set(t.id, i - (seq.length - 1) / 2)); layers[l] = seq; });
  layers[0].sort((a, b) => Number(b.crit) - Number(a.crit)); // a single root sits in the middle anyway

  // frame
  const maxRow = d3.max(layers, (l) => l.length)!, sumH = narrow ? 76 : 64;
  const H0 = wide ? 440 : narrow ? Math.max(480, L * 46 + sumH + 30) : Math.max(520, L * 58 + sumH + 30);
  const H = fillH(ctx, W, H0, Math.max(H0, 1400)), g = ctx.svg(W, H);
  const font = narrow ? 11 : 12, sub = 11, padX = 10;
  const top = 18, bot = H - sumH - 8;
  // cross-axis room per task: a pill as wide as its slot allows
  const crossLen = wide ? bot - top : W - 2 * padX, mainLen = wide ? W - 2 * padX : bot - top;
  const cell = crossLen / maxRow, pitch = mainLen / L, pillW = wide ? Math.min(180, pitch * 0.86) : Math.min(180, cell - 6), pillH = wide ? Math.max(12, Math.min(60, cell - 8)) : Math.max(34, Math.min(62, pitch * 0.76));
  const charsFor = (w: number) => Math.max(7, Math.floor((w - 12) / (font * 0.64))), maxLines = pillH >= 56 ? 3 : pillH >= 46 ? 2 : 1;
  tasks.forEach((t) => { const k = layers[t.layer].indexOf(t), n = layers[t.layer].length, cl = wide ? cell : Math.min(crossLen / n, (narrow ? 200 : 220) + 6), c = (crossLen - n * cl) / 2 + (k + 0.5) * cl, m = (t.layer + 0.5) * (mainLen / L);
    if (wide) { t.x = padX + m; t.y = top + c; } else { t.x = padX + c; t.y = top + m; } t.w = wide ? pillW : cl - 6; });

  // glow: a soft blur for the orbs' halo and the lit thread
  const defs = g.append("defs");
  const f = defs.append("filter").attr("id", `${id}-glow`).attr("x", "-200%").attr("y", "-200%").attr("width", "500%").attr("height", "500%");
  f.append("feGaussianBlur").attr("stdDeviation", 3.2);
  const f2 = defs.append("filter").attr("id", `${id}-soft`).attr("x", "-20%").attr("y", "-20%").attr("width", "140%").attr("height", "140%");
  f2.append("feGaussianBlur").attr("stdDeviation", 2.2);
  const f3 = defs.append("filter").attr("id", `${id}-neon`).attr("x", "-30%").attr("y", "-60%").attr("width", "160%").attr("height", "220%");
  f3.append("feGaussianBlur").attr("stdDeviation", 5);

  // colour: one ink per kind of worker ("Search agent 2" is a Search agent) when there are six kinds or fewer
  const kindOf = (t: T) => t.group.replace(/\s*#?\d+$/, "").trim(), kinds = [...new Set(tasks.map(kindOf).filter(Boolean))];
  const coloured = kinds.length > 0 && kinds.length <= 6, inkOf = (t: T) => (coloured && kindOf(t) ? ctx.ink(kinds.indexOf(kindOf(t))) : t.crit ? ctx.ink(0) : "var(--muted)");

  // threads: thin elbows with rounded corners, from the end of one card to the start of the next
  type E = { a: T; b: T; crit: boolean; d: string; el?: SVGPathElement };
  const edges: E[] = tasks.flatMap((b) => b.after.map((a) => byId.get(a)!).map((a) => ({ a, b, crit: critEdge(a, b), d: "" })));
  const elbow = (u1: number, v1: number, u2: number, v2: number, flip: boolean) => { // u runs along the flow, v across it
    const P = (u: number, v: number) => (flip ? `${u},${v}` : `${v},${u}`), dv = v2 - v1, mu = (u1 + u2) / 2;
    if (Math.abs(dv) < 1) return `M${P(u1, v1)}L${P(u2, v2)}`;
    const r = Math.min(9, Math.abs(dv) / 2, (u2 - u1) / 2), s = Math.sign(dv);
    return `M${P(u1, v1)}L${P(mu - r, v1)}Q${P(mu, v1)} ${P(mu, v1 + s * r)}L${P(mu, v2 - s * r)}Q${P(mu, v2)} ${P(mu + r, v2)}L${P(u2, v2)}`; };
  edges.forEach((e) => { const { a, b } = e;
    e.d = wide ? elbow(a.x + a.w / 2, a.y, b.x - b.w / 2, b.y, true) : elbow(a.y + pillH / 2, a.x, b.y - pillH / 2, b.x, false); });
  const critInk = "var(--fg)";
  const threadG = g.append("g").style("pointer-events", "none");
  // the lit thread's halo under it
  threadG.selectAll("path.halo").data(edges.filter((e) => e.crit)).join("path").attr("class", "halo").attr("d", (e) => e.d).style("fill", "none").style("stroke", critInk).attr("stroke-width", 5).style("stroke-opacity", 0.35).attr("filter", `url(#${id}-soft)`);
  const thread = threadG.selectAll<SVGPathElement, E>("path.t").data(edges).join("path").attr("class", "t").attr("d", (e) => e.d).style("fill", "none")
    .style("stroke", (e) => (e.crit ? critInk : inkOf(e.a))).attr("stroke-width", (e) => (e.crit ? 1.6 : 1)).style("stroke-opacity", (e) => (e.crit ? 0.95 : 0.45)).attr("stroke-linecap", "round")
    .each(function (e) { e.el = this; });
  // small bright dots where a thread meets a card
  const ends = edges.flatMap((e) => { const L = e.el?.getTotalLength?.() ?? 0, p0 = L ? e.el!.getPointAtLength(0) : null, p1 = L ? e.el!.getPointAtLength(L) : null;
    return p0 && p1 ? [{ e, p: p0 }, { e, p: p1 }] : []; });
  threadG.selectAll("circle.j").data(ends).join("circle").attr("class", "j").attr("cx", (d) => d.p.x).attr("cy", (d) => d.p.y).attr("r", (d) => (d.e.crit ? 2.6 : 2))
    .style("fill", (d) => (d.e.crit ? critInk : inkOf(d.e.a))).style("opacity", (d) => (d.e.crit ? 1 : 0.8));

  // pills
  const node = g.append("g").selectAll<SVGGElement, T>("g").data(tasks).join("g").attr("transform", (t) => `translate(${t.x},${t.y})`);
  // cards: a dark face with a thin neon edge in the worker's ink and a soft glow around it; brighter on the critical path
  node.append("rect").attr("x", (t) => -t.w / 2).attr("y", -pillH / 2).attr("width", (t) => t.w).attr("height", pillH).attr("rx", 9).style("fill", "none")
    .style("stroke", inkOf).attr("stroke-width", 3).style("stroke-opacity", (t) => (t.crit ? 0.75 : 0.35)).attr("filter", `url(#${id}-neon)`).style("pointer-events", "none");
  node.append("rect").attr("x", (t) => -t.w / 2).attr("y", -pillH / 2).attr("width", (t) => t.w).attr("height", pillH).attr("rx", 9)
    .style("fill", (t) => `color-mix(in oklab, ${inkOf(t)} 9%, var(--surface))`)
    .style("stroke", inkOf).attr("stroke-width", (t) => (t.crit ? 1.6 : 1.1)).style("stroke-opacity", (t) => (t.crit ? 1 : 0.7));
  // progress fill, clipped to the pill: full at rest; the replay fills it while the task runs
  node.append("clipPath").attr("id", (t) => `${id}-c${t.i}`).append("rect").attr("x", (t) => -t.w / 2).attr("y", -pillH / 2).attr("width", (t) => t.w).attr("height", pillH).attr("rx", 9);
  const fill = node.append("rect").attr("clip-path", (t) => `url(#${id}-c${t.i})`).attr("x", (t) => -t.w / 2).attr("y", -pillH / 2).attr("height", pillH).attr("width", (t) => t.w)
    .style("fill", inkOf).style("opacity", 0.16).style("pointer-events", "none");
  node.filter((t) => t.w >= 52 && pillH >= 30).append("text").attr("class", "lab").attr("text-anchor", "middle").style("font-size", `${font}px`).style("font-weight", (t) => (t.crit ? 700 : 500)).style("pointer-events", "none")
    .each(function (t) { const chars = charsFor(t.w), subTxt = [hasD ? short(t.d) : "", narrow && t.w < 120 ? "" : t.group].filter(Boolean).join(" · ");
      const lines = wrap(t.label, chars, Math.max(1, maxLines - (subTxt ? 1 : 0))), tt = d3.select(this), n = lines.length + (subTxt ? 1 : 0), lh = font + 2, y0 = -((n - 1) * lh) / 2 + font * 0.36;
      lines.forEach((l, i) => tt.append("tspan").attr("x", 0).attr("y", y0 + i * lh).text(l));
      if (subTxt) tt.append("tspan").attr("class", "v").attr("x", 0).attr("y", y0 + lines.length * lh).style("font-size", `${sub}px`).style("font-weight", 400).style("fill", "var(--muted)").text(clip(subTxt, chars + 2)); });

  // the summary under the graph: the critical path's length against all the work
  const sy = H - sumH + (narrow ? 8 : 22), S = g.append("g");
  const big = S.append("text").attr("class", "big").attr("x", padX + 2).attr("y", sy + 10).style("font-size", narrow ? "26px" : "30px").style("fill", "var(--fg)").text(hasD ? fD(end) : `${path.length}`);
  const note = S.append("text").attr("class", "lab").attr("y", sy + 4).style("font-size", narrow ? "11.5px" : "13px");
  const l1 = hasD ? `critical path: ${path.length} of ${tasks.length} ${noun} set the finish` : `${noun} on the longest chain, of ${tasks.length}`;
  const l2 = hasD ? `${fD(work)} of work in all; the rest ran alongside` : `${edges.length} links`;
  note.append("tspan").text(l1); note.append("tspan").attr("dy", 16).style("fill", "var(--muted)").text(l2);
  const placeNote = () => { if (narrow) { note.attr("x", padX + 2).attr("y", sy + 30); note.selectAll("tspan").attr("x", padX + 2); return; } let w = 0; try { w = (big.node() as SVGTextElement).getComputedTextLength(); } catch { /* no layout */ } note.attr("x", padX + 2 + (w > 0 ? w : 90) + 12); note.selectAll("tspan").attr("x", padX + 2 + (w > 0 ? w : 90) + 12); };
  placeNote(); if (typeof document !== "undefined" && document.fonts?.status === "loading") document.fonts.ready.then(placeNote);

  // hover
  bind(ctx, node, (t) => ({ label: t.label, value: hasD ? `${fD(t.d)}${t.group ? ` · ${t.group}` : ""}` : t.group || `step ${t.layer + 1}`,
    note: [hasD ? `starts at ${fD(t.es)}, ends at ${fD(t.ef)}` : "", t.crit ? "on the critical path: any delay delays the end" : hasD ? `can slip ${fD(t.slack)} without delaying the end` : "",
      t.after.length ? `waits for ${t.after.map((a) => byId.get(a)!.label).join(", ")}` : "starts first"].filter(Boolean).join("; ") }), (t) => (t.crit ? 0 : 3));
  const lightUp = (t: T | null) => {
    if (!t) { node.style("opacity", 1); thread.style("stroke-opacity", (e) => (e.crit ? 0.95 : 0.45)); return; }
    const up = new Set<string>(), down = new Set<string>(), walk = (k: string, dir: "after" | "next", s: Set<string>) => { for (const n of byId.get(k)![dir]) if (!s.has(n)) { s.add(n); walk(n, dir, s); } };
    walk(t.id, "after", up); walk(t.id, "next", down); const keep = new Set([t.id, ...up, ...down]);
    node.style("opacity", (x) => (keep.has(x.id) ? 1 : 0.28)); thread.style("stroke-opacity", (e) => (keep.has(e.a.id) && keep.has(e.b.id) ? 1 : 0.1)); };
  node.on("pointerenter.l", (_e, t) => lightUp(t)).on("pointerleave.l", () => lightUp(null));

  // orbs: a bright core and a blurred halo that run along a thread
  const orbG = g.append("g").style("pointer-events", "none");
  let timers: d3.Timer[] = [], ambient: d3.Timer | null = null;
  const orb = (e: E, ms: number, delay = 0, bright = e.crit) => {
    const el = e.el!, len = el.getTotalLength?.() ?? 0; if (!len) return;
    const halo = orbG.append("circle").attr("r", bright ? 7 : 5).style("fill", bright ? critInk : "var(--muted)").style("opacity", 0).attr("filter", `url(#${id}-glow)`);
    const core = orbG.append("circle").attr("r", bright ? 2.6 : 1.9).style("fill", bright ? critInk : "var(--fg)").style("opacity", 0);
    const t = d3.timer((el2) => { const u = (el2 - delay) / ms; if (u < 0) return;
      if (u >= 1) { t.stop(); halo.remove(); core.remove(); return; }
      const p = el.getPointAtLength(d3.easeSinInOut(u) * len), a = Math.min(1, u * 6, (1 - u) * 6);
      halo.attr("cx", p.x).attr("cy", p.y).style("opacity", 0.75 * a); core.attr("cx", p.x).attr("cy", p.y).style("opacity", a); });
    timers.push(t); };
  const stopAll = () => { timers.forEach((t) => t.stop()); timers = []; ambient?.stop(); ambient = null; orbG.selectAll("*").remove(); };

  // the replay: the schedule runs in time, each pill fills while its task runs, and when a task finishes an orb runs down
  // every thread leaving it; then a quiet impulse keeps travelling the critical path
  const replay = () => {
    if (ctx.reduced) return; stopAll();
    const T = Math.max(5000, Math.min(9000, tasks.length * 450)), k = end > 0 ? T / end : 0, fly = 650;
    fill.attr("width", 0); thread.style("stroke-opacity", (e) => (e.crit ? 0.35 : 0.2));
    let last = -1e9;
    const run = d3.timer((el) => {
      const now = k ? el / k : 0;
      fill.attr("width", (t) => t.w * (t.d ? Math.max(0, Math.min(1, (now - t.es) / t.d)) : now >= t.es ? 1 : 0));
      tasks.forEach((t) => { if ((t as any)._done || now < t.ef) return; (t as any)._done = true;
        t.next.forEach((n) => { const e = edges.find((x) => x.a === t && x.b.id === n)!; orb(e, fly); setTimeout(() => thread.filter((x) => x === e).style("stroke-opacity", e.crit ? 0.95 : 0.45), ctx.reduced ? 0 : fly); });
        if (el - last > 120) { last = el; ctx.sound.tap(t.x / W); } });
      if (now >= end + (fly / (k || 1))) { run.stop(); tasks.forEach((t) => delete (t as any)._done); fill.attr("width", (t) => t.w); thread.style("stroke-opacity", (e) => (e.crit ? 0.95 : 0.45)); ctx.sound.done(); pulse(); }
    });
    timers.push(run);
  };
  // ambient: one impulse every few seconds down the whole critical path, thread by thread
  const critEdges = path.slice(1).map((b, i) => edges.find((e) => e.a === path[i] && e.b === b)!).filter(Boolean);
  const pulse = () => { if (ctx.reduced || !critEdges.length) return; ambient?.stop();
    const step = 520, cycle = critEdges.length * step + 2600; let lastC = -1;
    ambient = d3.timer((el) => { const c = Math.floor(el / cycle); if (c !== lastC) { lastC = c; critEdges.forEach((e, i) => orb(e, step + 40, i * step + (el % cycle > 0 ? 0 : 0))); } }); };

  const b = ctx.button("Replay", () => replay());
  if (ctx.reduced) b.style.display = "none";
  ctx.onEnter(() => { ctx.sound.appear(); replay(); });
  return () => { stopAll(); };
};
export default render;
