import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, fillRow } from "../../../lib/kit";

type Year = { year: number; parts: { country: string; objects: number }[] };

const render: ChartRender = (ctx) => {
  const years = ctx.data as Year[], f = num(ctx, "objects");
  const names = years[years.length - 1].parts.map((p) => p.country);
  const tot = years.map((y) => d3.sum(y.parts, (p) => p.objects));
  type Bar = { c: number; y: number; n: number; s: number };
  const bars: Bar[] = names.flatMap((nm, c) => years.map((yr, y) => { const n = yr.parts.find((p) => p.country === nm)?.objects || 0; return { c, y, n, s: n / tot[y] }; }));
  // phones (docs/mobile.md): a 340-wide drawing, each name above its pair of bars so the bars get the full width
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, L = narrow ? 0 : 112, R = narrow ? 48 : 70, top = 44, NO = narrow ? 20 : 0;
  const gh = narrow ? fillRow(ctx, W, names.length, top + 22, 64, 96) : 48, bh = narrow ? Math.max(16, Math.min(28, (gh - NO - 8) / 2 - 2)) : 16, H = top + names.length * gh + 22, g = ctx.svg(W, H);
  let share = false;
  const x = d3.scaleLinear().range([L, W - R]);
  // key
  const key = g.append("g").attr("transform", `translate(${L},14)`).selectAll("g").data(years).join("g").attr("transform", (_y, i) => `translate(${i * (narrow ? 170 : 150)},0)`);
  key.append("rect").attr("width", 10).attr("height", 10).attr("rx", 3).attr("y", -9).style("fill", (_y, i) => ctx.ink(i));
  key.append("text").attr("class", "lab").attr("x", 15).text((y, i) => `${y.year} · ${f(tot[i])}`);
  const axis = g.append("g");
  g.selectAll("text.nm").data(names).join("text").attr("class", "lab nm").attr("x", narrow ? 0 : L - 10).attr("y", (_n, c) => top + c * gh + (narrow ? 13 : bh + 4)).attr("text-anchor", narrow ? "start" : "end").style("font-weight", 600).text((n) => n);
  const bar = g.append("g").selectAll("rect").data(bars).join("rect").attr("x", L).attr("y", (b) => top + NO + b.c * gh + b.y * (bh + 2)).attr("height", bh).attr("rx", 3).style("fill", (b) => ctx.ink(b.y));
  const val = g.append("g").selectAll("text").data(bars).join("text").attr("class", "v").attr("y", (b) => top + NO + b.c * gh + b.y * (bh + 2) + bh / 2 + 4).style("font-size", "11px");
  const v = (b: Bar) => (share ? b.s : b.n);
  const txt = (b: Bar, t = v(b)) => (share ? `${(t * 100).toFixed(t < 0.1 ? 1 : 0)}%` : f.short(t));

  const draw = (ms: number) => {
    x.domain([0, share ? 1 : d3.max(bars, (b) => b.n)!]).nice();
    axis.selectAll("*").remove();
    const ticks = narrow ? [] : x.ticks(5); // phones: no value axis, every bar shows its value
    axis.selectAll("line").data(ticks).join("line").attr("x1", (t) => x(t)).attr("x2", (t) => x(t)).attr("y1", top - 6).attr("y2", H - 20).style("stroke", "var(--grid)");
    axis.selectAll("text").data(ticks).join("text").attr("class", "v").attr("x", (t) => x(t)).attr("y", H - 6).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text((t) => (share ? `${Math.round(t * 100)}%` : f.short(t)));
    const T = (s: any) => (ms ? s.transition().duration(ms).ease(d3.easeCubicInOut) : s);
    T(bar).attr("width", (b: Bar) => Math.max(1, x(v(b)) - L));
    T(val).attr("x", (b: Bar) => x(v(b)) + 6);
    if (ms) val.transition().duration(ms).tween("text", function (b) { const f = d3.interpolate(0, v(b)); const el = this as SVGTextElement; return (t) => { el.textContent = txt(b, f(t)); }; });
    else val.text((b) => txt(b));
  };
  draw(0);

  const info = (b: Bar) => ({ label: `${names[b.c]}, ${years[b.y].year}`, value: f(b.n), note: `${(b.s * 100).toFixed(1)}% of that year's ${f(tot[b.y])}` });
  bind(ctx, bar, info, (b) => b.c);
  const set = (s: boolean) => { if (s === share) return; share = s; bc.setAttribute("aria-pressed", String(!s)); bs.setAttribute("aria-pressed", String(s)); ctx.sound.whoosh(); draw(dur(ctx, 900)); };
  const bc = ctx.button("Count", () => set(false), true);
  const bs = ctx.button("% of each year", () => set(true), false);
  ctx.play(2, (i) => set(i === 1), ["Count", "% of each year"]);

  ctx.onEnter(() => {
    bar.attr("width", 0).transition().duration(dur(ctx, 800)).delay((b) => b.c * 80 + b.y * 200).ease(d3.easeCubicOut).attr("width", (b) => Math.max(1, x(v(b)) - L)).on("start", (b) => { if (b.c === 0) ctx.sound.tick(); });
    val.style("opacity", 0).transition().delay(dur(ctx, 900)).duration(dur(ctx, 300)).style("opacity", 1);
  });
};
export default render;
