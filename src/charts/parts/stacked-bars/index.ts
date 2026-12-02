import * as d3 from "d3";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, dur, num } from "../../../lib/kit";

type Row = { code: string; country: string; gold: number; silver: number; bronze: number };
const MEDALS = ["gold", "silver", "bronze"] as const;
type Medal = (typeof MEDALS)[number];
const NAME: Record<Medal, string> = { gold: "Gold", silver: "Silver", bronze: "Bronze" };

const onInk = (ctx: Ctx, i: number) => { const t = ctx.tokens, fgDark = d3.lab(t.fg).l < d3.lab(t.paper).l; const dark = fgDark ? "var(--fg)" : "var(--paper)", light = fgDark ? "var(--paper)" : "var(--fg)"; return d3.lab(t[`ink${i}`] || t.fg).l > 60 ? dark : light; };

const render: ChartRender = (ctx) => {
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide drawing
  const d = ctx.data as Row[], f = num(ctx, "gold");
  const W = narrow ? 340 : 600, L = 112, R = 46, rh = 27, top = 30, H = top + d.length * rh + 26, g = ctx.svg(W, H);
  const on: Record<Medal, boolean> = { gold: true, silver: true, bronze: true };
  let pct = false;
  const x = d3.scaleLinear().range([L, W - R]);
  const grid = g.append("g");
  const row = g.selectAll("g.r").data(d).join("g").attr("class", "r").attr("transform", (_r, i) => `translate(0,${top + i * rh})`);
  row.append("text").attr("class", "lab").attr("x", L - 10).attr("y", rh / 2 + 1).attr("text-anchor", "end").text((r) => r.country);
  type Seg = { r: Row; m: Medal; k: number; x0: number; x1: number };
  const segs = (r: Row): Seg[] => { let a = 0; const tot = MEDALS.reduce((s, m) => s + (on[m] ? r[m] : 0), 0) || 1;
    return MEDALS.map((m, k) => { const v = on[m] ? r[m] : 0, s = pct ? v / tot : v; const o = { r, m, k, x0: a, x1: a + s }; a += s; return o; }); };
  const seg = row.selectAll<SVGRectElement, Seg>("rect").data((r) => segs(r)).join("rect").attr("y", 4).attr("height", rh - 8).style("fill", (s) => ctx.ink(s.k));
  const inner = row.selectAll<SVGTextElement, Seg>("text.in").data((r) => segs(r)).join("text").attr("class", "v in").attr("y", rh / 2 + 4).attr("text-anchor", "middle")
    .style("font-size", "10px").style("pointer-events", "none").style("fill", (s) => onInk(ctx, s.k));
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
    T(total).attr("x", (r: Row) => x(segs(r)[2].x1) + 6);
  };
  draw(0);

  bind(ctx, seg, (s) => { const all = s.r.gold + s.r.silver + s.r.bronze; return { label: `${s.r.country}: ${NAME[s.m]}`, value: f(s.r[s.m]), note: `${Math.round(s.r[s.m] / all * 100)}% of its ${f(all)}` }; }, (s) => s.k);
  const key = MEDALS.map((m, k) => { const b = ctx.button(NAME[m], (el) => { on[m] = !on[m]; if (!MEDALS.some((q) => on[q])) on[m] = true; el.setAttribute("aria-pressed", String(on[m])); draw(dur(ctx, 600)); }, true);
    b.style.borderLeft = `10px solid ${ctx.ink(k)}`; return b; });
  void key;
  ctx.button("Show as % of each country", (b) => { pct = !pct; b.setAttribute("aria-pressed", String(pct)); ctx.sound.whoosh(); draw(dur(ctx, 700)); }, false);

  ctx.play(d.length, (i) => { row.style("opacity", (_r, j) => (j === i ? 1 : 0.3)); const r = d[i]; ctx.detail({ label: r.country, value: f(r.gold + r.silver + r.bronze), note: `${f.short(r.gold)} gold · ${f.short(r.silver)} silver · ${f.short(r.bronze)} bronze` }); }, d.map((r) => r.country));

  ctx.onEnter(() => {
    seg.attr("width", 0).attr("x", L).transition().duration(dur(ctx, 700)).delay((s) => s.k * 260 + d.indexOf(s.r) * 30).ease(d3.easeCubicOut)
      .attr("x", (s) => x(s.x0)).attr("width", (s) => Math.max(0, x(s.x1) - x(s.x0) - 1.5)).on("start", (s) => { if (d.indexOf(s.r) === 0) ctx.sound.tick(); });
    inner.style("opacity", 0).transition().delay(dur(ctx, 1300)).duration(dur(ctx, 300)).style("opacity", (s) => (x(s.x1) - x(s.x0) > 20 ? 1 : 0));
    total.style("opacity", 0).transition().delay(dur(ctx, 1300)).duration(dur(ctx, 300)).style("opacity", 1);
  });
};
export default render;
