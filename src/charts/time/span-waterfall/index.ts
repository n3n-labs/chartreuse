import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint, fillRow, clip } from "../../../lib/kit";

// One span of a trace (an agent run, a request, a build): OpenTelemetry's shape with plain names. parent links it to the
// span that started it; kind says what it is (agent, llm, tool, or anything else); status "error" marks a failure.
type Span = { id: string | number; parent?: string | number | null; name: string; agent?: string; kind?: string; start: string | number; end?: string | number; inputTokens?: number | null; outputTokens?: number | null; status?: string; error?: string; note?: string };
type Data = { trace?: string; spans: Span[] };
type Node = Span & { key: string; a: number; b: number; depth: number; kids: Node[]; up: Node | null; top: Node | null; err: boolean };

// times: ISO dates or date-times (read as UTC when they carry no zone), or plain numbers of seconds from the start
const toMs = (v: string | number | undefined) => (typeof v === "number" ? v * 1000 : v == null ? NaN : Date.parse(/[zZ]|[+-]\d\d:?\d\d$/.test(String(v)) || !/T|\d\d:\d\d/.test(String(v)) ? String(v) : `${String(v).replace(" ", "T")}Z`));
// a length of time in the words people use: 0.4 s, 12 s, 3 min 05 s, 1 h 20 min, 3 days
const dw = (ms: number, short = false) => {
  const s = ms / 1000;
  if (s < 1) return `${(Math.round(s * 100) / 100).toString().replace(/^0/, "0")} s`;
  if (s < 60) return `${Math.round(s)} s`;
  if (s < 3600) { const m = Math.floor(s / 60), r = Math.round(s % 60); if (short && s < 600 && r) return `${m}m ${String(r).padStart(2, "0")}s`; return short || r === 0 ? `${Math.round(s / 60)} min` : `${m} min ${String(r).padStart(2, "0")} s`; }
  if (s < 86400 * 2) { const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60); return short || m === 0 ? `${Math.round(s / 360) / 10} h` : `${h} h ${m} min`; }
  return `${Math.round(s / 8640) / 10} days`;
};

