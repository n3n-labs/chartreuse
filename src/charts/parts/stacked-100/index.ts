import * as d3 from "d3";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Row = { fate: string; tonnes: number; year: number };

/** Text colour that reads on ink i: the darker of fg and paper on a light ink, else the lighter. */
const onInk = (ctx: Ctx, i: number) => { const t = ctx.tokens, fgDark = d3.lab(t.fg).l < d3.lab(t.paper).l; const dark = fgDark ? "var(--fg)" : "var(--paper)", light = fgDark ? "var(--paper)" : "var(--fg)"; return d3.lab(t[`ink${i}`] || t.fg).l > 60 ? dark : light; };

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[], total = d3.sum(d, (r) => r.tonnes);
  // phones (docs/mobile.md): a 340-wide drawing with the sentence under the big number
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, H = narrow ? 300 : 230, L = 10, R = W - 10, top = narrow ? 162 : 92, bh = 62, g = ctx.svg(W, H);
  const x = d3.scaleLinear().domain([0, total]).range([L, R]);
  let acc = 0; const seg = d.map((r, i) => { const s = { ...r, i, x0: acc, x1: (acc += r.tonnes), share: r.tonnes / total }; return s; });
  const pct = (s: { share: number }) => `${Math.round(s.share * 100)}%`;

  // the bar, with rounded outer ends only
  const id = `s100-${Math.random().toString(36).slice(2, 8)}`;
  g.append("clipPath").attr("id", id).append("rect").attr("x", L).attr("y", top).attr("width", R - L).attr("height", bh).attr("rx", 14);
  const bar = g.append("g").attr("clip-path", `url(#${id})`);
  const parts = bar.selectAll("rect").data(seg).join("rect").attr("x", (s) => x(s.x0)).attr("y", top).attr("height", bh)
    .attr("width", (s) => Math.max(0, x(s.x1) - x(s.x0) - (s.i < seg.length - 1 ? 2 : 0))).style("fill", (s) => ctx.ink(s.i));
  // the share inside each part
  const inside = g.selectAll("text.in").data(seg).join("text").attr("class", "v").attr("x", (s) => (x(s.x0) + x(s.x1)) / 2).attr("y", top + bh / 2 + 7)
    .attr("text-anchor", "middle").style("font-size", "20px").style("font-weight", 700).style("fill", (s) => onInk(ctx, s.i)).style("pointer-events", "none").text(pct);
  // names: wide parts above the bar, narrow ones get a leader line below so they never collide
  const name = g.selectAll("g.nm").data(seg).join("g").attr("class", "nm");
  name.each(function (s) {
    const n = d3.select(this), cx = (x(s.x0) + x(s.x1)) / 2, wide = x(s.x1) - x(s.x0) > 110;
    if (wide) { n.append("text").attr("class", "lab").attr("x", x(s.x0) + 2).attr("y", top - 12).style("font-weight", 600).text(s.fate); }
    else { const ex = Math.min(R - 4, cx); n.append("line").attr("x1", cx).attr("x2", cx).attr("y1", top + bh + 4).attr("y2", top + bh + 26).style("stroke", "var(--muted)");
      n.append("text").attr("class", "lab").attr("x", ex).attr("y", top + bh + 42).attr("text-anchor", "end").style("font-weight", 600).text(s.fate); }
  });
  // a quiet scale under the bar
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  g.selectAll("text.t").data(ticks).join("text").attr("class", "v").attr("x", (t) => L + t * (R - L)).attr("y", top + bh + 70).attr("text-anchor", (t) => (t === 0 ? "start" : t === 1 ? "end" : "middle")).style("font-size", "11px").style("fill", "var(--muted)").text((t) => `${t * 100}%`);
  g.selectAll("line.t").data(ticks).join("line").attr("x1", (t) => L + t * (R - L)).attr("x2", (t) => L + t * (R - L)).attr("y1", top + bh + 52).attr("y2", top + bh + 56).style("stroke", "var(--muted)");
  // the headline number
  const rec = seg[seg.length - 1];
  g.append("text").attr("class", "big").attr("x", L).attr("y", 40).style("font-size", "34px").text(`${(rec.share * 100).toFixed(1)}%`);
  const lines: [string, string][] = [[`of ${ctx.fmt(total)} tonnes of plastic waste`, ""], [`was recycled in ${d[0].year}`, ""], ["the rest was buried, burned", "var(--muted)"], ["or lost to the environment", "var(--muted)"]];
  if (narrow) lines.forEach(([t, c], i) => g.append("text").attr("class", "lab").attr("x", L).attr("y", 66 + i * 18 + (i > 1 ? 6 : 0)).style("fill", c).text(t));
  else {
    g.append("text").attr("class", "lab").attr("x", L + 102).attr("y", 30).text(`of ${ctx.fmt(total)} tonnes of plastic waste was recycled in ${d[0].year}`);
    g.append("text").attr("class", "lab").attr("x", L + 102).attr("y", 46).style("fill", "var(--muted)").text("the rest was buried, burned or lost to the environment");
  }

  const info = (s: (typeof seg)[number]) => ({ label: s.fate, value: `${ctx.fmt(s.tonnes)} tonnes`, note: `${(s.share * 100).toFixed(1)}% of plastic waste, ${s.year}` });
  bind(ctx, parts, info, (s) => s.i);
  const focus = (i: number) => { parts.style("opacity", (s) => (s.i === i ? 1 : 0.3)); inside.style("opacity", (s) => (s.i === i ? 1 : 0.3)); };
  parts.on("pointerenter.f", (_e, s) => focus(s.i)).on("pointerleave.f", () => { parts.style("opacity", 1); inside.style("opacity", 1); });
  ctx.play(seg.length, (i) => { focus(i); ctx.detail(info(seg[i])); }, seg.map((s) => s.fate));

  ctx.onEnter(() => {
    parts.attr("width", 0).attr("x", (s) => x(s.x0)).transition().duration(dur(ctx, 520)).delay((s) => s.i * 380).ease(d3.easeCubicOut)
      .attr("width", (s) => Math.max(0, x(s.x1) - x(s.x0) - (s.i < seg.length - 1 ? 2 : 0))).on("start", () => ctx.sound.tick());
    inside.style("opacity", 0).transition().duration(dur(ctx, 300)).delay((s) => s.i * 380 + 360).style("opacity", 1);
    name.style("opacity", 0).transition().duration(dur(ctx, 300)).delay((s) => s.i * 380 + 360).style("opacity", 1);
  });
};
export default render;
