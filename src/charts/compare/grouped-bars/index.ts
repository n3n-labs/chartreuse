import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num as numFmt } from "../../../lib/kit";

type Row = { country: string; solar: number; wind: number; hydro: number };
const KEYS = ["solar", "wind", "hydro"] as const;
type Key = (typeof KEYS)[number];
const NAME: Record<Key, string> = { solar: "Solar", wind: "Wind", hydro: "Hydro" };

const render: ChartRender = (ctx) => {
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide drawing
  const d = ctx.data as Row[], f = numFmt(ctx, "solar");
  const W = narrow ? 340 : 600, H = 340, L = 44, R = 10, top = 22, base = H - 40, g = ctx.svg(W, H);
  const on = new Set<Key>(KEYS);
  const x0 = d3.scaleBand<string>().domain(d.map((r) => r.country)).range([L, W - R]).paddingInner(0.22).paddingOuter(0.05);
  const x1 = d3.scaleBand<Key>().domain(KEYS as any).range([0, x0.bandwidth()]).padding(0.08);
  const y = d3.scaleLinear().range([base, top]);
  const grid = g.append("g");
  const flat = d.flatMap((r) => KEYS.map((k) => ({ r, k, v: r[k] })));
  const grp = g.selectAll("g.grp").data(d).join("g").attr("class", "grp").attr("transform", (r) => `translate(${x0(r.country)},0)`);
  grp.append("text").attr("class", "lab").attr("x", x0.bandwidth() / 2).attr("y", base + 18).attr("text-anchor", "middle").style("font-size", "12px").text((r) => (r.country === "United States" ? "US" : r.country));
  const bar = grp.selectAll("rect.b").data((r) => KEYS.map((k) => ({ r, k, v: r[k] }))).join("rect").attr("class", "b").attr("rx", 3)
    .style("fill", (q) => ctx.ink(KEYS.indexOf(q.k)));
  const num = grp.selectAll("text.n").data((r) => KEYS.map((k) => ({ r, k, v: r[k] }))).join("text").attr("class", "v n").attr("text-anchor", "middle").style("font-size", "9px").style("fill", "var(--muted)");
  const layout = (T = 0) => {
    const ks = KEYS.filter((k) => on.has(k));
    x1.domain(ks as any);
    y.domain([0, (d3.max(flat.filter((q) => on.has(q.k)), (q) => q.v) || 1) * 1.08]).nice();
    grid.selectAll("*").remove();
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
  const info = (q: { r: Row; k: Key; v: number }) => ({ label: `${q.r.country} · ${NAME[q.k]}`, value: f(q.v), note: `${Math.round((q.v / (q.r.solar + q.r.wind + q.r.hydro || 1)) * 100)} in every 100 of its ${KEYS.map((k) => NAME[k].toLowerCase()).join(", ")} together` });
  bind(ctx, bar as any, info as any, (q: any) => KEYS.indexOf(q.k) * 2 + d.indexOf(q.r));
  // legend toggles: a chip per source, drawn by the frame
  const chips: HTMLButtonElement[] = [];
  KEYS.forEach((k, i) => {
    const b = ctx.button(NAME[k], () => {
      if (on.has(k) && on.size === 1) return; // keep at least one
      on.has(k) ? on.delete(k) : on.add(k);
      b.setAttribute("aria-pressed", String(on.has(k)));
      layout(dur(ctx, 650));
    }, true);
    b.style.borderLeft = `6px solid ${ctx.ink(i)}`;
    chips.push(b);
  });
  ctx.play(d.length, (i) => { grp.style("opacity", (_r, j) => (j === i ? 1 : 0.3)); const r = d[i]; ctx.detail({ label: r.country, value: KEYS.map((k) => `${NAME[k]} ${f.short(r[k])}`).join(" · ") + (f.word ? ` ${f.word}` : "") }); }, d.map((r) => r.country));
  ctx.onEnter(() => {
    bar.attr("y", base).attr("height", 0).transition().duration(dur(ctx, 800)).delay((q: any) => d.indexOf(q.r) * 90 + KEYS.indexOf(q.k) * 60).ease(d3.easeCubicOut)
      .attr("y", (q: any) => y(q.v)).attr("height", (q: any) => base - y(q.v));
    ctx.sound.whoosh();
  });
};
export default render;
