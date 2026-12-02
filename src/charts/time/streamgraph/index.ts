import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { axisX, dur, num, fillH } from "../../../lib/kit";

type Row = { year: number } & Record<string, number>;
// the example's streams keep their plain names; a buyer's own number columns become streams under their own keys
const NAMES: Record<string, string> = { poultry: "Chicken and other poultry", pig: "Pork", beef: "Beef and buffalo", sheepGoat: "Lamb and goat", other: "Game, horse and camel" };

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[];
  const KEYS = Object.keys(d[0] ?? {}).filter((k) => k !== "year" && typeof d[0][k] === "number").slice(0, 6);
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide drawing, short stream names
  const SHORT: Record<string, string> = { poultry: "Poultry", beef: "Beef", sheepGoat: "Lamb, goat", other: "Other" };
  const name = (k: string) => NAMES[k] ?? k, nm = (k: string) => (narrow ? SHORT[k] ?? name(k) : name(k)), f = num(ctx, KEYS[0] ?? "value");
  const W = narrow ? 340 : 600, H = narrow ? fillH(ctx, W, 380) : 360, L = 16, R = 16, T = 20, B = 30, g = ctx.svg(W, H);
  const S = d3.stack<Row>().keys(KEYS as any).offset(d3.stackOffsetSilhouette).order(d3.stackOrderInsideOut)(d);
  const x = d3.scaleLinear().domain(d3.extent(d, (r) => r.year) as [number, number]).range([L, W - R]);
  const y = d3.scaleLinear().domain([d3.min(S, (s) => d3.min(s, (p) => p[0]))!, d3.max(S, (s) => d3.max(s, (p) => p[1]))!]).range([H - B, T]);
  const mid = (y.range()[0] + y.range()[1]) / 2;
  axisX(g, x, H - B + 4, 7, (v) => `${v}`);
  // decade guides
  g.append("g").selectAll("line").data(x.ticks(7).filter((v) => v % 10 === 0 && v > x.domain()[0] && v < x.domain()[1])).join("line").attr("x1", (v) => x(v)).attr("x2", (v) => x(v)).attr("y1", T).attr("y2", H - B).style("stroke", "var(--grid)");
  const area = (k: number) => d3.area<any>().x((p) => x(p.data.year)).y0((p) => mid + (y(p[0]) - mid) * k).y1((p) => mid + (y(p[1]) - mid) * k).curve(d3.curveBasis);
  const ink = (k: string) => ctx.ink(KEYS.indexOf(k as any));
  const streams = g.append("g").selectAll("path").data(S).join("path").attr("d", area(1)).style("fill", (s) => ink(s.key)).style("opacity", 0.92).style("stroke", "var(--surface)").attr("stroke-width", 0.6);
  // labels sit where each stream is thickest and fits them
  const labs = S.map((s) => { let best = 0; s.forEach((p, i) => { if (p[1] - p[0] > s[best][1] - s[best][0]) best = i; });
    const p = s[Math.min(Math.max(best, 8), s.length - 8)], th = y(p[0]) - y(p[1]); return { key: s.key, x: x(p.data.year), y: (y(p[0]) + y(p[1])) / 2, th }; });
  const lab = g.append("g").style("pointer-events", "none").selectAll("text").data(labs.filter((l) => l.th > 15)).join("text").attr("class", "lab").attr("x", (l) => { const hw = nm(l.key).length * 3.8 + 4; return Math.max(L + hw, Math.min(W - R - hw, l.x)); }).attr("y", (l) => l.y + 4).attr("text-anchor", "middle")
    .style("font-size", "12px").style("font-weight", 700).style("fill", "var(--surface)").text((l) => nm(l.key));
  const yearAt = (e: PointerEvent) => d[Math.max(0, Math.min(d.length - 1, Math.round(x.invert(d3.pointer(e, g.node())[0]) - d[0].year)))];
  const cursor = g.append("line").attr("y1", T).attr("y2", H - B).style("stroke", "var(--fg)").style("opacity", 0).style("pointer-events", "none");
  const read = (r: Row, k: string) => { const tot = KEYS.reduce((a, q) => a + r[q], 0), v = r[k as keyof Row];
    return { label: `${name(k)}, ${r.year}`, value: f(v), note: `${((v / tot) * 100).toFixed(0)} of every 100 in a total of ${f(tot)}` }; };
  let last = "";
  streams.style("cursor", "pointer")
    .on("pointermove", (e: PointerEvent, s) => { const r = yearAt(e), info = read(r, s.key); ctx.tip.show(`${info.label}<br><b>${info.value}</b><br>${info.note}`, e); ctx.detail(info);
      cursor.attr("x1", x(r.year)).attr("x2", x(r.year)).style("opacity", 0.4); const id = s.key + r.year; if (id !== last) { last = id; ctx.sound.pop(KEYS.indexOf(s.key as any)); } })
    .on("pointerenter", function () { streams.style("opacity", 0.35); d3.select(this).style("opacity", 1); })
    .on("pointerleave", () => { streams.style("opacity", 0.92); cursor.style("opacity", 0); ctx.tip.hide(); last = ""; });
  ctx.play(d.length, (i) => { const r = d[i]; cursor.attr("x1", x(r.year)).attr("x2", x(r.year)).style("opacity", 0.6); const top = KEYS.slice().sort((a, b) => r[b] - r[a])[0];
    ctx.detail({ label: `${r.year}`, value: `${name(top)} leads: ${f(r[top])}`, note: KEYS.filter((k) => k !== top).sort((a, b) => r[b] - r[a]).slice(0, 3).map((k) => `${name(k)} ${f.short(r[k])}`).join(", ") }); }, d.map((r) => String(r.year)));
  ctx.onEnter(() => {
    streams.attr("d", area(0)).transition().duration(dur(ctx, 1400)).delay((_s, i) => i * 90).ease(d3.easeCubicOut).attr("d", area(1));
    lab.style("opacity", 0).transition().delay(dur(ctx, 1300)).duration(dur(ctx, 400)).style("opacity", 1);
  });
};
export default render;
