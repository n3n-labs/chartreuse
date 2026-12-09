import * as d3 from "d3";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, dur, num, clip, keyLayout, seriesKey } from "../../../lib/kit";

type Row = { code: string; country: string } & Record<string, number>;
type Medal = string;
const OLD = ["gold", "silver", "bronze"], OTHER = " other"; // the example's parts keep their order (and colours); a buyer's own number keys follow

const onInk = (ctx: Ctx, i: number) => { const t = ctx.tokens, fgDark = d3.lab(t.fg).l < d3.lab(t.paper).l; const dark = fgDark ? "var(--fg)" : "var(--paper)", light = fgDark ? "var(--paper)" : "var(--fg)"; return d3.lab((i < 6 ? t[`ink${i}`] : t.rest) || t.fg).l > 60 ? dark : light; };

const render: ChartRender = (ctx) => {
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide drawing
  const raw = ctx.data as Row[], f = num(ctx, "gold"), H0 = (ctx.meta as any).hints ?? {}, names: Record<string, string> = H0.names ?? {};
  // the parts: every number key of the rows, the example's first; past five the tail folds into Other
  let MEDALS = [...new Set(raw.flatMap((r) => Object.keys(r).filter((k) => k !== "code" && k !== "country" && typeof r[k] === "number")))].sort((a, b) => (OLD.indexOf(a) + 1 || 99) - (OLD.indexOf(b) + 1 || 99));
  const fold = MEDALS.length > 5 ? MEDALS.slice(4) : [];
  if (fold.length) MEDALS = [...MEDALS.slice(0, 4), OTHER];
  const d = raw.map((r) => { const o: any = { ...r }; if (fold.length) o[OTHER] = d3.sum(fold, (k) => r[k] ?? 0); MEDALS.forEach((k) => (o[k] = +o[k] || 0)); return o as Row; });
  const NAME = (k: string) => (k === OTHER ? "Other" : names[k] ?? k.replace(/([a-z])([A-Z])/g, (_m, a, b) => `${a} ${b.toLowerCase()}`).replace(/[_-]+/g, " ").replace(/^\w/, (c) => c.toUpperCase()));
  const ink = (k: number) => (k < 6 && MEDALS[k] !== OTHER ? ctx.ink(k) : ctx.rest), sum = (r: Row) => d3.sum(MEDALS, (m) => r[m]);
  // the colour key sits in the drawing, above the rows, so a PNG or video export carries it (the chips below are controls)
  const W = narrow ? 340 : 600, L = 112, R = 46, rh = 27, KH = keyLayout(MEDALS.map(NAME), W - 4).height + 8, top = 30 + KH, H = top + d.length * rh + 26, g = ctx.svg(W, H);
  const keyG = seriesKey(ctx, g, MEDALS.map(NAME), { x: 2, y: 12, width: W - 4, ink });
  const on: Record<Medal, boolean> = Object.fromEntries(MEDALS.map((m) => [m, true]));
  let pct = false;
  const x = d3.scaleLinear().range([L, W - R]);
  const grid = g.append("g");
  const row = g.selectAll("g.r").data(d).join("g").attr("class", "r").attr("transform", (_r, i) => `translate(0,${top + i * rh})`);
  row.append("text").attr("class", "lab").attr("x", L - 10).attr("y", rh / 2 + 1).attr("text-anchor", "end").text((r) => clip(String(r.country), 17));
  type Seg = { r: Row; m: Medal; k: number; x0: number; x1: number };
  const segs = (r: Row): Seg[] => { let a = 0; const tot = MEDALS.reduce((s, m) => s + (on[m] ? r[m] : 0), 0) || 1;
    return MEDALS.map((m, k) => { const v = on[m] ? r[m] : 0, s = pct ? v / tot : v; const o = { r, m, k, x0: a, x1: a + s }; a += s; return o; }); };
  const seg = row.selectAll<SVGRectElement, Seg>("rect").data((r) => segs(r)).join("rect").attr("y", 4).attr("height", rh - 8).style("fill", (s) => ink(s.k));
  const inner = row.selectAll<SVGTextElement, Seg>("text.in").data((r) => segs(r)).join("text").attr("class", "v in").attr("y", rh / 2 + 4).attr("text-anchor", "middle")
    .style("font-size", "10px").style("pointer-events", "none").style("fill", (s) => onInk(ctx, MEDALS[s.k] === OTHER ? 6 : s.k));
  const total = row.append("text").attr("class", "v").attr("y", rh / 2 + 4).style("font-size", "11px");

  const draw = (ms: number) => {
    const max = pct ? 1 : d3.max(d, (r) => MEDALS.reduce((s, m) => s + (on[m] ? r[m] : 0), 0)) || 1;
    x.domain([0, max]).nice();
    grid.selectAll("*").remove();
    const ticks = pct ? [0, 0.25, 0.5, 0.75, 1] : x.ticks(5);
    grid.selectAll("line").data(ticks).join("line").attr("x1", (t) => x(t)).attr("x2", (t) => x(t)).attr("y1", top - 4).attr("y2", H - 22).style("stroke", "var(--grid)");
    grid.selectAll("text").data(ticks).join("text").attr("class", "v").attr("x", (t) => x(t)).attr("y", H - 6).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text((t) => (pct ? `${t * 100}%` : f.short(t)));
    const T = (sel: any) => (ms ? sel.transition().duration(ms).ease(d3.easeCubicInOut) : sel);
    T(seg.data((r) => segs(r))).attr("x", (s: Seg) => x(s.x0)).attr("width", (s: Seg) => Math.max(0, x(s.x1) - x(s.x0) - (s.x1 > s.x0 ? 1.5 : 0)));
    inner.data((r) => segs(r)).text((s) => (pct ? `${Math.round((s.x1 - s.x0) * 100)}` : f.short(s.r[s.m])));
    T(inner).attr("x", (s: Seg) => (x(s.x0) + x(s.x1)) / 2)
      .style("opacity", (s: Seg) => (x(s.x1) - x(s.x0) > 20 ? 1 : 0));
    total.text((r) => (pct ? "" : f.short(MEDALS.reduce((s, m) => s + (on[m] ? r[m] : 0), 0))));
    T(total).attr("x", (r: Row) => x(segs(r)[MEDALS.length - 1].x1) + 6);
  };
  draw(0);

  bind(ctx, seg, (s) => { const all = sum(s.r) || 1; return { label: `${s.r.country}: ${NAME(s.m)}`, value: f(s.r[s.m]), note: `${Math.round(s.r[s.m] / all * 100)}% of its ${f(sum(s.r))}` }; }, (s) => s.k);
  const key = MEDALS.map((m, k) => { const b = ctx.button(NAME(m), (el) => { on[m] = !on[m]; if (!MEDALS.some((q) => on[q])) on[m] = true; el.setAttribute("aria-pressed", String(on[m])); MEDALS.forEach((q, j) => keyG.set(j, on[q])); draw(dur(ctx, 600)); }, true);
    b.style.borderLeft = `10px solid ${ink(k)}`; return b; });
  void key;
  ctx.button(`Show as % of each ${H0.item ?? "row"}`, (b) => { pct = !pct; b.setAttribute("aria-pressed", String(pct)); ctx.sound.whoosh(); draw(dur(ctx, 700)); }, false);


  ctx.onEnter(() => {
    seg.attr("width", 0).attr("x", L).transition().duration(dur(ctx, 700)).delay((s) => s.k * 260 + d.indexOf(s.r) * 30).ease(d3.easeCubicOut)
      .attr("x", (s) => x(s.x0)).attr("width", (s) => Math.max(0, x(s.x1) - x(s.x0) - 1.5)).on("start", (s) => { if (d.indexOf(s.r) === 0) ctx.sound.tick(); });
    inner.style("opacity", 0).transition().delay(dur(ctx, 1300)).duration(dur(ctx, 300)).style("opacity", (s) => (x(s.x1) - x(s.x0) > 20 ? 1 : 0));
    total.style("opacity", 0).transition().delay(dur(ctx, 1300)).duration(dur(ctx, 300)).style("opacity", 1);
  });
};
export default render;
