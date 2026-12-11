import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, hint, fillRow, clip } from "../../../lib/kit";

// Activity lanes: one lane per worker (an agent, a thread, a machine, a person) over time, with what it was doing as
// threads and glowing orbs on its lane, and on top a curve of how many workers were busy at once. The question it answers
// is how parallel the work really was. Takes the span list a trace waterfall reads: spans { agent, kind, start, end }.

type Raw = { agent?: string; lane?: string; kind?: string; name?: string; start?: number | string; end?: number | string | null; status?: string };
type Data = { spans?: Raw[]; agents?: { name: string; parent?: string }[] } | Raw[];
type S = { lane: string; kind: string; name: string; a: number; b: number; err: boolean; i: number };

let uid = 0;
// durations in words at any grain: 5 ms, 2.4 s, 3 min 20 s, 2.1 h
const dw = (s: number) => {
  if (!Number.isFinite(s)) return "";
  const a = Math.abs(s);
  if (a < 1) return `${Math.round(s * 1000)} ms`;
  if (a < 100) return `${+s.toFixed(a < 10 ? 2 : 1)} s`;
  if (a < 3600) { const m = Math.floor(a / 60), r = Math.round(a - m * 60); return r ? `${m} min ${r} s` : `${m} min`; }
  if (a < 172800) return `${+(s / 3600).toFixed(1)} h`;
  return `${+(s / 86400).toFixed(1)} days`;
};
const tick = (span: number) => (s: number) => span < 3 ? `${+(s * 1000).toFixed(0)} ms` : span < 300 ? `${+s.toFixed(span < 20 ? 1 : 0)} s` : span < 10800 ? `${+(s / 60).toFixed(span < 1200 ? 1 : 0)} min` : span < 259200 ? `${+(s / 3600).toFixed(1)} h` : `${+(s / 86400).toFixed(1)} d`;

