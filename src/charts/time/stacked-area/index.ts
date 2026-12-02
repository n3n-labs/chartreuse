import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { axisX, gridY, dur } from "../../../lib/kit";

type Row = { year: number; coal: number; gas: number; nuclear: number; hydro: number; windSolar: number; other: number };
const KEYS = ["coal", "gas", "nuclear", "hydro", "windSolar", "other"] as const;
const NAMES: Record<string, string> = { coal: "Coal", gas: "Gas", nuclear: "Nuclear", hydro: "Hydro", windSolar: "Wind and solar", other: "Oil, bio and other" };

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[];
  const W = ctx.width < 520 ? 340 : 600, H = 360, L = 50, R = 112, T = 18, B = 30, g = ctx.svg(W, H);
  const on = new Set<string>(KEYS);
  const x = d3.scaleLinear().domain(d3.extent(d, (r) => r.year) as [number, number]).range([L, W - R]);
  const y = d3.scaleLinear().range([H - B, T]);
  const grid = g.append("g"), xa = g.append("g");
  axisX(xa, x, H - B + 4, 6, (v) => `${v}`);
  const layerG = g.append("g"), labG = g.append("g");
  const stack = () => d3.stack<Row>().keys(KEYS.filter((k) => on.has(k)) as any).order(d3.stackOrderNone)(d);
  const area = d3.area<any>().x((p) => x(p.data.year)).y0((p) => y(p[0])).y1((p) => y(p[1])).curve(d3.curveMonotoneX);
  const flat = d3.area<any>().x((p) => x(p.data.year)).y0(() => y(0)).y1(() => y(0)).curve(d3.curveMonotoneX);
  const yearAt = (e: PointerEvent) => d[Math.max(0, Math.min(d.length - 1, Math.round(x.invert(d3.pointer(e, g.node())[0]) - d[0].year)))];
  let lastYear = -1;
  const draw = (t = 0) => {
    const S = stack();
    y.domain([0, d3.max(S.length ? S[S.length - 1] : [[0, 1]], (p: any) => p[1]) as number || 1]).nice();
    grid.selectAll("*").remove(); gridY(grid, y, L, W - L - R, 4, (v) => d3.format(",")(v));
    const lay = layerG.selectAll<SVGPathElement, any>("path").data(S, (s: any) => s.key);
    lay.exit().transition().duration(t).style("opacity", 0).remove();
    const all = lay.enter().append("path").style("fill", (s: any) => ctx.ink(KEYS.indexOf(s.key))).style("stroke", "var(--surface)").attr("stroke-width", 0.8).attr("d", (s: any) => flat(s)).merge(lay as any);
    ((t ? all.transition().duration(t).ease(d3.easeCubicInOut) : all) as any).attr("d", (s: any) => area(s)).style("opacity", 0.9);
    // hover a layer: read its value in the year under the pointer
    all.style("cursor", "pointer")
      .on("pointermove", (e: PointerEvent, s: any) => { const r = yearAt(e), v = r[s.key as keyof Row] as number, tot = KEYS.reduce((a, k) => a + (r[k] as number), 0);
        ctx.tip.show(`${NAMES[s.key]}, ${r.year}<br><b>${d3.format(",")(Math.round(v))} TWh</b><br>${((v / tot) * 100).toFixed(1)}% of all electricity`, e);
        ctx.detail({ label: `${NAMES[s.key]}, ${r.year}`, value: `${d3.format(",")(Math.round(v))} TWh`, note: `${((v / tot) * 100).toFixed(1)}% of the world's electricity` });
        if (r.year !== lastYear) { lastYear = r.year; ctx.sound.pop(KEYS.indexOf(s.key)); } })
      .on("pointerenter", function () { all.style("opacity", 0.45); d3.select(this).style("opacity", 1); })
      .on("pointerleave", () => { all.style("opacity", 0.9); ctx.tip.hide(); lastYear = -1; });
    // labels at the right edge, pushed apart so none overlap
    const end = S.map((s: any) => ({ key: s.key, y: y((s[s.length - 1][0] + s[s.length - 1][1]) / 2), v: s[s.length - 1].data[s.key] }));
    end.sort((a, b) => a.y - b.y); for (let k = 1; k < end.length; k++) end[k].y = Math.max(end[k].y, end[k - 1].y + 24);
    if (end.length && end[end.length - 1].y > H - B - 14) { end[end.length - 1].y = H - B - 14; for (let k = end.length - 2; k >= 0; k--) end[k].y = Math.min(end[k].y, end[k + 1].y - 24); }
    const lab = labG.selectAll<SVGGElement, any>("g").data(end, (e: any) => e.key);
    lab.exit().remove();
    const le = lab.enter().append("g"); le.append("text").attr("class", "lab n").style("font-size", "11px").style("font-weight", 600); le.append("text").attr("class", "v n2").attr("dy", 12).style("font-size", "10px");
    const lm = le.merge(lab as any); ((t ? lm.transition().duration(t) : lm) as any).attr("transform", (e: any) => `translate(${W - R + 8},${e.y})`);
    lm.select("text.n").text((e: any) => NAMES[e.key]).style("fill", (e: any) => ctx.ink(KEYS.indexOf(e.key)));
    lm.select("text.n2").text((e: any) => `${d3.format(",")(Math.round(e.v))} TWh`);
  };
  draw();
  g.append("text").attr("x", L - 6).attr("y", T - 6).attr("text-anchor", "end").style("font-size", "10px").text("TWh");
  // legend toggles: switch a source off to see the others re-stack
  KEYS.forEach((k) => ctx.button(NAMES[k], (b) => { if (on.has(k)) { if (on.size === 1) return; on.delete(k); } else on.add(k); b.setAttribute("aria-pressed", String(on.has(k))); b.style.opacity = on.has(k) ? "1" : "0.5"; ctx.sound.whoosh(); draw(dur(ctx, 600)); }, true));
  const cursor = g.append("line").attr("y1", T).attr("y2", H - B).style("stroke", "var(--fg)").style("opacity", 0).style("pointer-events", "none");
  ctx.play(d.length, (i) => { const r = d[i], tot = KEYS.reduce((a, k) => a + (r[k] as number), 0); layerG.selectAll("path").style("opacity", 0.9);
    ctx.detail({ label: `${r.year}`, value: `${d3.format(",")(Math.round(tot))} TWh in all`, note: `wind and solar ${((r.windSolar / tot) * 100).toFixed(1)}%, coal ${((r.coal / tot) * 100).toFixed(1)}%` });
    cursor.attr("x1", x(r.year)).attr("x2", x(r.year)).style("opacity", 1); }, d.map((r) => String(r.year)));
  ctx.onEnter(() => { layerG.selectAll<SVGPathElement, any>("path").attr("d", (s: any) => flat(s)).transition().duration(dur(ctx, 1100)).delay((_s, i) => i * 110).ease(d3.easeCubicOut).attr("d", (s: any) => area(s)); });
};
export default render;
