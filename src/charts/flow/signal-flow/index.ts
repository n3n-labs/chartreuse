import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, hint, fillH, clip, seriesKey } from "../../../lib/kit";

// Signal flow: a process map drawn as thin threads with glowing orbs running along them. Steps sit in order on a spine; a
// thread joins every step to the step that came next, forward threads bowed one side and the threads that go back the
// other, and orbs keep flowing along each thread at a rate set by how often that hand-off happened. The busiest
// back-and-forth pair is lit; the rest glow faintly.

type Run = { id?: string | number; steps?: (string | null)[] | string };
type Link = { source: string | number; target: string | number; value?: number | null };
type Data = { runs?: Run[]; links?: Link[]; stages?: { step: string; group?: string | null }[] } | Run[];
type N = { id: string; i: number; pos: number; visits: number; x: number; y: number; end: boolean };
type E = { a: N; b: N; n: number; back: boolean; self: boolean; lit: boolean; d: string; el?: SVGPathElement; mid: [number, number] };

let uid = 0;
const START = "Start", END = "End";

const render: ChartRender = (ctx) => {
  const D = ctx.data as Data, id = `sf${++uid}`;
  // steps run left to right; the spine turns to run down on phones, tall frames, or with hints.layout "vertical"
  const narrow = ctx.width < 520, wide = !narrow && hint<string>(ctx, "layout") !== "vertical" && (!ctx.height || ctx.height < ctx.width * 1.15);
  const W = narrow ? 360 : !wide ? 600 : ctx.height ? Math.round(Math.min(960, Math.max(640, (470 * ctx.width) / ctx.height))) : 900;
  const noun = hint<string>(ctx, "noun") ?? "hand-offs";
  // count hand-offs: from runs of steps (with a start and an end added), or from links
  const counts = new Map<string, number>(), posSum = new Map<string, number[]>();
  const add = (a: string, b: string, v = 1) => { const k = a + "\u0000" + b; counts.set(k, (counts.get(k) ?? 0) + v); };
  const runs = Array.isArray(D) ? D : D.runs;
  if (runs?.length) for (const r of runs) { if (!r || r.steps == null) continue;
    const st = (Array.isArray(r.steps) ? r.steps : String(r.steps).split(/[,;|>]/)).map((s) => (s == null ? "" : String(s).trim())).filter(Boolean); if (!st.length) continue;
    const s = [START, ...st, END]; s.forEach((x, i) => { const L = posSum.get(x) ?? []; L.push(i / (s.length - 1)); posSum.set(x, L); });
    for (let i = 1; i < s.length; i++) add(s[i - 1], s[i]); }
  else for (const l of (Array.isArray(D) ? [] : D.links) ?? []) { if (!l || l.source == null || l.target == null) continue; const v = Number(l.value ?? 1); if (Number.isFinite(v) && v > 0) add(String(l.source), String(l.target), v); }
  if (!counts.size) { const g = ctx.svg(W, 200); g.append("text").attr("class", "lab").attr("x", W / 2).attr("y", 100).attr("text-anchor", "middle").text("No hand-offs between steps to draw"); return; }

  // steps on the spine: by their mean place in the runs; for links, in topological-ish order of first appearance
  const ids = [...new Set([...counts.keys()].flatMap((k) => k.split("\u0000")))];
  const order = (x: string) => (posSum.has(x) ? d3.mean(posSum.get(x)!)! : ids.indexOf(x) / Math.max(1, ids.length - 1));
  const nodes: N[] = ids.map((x) => ({ id: x, i: 0, pos: order(x), visits: 0, x: 0, y: 0, end: posSum.size > 0 && (x === START || x === END) })).sort((a, b) => a.pos - b.pos);
  nodes.forEach((n, i) => (n.i = i));
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const edges: E[] = [...counts].map(([k, n]) => { const [a, b] = k.split("\u0000").map((x) => byId.get(x)!); return { a, b, n, back: b.i < a.i, self: a === b, lit: false, d: "", mid: [0, 0] as [number, number] }; });
  nodes.forEach((n) => (n.visits = d3.sum(edges.filter((e) => e.b === n), (e) => e.n) || d3.sum(edges.filter((e) => e.a === n), (e) => e.n)));
  const total = d3.sum(edges, (e) => e.n);
  // the lit loop: the busiest pair of steps counted both ways (a single busiest thread when nothing goes back)
  const pairN = (e: E) => e.n + (edges.find((f) => f.a === e.b && f.b === e.a)?.n ?? 0);
  const top = edges.filter((e) => !e.self && !(e.a.end && e.b.end)).sort((x, y) => pairN(y) - pairN(x))[0] ?? edges[0];
  edges.forEach((e) => (e.lit = e === top || (e.a === top.b && e.b === top.a)));
  const litN = edges.filter((e) => e.lit).reduce((s, e) => s + e.n, 0);

  // frame: the spine runs down (portrait, square, phone) or across (wide frames)
  const nN = nodes.length, H = fillH(ctx, W, wide ? 460 : Math.max(narrow ? 560 : 520, nN * 40 + 120), 1500), g = ctx.svg(W, H);
  // colour: steps can belong to a few groups (stages); each group gets an ink, used for its dots, its threads and its names
  const stageOf = new Map<string, string>(); (Array.isArray(D) ? [] : D.stages ?? []).forEach((r) => { if (r && r.step != null && r.group != null && String(r.group) !== "") stageOf.set(String(r.step), String(r.group)); });
  const groupList = [...new Set(nodes.filter((n) => !n.end).map((n) => stageOf.get(n.id)).filter((x): x is string => !!x))].slice(0, 6);
  const gInk = (n: N) => { const k = groupList.indexOf(stageOf.get(n.id) ?? ""); return k >= 0 ? ctx.ink(k) : null; };
  const headH = groupList.length ? 84 : 58, foot = 22;
  const along0 = wide ? 56 : headH + 26, along1 = wide ? W - 56 : H - foot - 18, cross = wide ? (headH + H - foot) / 2 + 6 : narrow ? W * 0.46 : W * 0.44;
  const step = (along1 - along0) / Math.max(1, nN - 1);
  nodes.forEach((n) => { const t = along0 + n.i * step; if (wide) { n.x = t; n.y = cross; } else { n.x = cross; n.y = t; } });
  const maxBow = wide ? (H - headH - foot) / 2 - 34 : W - cross - 16;
  const wN = d3.scaleSqrt().domain([0, d3.max(edges, (e) => e.n)!]).range([0.5, narrow ? 2.6 : 3.2]);
  // forward threads bow to one side (left, or up), threads that go back bow to the other; self-loops are small rings
  edges.forEach((e) => { const A = e.a, B = e.b;
    if (e.self) { const r = 9; e.d = wide ? `M${A.x - 4},${A.y - 6}c-${r},-${2 * r} ${r + 8},-${2 * r} 8,0` : `M${A.x + 6},${A.y - 4}c${2 * r},-${r} ${2 * r},${r + 8} 0,8`; e.mid = wide ? [A.x, A.y - 2 * r] : [A.x + 2 * r, A.y]; return; }
    // the lit loop opens wide, like an eye; other forward threads stay close to the spine
    const span = Math.abs(B.i - A.i), mag = (wide ? Math.min(maxBow, 16 + maxBow * 1.25 * Math.sqrt((span - 1) / Math.max(1, nN - 2))) : Math.min(maxBow, 14 + span * step * 0.42)) * (span === 1 && !e.back ? 0.35 : 1), bow = wide ? (e.lit ? Math.max(mag, maxBow * 0.78) : mag) * (e.back ? 1 : -1) : e.lit ? maxBow * (e.back ? 0.62 : 0.3) : e.back ? Math.max(34, mag) : -Math.min(mag, 10);
    if (wide) { const mx = (A.x + B.x) / 2, my = A.y + bow * 1.33; e.d = `M${A.x},${A.y}Q${mx},${my} ${B.x},${B.y}`; e.mid = [mx, A.y + bow * 0.66]; }
    else { const my = (A.y + B.y) / 2, mx = A.x + bow * 1.33; e.d = `M${A.x},${A.y}Q${mx},${my} ${B.x},${B.y}`; e.mid = [A.x + bow * 0.66, my]; } });

  // glow
  const defs = g.append("defs");
  defs.append("filter").attr("id", `${id}-glow`).attr("x", "-300%").attr("y", "-300%").attr("width", "700%").attr("height", "700%").append("feGaussianBlur").attr("stdDeviation", 3);
  defs.append("filter").attr("id", `${id}-soft`).attr("x", "-20%").attr("y", "-20%").attr("width", "140%").attr("height", "140%").append("feGaussianBlur").attr("stdDeviation", 2.4);
  const lit = gInk(top.a) ?? ctx.ink(0);

  // the headline: the lit loop's share of every hand-off
  const big = g.append("text").attr("class", "big").attr("x", 8).attr("y", 34).style("font-size", narrow ? "28px" : "32px").style("fill", lit).text(d3.format(".0%")(litN / total));
  const pairName = top.a === top.b ? clip(top.a.id, 24) : `${clip(top.a.id, 20)} and ${clip(top.b.id, 20)}`;
  const hl = g.append("text").attr("class", "lab").attr("y", 22).style("font-size", narrow ? "11.5px" : "12.5px");
  hl.append("tspan").style("font-weight", 700).text(pairName); hl.append("tspan").attr("dy", 16).style("fill", "var(--muted)").text(`${d3.format(",")(litN)} of ${d3.format(",")(total)} ${noun}`);
  const placeHl = () => { let w = 0; try { w = (big.node() as SVGTextElement).getComputedTextLength(); } catch { /* no layout */ } const x = 8 + (w > 0 ? w : 70) + 10; hl.attr("x", x); hl.selectAll("tspan").attr("x", x); };
  placeHl(); if (typeof document !== "undefined" && document.fonts?.status === "loading") document.fonts.ready.then(placeHl);

  if (groupList.length) seriesKey(ctx, g, groupList, { x: 8, y: 70, width: W - 16 });
  // threads: the lit ones with a soft halo under them
  const TG = g.append("g").style("pointer-events", "none");
  const thread = TG.selectAll<SVGPathElement, E>("path.t").data(edges).join("path").attr("class", "t").attr("d", (e) => e.d).style("fill", "none")
    .style("stroke", (e) => (e.lit ? lit : gInk(e.a) ?? "var(--muted)")).attr("stroke-width", (e) => (e.lit ? Math.max(1.8, wN(e.n)) : wN(e.n))).style("stroke-opacity", (e) => (e.lit ? 0.95 : 0.4)).attr("stroke-linecap", "round")
    .each(function (e) { e.el = this; });
  // counts on the busiest threads, haloed
  const CG = g.append("g").style("pointer-events", "none");
  const drawCounts = (shown: E[]) => CG.selectAll("text").data(shown).join("text").attr("class", "v").attr("x", (e) => e.mid[0]).attr("y", (e) => e.mid[1]).attr("dy", "0.35em").attr("text-anchor", "middle")
    .style("font-size", "11px").style("font-weight", (e) => (e.lit ? 700 : 400)).style("fill", (e) => (e.lit ? lit : "var(--muted)")).style("paint-order", "stroke").style("stroke", "var(--surface)").attr("stroke-width", 4).attr("stroke-linejoin", "round").text((e) => d3.format(",")(e.n));
  // wide invisible twins carry the hover
  const hit = g.append("g").selectAll<SVGPathElement, E>("path").data(edges).join("path").attr("d", (e) => e.d).style("fill", "none").style("stroke", "transparent").attr("stroke-width", 14);

  // steps: a glowing bead on the spine, its name beside it
  const rN = d3.scaleSqrt().domain([0, d3.max(nodes, (n) => n.visits)!]).range([2.5, narrow ? 7 : 8.5]);
  const litNode = (n: N) => n === top.a || n === top.b;
  const NG = g.append("g").selectAll<SVGGElement, N>("g").data(nodes).join("g").attr("transform", (n) => `translate(${n.x},${n.y})`);
  // flat dots: filled with the step's ink, edged a shade darker in the same hue
  const nFill = (n: N) => (litNode(n) ? lit : gInk(n) ?? "var(--fg)");
  NG.append("circle").attr("r", (n) => (n.end ? 4 : rN(n.visits))).style("fill", (n) => (n.end ? "var(--surface)" : nFill(n)))
    .style("stroke", (n) => (n.end ? "var(--muted)" : `color-mix(in oklab, ${nFill(n)} 72%, black)`)).attr("stroke-width", 1.2);
  NG.append("text").attr("class", "lab").style("font-size", narrow ? "11px" : "12px").style("font-weight", (n) => (litNode(n) ? 700 : 500)).style("fill", (n) => (n.end ? "var(--muted)" : gInk(n) ?? "var(--fg)"))
    .style("paint-order", "stroke").style("stroke", "var(--surface)").attr("stroke-width", 4).attr("stroke-linejoin", "round")
    .each(function (n, i) { const t = d3.select(this), r = (n.end ? 4 : rN(n.visits)) + 6;
      if (wide) { // up to two lines, stacked away from the spine
        const per = Math.max(6, Math.floor((step * 2 - 14) / 6.8)), words = n.id.split(/\s+/), ls: string[] = [""];
        for (const w of words) { const cur = ls[ls.length - 1]; if (!cur || (cur + " " + w).length <= per) ls[ls.length - 1] = cur ? cur + " " + w : w; else ls.push(w); }
        const out = ls.length > 2 ? [ls[0], clip(ls.slice(1).join(" "), per)] : ls.map((l) => clip(l, per)), up = i % 2 === 0;
        t.attr("text-anchor", "middle").attr("y", up ? -r - 4 - (out.length - 1) * 13 : r + 12);
        out.forEach((l, j) => t.append("tspan").attr("x", 0).attr("dy", j ? 13 : 0).text(l)); }
      else t.attr("x", -r - 4).attr("text-anchor", "end").attr("dy", "0.35em").text(clip(n.id, Math.floor((cross - r - 14) / (narrow ? 6.2 : 6.6)))); });
  // counts go on the busiest threads, but never over a step's name, a bead or another count
  type Box = [number, number, number, number];
  const nR = (n: N) => (n.end ? 4 : rN(n.visits));
  const hitBox = (a: Box, b: Box) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3], taken: Box[] = [];
  NG.each(function (n) { const r = nR(n) + 3; taken.push([n.x - r, n.y - r, n.x + r, n.y + r]);
    const t = d3.select(this).select<SVGTextElement>("text").node(); if (!t) return; let b: DOMRect | null = null; try { b = t.getBBox(); } catch { /* no layout */ }
    const txt = t.textContent ?? "", fw = txt.length * 6.8, x = +(t.getAttribute("x") ?? 0), y = +(t.getAttribute("y") ?? 0);
    if (b && b.width > 0) taken.push([n.x + b.x - 2, n.y + b.y - 1, n.x + b.x + b.width + 2, n.y + b.y + b.height + 1]);
    else if (wide) taken.push([n.x - fw / 2, n.y + y - 12, n.x + fw / 2, n.y + y + 3]); else taken.push([n.x + x - fw, n.y - 8, n.x + x, n.y + 8]); });
  const shown: E[] = [];
  for (const e of [...edges].sort((x, y) => y.n - x.n)) { if (shown.length >= (narrow ? 5 : 7)) break; const w = String(d3.format(",")(e.n)).length * 7 + 4, b: Box = [e.mid[0] - w / 2, e.mid[1] - 8, e.mid[0] + w / 2, e.mid[1] + 8];
    if (taken.some((t) => hitBox(t, b))) continue; taken.push(b); shown.push(e); }
  drawCounts(shown);
  g.append("text").attr("class", "lab").attr("x", 8).attr("y", H - 6).style("font-size", "11px").style("fill", "var(--muted)").text(`${nodes.filter((n) => !n.end).length} steps, ${d3.format(",")(total)} ${noun}${narrow ? "" : `; threads that go back swing ${wide ? "below" : "out to the right"}`}`);

  // hover
  const pct = d3.format(".0%");
  bind(ctx, hit, (e) => ({ label: e.self ? `${e.a.id} again` : `${e.a.id} to ${e.b.id}`, value: `${d3.format(",")(e.n)} ${noun}`, note: `${pct(e.n / total)} of all${e.back ? "; goes back" : ""}` }), (e) => (e.lit ? 0 : 3));
  bind(ctx, NG, (n) => { const out = edges.filter((e) => e.a === n).sort((x, y) => y.n - x.n)[0], inn = edges.filter((e) => e.b === n).sort((x, y) => y.n - x.n)[0];
    return { label: n.id, value: `${d3.format(",")(n.visits)} visits`, note: [inn ? `most often after ${inn.a.id} (${inn.n})` : "", out ? `then ${out.b.id} (${out.n})` : ""].filter(Boolean).join("; ") }; }, (n) => n.i % 6);
  hit.on("pointerenter.l", (_e, e) => thread.style("stroke-opacity", (x) => (x === e ? 1 : 0.12))).on("pointerleave.l", () => thread.style("stroke-opacity", (x) => (x.lit ? 0.95 : 0.4)));

  // orbs: every thread keeps sending impulses, as often as its hand-off happened; travel time follows the thread's length
  const OG = g.append("g").style("pointer-events", "none");
  let timer: d3.Timer | null = null;
  const live: { e: E; t0: number; ms: number; halo: d3.Selection<SVGCircleElement, unknown, null, undefined>; core: d3.Selection<SVGCircleElement, unknown, null, undefined> }[] = [];
  const maxN = d3.max(edges, (e) => e.n)!, next = new Map<E, number>();
  const gapOf = (e: E) => 380 + 5200 * (1 - Math.sqrt(e.n / maxN));
  const spawn = (e: E, now: number) => { const len = e.el?.getTotalLength?.() ?? 0; if (!len || live.length > 70) return;
    const halo = OG.append("circle").attr("r", e.lit ? 6.5 : 4).style("fill", e.lit ? lit : gInk(e.a) ?? "var(--muted)").attr("filter", `url(#${id}-glow)`).style("opacity", 0) as any;
    const core = OG.append("circle").attr("r", e.lit ? 2.4 : 1.6).style("fill", e.lit ? lit : gInk(e.a) ?? "var(--fg)").style("opacity", 0) as any;
    live.push({ e, t0: now, ms: Math.max(700, Math.min(2600, len * 6)), halo, core }); };
  const run = () => { if (ctx.reduced || gone) return; timer?.stop(); still.style("display", "none"); let lastSound = -1e9;
    edges.forEach((e) => next.set(e, Math.random() * gapOf(e)));
    timer = d3.timer((now) => {
      edges.forEach((e) => { if (now >= next.get(e)!) { spawn(e, now); next.set(e, now + gapOf(e) * (0.7 + Math.random() * 0.6)); } });
      for (let i = live.length - 1; i >= 0; i--) { const o = live[i], u = (now - o.t0) / o.ms;
        if (u >= 1) { o.halo.remove(); o.core.remove(); live.splice(i, 1); if (o.e.lit && now - lastSound > 1400) { lastSound = now; ctx.sound.tap(o.e.b.x / W); } continue; }
        const p = o.e.el!.getPointAtLength(d3.easeSinInOut(u) * o.e.el!.getTotalLength()), a = Math.min(1, u * 5, (1 - u) * 5);
        o.halo.attr("cx", p.x).attr("cy", p.y).style("opacity", 0.8 * a); o.core.attr("cx", p.x).attr("cy", p.y).style("opacity", a); } }); };
  // at rest (and in a still image) a few orbs sit on each thread, more on the busy ones
  const still = OG.append("g");
  edges.forEach((e) => { const L = e.el?.getTotalLength?.() ?? 0; if (!L) return; const k = Math.max(1, Math.round((e.n / maxN) * (e.lit ? 4 : 3)));
    for (let j = 0; j < k; j++) { const p = e.el!.getPointAtLength(((j + 0.5) / k) * L);
      still.append("circle").attr("cx", p.x).attr("cy", p.y).attr("r", e.lit ? 2.4 : 1.6).style("fill", e.lit ? lit : gInk(e.a) ?? "var(--fg)"); } });
  CG.raise(); // counts stay readable over the orbs
  let gone = false;
  const stop = () => { gone = true; timer?.stop(); timer = null; live.forEach((o) => { o.halo.remove(); o.core.remove(); }); live.length = 0; };

  // the entry: the threads draw in along the spine, then the impulses start
  ctx.onEnter(() => { ctx.sound.appear(); if (ctx.reduced) return;
    thread.each(function (e) { const L = this.getTotalLength?.() ?? 0; d3.select(this).attr("stroke-dasharray", `${L} ${L}`).attr("stroke-dashoffset", L)
      .transition().delay(Math.min(e.a.i, e.b.i) * 90).duration(dur(ctx, 700)).ease(d3.easeCubicOut).attr("stroke-dashoffset", 0).on("end", function () { d3.select(this).attr("stroke-dasharray", null); }); });
    setTimeout(() => { run(); ctx.sound.done(); }, nN * 90 + 500); });
  return () => stop();
};
export default render;
