import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint } from "../../../lib/kit";

type Region = { region: string } & Record<string, number>;
type Data = { year: number; unit: string; regions: Region[] };
type Role = "leak" | "drain" | "chim" | "spout" | "end";
type Part = { key: string; role: Role; name: string; ink: number; verb: string };

// the ways out are the rows' number keys, in the data's order: the last comes out of the pipe's end, the others leave on the
// way, in this order: a leak, a drain, a chimney and a spout (2 to 5 ways; past five the middle ones fold into the spout as Other)
const SIDES: Role[] = ["leak", "drain", "chim", "spout"];
const INK: Record<Role, number> = { end: 0, drain: 1, chim: 2, leak: 3, spout: 4 };
const VERB: Record<Role, string> = { end: "comes out of the end", drain: "drains away", chim: "goes up the chimney", leak: "leaks out", spout: "pours out of the spout" };
// where the side outlets sit along the pipe, by how many there are (wide drawing, then phones)
// (the chimney keeps to the right, clear of the total printed over the inlet)
const AT: Record<number, number[]> = { 0: [], 1: [300], 2: [200, 400], 3: [160, 300, 440], 4: [130, 270, 440, 515] };
const AT_N: Record<number, number[]> = { 0: [], 1: [174], 2: [120, 230], 3: [98, 174, 246], 4: [80, 160, 246, 292] };
const OTHER = " other";