const render: ChartRender = (ctx) => {
  const { spans } = ctx.data as Data;
  if (!spans?.length) { ctx.el.textContent = "No spans to draw."; return; }
  // ---------- the tree: each span under its parent; spans whose parent is missing become roots ----------
  const nodes: Node[] = spans.map((s, i) => { const a = toMs(s.start), b0 = toMs(s.end ?? s.start); return { ...s, key: String(s.id ?? i), a, b: Number.isFinite(b0) ? Math.max(a, b0) : a, depth: 0, kids: [], up: null, top: null, err: s.status === "error" }; })
    .filter((n) => Number.isFinite(n.a));
  const byId = new Map(nodes.map((n) => [n.key, n]));
  nodes.forEach((n) => { const p = n.parent != null ? byId.get(String(n.parent)) : undefined; if (p && p !== n) { n.up = p; p.kids.push(n); } });
  const roots = nodes.filter((n) => !n.up);
  const order: Node[] = [];
  const walk = (n: Node, d: number, seen: Set<Node>) => { if (seen.has(n)) return; seen.add(n); n.depth = d; order.push(n); n.kids.sort((p, q) => p.a - q.a || q.b - p.b).forEach((k) => walk(k, d + 1, seen)); };
  const seen = new Set<Node>(); roots.sort((p, q) => p.a - q.a).forEach((r) => walk(r, 0, seen));
  // a parent lasts at least as long as its children (a trace may close a parent before its last child reports)
  [...order].reverse().forEach((n) => n.kids.forEach((k) => { n.a = Math.min(n.a, k.a); n.b = Math.max(n.b, k.b); }));
  const t0 = d3.min(order, (n) => n.a)!, t1 = Math.max(d3.max(order, (n) => n.b)!, t0 + 1), span = t1 - t0;
  // the level a reader compares: one root's children (the run's stages), else the roots themselves
  const level = roots.length === 1 && roots[0].kids.length ? 1 : 0;
  order.forEach((n) => { let p: Node | null = n; while (p && p.depth > level) p = p.up; n.top = p && p.depth === level ? p : null; });
  const tops = order.filter((n) => n.depth === level);
  // the one that leads: a hinted name, else the longest at that level (Test in the example: half the run)
  const hName = hint<string>(ctx, "highlight"), lead = tops.find((n) => n.name === hName) ?? tops.slice().sort((p, q) => q.b - q.a - (p.b - p.a))[0];
  const inLead = (n: Node) => n.top === lead;
  const desc = (n: Node): Node[] => n.kids.flatMap((k) => [k, ...desc(k)]);
  order.forEach((n) => { if (desc(n).some((k) => k.err)) (n as any).failBelow = true; });
  const tok = (n: Node) => (n.inputTokens ?? 0) + (n.outputTokens ?? 0), subTok = (n: Node) => tok(n) + d3.sum(desc(n), tok);
  const hasTok = order.some((n) => n.inputTokens != null || n.outputTokens != null), ft = num(ctx, "outputTokens");

  // ---------- rows: every span while they fit; past that the deepest levels draw inside their parent's row ----------
  const narrow = ctx.width < 520, W = narrow ? 340 : 600;
  const maxRows = Math.max(narrow ? 34 : 44, ctx.height ? Math.floor(((ctx.height * W) / ctx.width - 110) / (narrow ? 15 : 13.5)) : 0), depthMax = d3.max(order, (n) => n.depth)!;
  let D = depthMax; while (D > level && order.filter((n) => n.depth <= D).length > maxRows) D--;
  let rowsN = order.filter((n) => n.depth <= D);
  const capped = rowsN.length > maxRows; if (capped) rowsN = rowsN.slice(0, maxRows); // a flat list of hundreds: the first ones, said below
  const inline = (n: Node) => (n.depth === D ? desc(n) : []); // spans drawn inside the row
  const T = narrow ? 64 : 58, B = capped ? 40 : 24;
  const RH = fillRow(ctx, W, rowsN.length, T + B, narrow ? 15 : 13.5, narrow ? 46 : 26), H = T + rowsN.length * RH + B, g = ctx.svg(W, H);
  const indent = narrow ? 7 : 10, L = narrow ? 128 : 196, R = narrow ? 44 : 58;
  const x = d3.scaleLinear().domain([t0, t1]).range([L, W - R]);
  const fs = narrow ? 10.5 : 10.5, labChars = (n: Node) => Math.floor((L - 16 - n.depth * indent) / (fs * 0.56));

  // ---------- header: the lead's share of the time and its failures, the key ----------
  // the lead's most frequent failure, named by the failing spans' own name ("Run the app: 5 of 5 failed")
  const leadErr = desc(lead).filter((k) => k.err), failName = d3.rollups(leadErr, (v) => v.length, (k) => k.name).sort((p, q) => q[1] - p[1])[0];
  const allOfName = failName ? desc(lead).filter((k) => k.name === failName[0]).length : 0;
  const head = g.append("g").attr("transform", `translate(${narrow ? 4 : 0},16)`);
  const share = Math.round((100 * (lead.b - lead.a)) / span);
  head.append("text").attr("class", "v").style("font-size", narrow ? "12px" : "12.5px").style("font-weight", 700)
    .text(`${clip(lead.name, narrow ? 12 : 30)}: ${dw(lead.b - lead.a, true)} of ${dw(span, true)} (${share}%)`);
  if (failName) head.append("text").attr("class", "lab").attr("x", narrow ? 0 : W).attr("y", narrow ? 17 : 0).attr("text-anchor", narrow ? "start" : "end").style("font-size", "11.5px").style("fill", "var(--fail)").style("font-weight", 700)
    .text(`${clip(failName[0], narrow ? 18 : 26)}: ${failName[1]} of ${allOfName} failed`);
  const key = g.append("g").attr("class", "cr-legend").attr("transform", `translate(${narrow ? 4 : 0},${narrow ? 51 : 38})`).style("pointer-events", "none");
  // the instants' key word: the most common name among spans too short to draw as bars
  const point = (k: Node) => k.b <= k.a, inst = d3.rollups(order.filter((n) => n.depth > level && point(n)), (v) => v.length, (n) => n.name).sort((p, q) => q[1] - p[1])[0]?.[0];
  const keyItems: [string, (s: d3.Selection<SVGGElement, unknown, null, undefined>) => void][] = [
    [clip(lead.name, 18), (s) => s.append("rect").attr("y", -8).attr("width", 12).attr("height", 9).attr("rx", 2).style("fill", ctx.ink(0))],
    ["the rest", (s) => s.append("rect").attr("y", -8).attr("width", 12).attr("height", 9).attr("rx", 2).style("fill", ctx.rest)],
    ...(inst ? [[clip(inst, 18), (s: any) => s.append("path").attr("d", "M6,-9 L10,-4 L6,1 L2,-4Z").style("fill", "var(--fg-2)")]] as any : []),
    ...(order.some((n) => n.err) ? [["failed", (s: any) => s.append("path").attr("d", "M2,-8 L10,0 M10,-8 L2,0").style("stroke", "var(--fail)").attr("stroke-width", 2.2)]] as any : []),
  ];
  let kx = 0; keyItems.forEach(([t, draw]) => { const k = key.append("g").attr("transform", `translate(${kx},0)`); draw(k); k.append("text").attr("class", "lab").attr("x", 16).style("font-size", "11px").text(t); kx += 24 + t.length * 6.2; });

  // ---------- the time axis (from the start of the trace), grid lines down the rows ----------
  const ax = g.append("g"), tickN = narrow ? 3 : 6;
  const step = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200, 10800, 21600, 43200, 86400, 172800, 604800].map((s) => s * 1000).find((s) => span / s <= tickN) ?? span / tickN;
  const ticks = d3.range(0, span + 1, step).map((v) => t0 + v);
  ax.selectAll("line").data(ticks).join("line").attr("x1", (t) => x(t)).attr("x2", (t) => x(t)).attr("y1", T - 4).attr("y2", T + rowsN.length * RH).style("stroke", "var(--grid)");
  ax.selectAll("text").data(ticks).join("text").attr("class", "v").attr("x", (t) => x(t)).attr("y", H - (capped ? 24 : 8)).attr("text-anchor", (_t, i) => (i === 0 ? "start" : "middle")).style("font-size", "10px").style("fill", "var(--muted)")
    .text((t, i) => (i === 0 ? "0" : dw(t - t0, true)));
  if (capped) g.append("text").attr("class", "lab").attr("x", 4).attr("y", H - 6).style("font-size", "10.5px").style("fill", "var(--muted)").text(`The first ${rowsN.length} of ${order.filter((n) => n.depth <= D).length} spans`);

  // ---------- rows ----------
  const rows = g.selectAll("g.r").data(rowsN).join("g").attr("class", "r").attr("transform", (_n, i) => `translate(0,${T + i * RH})`);
  // the lead's rows sit on a faint band, so the eye finds them before reading
  rows.filter((n) => inLead(n)).append("rect").attr("x", 0).attr("y", 0).attr("width", W).attr("height", RH).style("fill", ctx.ink(0)).style("opacity", 0.07);
  rows.append("rect").attr("x", 0).attr("y", 0).attr("width", W).attr("height", RH).style("fill", "transparent"); // the hover target
  // indent guides: a short elbow from the parent's line
  rows.filter((n) => n.depth > 0).append("path").attr("d", (n) => { const xi = 4 + (n.depth - 1) * indent + 3; return `M${xi},${-RH * 0.35} V${RH / 2} h${indent - 4}`; }).style("fill", "none").style("stroke", "var(--grid)").attr("stroke-width", 1);
  rows.append("text").attr("class", "lab").attr("x", (n) => 4 + n.depth * indent).attr("y", RH / 2 + 3.6).style("font-size", `${fs}px`)
    .style("font-weight", (n) => (n.depth <= level ? 700 : 400)).style("fill", (n) => (inLead(n) || n.depth < level ? "var(--fg)" : "var(--fg-2)")).text((n) => clip(n.name, labChars(n)));
  const ink = (n: Node) => (inLead(n) ? ctx.ink(0) : ctx.rest);
  const bh = (n: Node) => Math.max(4, RH * (n.depth <= level ? 0.62 : 0.5));
  const bars = g.append("g").attr("class", "bars");
  const bar = bars.selectAll("g.b").data(rowsN).join("g").attr("class", "b").attr("transform", (_n, i) => `translate(0,${T + i * RH})`).style("pointer-events", "none");
  // a span with spans drawn inside it: a pale track for its length, its children solid on top
  bar.append("rect").attr("x", (n) => x(n.a)).attr("y", (n) => (RH - bh(n)) / 2).attr("height", bh).attr("rx", 2.5).attr("width", (n) => Math.max(2, x(n.b) - x(n.a)))
    .style("fill", ink).style("opacity", (n) => (inline(n).length ? 0.28 : n.depth < level ? 0.45 : 0.95));
  const segs = bar.selectAll("rect.s").data((n) => inline(n).filter((k) => k.b > k.a).map((k) => ({ k, n }))).join("rect").attr("class", "s")
    .attr("x", (d) => x(d.k.a) + 0.4).attr("width", (d) => Math.max(1.4, x(d.k.b) - x(d.k.a) - 0.8)).attr("y", (d) => (RH - bh(d.n)) / 2).attr("height", (d) => bh(d.n)).attr("rx", 1.5)
    .style("fill", (d) => (d.k.err ? "var(--fail)" : ink(d.n))).style("opacity", (d) => (d.k.err ? 0.9 : 0.95));
  // instant spans (a tool run logged within one second): a diamond
  const dots = bar.selectAll("path.p").data((n) => [...(point(n) && n.depth > level ? [{ k: n, n }] : []), ...inline(n).filter(point).map((k) => ({ k, n }))]).join("path").attr("class", "p")
    .attr("transform", (d) => `translate(${x(d.k.a)},${RH / 2})`).attr("d", () => { const r = Math.min(5, RH * 0.32); return `M0,${-r} L${r},0 L0,${r} L${-r},0Z`; })
    .style("fill", (d) => (d.k.err ? "var(--fail)" : "var(--fg-2)")).style("stroke", "var(--surface)").attr("stroke-width", 1);
  // failures inside a span: a cross over the row's right end, so they read at a glance
  const fails = bar.filter((n) => n.err || inline(n).some((k) => k.err)).append("path").attr("class", "x")
    .attr("transform", (n) => `translate(${x(n.b) + 7},${RH / 2})`).attr("d", () => { const r = Math.min(3.6, RH * 0.24); return `M${-r},${-r} L${r},${r} M${r},${-r} L${-r},${r}`; })
    .style("stroke", "var(--fail)").attr("stroke-width", 2).attr("stroke-linecap", "round");
  // the duration after each bar (after its cross)
  rows.append("text").attr("class", "v").attr("x", (n) => x(n.b) + (n.err || inline(n).some((k) => k.err) ? 15 : 5)).attr("y", RH / 2 + 3.4).style("font-size", "9.5px")
    .style("fill", (n) => (n === lead ? "var(--fg)" : "var(--muted)")).style("font-weight", (n) => (n === lead ? 700 : 400))
    .text((n) => (n.b > n.a && RH >= 11 ? dw(n.b - n.a, true) : ""));

  // ---------- reading a row ----------
  const info = (n: Node) => {
    // what is inside, by name ("2 × Model call, 1 × Run the app"), and the slowest of them
    const inn = inline(n), errs = [n, ...desc(n)].filter((k) => k.err), t = subTok(n);
    const slow = inn.slice().sort((p, q) => q.b - q.a - (p.b - p.a))[0], names = d3.rollups(inn, (v) => v.length, (k) => k.name).map(([k, c]) => `${c} × ${k}`).slice(0, 3).join(", ");
    const bits = [n.agent && n.depth > level ? n.agent : "", !inn.length && n.depth > level && n.kind ? n.kind : "", names, hasTok && t ? `${ft.short(t)} tokens` : "", slow && inn.length > 1 && slow.b > slow.a ? `slowest inside ${dw(slow.b - slow.a)}` : "",
      errs.length ? `${errs.length} failed${errs.find((k) => k.error) ? `: ${clip(errs.find((k) => k.error)!.error!, 60)}` : ""}` : "", n.note ?? ""].filter(Boolean);
    return { label: n.name, value: `${dw(n.b - n.a)}, from ${dw(n.a - t0)} in`, note: bits.join("; ") };
  };
  bind(ctx, rows, info, (n) => (inLead(n) ? 6 : 2));
  rows.on("pointerenter.f", function (_e, n) { bar.style("opacity", (m) => (m === n || desc(n).includes(m) ? 1 : 0.3)); }).on("pointerleave.f", () => bar.style("opacity", 1));

  // ---------- Play: one step per span at the compared level (the run's stages) ----------
  if (tops.length > 1) ctx.play(tops.length, (i) => {
    const s = tops[i], errs = desc(s).filter((k) => k.err).length;
    bar.style("opacity", (m) => (m.top === s || m.depth < level ? 1 : 0.22)); rows.style("opacity", (m) => (m.top === s || m.depth < level ? 1 : 0.45));
    ctx.detail({ label: s.name, value: `${dw(s.b - s.a)}, ${Math.round((100 * (s.b - s.a)) / span)}% of the time`, note: [hasTok && subTok(s) ? `${ft.short(subTok(s))} tokens` : "", errs ? `${errs} failed` : ""].filter(Boolean).join("; ") || undefined });
  }, tops.map((s) => s.name));

  // ---------- entry: a playhead sweeps the trace; spans grow behind it, failures land as it passes them ----------
  const cid = `wf-${Math.random().toString(36).slice(2, 8)}`;
  const clipR = g.append("clipPath").attr("id", cid).append("rect").attr("x", 0).attr("y", 0).attr("height", H).attr("width", W);
  bars.attr("clip-path", `url(#${cid})`);
  const head2 = g.append("line").attr("y1", T - 6).attr("y2", T + rowsN.length * RH).style("stroke", "var(--fg)").attr("stroke-width", 1.2).style("opacity", 0);
  let timer: d3.Timer | null = null;
  ctx.onEnter(() => {
    const ms = dur(ctx, 3200); if (!ms) return;
    const failAt = [...new Set(order.filter((n) => n.err).map((n) => n.a))].sort((p, q) => p - q); let fi = 0;
    clipR.attr("width", L); head2.style("opacity", 0.55); fails.style("opacity", 0); ctx.sound.appear();
    timer = d3.timer((el) => {
      const p = Math.min(1, el / ms), e = d3.easeSinInOut(p), tNow = t0 + e * span, px = x(tNow);
      clipR.attr("width", px + 1); head2.attr("x1", px).attr("x2", px);
      fails.style("opacity", (n) => (n.b <= tNow ? 1 : 0));
      while (fi < failAt.length && failAt[fi] <= tNow) { ctx.sound.land(0.5, { x: (x(failAt[fi]) - L) / (W - R - L) }); fi++; }
      if (p >= 1) { timer?.stop(); timer = null; clipR.attr("width", W); head2.transition().duration(300).style("opacity", 0); fails.style("opacity", 1); ctx.sound.done(); }
    });
  });
  return () => { timer?.stop(); };
};
export default render;
