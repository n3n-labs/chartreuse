import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num as numFmt, fillH , edge } from "../../../lib/kit";

type Row = { year: number; india: number; china: number };
type Key = "india" | "china";

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[];
  // the two sides are the data's two number columns (india and china in the example), named from their keys
  const keys = (Object.keys(d[0] ?? {}).filter((k) => k !== "year" && typeof (d[0] as any)[k] === "number").slice(0, 2) as Key[]);
  // a side's name: its field's label when one is set (render --label india="Flash 1214"), else its key in title case
  const SIDES = keys.map((key) => ({ key, name: ctx.meta.fields?.find((x) => x.name === key)?.label || key.replace(/(^|[ _-])\w/g, (m) => m.toUpperCase()).replace(/[_-]/g, " ") }));
  const [A, B] = SIDES;
  const f = numFmt(ctx, A.key);
  // the counters keep four significant digits on a scale picked from the data (1.438 billion), symbol units use the field's own form
  const top = d3.max(d, (q) => Math.max(q[A.key], q[B.key])) || 1, [sc, sw] = top >= 1e9 ? [1e9, " billion"] : top >= 1e6 ? [1e6, " million"] : [1, ""];
  const dg = Math.max(0, 3 - Math.floor(Math.log10(top / sc)));
  // values under a thousand print with the decimals the data has (61.1, not 61.10), and the lead the same way (+21.9, not +22)
  const dec = Math.min(2, d3.max(d.flatMap((q) => [q[A.key], q[B.key]]), (v) => (String(v).split(".")[1] || "").length) || 0), plain = sc === 1 && f.format !== "percent" && f.format !== "currency";
  const big = (v: number) => (f.format === "percent" || f.format === "currency" ? f.short(v) : plain ? d3.format(`,.${dec}f`)(v) : `${(v / sc).toFixed(dg)}${sw}`);
  const lead = (v: number) => (plain ? d3.format(`,.${dec}f`)(v) : f.short(v));
  // phones (docs/mobile.md): a 340-wide drawing with smaller circles under the year, names and numbers clear of the ribbon; fills the height
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, H = narrow ? fillH(ctx, W, 330, 560) : 380, RM = narrow ? 74 : 118;
  const cy = narrow ? 74 + (H - 74) / 2 : 190, cx = narrow ? [88, 252] : [160, 440], g = ctx.svg(W, H);
  const max = top;
  const r = d3.scaleSqrt().domain([0, max]).range([0, RM]); // area ∝ people
  const cross = d.find((q, i) => i > 0 && q[A.key] > q[B.key] && d[i - 1][A.key] <= d[i - 1][B.key]);
  let cur = d.length - 1;
  const one = d.length < 2; // a single row: no years to step through, so no year headline
  const yearT = g.append("text").attr("class", "big").attr("x", W / 2).attr("y", 44).attr("text-anchor", "middle").style("font-size", narrow ? "30px" : "34px");
  g.append("text").attr("class", "lab").attr("x", W / 2).attr("y", 64).attr("text-anchor", "middle").style("font-size", "11px").style("fill", "var(--muted)").text(f.word ? `circle area = ${f.word}` : ""); // no unit (your own data, labelled): no line
  // a quiet "vs" between the two
  g.append("text").attr("class", "lab").attr("x", W / 2).attr("y", cy + 6).attr("text-anchor", "middle").style("font-size", "16px").style("font-style", "italic").style("fill", "var(--muted)").text("vs");
  const side = g.selectAll("g.s").data(SIDES).join("g").attr("class", "s").attr("transform", (_s, i) => `translate(${cx[i]},${cy})`);
  // a faint ring at the largest size either ever reached, for scale
  const scaleRing = side.append("circle").attr("r", (s) => r(d3.max(d, (q) => q[s.key])!)).style("fill", "none").style("stroke", "var(--grid)").attr("stroke-dasharray", "3 4");
  const disc = side.append("circle").style("fill", (_s, i) => ctx.ink(i)).style("stroke", edge).attr("stroke-width", 2);
  side.append("text").attr("class", "lab").attr("y", -RM - 22).attr("text-anchor", "middle").style("font-size", "15px").style("font-weight", 700).style("fill", "var(--fg)").text((s) => s.name);
  const num = side.append("text").attr("class", "v").attr("y", RM + 34).attr("text-anchor", "middle").style("font-size", "18px");
  // the winner's badge: a small ribbon with the margin
  const badge = side.append("g").attr("class", "badge");
  badge.append("rect").attr("x", -62).attr("y", -12).attr("width", 124).attr("height", 24).attr("rx", 12).style("fill", "var(--fg)");
  const badgeT = badge.append("text").attr("class", "lab").attr("y", 4).attr("text-anchor", "middle").style("font-size", "11px").style("font-weight", 700).style("fill", "var(--surface)");
  const show = (i: number, T = 0) => {
    const q = d[i], win = q[A.key] >= q[B.key] ? 0 : 1, margin = Math.abs(q[A.key] - q[B.key]);
    yearT.text(one ? "" : q.year);
    const tr = (s: any) => (T ? s.transition().duration(T).ease(d3.easeCubicOut) : s);
    // the scale ring only shows where it sits clear of the circle; flush against it, it would read as a border
    scaleRing.style("opacity", (s: any) => (r(d3.max(d, (x) => x[s.key as Key])!) - r(q[s.key as Key]) > 6 ? 1 : 0));
    tr(disc).attr("r", (s: any) => r(q[s.key as Key])).style("opacity", (_s: any, j: number) => (j === win ? 1 : 0.45));
    num.text((s) => big(q[s.key])).style("fill", (_s, j) => (j === win ? "var(--fg)" : "var(--muted)"));
    badge.style("opacity", (_s, j) => (j === win ? 1 : 0)).attr("transform", (s) => `translate(0,${-r(q[s.key]) - 2})`);
    badgeT.text(`+${lead(margin)}`);
  };
  show(cur);
  const info = (s: (typeof SIDES)[number]) => { const q = d[cur], o = s === A ? B : A, other = q[o.key], v = q[s.key]; return { label: `${s.name}, ${q.year}`, value: f(v), note: `${v >= other ? "more" : "less"} than ${o.name} by ${f(Math.abs(v - other))}` }; };
  bind(ctx, side, info, (_s) => 0);
  ctx.play(d.length, (i) => { cur = i; show(i, dur(ctx, 160)); ctx.detail(info(SIDES[d[i][A.key] >= d[i][B.key] ? 0 : 1])); if (cross && d[i].year === cross.year) ctx.sound.chime(); }, d.map((q) => String(q.year)));
  if (cross) ctx.detail({ label: `${A.name} passed ${B.name}`, value: String(cross.year), note: "press Play to watch" });
  ctx.onEnter(() => {
    // both start as dots and swell to today's size; the numbers count up
    disc.attr("r", 0).transition().duration(dur(ctx, 1100)).delay((_s, i) => i * 150).ease(d3.easeBackOut.overshoot(1.2)).attr("r", (s) => r(d[cur][s.key]));
    num.transition().duration(dur(ctx, 1100)).delay((_s, i) => i * 150).tween("text", function (s) { const n = d3.interpolateNumber(0, d[cur][s.key]), el = this as SVGTextElement; return (t) => { el.textContent = big(n(t)); }; });
    badge.style("opacity", 0).transition().duration(300).delay(dur(ctx, 1300)).style("opacity", (_s, j) => (j === (d[cur][A.key] >= d[cur][B.key] ? 0 : 1) ? 1 : 0)).on("end", (_s, j) => { if (j === 0) ctx.sound.chime(); });
  });
};
export default render;