const render: ChartRender = (ctx) => {
  // phones (docs/mobile.md): 340 wide, a slimmer pipe, and each way out labelled on two lines (name, then amount and share)
  const narrow = ctx.width < 520, D = ctx.data as Data, W = narrow ? 340 : 600, H = 430, cy = 190, MAXW = narrow ? 62 : 84;
  const g = ctx.svg(W, H), f = num(ctx, "recycled"), what = hint<string>(ctx, "what"), rowNames = hint<Record<string, string>>(ctx, "rowNames") ?? {};
  let keys = [...new Set(D.regions.flatMap((r) => Object.keys(r).filter((k) => k !== "region" && typeof r[k] === "number")))];
  const fold = keys.length > 5 ? keys.slice(3, -1) : [];
  if (fold.length) keys = [...keys.slice(0, 3), OTHER, keys[keys.length - 1]];
  const rows = D.regions.map((r) => { const o: any = { ...r }; if (fold.length) o[OTHER] = d3.sum(fold, (k) => r[k] ?? 0); keys.forEach((k) => (o[k] = Math.max(0, +o[k] || 0))); return o as Region; });
  // names and verbs from the meta's hints: a map by key, or a list in the data's order ("a; b; c")
  const words = (h: string) => { const v = hint<any>(ctx, h); return (k: string, i: number) => (typeof v === "string" ? v.split(";").map((x) => x.trim())[i] : v?.[k]) || undefined; };
  const nameOf = words("names"), verbOf = words("verbs");
  const sides = keys.slice(0, -1), endKey = keys[keys.length - 1];
  const PARTS: Part[] = keys.map((key, i) => { const role: Role = key === endKey ? "end" : SIDES[i];
    return { key, role, ink: key === OTHER ? -1 : INK[role], name: key === OTHER ? "Other" : nameOf(key, i) || key.replace(/([a-z])([A-Z])/g, (_m, a, b) => `${a} ${b.toLowerCase()}`).replace(/[_-]+/g, " ").replace(/^\w/, (c) => c.toUpperCase()), verb: (key !== OTHER && verbOf(key, i)) || VERB[role] }; });
  const P = Object.fromEntries(PARTS.map((p) => [p.role, p])) as Partial<Record<Role, Part>>;
  const ink = (p?: Part) => (p && p.ink >= 0 ? ctx.ink(p.ink) : ctx.rest);
  const X = { in: narrow ? 10 : 30, out: narrow ? 334 : 572 } as Record<Role | "in" | "out", number>;
  (narrow ? AT_N : AT)[sides.length].forEach((x, i) => (X[SIDES[i]] = x));
  const total = (r: Region) => d3.sum(keys, (k) => r[k]);
  const pct = (r: Region, k: string) => Math.round((r[k] / (total(r) || 1)) * 100);
  // widths: the flow before each side outlet and after the last, and each outlet's own
  const geo = (r: Region) => { const k = MAXW / (total(r) || 1), w: number[] = [total(r) * k]; sides.forEach((s, i) => w.push(w[i] - r[s] * k)); return { w, of: (key: string) => r[key] * k }; };
  const band = (r: Region, pad: number) => { const G = geo(r), t = 18, seg: [number, number][] = [[X.in, G.w[0]]];
    sides.forEach((_s, i) => { const x = X[SIDES[i]]; seg.push([x - t, G.w[i]], [x + t, G.w[i + 1]]); }); seg.push([X.out, G.w[sides.length]]);
    const top = seg.map(([x, w]) => [x, cy - w / 2 - pad] as [number, number]), bot = seg.map(([x, w]) => [x, cy + w / 2 + pad] as [number, number]).reverse();
    return d3.line().curve(d3.curveMonotoneX)(top)! + "L" + d3.line().curve(d3.curveMonotoneX)(bot)!.slice(1) + "Z"; };
  // the main pipe: a tapered band that loses width at each outlet
  const mainPath = (r: Region) => band(r, 0);
  let cur = rows[0];

  // pipework: the wall drawn wider than the flow, so the flow sits inside a pipe; each outlet drawn only when the data has it
  const wall = g.append("path").style("fill", "var(--grid)").style("stroke", "var(--muted)").attr("stroke-width", 1.2);
  const flow = g.append("path").style("fill", ink(P.end)).style("opacity", 0.9);
  const none = d3.create("svg:g") as any; // stands in, off the page, for an outlet the data doesn't have
  const drain = P.drain ? g.append("rect").style("fill", ink(P.drain)).style("opacity", 0.9) : none;
  const tank = P.drain ? g.append("rect").attr("x", X.drain - (narrow ? 50 : 70)).attr("y", 330).attr("width", narrow ? 100 : 140).attr("height", 52).attr("rx", 6).style("fill", ink(P.drain)).style("opacity", 0.22).style("stroke", ink(P.drain)) : none;
  const chimney = P.chim ? g.append("rect").style("fill", ink(P.chim)).style("opacity", 0.9) : none;
  const drip = P.leak ? g.append("line").attr("x1", X.leak).attr("x2", X.leak).attr("y2", 372).style("stroke", ink(P.leak)).attr("stroke-dasharray", "7 9").attr("stroke-linecap", "round") : none;
  const puddle = P.leak ? g.append("ellipse").attr("cx", X.leak).attr("cy", 380).style("fill", ink(P.leak)).style("opacity", 0.35) : none;
  const smoke = (P.chim ? g.append("g") : (none as d3.Selection<SVGGElement, unknown, null, undefined>)).selectAll<SVGCircleElement, number>("circle").data(P.chim ? [0, 1, 2] : []).join("circle").attr("cx", (i) => X.chim + (i - 1) * 8).attr("cy", (i) => 58 - i * 14).style("fill", ink(P.chim)).style("opacity", (i) => 0.3 - i * 0.08);
  // the spout: a short pipe down from the main one, pouring a stream into a bucket
  const spout = P.spout ? g.append("rect").style("fill", ink(P.spout)).style("opacity", 0.9) : none;
  const stream = P.spout ? g.append("line").attr("x1", X.spout).attr("x2", X.spout).attr("y1", 262).attr("y2", 372).style("stroke", ink(P.spout)).style("opacity", 0.7).attr("stroke-linecap", "round") : none;
  const bucket = P.spout ? g.append("path").attr("d", `M${X.spout - 22},352 L${X.spout - 17},384 L${X.spout + 17},384 L${X.spout + 22},352Z`).style("fill", ink(P.spout)).style("opacity", 0.22).style("stroke", ink(P.spout)) : none;
  const flange = g.append("rect").attr("x", X.out - 3).attr("width", 6).attr("rx", 2).style("fill", "var(--muted)");

  const big = g.append("text").attr("class", "big").attr("x", X.in).style("font-size", "26px");
  const bigSub = g.append("text").attr("class", "lab").attr("x", X.in);
  bigSub.style("font-size", "12px");
  const lab = (x: number, y: number, anchor: string) => { const t = g.append("text").attr("class", "lab").attr("x", x).attr("y", y).attr("text-anchor", anchor).style("paint-order", "stroke").style("stroke", "var(--surface)").attr("stroke-width", 4);
    const a = t.append("tspan").style("font-weight", 700); const b = t.append("tspan").attr("class", "v").attr("dx", narrow ? 0 : 6); if (narrow) b.attr("x", x).attr("dy", 15); return { t, a, b }; };
  const at: Record<Role, () => [number, number, string]> = { leak: () => [X.leak - 14, 300, "end"], drain: () => [X.drain, narrow ? 398 : 404, "middle"], spout: () => [X.spout, narrow ? 398 : 404, "middle"],
    chim: () => [narrow ? X.chim - 12 : X.chim + 18, narrow ? 84 : 92, narrow ? "end" : "start"], end: () => [X.out, cy - 52, "end"] };
  const L = Object.fromEntries(PARTS.map((p) => [p.key, lab(...at[p.role]())]));

  const draw = (r: Region, ms = 0) => { const G = geo(r), T = <S extends d3.Selection<any, any, any, any>>(s: S) => (ms ? (s.transition().duration(ms).ease(d3.easeCubicInOut) as any) : s), wd = (role: Role) => (P[role] ? G.of(P[role]!.key) : 0);
    T(flow).attr("d", mainPath(r));
    T(drain).attr("x", X.drain - wd("drain") / 2).attr("y", cy).attr("width", wd("drain")).attr("height", 330 - cy);
    T(chimney).attr("x", X.chim - wd("chim") / 2).attr("y", 70).attr("width", wd("chim")).attr("height", cy - 70);
    T(drip).attr("y1", cy + G.w[0] / 2 - 4).attr("stroke-width", Math.max(1.5, wd("leak")));
    T(puddle).attr("rx", 14 + wd("leak") * 1.4).attr("ry", 4 + wd("leak") * 0.25);
    T(smoke).attr("r", (i: number) => Math.max(2, wd("chim") * (0.5 + i * 0.2)));
    const ws = wd("spout"), wAt = P.spout ? G.w[SIDES.indexOf("spout")] : 0;
    T(spout).attr("x", X.spout - ws / 2).attr("y", cy + wAt / 2 - 2).attr("width", ws).attr("height", Math.max(0, 262 - cy - wAt / 2 + 2));
    T(stream).attr("stroke-width", Math.max(1.5, ws * 0.7));
    const wEnd = G.w[sides.length];
    T(flange).attr("y", cy - wEnd / 2 - 6).attr("height", wEnd + 12);
    big.attr("y", cy - G.w[0] / 2 - 34).text(f(total(r))); bigSub.attr("y", cy - G.w[0] / 2 - 16).text([what, rowNames[r.region] ?? r.region, D.year].filter((x) => x != null && x !== "").join(", "));
    PARTS.forEach((p) => { L[p.key].a.text(p.name); L[p.key].b.text(`${f.short(r[p.key])} · ${pct(r, p.key)}%`); });
    // the end's label sits under the pipe's mouth, or over it when a spout pours below
    L[endKey].t.attr("y", P.spout ? cy - wEnd / 2 - 14 - (narrow ? 15 : 0) : cy + wEnd / 2 + 24);
  };
  draw(cur);
  // the wall wraps the flow: same shape, a little wider everywhere
  const wallPath = (r: Region) => band(r, 5);
  wall.attr("d", wallPath(cur));
  const redraw = (r: Region, ms: number) => { cur = r; draw(r, ms); (ms ? wall.transition().duration(ms) : wall).attr("d", wallPath(r)); };
  void redraw;

  const info = (p: Part) => () => ({ label: `${p.name}: ${cur.region}`, value: `${f(cur[p.key])} · ${pct(cur, p.key)}%`, note: `of every 100, ${pct(cur, p.key)} ${p.verb}` });
  const on = (p: Part | undefined, els: d3.Selection<any, any, any, any>[]) => { if (p) els.forEach((e) => bind(ctx, e, info(p), () => (p.ink < 0 ? 5 : p.ink))); };
  on(P.end, [flow, flange]); on(P.drain, [drain, tank]); on(P.chim, [chimney, smoke]); on(P.leak, [drip, puddle]); on(P.spout, [spout, stream, bucket]);
  drip.style("pointer-events", "stroke"); stream.style("pointer-events", "stroke");

  // ambient: the leak drips, the smoke rises and the spout pours, slowly; stopped in the cleanup
  let raf = 0;
  if (!ctx.reduced) { const t0 = performance.now(); const tick = (t: number) => { const s = (t - t0) / 1000; drip.attr("stroke-dashoffset", -s * 22); smoke.attr("transform", (i) => `translate(${Math.sin(s * 0.8 + i) * 3},${-((s * 6 + i * 5) % 14)})`); raf = requestAnimationFrame(tick); }; raf = requestAnimationFrame(tick); }

  ctx.onEnter(() => { const G = geo(cur), wl = P.leak ? G.of(P.leak.key) : 0;
    flow.style("opacity", 0).transition().duration(dur(ctx, 900)).style("opacity", 0.9);
    drain.attr("height", 0).transition().delay(dur(ctx, 300)).duration(dur(ctx, 700)).attr("height", 330 - cy);
    chimney.attr("y", cy).attr("height", 0).transition().delay(dur(ctx, 600)).duration(dur(ctx, 700)).attr("y", 70).attr("height", cy - 70);
    puddle.attr("rx", 0).transition().delay(dur(ctx, 400)).duration(dur(ctx, 900)).attr("rx", 14 + wl * 1.4);
    stream.attr("y2", 262).transition().delay(dur(ctx, 700)).duration(dur(ctx, 600)).attr("y2", 372);
    ctx.sound.whoosh(); });
  return () => cancelAnimationFrame(raf);
};
export default render;
