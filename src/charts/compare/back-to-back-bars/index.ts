import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, fillRow } from "../../../lib/kit";

type Row = { age: string; men: number; women: number };
type Data = Record<string, Row[]>;

const render: ChartRender = (ctx) => {
  const data = ctx.data as Data;
  const names = Object.keys(data).filter((k) => Array.isArray(data[k]) && data[k].length), f = num(ctx, "men");
  // the two sides' names (men / women in the example) from meta.hints.sides, as they read mid-sentence; headings capitalise them
  const hs = (ctx.meta.hints ?? {}) as Record<string, any>, sv = typeof hs.sides === "string" ? hs.sides.split(/\s*;\s*/) : Array.isArray(hs.sides) ? hs.sides : [];
  const S = [String(sv[0] ?? "A"), String(sv[1] ?? "B")], cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  let cur = names[0];
  const ages = data[cur].map((r) => r.age);
  // phones (docs/mobile.md): a 340-wide drawing, the group name above the two side heads, one guide a side, rows fill the height
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, top = narrow ? 56 : 40, RH = narrow ? fillRow(ctx, W, ages.length, top + 30, 17, 34) : 19;
  const mid = W / 2, gapW = narrow ? 20 : 25, H = top + ages.length * RH + 30, g = ctx.svg(W, H);
  const span = mid - gapW - (narrow ? 8 : 30);
  const x = d3.scaleLinear().range([0, span]);
  const yOf = (i: number) => top + (ages.length - 1 - i) * RH; // the last row (the oldest) at the top
  g.append("text").attr("class", "lab").attr("x", mid - gapW).attr("y", narrow ? 46 : 18).attr("text-anchor", "end").style("font-size", "13px").style("font-weight", 700).style("fill", ctx.ink(0)).text(cap(S[0]));
  g.append("text").attr("class", "lab").attr("x", mid + gapW).attr("y", narrow ? 46 : 18).style("font-size", "13px").style("font-weight", 700).style("fill", ctx.ink(1)).text(cap(S[1]));
  const title = g.append("text").attr("class", "big").attr("x", 8).attr("y", 26).style("font-size", "22px");
  const axis = g.append("g");
  // age labels in the spine
  ages.forEach((a, i) => g.append("text").attr("class", "v").attr("x", mid).attr("y", yOf(i) + RH / 2 + 3).attr("text-anchor", "middle").style("font-size", narrow ? "11px" : "9.5px").style("fill", "var(--muted)").text(a));
  const row = g.selectAll("g.r").data(ages).join("g").attr("class", "r").attr("transform", (_a, i) => `translate(0,${yOf(i)})`);
  row.append("rect").attr("x", 0).attr("width", W).attr("height", RH).style("fill", "transparent");
  const men = row.append("rect").attr("y", 1.5).attr("height", RH - 3).attr("rx", 2).style("fill", ctx.ink(0));
  const women = row.append("rect").attr("x", mid + gapW).attr("y", 1.5).attr("height", RH - 3).attr("rx", 2).style("fill", ctx.ink(1));
  const at = (i: number) => data[cur][i];
  const draw = (T = 0) => {
    const rs = data[cur];
    x.domain([0, d3.max(rs, (r) => Math.max(r.men, r.women))! * 1.05]).nice();
    const tr = (s: any) => (T ? s.transition().duration(T).delay((_a: any, i: number) => i * 18).ease(d3.easeCubicInOut) : s);
    tr(men).attr("x", (_a: string, i: number) => mid - gapW - x(rs[i].men)).attr("width", (_a: string, i: number) => x(rs[i].men));
    tr(women).attr("width", (_a: string, i: number) => x(rs[i].women));
    title.text(cur);
    axis.selectAll("*").remove();
    const all = x.ticks(3).filter((t) => t > 0), ticks = narrow ? [all.reduce((a, t) => (Math.abs(t - x.domain()[1] / 2) < Math.abs(a - x.domain()[1] / 2) ? t : a), all[0])] : all;
    ticks.forEach((t) => [mid - gapW - x(t), mid + gapW + x(t)].forEach((px) => {
      axis.append("line").attr("x1", px).attr("x2", px).attr("y1", top).attr("y2", H - 24).style("stroke", "var(--grid)").attr("stroke-dasharray", "2 4");
      axis.append("text").attr("class", "v").attr("x", px).attr("y", H - 10).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text(f.short(t));
    }));
    axis.lower();
  };
  draw();
  const info = (i: number) => { const r = at(i); const tot = d3.sum(data[cur], (q) => q.men + q.women); return { label: `${cur}, ${hs.row ? `${hs.row} ` : ""}${r.age}`, value: `${f.short(r.men)} ${S[0]} · ${f.short(r.women)} ${S[1]}`, note: `${(((r.men + r.women) / tot) * 100).toFixed(1)} of every 100 in ${cur}` }; };
  bind(ctx, row, (a) => info(ages.indexOf(a)), (a) => ages.indexOf(a));
  row.on("pointerenter.f", function () { row.style("opacity", 0.4); d3.select(this).style("opacity", 1); }).on("pointerleave.f", () => row.style("opacity", 1));
  const btn = names.map((n) => ctx.button(n, () => {
    if (n === cur) return;
    cur = n; btn.forEach((b, j) => b.setAttribute("aria-pressed", String(names[j] === n)));
    draw(dur(ctx, 800)); ctx.sound.whoosh();
  }, n === cur));
  // Play climbs the pyramid from the first row (the youngest) to the last
  ctx.onEnter(() => {
    men.attr("x", mid - gapW).attr("width", 0).transition().duration(dur(ctx, 700)).delay((_a, i) => i * 40).ease(d3.easeCubicOut)
      .attr("x", (_a, i) => mid - gapW - x(at(i).men)).attr("width", (_a, i) => x(at(i).men));
    women.attr("width", 0).transition().duration(dur(ctx, 700)).delay((_a, i) => i * 40).ease(d3.easeCubicOut).attr("width", (_a, i) => x(at(i).women));
  });
};
export default render;
