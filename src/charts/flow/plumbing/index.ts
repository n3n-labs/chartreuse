import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint } from "../../../lib/kit";

type Region = { region: string; mismanaged: number; landfilled: number; incinerated: number; recycled: number };
type Data = { year: number; unit: string; regions: Region[] };
type Part = { key: "recycled" | "landfilled" | "incinerated" | "mismanaged"; name: string; ink: number; verb: string };

// the four ways out, in drawing order; their names and verbs come from the meta's hints ("names", "verbs": "a; b; c; d")
const KEYS: Part["key"][] = ["recycled", "landfilled", "incinerated", "mismanaged"];
const VERBS = ["comes out of the end", "drains away", "goes up the chimney", "leaks out"];

const render: ChartRender = (ctx) => {
  // phones (docs/mobile.md): 340 wide, a slimmer pipe, and each way out labelled on two lines (name, then amount and share)
  const narrow = ctx.width < 520, D = ctx.data as Data, W = narrow ? 340 : 600, H = 430, cy = 190, X = narrow ? { in: 10, leak: 98, drain: 174, chim: 246, out: 334 } : { in: 30, leak: 160, drain: 300, chim: 440, out: 572 }, MAXW = narrow ? 62 : 84;
  const g = ctx.svg(W, H), f = num(ctx, "recycled"), list = (k: string) => String(hint<string>(ctx, k) ?? "").split(";").map((x) => x.trim());
  const names = list("names"), verbs = list("verbs"), what = hint<string>(ctx, "what");
  const PARTS: Part[] = KEYS.map((key, i) => ({ key, ink: i, name: names[i] || key[0].toUpperCase() + key.slice(1), verb: verbs[i] || VERBS[i] }));
  const total = (r: Region) => r.mismanaged + r.landfilled + r.incinerated + r.recycled;
  const pct = (r: Region, k: Part["key"]) => Math.round((r[k] / total(r)) * 100);
  const geo = (r: Region) => { const k = MAXW / total(r); return { w0: total(r) * k, w1: (total(r) - r.mismanaged) * k, w2: (r.incinerated + r.recycled) * k, w3: r.recycled * k, wm: r.mismanaged * k, wl: r.landfilled * k, wi: r.incinerated * k }; };
  // the main pipe: a tapered band that loses width at each leak
  const mainPath = (r: Region) => { const G = geo(r), t = 18, seg: [number, number][] = [[X.in, G.w0], [X.leak - t, G.w0], [X.leak + t, G.w1], [X.drain - t, G.w1], [X.drain + t, G.w2], [X.chim - t, G.w2], [X.chim + t, G.w3], [X.out, G.w3]];
    const top = seg.map(([x, w]) => [x, cy - w / 2] as [number, number]), bot = seg.map(([x, w]) => [x, cy + w / 2] as [number, number]).reverse();
    return d3.line().curve(d3.curveMonotoneX)(top)! + "L" + d3.line().curve(d3.curveMonotoneX)(bot)!.slice(1) + "Z"; };
  let cur = D.regions[0];

  // pipework: the wall drawn wider than the flow, so the flow sits inside a pipe
  const wall = g.append("path").style("fill", "var(--grid)").style("stroke", "var(--muted)").attr("stroke-width", 1.2);
  const flow = g.append("path").style("fill", ctx.ink(0)).style("opacity", 0.9);
  const drain = g.append("rect").style("fill", ctx.ink(1)).style("opacity", 0.9);
  const tank = g.append("rect").attr("x", X.drain - (narrow ? 50 : 70)).attr("y", 330).attr("width", narrow ? 100 : 140).attr("height", 52).attr("rx", 6).style("fill", ctx.ink(1)).style("opacity", 0.22).style("stroke", ctx.ink(1));
  const chimney = g.append("rect").style("fill", ctx.ink(2)).style("opacity", 0.9);
  const drip = g.append("line").attr("x1", X.leak).attr("x2", X.leak).attr("y2", 372).style("stroke", ctx.ink(3)).attr("stroke-dasharray", "7 9").attr("stroke-linecap", "round");
  const puddle = g.append("ellipse").attr("cx", X.leak).attr("cy", 380).style("fill", ctx.ink(3)).style("opacity", 0.35);
  const smoke = g.append("g").selectAll("circle").data([0, 1, 2]).join("circle").attr("cx", (i) => X.chim + (i - 1) * 8).attr("cy", (i) => 58 - i * 14).style("fill", ctx.ink(2)).style("opacity", (i) => 0.3 - i * 0.08);
  const flange = g.append("rect").attr("x", X.out - 3).attr("width", 6).attr("rx", 2).style("fill", "var(--muted)");

  const big = g.append("text").attr("class", "big").attr("x", X.in).style("font-size", "26px");
  const bigSub = g.append("text").attr("class", "lab").attr("x", X.in).style("font-size", "12px");
  const lab = (x: number, y: number, anchor: string) => { const t = g.append("text").attr("class", "lab").attr("x", x).attr("y", y).attr("text-anchor", anchor).style("paint-order", "stroke").style("stroke", "var(--surface)").attr("stroke-width", 4);
    const a = t.append("tspan").style("font-weight", 700); const b = t.append("tspan").attr("class", "v").attr("dx", narrow ? 0 : 6); if (narrow) b.attr("x", x).attr("dy", 15); return { t, a, b }; };
  const L = { mismanaged: lab(X.leak - 14, 300, "end"), landfilled: lab(X.drain, narrow ? 398 : 404, "middle"), incinerated: lab(narrow ? X.chim - 12 : X.chim + 18, narrow ? 84 : 92, narrow ? "end" : "start"), recycled: lab(X.out, cy - 52, "end") };

  const draw = (r: Region, ms = 0) => { const G = geo(r), T = <S extends d3.Selection<any, any, any, any>>(s: S) => (ms ? (s.transition().duration(ms).ease(d3.easeCubicInOut) as any) : s);
    T(flow).attr("d", mainPath(r));
    T(drain).attr("x", X.drain - G.wl / 2).attr("y", cy).attr("width", G.wl).attr("height", 330 - cy);
    T(chimney).attr("x", X.chim - G.wi / 2).attr("y", 70).attr("width", G.wi).attr("height", cy - 70);
    T(drip).attr("y1", cy + G.w0 / 2 - 4).attr("stroke-width", Math.max(1.5, G.wm));
    T(puddle).attr("rx", 14 + G.wm * 1.4).attr("ry", 4 + G.wm * 0.25);
    T(smoke).attr("r", (i: number) => Math.max(2, G.wi * (0.5 + i * 0.2)));
    T(flange).attr("y", cy - G.w3 / 2 - 6).attr("height", G.w3 + 12);
    big.attr("y", cy - G.w0 / 2 - 34).text(f(total(r))); bigSub.attr("y", cy - G.w0 / 2 - 16).text([what, r.region === "World" ? "the world" : r.region, D.year].filter((x) => x != null && x !== "").join(", "));
    PARTS.forEach((p) => { L[p.key].a.text(p.name); L[p.key].b.text(`${f.short(r[p.key])} · ${pct(r, p.key)}%`); });
    L.recycled.t.attr("y", cy + G.w3 / 2 + 24);
  };
  draw(cur);
  // the wall wraps the flow: same shape, a little wider everywhere
  const wallPath = (r: Region) => { const G = geo(r), pad = 5, t = 18, seg: [number, number][] = [[X.in, G.w0], [X.leak - t, G.w0], [X.leak + t, G.w1], [X.drain - t, G.w1], [X.drain + t, G.w2], [X.chim - t, G.w2], [X.chim + t, G.w3], [X.out, G.w3]];
    const top = seg.map(([x, w]) => [x, cy - w / 2 - pad] as [number, number]), bot = seg.map(([x, w]) => [x, cy + w / 2 + pad] as [number, number]).reverse();
    return d3.line().curve(d3.curveMonotoneX)(top)! + "L" + d3.line().curve(d3.curveMonotoneX)(bot)!.slice(1) + "Z"; };
  wall.attr("d", wallPath(cur));
  const redraw = (r: Region, ms: number) => { cur = r; draw(r, ms); (ms ? wall.transition().duration(ms) : wall).attr("d", wallPath(r)); };

  const info = (p: Part) => () => ({ label: `${p.name}: ${cur.region}`, value: `${f(cur[p.key])} · ${pct(cur, p.key)}%`, note: `of every 100, ${pct(cur, p.key)} ${p.verb}` });
  bind(ctx, flow, info(PARTS[0]), () => 0); bind(ctx, flange, info(PARTS[0]), () => 0);
  bind(ctx, drain, info(PARTS[1]), () => 1); bind(ctx, tank, info(PARTS[1]), () => 1);
  bind(ctx, chimney, info(PARTS[2]), () => 2); bind(ctx, smoke, info(PARTS[2]), () => 2);
  bind(ctx, drip, info(PARTS[3]), () => 3); bind(ctx, puddle, info(PARTS[3]), () => 3);
  drip.style("pointer-events", "stroke");

  ctx.play(D.regions.length, (i) => { redraw(D.regions[i], dur(ctx, 600)); const r = D.regions[i];
    ctx.detail({ label: r.region, value: `${PARTS[0].name} · ${pct(r, "recycled")}%`, note: `${PARTS[3].name} · ${pct(r, "mismanaged")}% · ${f(total(r))} in all` }); ctx.sound.tick(); }, D.regions.map((r) => r.region));

  // ambient: the leak drips and the smoke rises, slowly; stopped in the cleanup
  let raf = 0;
  if (!ctx.reduced) { const t0 = performance.now(); const tick = (t: number) => { const s = (t - t0) / 1000; drip.attr("stroke-dashoffset", -s * 22); smoke.attr("transform", (i) => `translate(${Math.sin(s * 0.8 + i) * 3},${-((s * 6 + i * 5) % 14)})`); raf = requestAnimationFrame(tick); }; raf = requestAnimationFrame(tick); }

  ctx.onEnter(() => { const G = geo(cur);
    flow.style("opacity", 0).transition().duration(dur(ctx, 900)).style("opacity", 0.9);
    drain.attr("height", 0).transition().delay(dur(ctx, 300)).duration(dur(ctx, 700)).attr("height", 330 - cy);
    chimney.attr("y", cy).attr("height", 0).transition().delay(dur(ctx, 600)).duration(dur(ctx, 700)).attr("y", 70).attr("height", cy - 70);
    puddle.attr("rx", 0).transition().delay(dur(ctx, 400)).duration(dur(ctx, 900)).attr("rx", 14 + G.wm * 1.4);
    ctx.sound.whoosh(); });
  return () => cancelAnimationFrame(raf);
};
export default render;
