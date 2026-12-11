import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num as numFmt, fillRow, keyLayout, seriesKey, clip } from "../../../lib/kit";

type Row = { country: string } & Record<string, number>;
type Key = string;
const OLD = ["solar", "wind", "hydro"]; // the example's series keep their order (and colours); a buyer's own number keys follow

const render: ChartRender = (ctx) => {
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide drawing
  const d = ctx.data as Row[], f = numFmt(ctx, "solar"), H0 = (ctx.meta as any).hints ?? {}, names: Record<string, string> = H0.names ?? {}, short: Record<string, string> = H0.short ?? {};
  // the series: every number key of the rows, the example's first; six at most (one colour each), the rest named in a note
  const ALL = [...new Set(d.flatMap((r) => Object.keys(r).filter((k) => k !== "country" && typeof r[k] === "number")))].sort((a, b) => (OLD.indexOf(a) + 1 || 99) - (OLD.indexOf(b) + 1 || 99));
  const KEYS = ALL.slice(0, 6), val = (r: Row, k: Key) => (Number.isFinite(r[k]) ? r[k] : 0);
  const NAME = (k: string) => names[k] ?? k.replace(/([a-z])([A-Z])/g, (_m, a, b) => `${a} ${b.toLowerCase()}`).replace(/[_-]+/g, " ").replace(/^\w/, (c) => c.toUpperCase());
  // phones: groups become rows (the name above, one bar per source under it, values at the bar ends); rows fill the height
  // the colour key sits in the drawing, above the bars, so a PNG or video export carries it (the chips below are controls)
  const KW = narrow ? 336 : 546, KH = keyLayout(KEYS.map(NAME), KW).height + 8;
  const RH = narrow ? fillRow(ctx, 340, d.length, 30 + KH, 70, 130) : 0, NH = 18;
  const W = narrow ? 340 : 600, H = narrow ? 8 + KH + d.length * RH + 22 : 340 + KH, L = narrow ? 2 : 44, R = narrow ? 50 : 10, top = 22 + KH, base = H - 40, g = ctx.svg(W, H);
  const key = seriesKey(ctx, g, KEYS.map(NAME), { x: L, y: 12, width: KW });
  const xs = d3.scaleLinear().range([L, W - R]);
  const on = new Set<Key>(KEYS);
  const x0 = d3.scaleBand<string>().domain(d.map((r) => r.country)).range([L, W - R]).paddingInner(0.22).paddingOuter(0.05);
  const x1 = d3.scaleBand<Key>().domain(KEYS as any).range([0, x0.bandwidth()]).padding(0.08);
  const y = d3.scaleLinear().range([base, top]);
  const grid = g.append("g");
  const flat = d.flatMap((r) => KEYS.map((k) => ({ r, k, v: val(r, k) })));
  const grp = g.selectAll("g.grp").data(d).join("g").attr("class", "grp").attr("transform", (r, i) => (narrow ? `translate(0,${8 + KH + i * RH})` : `translate(${x0(r.country)},0)`));
  grp.append("text").attr("class", "lab").attr("x", narrow ? L : x0.bandwidth() / 2).attr("y", narrow ? 13 : base + 18).attr("text-anchor", narrow ? "start" : "middle").style("font-size", "12px").text((r) => clip(short[r.country] ?? r.country, Math.max(4, Math.floor((narrow ? W - 60 : x0.step()) / 6.6)))).call((t) => t.filter(function () { return (this as SVGTextElement).textContent!.endsWith("…"); }).append("title").text((r) => r.country));
  const bar = grp.selectAll("rect.b").data((r) => KEYS.map((k) => ({ r, k, v: val(r, k) }))).join("rect").attr("class", "b").attr("rx", 3)
    .style("fill", (q) => ctx.ink(KEYS.indexOf(q.k)));
  const num = grp.selectAll("text.n").data((r) => KEYS.map((k) => ({ r, k, v: val(r, k) }))).join("text").attr("class", "v n").attr("text-anchor", "middle").style("font-size", narrow ? "11px" : "9px").style("fill", "var(--muted)");
  const layout = (T = 0) => {
    const ks = KEYS.filter((k) => on.has(k));
    x1.domain(ks as any);
    y.domain([0, (d3.max(flat.filter((q) => on.has(q.k)), (q) => q.v) || 1) * 1.08]).nice();
    grid.selectAll("*").remove();
    if (narrow) {
      x1.range([NH, RH - 8]); xs.domain(y.domain());
      const tr = (s: any) => (T ? s.transition().duration(T).ease(d3.easeCubicInOut) : s);
      tr(bar).attr("x", L).attr("y", (q: any) => (on.has(q.k) ? x1(q.k)! : NH)).attr("height", (q: any) => (on.has(q.k) ? x1.bandwidth() : 0)).attr("width", (q: any) => (on.has(q.k) ? Math.max(2, xs(q.v) - L) : 0));
      tr(num).attr("text-anchor", "start").attr("x", (q: any) => xs(q.v) + 5).attr("y", (q: any) => (on.has(q.k) ? x1(q.k)! + x1.bandwidth() / 2 + 4 : NH)).style("opacity", (q: any) => (on.has(q.k) ? 1 : 0)).text((q: any) => f.short(q.v));
      return;
    }
    y.ticks(5).forEach((t) => {
      grid.append("line").attr("x1", L).attr("x2", W - R).attr("y1", y(t)).attr("y2", y(t)).style("stroke", "var(--grid)").attr("stroke-dasharray", t ? "2 4" : "none");
      grid.append("text").attr("class", "v").attr("x", L - 6).attr("y", y(t) + 3).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text(f.short(t));
    });
    const tr = (s: any) => (T ? s.transition().duration(T).ease(d3.easeCubicInOut) : s);
    tr(bar).attr("x", (q: any) => (on.has(q.k) ? x1(q.k)! : x0.bandwidth() / 2)).attr("width", (q: any) => (on.has(q.k) ? x1.bandwidth() : 0))
      .attr("y", (q: any) => (on.has(q.k) ? y(q.v) : base)).attr("height", (q: any) => (on.has(q.k) ? base - y(q.v) : 0));
    tr(num).attr("x", (q: any) => (on.has(q.k) ? x1(q.k)! + x1.bandwidth() / 2 : x0.bandwidth() / 2)).attr("y", (q: any) => y(q.v) - 4)
      .style("opacity", (q: any) => (on.has(q.k) && x1.bandwidth() > 18 ? 1 : 0)).text((q: any) => f.short(q.v));
  };
  layout();
  const info = (q: { r: Row; k: Key; v: number }) => ({ label: `${q.r.country} · ${NAME(q.k)}`, value: f(q.v), note: `${Math.round((q.v / (d3.sum(KEYS, (k) => val(q.r, k)) || 1)) * 100)} in every 100 of its ${KEYS.map((k) => NAME(k).toLowerCase()).join(", ")} together` });
  bind(ctx, bar as any, info as any, (q: any) => KEYS.indexOf(q.k) * 2 + d.indexOf(q.r));
  // legend toggles: a chip per source, drawn by the frame
  const chips: HTMLButtonElement[] = [];
  KEYS.forEach((k, i) => {
    const b = ctx.button(NAME(k), () => {
      if (on.has(k) && on.size === 1) return; // keep at least one
      on.has(k) ? on.delete(k) : on.add(k);
      b.setAttribute("aria-pressed", String(on.has(k))); key.set(i, on.has(k));
      layout(dur(ctx, 650));
    }, true);
    b.style.borderLeft = `6px solid ${ctx.ink(i)}`;
    chips.push(b);
  });
  if (ALL.length > 6) g.append("text").attr("x", W - R).attr("y", H - 4).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text(`not shown: ${ALL.slice(6).map(NAME).join(", ")}`);
  ctx.onEnter(() => {
    if (narrow) bar.attr("width", 0).transition().duration(dur(ctx, 800)).delay((q: any) => d.indexOf(q.r) * 90 + KEYS.indexOf(q.k) * 60).ease(d3.easeCubicOut).attr("width", (q: any) => Math.max(2, xs(q.v) - L));
    else bar.attr("y", base).attr("height", 0).transition().duration(dur(ctx, 800)).delay((q: any) => d.indexOf(q.r) * 90 + KEYS.indexOf(q.k) * 60).ease(d3.easeCubicOut)
      .attr("y", (q: any) => y(q.v)).attr("height", (q: any) => base - y(q.v));
    ctx.sound.whoosh();
  });
};
export default render;