const render: ChartRender = (ctx) => {
  const D = ctx.data as Data, id = `al${++uid}`;
  const rows: Raw[] = Array.isArray(D) ? D : D.spans ?? [];
  const tree = Array.isArray(D) ? [] : D.agents ?? [];
  // times: seconds from the start, or ISO date-times (turned into seconds from the earliest)
  const raw = (v: unknown) => (v == null || v === "" ? NaN : typeof v === "number" ? v : /^-?\d+(\.\d+)?$/.test(String(v)) ? +v : Date.parse(/Z|[+-]\d\d:?\d\d$/.test(String(v)) ? String(v) : String(v) + "Z") / 1000);
  const all = rows.filter((r) => r && (r.agent ?? r.lane) != null).map((r, i) => ({ r, a: raw(r.start), b: raw(r.end ?? r.start), i })).filter((x) => Number.isFinite(x.a));
  const t0 = d3.min(all, (x) => x.a) ?? 0;
  let spans: S[] = all.map(({ r, a, b, i }) => ({ lane: String(r.agent ?? r.lane), kind: r.kind != null && r.kind !== "" ? String(r.kind) : "busy", name: r.name != null ? String(r.name) : "",
    a: a - t0, b: Math.max(a, Number.isFinite(b) ? b : a) - t0, err: /^(error|fail|failed|timeout)$/i.test(String(r.status ?? "")), i }));
  const narrow = ctx.width < 520, wide = !!ctx.height && ctx.height < ctx.width * 0.8 && !narrow;
  const W = narrow ? 360 : wide ? 900 : 600;
  if (spans.length < 1) { const g = ctx.svg(W, 160); g.append("text").attr("class", "lab").attr("x", W / 2).attr("y", 80).attr("text-anchor", "middle").text("Activity lanes need spans with a lane and a start"); return; }

  // lanes: the agents tree order when given (parents first, children indented), then order of first appearance
  const seen = [...new Set(spans.map((s) => s.lane))], depth = new Map<string, number>();
  let lanes: string[] = seen;
  if (tree.length) {
    const kids = d3.group(tree.filter((t) => t.parent), (t) => t.parent!), out: string[] = [];
    const walk = (n: string, d: number) => { if (out.includes(n)) return; out.push(n); depth.set(n, d); (kids.get(n) ?? []).forEach((k) => walk(k.name, d + 1)); };
    tree.filter((t) => !t.parent || !tree.some((p) => p.name === t.parent)).forEach((t) => walk(t.name, 0));
    lanes = [...out.filter((n) => seen.includes(n)), ...seen.filter((n) => !out.includes(n))];
  }
  // past the room, the last lanes fold into one "N others" lane (the curve still counts every one)
  const room = narrow ? 14 : wide ? 18 : 24, folded = lanes.length > room ? lanes.slice(room - 1) : [];
  const busyLaneCount = lanes.length;
  const laneOf = (s: S) => (folded.includes(s.lane) ? `${folded.length} others` : s.lane);
  if (folded.length) lanes = [...lanes.slice(0, room - 1), `${folded.length} others`];

  // kinds: the example's order (hints.kinds), then order of appearance; idle kinds (waiting) draw as a quiet dashed thread
  const idleHint = hint<string[]>(ctx, "idle"), idle = { has: (k: string) => (idleHint ? idleHint.map((w) => w.toLowerCase()).includes(k) : /^(wait|idle|block|queue|sleep)/.test(k)) };
  const kinds = [...new Set([...(hint<string[]>(ctx, "kinds") ?? []), ...spans.map((s) => s.kind)])].filter((k) => spans.some((s) => s.kind === k));
  const busyKinds = kinds.filter((k) => !idle.has(k.toLowerCase())), isIdle = (s: S) => idle.has(s.kind.toLowerCase());
  const inkOf = (k: string) => { const j = busyKinds.indexOf(k); return j < 0 ? "var(--muted)" : j < 5 ? ctx.ink(j) : ctx.rest; };
  const T = d3.max(spans, (s) => s.b) ?? 0, span = T > 0 ? T : 1;

  // the concurrency curve: at each moment, how many lanes have a busy span running
  const evs = spans.filter((s) => !isIdle(s)).flatMap((s) => [{ t: s.a, lane: s.lane, d: 1 }, { t: s.b, lane: s.lane, d: -1 }]).sort((p, q) => p.t - q.t || p.d - q.d);
  const live = new Map<string, number>(), steps: { t: number; n: number }[] = [{ t: 0, n: 0 }];
  for (const e of evs) { live.set(e.lane, (live.get(e.lane) ?? 0) + e.d); const n = [...live.values()].filter((v) => v > 0).length; if (steps[steps.length - 1].t === e.t) steps[steps.length - 1].n = n; else steps.push({ t: e.t, n }); }
  steps.push({ t: T, n: 0 });
  const peak = d3.max(steps, (s) => s.n) ?? 0, peakAt = steps.find((s) => s.n === peak)?.t ?? 0;
  const busyTime = d3.sum(spans.filter((s) => !isIdle(s)), (s) => s.b - s.a), mean = T > 0 ? d3.sum(steps.slice(0, -1), (s, i) => s.n * (steps[i + 1].t - s.t)) / T : 0;
  const share = new Map(busyKinds.map((k) => [k, busyTime > 0 ? d3.sum(spans.filter((s) => s.kind === k), (s) => s.b - s.a) / busyTime : 0]));
  const noun = hint<string>(ctx, "noun") ?? "workers";

  // frame
  const top = 8, curveH = narrow ? 84 : wide ? 84 : 104, keyH = narrow ? 50 : 30, axisH = 22, sumH = narrow ? 64 : 54;
  const labW = narrow ? 0 : Math.min(wide ? 190 : 150, 16 + (d3.max(lanes, (l) => l.length) ?? 8) * 6.6), padR = 14;
  const rh = fillRow(ctx, W, lanes.length, top + curveH + 18 + keyH + axisH + sumH, narrow ? 30 : wide ? 22 : 26, narrow ? 46 : 40);
  const lanesTop = top + curveH + 18, H = Math.round(lanesTop + lanes.length * rh + axisH + keyH + sumH), g = ctx.svg(W, H);
  const x0 = narrow ? 10 : labW + 6, x1 = W - padR, x = d3.scaleLinear().domain([0, span]).range([x0, x1]);
  const laneY = (l: string) => lanesTop + lanes.indexOf(l) * rh + (narrow ? rh * 0.64 : rh / 2);

  const defs = g.append("defs");
  defs.append("filter").attr("id", `${id}-glow`).attr("x", "-300%").attr("y", "-300%").attr("width", "700%").attr("height", "700%").append("feGaussianBlur").attr("stdDeviation", 2.6);
  defs.append("filter").attr("id", `${id}-soft`).attr("x", "-10%").attr("y", "-200%").attr("width", "120%").attr("height", "500%").append("feGaussianBlur").attr("stdDeviation", 2);
  const grad = defs.append("linearGradient").attr("id", `${id}-fade`).attr("x1", 0).attr("x2", 0).attr("y1", 0).attr("y2", 1);
  grad.append("stop").attr("offset", 0).style("stop-color", "var(--fg)").style("stop-opacity", 0.16);
  grad.append("stop").attr("offset", 1).style("stop-color", "var(--fg)").style("stop-opacity", 0.02);
  const reveal = defs.append("clipPath").attr("id", `${id}-rv`).append("rect").attr("x", 0).attr("y", 0).attr("height", H).attr("width", W);

  // the curve: a step area, its top edge a lit thread; the peak gets its count
  const cy = d3.scaleLinear().domain([0, Math.max(1, peak)]).range([top + curveH, top + 38]);
  const C = g.append("g").attr("clip-path", `url(#${id}-rv)`);
  C.append("text").attr("class", "lab").attr("x", narrow ? x0 : x0 - 8).attr("y", top + 12).attr("text-anchor", narrow ? "start" : "end").style("font-size", "11px").style("fill", "var(--muted)").text(narrow ? `${noun} busy at once` : "busy at once");
  if (!narrow) [0, peak].forEach((v) => C.append("text").attr("class", "v").attr("x", x0 - 8).attr("y", cy(v) + 4).attr("text-anchor", "end").style("font-size", "11px").style("fill", "var(--muted)").text(v));
  C.append("line").attr("x1", x0).attr("x2", x1).attr("y1", cy(0)).attr("y2", cy(0)).style("stroke", "var(--grid)");
  const area = d3.area<{ t: number; n: number }>().curve(d3.curveStepAfter).x((s) => x(s.t)).y0(cy(0)).y1((s) => cy(s.n));
  const lineGen = d3.line<{ t: number; n: number }>().curve(d3.curveStepAfter).x((s) => x(s.t)).y((s) => cy(s.n));
  C.append("path").attr("d", area(steps)).style("fill", `url(#${id}-fade)`);
  C.append("path").attr("d", lineGen(steps)).style("fill", "none").style("stroke", "var(--fg)").attr("stroke-width", 1.4).attr("stroke-linejoin", "round");
  const px = x(peakAt), peakEnd = steps.find((s) => s.t > peakAt && s.n < peak)?.t ?? T, pmid = x((peakAt + peakEnd) / 2);
  C.append("circle").attr("cx", px).attr("cy", cy(peak)).attr("r", 2.6).style("fill", "var(--fg)");
  const pl = C.append("text").attr("class", "v").attr("y", cy(peak) - 6).style("font-size", "11.5px").style("font-weight", 700).text(`${peak} at once`);
  pl.attr("x", Math.min(x1 - 4, Math.max(x0 + 4, pmid))).attr("text-anchor", pmid > x1 - 50 ? "end" : pmid < x0 + 50 ? "start" : "middle");
  // hover the curve: how many were busy then
  const hit = C.append("rect").attr("x", x0).attr("y", top).attr("width", x1 - x0).attr("height", curveH).style("fill", "transparent");
  hit.on("pointermove", (e: PointerEvent) => { const [mx] = d3.pointer(e, g.node()), t = x.invert(mx), s = steps[Math.max(0, d3.bisector((q: { t: number }) => q.t).right(steps, t) - 1)];
    ctx.tip.say(`${s.n} of ${busyLaneCount} busy`, `at ${dw(t)}`, undefined, e); }).on("pointerleave", () => ctx.tip.hide());

  // lanes
  const L = g.append("g").attr("clip-path", `url(#${id}-rv)`);
  lanes.forEach((l, k) => { if (k % 2 === 0) L.append("rect").attr("x", narrow ? 0 : 0).attr("y", lanesTop + k * rh).attr("width", W).attr("height", rh).style("fill", "var(--hl)").style("opacity", 0.45); });
  const labG = g.append("g");
  const lab = labG.selectAll("text").data(lanes).join("text").attr("class", "lab").style("font-size", narrow ? "11px" : rh < 24 ? "11px" : "12px")
    .attr("x", (l) => (narrow ? x0 : labW - 2 + 0) ).attr("y", (l) => (narrow ? lanesTop + lanes.indexOf(l) * rh + 12 : laneY(l) + 4)).attr("text-anchor", narrow ? "start" : "end")
    .style("fill", (l) => (l.endsWith(" others") && folded.length ? "var(--muted)" : "var(--fg)"))
    .text((l) => { const d = depth.get(l) ?? 0, pre = d > 0 && !narrow ? "" : ""; return pre + clip(l, narrow ? 44 : Math.max(8, Math.floor((labW - 8 - d * 10) / 6.4))); })
    .attr("dx", (l) => (narrow ? (depth.get(l) ?? 0) * 10 : 0));
  // a lane's own thread: faint, so the lane reads as a line even where nothing ran
  L.selectAll("line.base").data(lanes).join("line").attr("class", "base").attr("x1", x0).attr("x2", x1).attr("y1", laneY).attr("y2", laneY).style("stroke", "var(--line)").attr("stroke-width", 1);

  const placed = spans.map((s) => ({ ...s, lane: laneOf(s) }));
  const px1 = 3; // spans narrower than this draw as orbs
  const idleS = placed.filter(isIdle), bars = placed.filter((s) => !isIdle(s) && x(s.b) - x(s.a) >= px1), orbs = placed.filter((s) => !isIdle(s) && x(s.b) - x(s.a) < px1);
  const thick = Math.max(3, Math.min(8, rh * 0.26));
  L.selectAll("line.idle").data(idleS).join("line").attr("class", "idle").attr("x1", (s) => x(s.a)).attr("x2", (s) => x(s.b)).attr("y1", (s) => laneY(s.lane)).attr("y2", (s) => laneY(s.lane))
    .style("stroke", "var(--muted)").attr("stroke-width", 1.4).attr("stroke-dasharray", "2 4").attr("stroke-linecap", "round");
  // busy spans: a flat rounded bar in the kind's ink
  const barSel = L.selectAll<SVGRectElement, S>("rect.bar").data(bars).join("rect").attr("class", "bar").attr("x", (s) => x(s.a)).attr("width", (s) => Math.max(1, x(s.b) - x(s.a) - 0.6))
    .attr("y", (s) => laneY(s.lane) - thick / 2).attr("height", thick).attr("rx", thick / 2).style("fill", (s) => inkOf(s.kind)).style("fill-opacity", 0.85);
  // instants and short spans: a flat dot (glow is kept for the playhead, the one thing that moves)
  const orbG = L.selectAll<SVGGElement, S>("g.orb").data(orbs).join("g").attr("class", "orb").attr("transform", (s) => `translate(${x((s.a + s.b) / 2)},${laneY(s.lane)})`);
  orbG.append("circle").attr("r", Math.max(2.6, thick * 0.62)).style("fill", (s) => inkOf(s.kind)).style("stroke", "var(--surface)").attr("stroke-width", 1);
  orbG.append("circle").attr("r", 7).style("fill", "transparent");
  // failures: a small cross in the fail ink above the span's end
  L.selectAll("path.err").data(placed.filter((s) => s.err)).join("path").attr("class", "err").attr("transform", (s) => `translate(${x(s.b)},${laneY(s.lane) - thick - 3})`)
    .attr("d", "M-3,-3L3,3M-3,3L3,-3").style("stroke", "var(--fail)").attr("stroke-width", 1.8).attr("stroke-linecap", "round");

  // axis
  const ay = lanesTop + lanes.length * rh + 4, fmtT = tick(span);
  const A = g.append("g");
  x.ticks(narrow ? 4 : wide ? 8 : 6).forEach((t) => {
    A.append("line").attr("x1", x(t)).attr("x2", x(t)).attr("y1", lanesTop).attr("y2", ay).style("stroke", "var(--grid)").style("stroke-dasharray", "1 3");
    A.append("text").attr("class", "v").attr("x", x(t)).attr("y", ay + 13).attr("text-anchor", t === 0 ? "start" : "middle").style("font-size", "11px").style("fill", "var(--muted)").text(fmtT(t)); });
  A.lower();

  // key: each kind with its share of the busy time (the drawing's finding when one kind dominates)
  const ky = ay + axisH + 8, K = g.append("g");
  const pct = (v: number) => { const p = v * 100; return `${p > 99 && p < 100 ? p.toFixed(1) : p < 1 ? p.toFixed(2) : p < 10 ? p.toFixed(1) : p.toFixed(0)}%`; };
  const keyItems = [...busyKinds.map((k) => ({ k, txt: `${k} ${pct(share.get(k)!)}`, idle: false })),
    ...kinds.filter((k) => idle.has(k.toLowerCase())).map((k) => ({ k, txt: k, idle: true }))];
  let kx = x0, kr = 0; const kgap = 18;
  keyItems.forEach((it) => { const w = 22 + it.txt.length * 6.6; if (kx + w > x1 && kx > x0) { kx = x0; kr++; }
    const gi = K.append("g").attr("transform", `translate(${kx},${ky + kr * 18})`);
    if (it.idle) gi.append("line").attr("x1", 0).attr("x2", 14).attr("y1", 0).attr("y2", 0).style("stroke", "var(--muted)").attr("stroke-width", 1.4).attr("stroke-dasharray", "2 4");
    else { gi.append("rect").attr("x", 0).attr("y", -thick / 2).attr("width", 14).attr("height", thick).attr("rx", thick / 2).style("fill", inkOf(it.k)); }
    gi.append("text").attr("class", "lab").attr("x", 20).attr("y", 4).style("font-size", "11.5px").text(it.txt); kx += w + kgap; });

  // summary: the peak and the average parallelism
  const sy = H - sumH + (narrow ? 22 : 30), S = g.append("g");
  S.append("text").attr("class", "big").attr("x", narrow ? x0 : 10).attr("y", sy + 8).style("font-size", narrow ? "26px" : "30px").text(`${+mean.toFixed(1)}`);
  const note = S.append("text").attr("class", "lab").attr("x", (narrow ? x0 : 10) + (mean >= 10 ? 66 : 50)).attr("y", sy - 4).style("font-size", narrow ? "11.5px" : "13px");
  note.append("tspan").text(`${noun} busy on average; ${peak} of ${busyLaneCount} at the peak`);
  note.append("tspan").attr("x", (narrow ? x0 : 10) + (mean >= 10 ? 66 : 50)).attr("dy", 16).style("fill", "var(--muted)").text(`${dw(T)} from first to last; ${dw(busyTime)} of work in all`);

  // hover
  const laneTot = d3.rollup(placed.filter((s) => !isIdle(s)), (v) => d3.sum(v, (s) => s.b - s.a), (s) => s.lane);
  const info = (s: S) => ({ label: s.name && s.name !== s.kind ? `${s.name} (${s.kind})` : s.kind, value: dw(s.b - s.a),
    note: `${s.lane}; ${dw(s.a)} to ${dw(s.b)}${s.err ? "; failed" : ""}` });
  bind(ctx, barSel, info, (s) => Math.max(0, busyKinds.indexOf(s.kind)));
  bind(ctx, orbG, info, (s) => Math.max(0, busyKinds.indexOf(s.kind)));
  bind(ctx, lab, (l) => ({ label: l, value: `${dw(laneTot.get(l) ?? 0)} busy`, note: `${Math.round(100 * (laneTot.get(l) ?? 0) / span)}% of the run` }), () => 0);

  // motion: a playhead sweeps the run once, drawing the curve and the lanes as it goes; a tap for each orb it passes
  let timer: d3.Timer | null = null;
  // the playhead: the one lit thing, a glowing line and a glowing dot riding the curve while the run replays
  const PH = g.append("g").style("pointer-events", "none").style("opacity", 0);
  const phLine = PH.append("line").attr("y1", top + 30).attr("y2", lanesTop + lanes.length * rh).style("stroke", "var(--fg)").attr("stroke-width", 1.2);
  const phHalo = PH.append("circle").attr("r", 7).style("fill", "var(--fg)").style("opacity", 0.6).attr("filter", `url(#${id}-glow)`), phDot = PH.append("circle").attr("r", 3).style("fill", "var(--fg)");
  const nAt = (t: number) => steps[Math.max(0, d3.bisector((q: { t: number }) => q.t).right(steps, t) - 1)].n;
  const sweep = () => {
    if (ctx.reduced) return; timer?.stop(); PH.style("opacity", 1);
    const ms = 3600; reveal.attr("x", 0).attr("width", x0); let next = 0; const order = [...orbs].sort((p, q) => p.a - q.a); let last = -1e9;
    timer = d3.timer((el) => { const u = Math.min(1, el / ms), xx = x0 + u * (x1 - x0); reveal.attr("width", xx + 2);
      const yy = cy(nAt(x.invert(xx))); phLine.attr("x1", xx).attr("x2", xx); phHalo.attr("cx", xx).attr("cy", yy); phDot.attr("cx", xx).attr("cy", yy);
      while (next < order.length && x(order[next].a) <= xx) { if (el - last > 90) { last = el; ctx.sound.tap((x(order[next].a) - x0) / (x1 - x0)); } next++; }
      if (u >= 1) { timer!.stop(); timer = null; reveal.attr("width", W); PH.transition().duration(dur(ctx, 400)).style("opacity", 0); ctx.sound.done(); } }); };
  const b = ctx.button("Replay", () => sweep());
  if (ctx.reduced) b.style.display = "none";
  ctx.onEnter(() => { ctx.sound.appear(); d3.timeout(sweep, dur(ctx, 150)); });
  return () => { timer?.stop(); };
};
export default render;
