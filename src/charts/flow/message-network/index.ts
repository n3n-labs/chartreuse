import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { glowKit } from "../../../lib/glow";
import { bind, dur, num, hint, fillH, clip, keyLayout } from "../../../lib/kit";

type Msg = { at?: string | number | null; from: string; to: string; stage?: string | null; step?: string | null; tokens?: number | null };
type Data = { run?: string; stages?: string[]; agents?: ({ name: string; parent?: string | null } | string)[]; messages: Msg[] };
type M = { from: string; to: string; stage: number; step: string; tokens: number | null; t: number; i: number; launch: number };
type Pair = { a: string; b: string; n: number; tokens: number; stages: number[] };

const OTHER = "Other";

// split a name into lines of about `n` characters, on spaces
const wrap = (s: string, n: number, max = 3) => {
  const out: string[] = []; let cur = "";
  for (const w of s.split(/\s+/)) { if (cur && (cur + " " + w).length > n) { out.push(cur); cur = w; } else cur = cur ? cur + " " + w : w; }
  if (cur) out.push(cur);
  return out.length > max ? [...out.slice(0, max - 1), clip(out.slice(max - 1).join(" "), n)] : out.map((l) => clip(l, n + 4));
};

const render: ChartRender = (ctx) => {
  // phones (docs/mobile.md): a narrower drawing, the ring stretched tall, names under their nodes
  const D = ctx.data as Data, narrow = ctx.width < 520, W = narrow ? 360 : 600;
  const raw = (Array.isArray(D) ? (D as Msg[]) : D.messages ?? []).filter((m) => m && m.from != null && m.to != null && String(m.from) !== String(m.to));
  // wide, short frames (phone landscape, 16:9 video) get a shorter drawing so the text keeps its size
  const wide = !!ctx.height && ctx.height < ctx.width * 0.8, H = fillH(ctx, W, narrow ? 620 : wide ? 400 : 560, narrow ? 980 : 760), g = ctx.svg(W, H);
  if (!raw.length) { g.append("text").attr("class", "lab").attr("x", W / 2).attr("y", H / 2).attr("text-anchor", "middle").text("No messages between two different agents to draw"); return; }

  // time: ISO dates or numbers; without them, the order of the rows
  const tv = raw.map((m) => (typeof m.at === "number" ? m.at : m.at != null ? Date.parse(String(m.at)) : NaN)), hasT = tv.every(Number.isFinite);
  const order = d3.range(raw.length).sort((a, b) => (hasT ? tv[a] - tv[b] : 0) || a - b);
  // stages in the hinted order, then in order of first use; past six share one "Other" ink
  const named = [...new Set([...(D.stages ?? []), ...order.map((i) => raw[i].stage).filter((s): s is string => s != null && s !== "")].map(String))];
  const stages = named.length > 6 ? [...named.slice(0, 5), OTHER] : named, stageOf = (s?: string | null) => { if (s == null || s === "") return -1; const k = stages.indexOf(String(s)); return k >= 0 ? k : stages.length - 1; };
  const ink = (k: number) => (k < 0 || stages[k] === OTHER ? ctx.rest : ctx.ink(k));
  const msgs: M[] = order.map((j, i) => ({ from: String(raw[j].from), to: String(raw[j].to), stage: stageOf(raw[j].stage), step: raw[j].step ? String(raw[j].step) : "", tokens: Number.isFinite(raw[j].tokens as number) ? (raw[j].tokens as number) : null, t: hasT ? tv[j] : i, i, launch: 0 }));
  const n = msgs.length, t0 = msgs[0].t, t1 = msgs[n - 1].t, span = t1 - t0 || 1;

  // agents: the listed ones first, then in order of first appearance
  const listed = (Array.isArray(D) ? [] : D.agents ?? []).map((a) => (typeof a === "string" ? a : a?.name)).filter((a): a is string => !!a).map(String);
  // listed agents with no messages are left out: there is nothing to draw for them
  // an agent's `parent` is the one that directs it (an orchestrator, a manager, a calling service): with parents the chart
  // draws the control tree, the top of it in the middle; parents with no messages of their own are kept, as the tree's joints
  const parentOf = new Map<string, string>();
  (Array.isArray(D) ? [] : D.agents ?? []).forEach((a) => { if (a && typeof a === "object" && a.name != null && a.parent != null && String(a.parent) !== String(a.name)) parentOf.set(String(a.name), String(a.parent)); });
  const used = new Set(msgs.flatMap((m) => [m.from, m.to]));
  for (const a of [...used]) { let x = parentOf.get(a), guard = 0; while (x != null && !used.has(x) && guard++ < 1000) { used.add(x); x = parentOf.get(x); } }
  const agents = [...new Set([...listed.filter((a) => used.has(a)), ...used])];
  const inv = new Map(agents.map((a) => [a, { sent: 0, got: 0, by: stages.map(() => 0) as number[], other: 0 }]));
  msgs.forEach((m) => { const s = inv.get(m.from)!, r = inv.get(m.to)!; s.sent++; r.got++; for (const x of [s, r]) (m.stage >= 0 ? x.by[m.stage]++ : x.other++); });
  const total = (a: string) => inv.get(a)!.sent + inv.get(a)!.got;
  const tree = agents.some((a) => parentOf.has(a) && inv.has(parentOf.get(a)!));
  // the top of the control tree: the parentless agent with the most agents under it
  const under = (r: string) => agents.filter((a) => { let x = parentOf.get(a), g = 0; while (x != null && g++ < agents.length) { if (x === r) return true; x = parentOf.get(x); } return false; }).length;
  const top = tree ? agents.filter((a) => !parentOf.has(a) || !inv.has(parentOf.get(a)!)).reduce((b, a) => (under(a) > under(b) || (under(a) === under(b) && total(a) > total(b)) ? a : b)) : null;
  const hinted = hint<string>(ctx, "hub"), hub = hinted && inv.has(hinted) ? hinted : top ?? agents.reduce((b, a) => (total(a) > total(b) ? a : b), agents[0]);
  // each agent's parent in the drawing: its own, or the hub when it has none (or its chain loops)
  const par = (a: string): string | null => { if (a === hub) return null; const p = parentOf.get(a); if (p == null || !inv.has(p)) return hub;
    let x: string | undefined = p, g = 0; while (x != null && x !== hub && g++ < agents.length) { if (x === a) return hub; x = parentOf.get(x); } return p; };
  const ring = agents.filter((a) => a !== hub), k = ring.length;
  const noun = hint<string>(ctx, "noun") ?? "messages", fTok = num(ctx, "messages[].tokens"), hubN = total(hub);

  // pairs, either way round
  const pairs = new Map<string, Pair>();
  msgs.forEach((m) => { const [a, b] = [m.from, m.to].sort((x, y) => agents.indexOf(x) - agents.indexOf(y)), key = a + "\u0000" + b;
    const p = pairs.get(key) ?? { a, b, n: 0, tokens: 0, stages: [] }; p.n++; p.tokens += m.tokens ?? 0; if (!p.stages.includes(m.stage)) p.stages.push(m.stage); pairs.set(key, p); });
  const P = [...pairs.values()], pairOf = (m: M) => P.find((p) => (p.a === m.from && p.b === m.to) || (p.a === m.to && p.b === m.from))!;

  // frame: the stage key on top, the network, the timeline strip at the bottom
  const size = narrow ? 11 : 11.5, keyItems = stages.map((s, i) => `${s} ${msgs.filter((m) => m.stage === i).length}`);
  const KL = keyLayout(keyItems, W - 16, size), keyH = stages.length > 1 ? KL.height + 8 : 0;
  const capH = tree ? 24 : 0, TLH = Math.round(Math.max(62, Math.min(110, H * 0.12))) + capH, netTop = keyH + 16, netBot = H - TLH - 16, cx = W / 2, cy = (netTop + netBot) / 2 + (narrow ? 0 : 4);
  const maxInv = d3.max(agents, total) ?? 1, big = tree && agents.length > 12 ? (narrow ? 15 : 18) : narrow ? 22 : 28, small = tree && agents.length > 12 ? 4 : narrow ? 6 : 7;
  const rN = d3.scaleSqrt().domain([0, maxInv]).range([0, big]), rad = (a: string) => Math.max(tree && a === hub ? big * 0.75 : small, rN(total(a))); // the top of a tree stays big enough to find
  // tree: the outer ring's names run outward like spokes, so the ring leaves room for the longest of them
  const CH = narrow ? 13 : 17, spoke = tree ? Math.min(CH, d3.max(agents, (a) => a.length) ?? 0) * (narrow ? 5.5 : 6) + 12 : 0;
  const labW = narrow ? 0 : 104, Rx = tree ? W / 2 - 10 - spoke : narrow ? W / 2 - 52 : W / 2 - labW - 24, Ry = Math.max(60, Math.min(Rx * 1.7, (netBot - netTop) / 2 - (tree ? spoke - 6 : narrow ? 44 : 34)));
  // ring angles leave a gap straight below the hub for its label; the first ring agent sits nearest the top
  const shift = Math.floor(k / 2), pos = new Map<string, { x: number; y: number; ang: number }>([[hub, { x: cx, y: cy, ang: 0 }]]);
  if (!tree) ring.forEach((a, i) => { const ang = Math.PI / 2 + (2 * Math.PI * (((i + shift) % k) + 0.5)) / k; pos.set(a, { x: cx + Rx * Math.cos(ang), y: cy + Ry * Math.sin(ang), ang }); });
  let depthOf = new Map<string, number>(), maxDepth = 1;
  if (tree) { // a radial tree: the hub in the middle, each level on its own ring, children fanned out behind their parent
    const root = d3.stratify<string>().id((a) => a).parentId((a) => par(a))(agents);
    d3.tree<string>().size([2 * Math.PI, 1]).separation((a, b) => (a.parent === b.parent ? 1 : 1.7) / Math.max(1, a.depth))(root);
    maxDepth = Math.max(1, root.height);
    root.each((d) => { const a = d.data, ang = (d.x ?? 0) - Math.PI / 2, rr = d.depth / maxDepth; depthOf.set(a, d.depth);
      if (a !== hub) pos.set(a, { x: cx + Rx * rr * Math.cos(ang), y: cy + Ry * rr * Math.sin(ang), ang }); }); }

  // one lane per direction: a quadratic curve bowed to the right of travel, so a reply passes its question
  const lane = (from: string, to: string) => { const A = pos.get(from)!, B = pos.get(to)!, dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy) || 1, bow = Math.min(36, L * 0.13);
    return { A, B, C: { x: (A.x + B.x) / 2 - (dy / L) * bow, y: (A.y + B.y) / 2 + (dx / L) * bow } }; };
  const at = (l: ReturnType<typeof lane>, u: number) => { const v = 1 - u; return [v * v * l.A.x + 2 * v * u * l.C.x + u * u * l.B.x, v * v * l.A.y + 2 * v * u * l.C.y + u * u * l.B.y] as [number, number]; };
  const dirs = new Map<string, number>(); msgs.forEach((m) => dirs.set(m.from + "\u0000" + m.to, (dirs.get(m.from + "\u0000" + m.to) ?? 0) + 1));
  const maxDir = d3.max([...dirs.values()]) ?? 1, wEdge = d3.scaleSqrt().domain([0, maxDir]).range([0.6, narrow ? 2.2 : 2.8]); // thin threads; the orbs carry the light

  // the key
  if (keyH) { const K = g.append("g").attr("class", "cr-legend").attr("transform", `translate(8,${14 + 4})`), it = K.selectAll("g").data(keyItems).join("g").attr("transform", (_d, i) => `translate(${KL.at[i][0]},${KL.at[i][1]})`);
    it.append("circle").attr("r", 5).attr("cx", 5).attr("cy", -4).style("fill", (_d, i) => ink(i));
    it.append("text").attr("class", "lab").attr("x", 15).style("font-size", `${size}px`).each(function (_d, i) { const t = d3.select(this); t.append("tspan").text(clip(stages[i], 22) + " "); t.append("tspan").attr("class", "v").style("fill", "var(--muted)").text(String(msgs.filter((m) => m.stage === i).length)); }); }

  // edges: one curve per direction, width = messages sent that way
  const dirList = [...dirs.keys()].map((key) => { const [from, to] = key.split("\u0000"); const by = d3.rollup(msgs.filter((m) => m.from === from && m.to === to), (v) => v.length, (m) => m.stage), main = [...by].sort((a, b) => b[1] - a[1])[0][0];
    return { from, to, n: dirs.get(key)!, l: lane(from, to), main }; });
  // control: a thin spoke from each parent to each agent it directs, with an arrowhead halfway
  if (tree) { const C = g.append("g").style("pointer-events", "none"), links = agents.filter((a) => a !== hub).map((a) => ({ a, p: par(a)! }));
    C.selectAll("line").data(links).join("line").attr("x1", (l) => pos.get(l.p)!.x).attr("y1", (l) => pos.get(l.p)!.y).attr("x2", (l) => pos.get(l.a)!.x).attr("y2", (l) => pos.get(l.a)!.y)
      .style("stroke", "var(--fg)").style("stroke-opacity", 0.22).attr("stroke-width", 1).attr("stroke-dasharray", "3 3");
    C.selectAll("path").data(links).join("path").attr("d", "M-4,-3.5L3,0L-4,3.5Z").style("fill", "var(--fg)").style("opacity", 0.4)
      .attr("transform", (l) => { const A = pos.get(l.p)!, B = pos.get(l.a)!; return `translate(${(A.x + B.x) / 2},${(A.y + B.y) / 2}) rotate(${(Math.atan2(B.y - A.y, B.x - A.x) * 180) / Math.PI})`; }); }
  const edgeG = g.append("g");
  const edge = edgeG.selectAll("path").data(dirList).join("path").attr("d", (e) => `M${e.l.A.x},${e.l.A.y}Q${e.l.C.x},${e.l.C.y} ${e.l.B.x},${e.l.B.y}`)
    .style("fill", "none").style("stroke", (e) => (e.main >= 0 ? ink(e.main) : "var(--muted)")).style("stroke-opacity", 0.45).attr("stroke-linecap", "round").attr("stroke-width", (e) => wEdge(e.n));
  // wide invisible twins carry the hover for each pair
  const hit = edgeG.selectAll("path.hit").data(P).join("path").attr("class", "hit").attr("d", (p) => { const A = pos.get(p.a)!, B = pos.get(p.b)!; return `M${A.x},${A.y}L${B.x},${B.y}`; })
    .style("stroke", "transparent").attr("stroke-width", 22).style("fill", "none");
  // pair counts at the middle of each pair, haloed
  const pillP = P.length > 12 ? [...P].sort((a, b) => b.n - a.n).slice(0, 6) : P;
  const pill = g.append("g").selectAll("text").data(pillP).join("text").attr("class", "v").attr("text-anchor", "middle").attr("dy", "0.35em").style("font-size", narrow ? "11px" : "11px")
    .style("paint-order", "stroke").style("stroke", "var(--surface)").attr("stroke-width", 4).attr("stroke-linejoin", "round").style("pointer-events", "none")
    .each(function (p) { const [A, B] = p.b === hub ? [pos.get(p.b)!, pos.get(p.a)!] : [pos.get(p.a)!, pos.get(p.b)!], f = p.a === hub || p.b === hub ? 0.74 : 0.5;
      d3.select(this).attr("x", A.x + (B.x - A.x) * f).attr("y", A.y + (B.y - A.y) * f); }).text((p) => String(p.n));

  // the moving messages sit under the nodes
  // glow: a blurred copy under each orb, pulse and node, so messages read as charged orbs on thin threads
  const uid = Math.random().toString(36).slice(2, 8), defs = g.append("defs");
  const glowF = (id: string, sd: number) => { const f = defs.append("filter").attr("id", id).attr("x", "-150%").attr("y", "-150%").attr("width", "400%").attr("height", "400%");
    f.append("feGaussianBlur").attr("in", "SourceGraphic").attr("stdDeviation", sd).attr("result", "b"); const mg = f.append("feMerge"); mg.append("feMergeNode").attr("in", "b"); mg.append("feMergeNode").attr("in", "SourceGraphic"); };
  glowF(`cr-orb-${uid}`, 2.6); glowF(`cr-halo-${uid}`, 5); const GL = glowKit(defs);
  const fly = g.append("g").style("pointer-events", "none").attr("filter", `url(#cr-orb-${uid})`), pulse = g.append("g").style("pointer-events", "none").attr("filter", `url(#cr-orb-${uid})`);

  // nodes: a ring split by the stages that agent took part in, the hub larger and labelled with its share
  const node = g.append("g").selectAll("g").data(agents).join("g").attr("transform", (a) => `translate(${pos.get(a)!.x},${pos.get(a)!.y})`);
  const mainInk = (a: string) => { const b = inv.get(a)!.by, k = b.indexOf(Math.max(...b)); return k >= 0 && b[k] > 0 ? ink(k) : ctx.rest; };
  node.append("circle").attr("r", (a) => rad(a) + 5).style("fill", mainInk).style("opacity", 0.22).attr("filter", `url(#cr-halo-${uid})`).style("pointer-events", "none");
  // no outlines: a lit sphere of the node's main stage sits inside its ring
  node.append("circle").attr("r", (a) => rad(a) + 2).style("fill", "var(--surface)");
  node.append("circle").attr("r", (a) => Math.max(1.5, rad(a) - Math.max(2.5, rad(a) * 0.32) - 1.5)).style("fill", (a) => GL.sphere(mainInk(a))).style("opacity", 0.9).style("pointer-events", "none");
  const pie = d3.pie<number>().sort(null).padAngle(0.04);
  node.each(function (a) { const r = rad(a), th = Math.max(2.5, r * 0.32), I = inv.get(a)!, vals = [...I.by, I.other];
    d3.select(this).selectAll("path").data(pie(vals)).join("path").attr("d", d3.arc<d3.PieArcDatum<number>>().innerRadius(r - th).outerRadius(r)).style("fill", (_d, i) => (i < stages.length ? ink(i) : ctx.rest)); });
  // names: beside the node on the ring (under it on phones), the hub's under it with its share
  const lines = (a: string) => wrap(a, narrow ? 11 : 15);
  // past twelve agents only the busiest twelve are named; the rest read on hover
  const named12 = new Set([...ring].sort((a, b) => total(b) - total(a)).slice(0, narrow ? 10 : 12));
  const outer = (a: string) => tree && (depthOf.get(a) ?? 0) === maxDepth && maxDepth > 1;
  if (tree) {
    node.filter((a) => a !== hub && outer(a)).append("text").attr("class", "lab").style("font-size", narrow ? "10.5px" : "11px").attr("dy", "0.35em").each(function (a) {
      const p = pos.get(a)!, deg = (p.ang * 180) / Math.PI, flip = Math.cos(p.ang) < 0, r = rad(a) + 5;
      d3.select(this).attr("transform", `rotate(${flip ? deg + 180 : deg})`).attr("x", flip ? -r : r).attr("text-anchor", flip ? "end" : "start").text(clip(a, CH)); });
    node.filter((a) => a !== hub && !outer(a)).append("text").attr("class", "lab").attr("text-anchor", "middle").style("font-size", narrow ? "11px" : "12px").style("font-weight", 600)
      .style("paint-order", "stroke").style("stroke", "var(--surface)").attr("stroke-width", 4).attr("stroke-linejoin", "round")
      .each(function (a) { const r = rad(a), L = wrap(a, narrow ? 12 : 16, 2), up = Math.sin(pos.get(a)!.ang) < 0; L.forEach((l, i) => d3.select(this).append("tspan").attr("x", 0).attr("y", up ? -r - 8 - (L.length - 1 - i) * 13 : r + 15 + i * 13).text(l)); });
  }
  node.filter((a) => !tree && a !== hub && named12.has(a)).append("text").attr("class", "lab").style("font-size", narrow ? "11px" : "12px").each(function (a) {
    const p = pos.get(a)!, r = rad(a), c = Math.cos(p.ang), s = Math.sin(p.ang), L = lines(a), t = d3.select(this), lh = narrow ? 12.5 : 13.5;
    let x: number, y: number, anchor: string;
    if (narrow) { anchor = "middle"; x = Math.max(4 + 34 - p.x, Math.min(W - 4 - 34 - p.x, 0)); y = s < -0.2 ? -r - 8 - (L.length - 1) * lh : r + 14; }
    else { anchor = c > 0.25 ? "start" : c < -0.25 ? "end" : "middle"; x = anchor === "start" ? r + 8 : anchor === "end" ? -r - 8 : 0; y = anchor === "middle" ? (s < 0 ? -r - 10 - (L.length - 1) * lh : r + 16) : 4 - ((L.length - 1) * lh) / 2; }
    t.attr("text-anchor", anchor); L.forEach((l, i) => t.append("tspan").attr("x", x).attr("y", y + i * lh).text(l)); });
  // the hub's name and share: under it on a ring; in a tree the inner rings crowd it, so it heads the timeline instead
  const direct = agents.filter((a) => a !== hub && par(a) === hub).length;
  const shareTxt = (v: number) => (tree ? `${clip(hub, 24)} directs ${direct}, and ${agents.length - 1} in all${narrow ? "" : `; in ${v} of ${n} ${noun}`}` : `in ${v} of ${n} ${noun}`);
  let share: d3.Selection<SVGTextElement, any, any, any>;
  if (tree) {
    share = g.append("text").attr("class", "lab").attr("x", narrow ? 10 : 16).attr("y", H - TLH + 14).style("font-size", narrow ? "12px" : "13px").style("font-weight", 700).text(shareTxt(hubN));
  } else {
    const hubG = node.filter((a) => a === hub), hubL = lines(hub), hubY = rad(hub) + 22, hubW = Math.max(...hubL.map((l) => l.length * (narrow ? 7.4 : 8.2)), (narrow ? 7.3 : 7.6) * (`in ${hubN} of ${n} ${noun}`).length) + 16;
    hubG.append("rect").attr("x", -hubW / 2).attr("y", hubY - 15).attr("width", hubW).attr("height", hubL.length * 16 + 24).attr("rx", 7).style("fill", "var(--surface)").style("opacity", 0.88);
    hubG.append("text").attr("class", "lab").attr("text-anchor", "middle").style("font-size", narrow ? "12.5px" : "14px").style("font-weight", 700)
      .style("paint-order", "stroke").style("stroke", "var(--surface)").attr("stroke-width", 5).attr("stroke-linejoin", "round")
      .each(function () { hubL.forEach((l, i) => d3.select(this).append("tspan").attr("x", 0).attr("y", hubY + i * 16).text(l)); });
    share = hubG.append("text").attr("class", "v").attr("text-anchor", "middle").attr("y", hubY + hubL.length * 16 + 2).style("font-size", narrow ? "12px" : "12.5px")
      .style("paint-order", "stroke").style("stroke", "var(--surface)").attr("stroke-width", 5).attr("stroke-linejoin", "round").text(shareTxt(hubN));
  }

  // the timeline: every message as a tick in time, coloured by stage, with a playhead for the replay
  const x0 = narrow ? 10 : 16, xT = d3.scaleLinear().domain([t0, t0 + span]).range([x0, W - x0]), tlY = H - TLH + 14 + capH;
  const tl = g.append("g");
  tl.append("line").attr("x1", x0).attr("x2", W - x0).attr("y1", tlY + 18).attr("y2", tlY + 18).style("stroke", "var(--grid)");
  const tick = tl.selectAll("rect").data(msgs).join("rect").attr("x", (m) => xT(m.t) - 1).attr("width", 2.2).attr("y", tlY).attr("height", 18).attr("rx", 1).style("fill", (m) => ink(m.stage));
  const span1 = hasT ? t1 - t0 : 0, mins = span1 / 60000;
  const fmtT = !hasT ? null : span1 < 864e5 ? d3.timeFormat("%H:%M") : d3.timeFormat("%-d %b %Y");
  const lenTxt = !hasT ? `${n} ${noun}, in order` : mins < 1 ? `${n} ${noun} in ${Math.round(span1 / 1000)} seconds` : mins < 120 ? `${n} ${noun} in ${Math.round(mins)} minutes` : mins < 2880 ? `${n} ${noun} in ${Math.round(mins / 60)} hours` : `${n} ${noun} over ${Math.round(mins / 1440)} days`;
  const foot = (x: number, a: string, s: string) => tl.append("text").attr("class", "lab").attr("x", x).attr("y", tlY + 36).attr("text-anchor", a).style("font-size", "11px").style("fill", "var(--muted)").text(s);
  if (fmtT) { foot(x0, "start", fmtT(new Date(t0))); foot(W - x0, "end", fmtT(new Date(t1))); }
  foot(W / 2, "middle", lenTxt);
  const head = tl.append("line").attr("y1", tlY - 4).attr("y2", tlY + 22).style("stroke", "var(--fg)").attr("stroke-width", 1.5).style("opacity", 0);

  // hover: agents, pairs and single messages
  const others = (a: string) => P.filter((p) => p.a === a || p.b === a).sort((x, y) => y.n - x.n);
  bind(ctx, node, (a) => { const I = inv.get(a)!, top = others(a)[0];
    const kids = tree ? agents.filter((x) => x !== hub && par(x) === a).length : 0, boss = tree ? par(a) : null;
    return { label: a, value: `${total(a)} of ${n} ${noun}`, note: `sent ${I.sent}, received ${I.got}${top ? `; most with ${top.a === a ? top.b : top.a} (${top.n})` : ""}${boss ? `; directed by ${boss}` : ""}${kids ? `; directs ${kids}` : ""}` }; }, (a) => agents.indexOf(a));
  const pairInfo = (p: Pair) => { const ab = dirs.get(p.a + "\u0000" + p.b) ?? 0, ba = dirs.get(p.b + "\u0000" + p.a) ?? 0;
    return { label: `${p.a} and ${p.b}`, value: `${p.n} ${noun}`, note: `${ab} one way, ${ba} back${p.tokens ? `; ${fTok(p.tokens)} in replies` : ""}${stages.length > 1 ? `; ${p.stages.filter((s) => s >= 0).map((s) => stages[s]).join(", ")}` : ""}` }; };
  bind(ctx, hit, pairInfo, (p) => P.indexOf(p));
  const msgInfo = (m: M) => ({ label: `${m.from} to ${m.to}`, value: fmtT ? d3.timeFormat(span1 < 864e5 ? "%H:%M:%S" : "%-d %b %Y %H:%M")(new Date(m.t)) : `#${m.i + 1}`, note: [m.stage >= 0 ? stages[m.stage] : "", m.step && m.step !== stages[m.stage] ? m.step : "", m.tokens != null ? fTok(m.tokens) : ""].filter(Boolean).join(" · ") || undefined });
  bind(ctx, tick, msgInfo, (m) => Math.max(0, m.stage));
  const light = (keep: ((e: { from: string; to: string }) => boolean) | null, who?: string) => {
    edge.style("stroke-opacity", (e) => (!keep || keep(e) ? (keep ? 0.85 : 0.45) : 0.08));
    pill.style("opacity", (p) => (!keep || keep({ from: p.a, to: p.b }) ? 1 : 0.15));
    node.style("opacity", (a) => (!who || a === who || P.some((p) => (p.a === who && p.b === a) || (p.b === who && p.a === a)) ? 1 : 0.3)); };
  node.on("pointerenter.l", (_e, a) => light((e) => e.from === a || e.to === a, a)).on("pointerleave.l", () => light(null));
  hit.on("pointerenter.l", (_e, p) => light((e) => (e.from === p.a && e.to === p.b) || (e.from === p.b && e.to === p.a))).on("pointerleave.l", () => light(null));

  // the replay: each message flies from sender to receiver in the order it was sent, spaced half by real time and half
  // evenly (so a burst still reads one by one); edges grow as messages arrive, ticks fill in, the receiver pulses
  const FLY = 900, TAIL = 6, dotR = d3.scaleSqrt().domain([0, d3.max(msgs, (m) => m.tokens ?? 0) || 1]).range([3.2, narrow ? 6.5 : 7.5]);
  let timer: d3.Timer | null = null, lastSound = -1e9;
  const sentSoFar = new Map<string, number>();
  const setEdges = (count: (e: { from: string; to: string; n: number }) => number, anim = 0) => edge.transition().duration(anim).attr("stroke-width", (e) => wEdge(count(e)));
  const stop = () => { timer?.stop(); timer = null; fly.selectAll("*").remove(); };
  const rest = () => { stop(); head.style("opacity", 0); tick.style("opacity", 1); setEdges((e) => e.n, dur(ctx, 300)); pill.style("opacity", 1); };
  const run = (list: M[], total: number, after: () => void) => {
    stop(); if (!list.length) { after(); return; }
    const a0 = list[0].t, sp = list[list.length - 1].t - a0 || 1, m1 = Math.max(1, list.length - 1);
    list.forEach((m, j) => { m.launch = (0.5 * (m.t - a0)) / sp * total + (0.5 * j) / m1 * total; });
    const lanes = list.map((m) => lane(m.from, m.to)), done = new Set<number>();
    timer = d3.timer((e) => {
      const live = list.map((m, j) => ({ m, j, u: (e - m.launch) / FLY })).filter((q) => q.u >= 0 && q.u < 1);
      const dots = live.flatMap((q) => d3.range(TAIL + 2).map((s) => ({ ...q, s, key: q.m.i * 10 + s })));
      fly.selectAll<SVGCircleElement, (typeof dots)[number]>("circle").data(dots, (d) => d.key).join("circle")
        .attr("r", (d) => { const r = dotR(d.m.tokens ?? 0); return d.s === 0 ? r * 2.4 : d.s === 1 ? r : r * (0.75 - (d.s - 2) * 0.12); })
        .style("fill", (d) => (d.s === 1 ? GL.sphere(ink(d.m.stage)) : ink(d.m.stage))).style("opacity", (d) => (d.s === 0 ? 0.3 : d.s === 1 ? 1 : 0.55 / (d.s - 1)))
        .each(function (d) { const u = Math.max(0, d3.easeCubicInOut(d.u) - Math.max(0, d.s - 1) * 0.028), [x, y] = at(lanes[d.j], u); d3.select(this).attr("cx", x).attr("cy", y); });
      list.forEach((m, j) => { if (done.has(j) || e < m.launch + FLY) return; done.add(j);
        const key = m.from + "\u0000" + m.to; sentSoFar.set(key, (sentSoFar.get(key) ?? 0) + 1);
        edge.filter((d) => d.from === m.from && d.to === m.to).attr("stroke-width", (d) => wEdge(sentSoFar.get(d.from + "\u0000" + d.to) ?? 0)).style("stroke-opacity", 0.9).transition().duration(dur(ctx, 600)).style("stroke-opacity", 0.45);
        tick.filter((d) => d === m).style("opacity", 1);
        const B = pos.get(m.to)!, r0 = rad(m.to);
        pulse.append("circle").attr("cx", B.x).attr("cy", B.y).attr("r", r0).style("fill", "none").style("stroke", ink(m.stage)).attr("stroke-width", 2)
          .transition().duration(dur(ctx, 700)).ease(d3.easeCubicOut).attr("r", r0 + 14).style("opacity", 0).remove();
        if (e - lastSound > 110) { lastSound = e; ctx.sound.tap(B.x / W); } });
      const cur = list.filter((m) => e >= m.launch).pop(); if (cur) head.attr("x1", xT(cur.t)).attr("x2", xT(cur.t)).style("opacity", 0.8);
      if (done.size === list.length) { timer?.stop(); timer = null; fly.selectAll("*").remove(); after(); }
    });
  };
  const replay = () => { if (ctx.reduced) return; sentSoFar.clear(); setEdges(() => 0); tick.style("opacity", 0.18); pill.style("opacity", 0);
    run(msgs, Math.max(6000, Math.min(16000, n * 280)), () => { rest(); ctx.sound.done(); }); };

  // Play: one step per stage; that stage's messages fly, the edges show the conversation so far
  if (stages.length > 1) ctx.play(stages.length, (s) => {
    const upto = msgs.filter((m) => m.stage <= s && m.stage >= 0), now = upto.filter((m) => m.stage === s);
    sentSoFar.clear(); upto.filter((m) => m.stage < s).forEach((m) => { const key = m.from + "\u0000" + m.to; sentSoFar.set(key, (sentSoFar.get(key) ?? 0) + 1); });
    setEdges((e) => sentSoFar.get(e.from + "\u0000" + e.to) ?? 0); tick.style("opacity", (m) => (m.stage < s ? 1 : 0.18)); pill.style("opacity", 0);
    ctx.detail({ label: stages[s], value: `${now.length} ${noun}`, note: [...new Set(now.flatMap((m) => [m.from, m.to]))].join(", ") });
    if (ctx.reduced) { rest(); return; }
    run(now, Math.max(1500, Math.min(5000, now.length * 220)), () => { if (s === stages.length - 1) rest(); else tick.style("opacity", (m) => (m.stage <= s ? 1 : 0.18)); });
  }, stages);

  const b = ctx.button("Replay", () => replay());
  if (ctx.reduced) b.style.display = "none";
  ctx.onEnter(() => {
    // the hub's share counts up as the replay starts
    share.transition().duration(dur(ctx, 900)).tween("text", () => { const i = d3.interpolateRound(0, hubN); return (u) => share.text(shareTxt(i(u))); });
    ctx.sound.appear(); replay();
  });
  return () => stop();
};
export default render;
