import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, clip } from "../../../lib/kit";

type Data = { root: string; total: number; rows: { phrase: string; count: number }[] };
type Node = { word: string; count: number; depth: number; path: string; kids: Map<string, Node>; x?: number; y?: number; i?: number };

const render: ChartRender = (ctx) => {
  const { root, total, rows } = ctx.data as Data;
  const fc = num(ctx, "count"), ft = num(ctx, "total");
  // the smallest count a continuation needs to be drawn: the smallest in the data (2 uses for the example)
  const minC = d3.min(rows, (r) => r.count) || 1;
  // build the tree of what follows the root word
  const top: Node = { word: root, count: total, depth: 0, path: root, kids: new Map() };
  for (const r of rows) { let n = top; r.phrase.split(" ").forEach((w, k) => {
    if (!n.kids.has(w)) n.kids.set(w, { word: w, count: 0, depth: k + 1, path: `${n.path} ${w}`, kids: new Map() }); n = n.kids.get(w)!; n.count += r.count; }); }
  // keep the 12 most common next words; under each, its 3 most common continuations of two or more uses
  // phones (docs/mobile.md): 340 wide, the root word as a heading, eight branches in three columns, smaller type
  const narrow = ctx.width < 520;
  const lvl1 = [...top.kids.values()].sort((a, b) => b.count - a.count).slice(0, narrow ? 8 : 12);
  const kidsOf = (n: Node, k: number) => [...n.kids.values()].filter((c) => c.count >= minC).sort((a, b) => b.count - a.count).slice(0, k);
  const W = narrow ? 340 : 600, T = narrow ? 64 : 16, rowH = narrow ? 19 : 17;
  // lay out leaves top to bottom
  let row = 0; const links: [Node, Node][] = [], nodes: Node[] = [top];
  lvl1.forEach((a, i) => {
    a.i = i; const k2 = kidsOf(a, 3); const start = row;
    k2.forEach((b) => { b.i = i; const k3 = kidsOf(b, 1); b.y = row; links.push([a, b]); nodes.push(b);
      k3.forEach((c) => { c.i = i; c.y = row; links.push([b, c]); nodes.push(c); }); row++; });
    if (!k2.length) row++;
    a.y = (start + Math.max(row - 1, start)) / 2; links.push([top, a]); nodes.push(a); row += 0.45;
  });
  const H = T + row * rowH + 10, g = ctx.svg(W, H);
  const Y = (n: Node) => T + n.y! * rowH + 8;
  top.y = (row - 0.45 - 1) / 2;
  const X = narrow ? [0, 4, 124, 236] : [12, 104, 232, 380];
  const fs = d3.scaleSqrt().domain([minC, Math.max(minC * 1.01, lvl1[0]?.count ?? minC)]).range(narrow ? [11, 16] : [11, 22]).clamp(true);
  nodes.forEach((n) => (n.x = X[n.depth]));
  // one ink for the tree, a second for its most common branch
  const ink = (n: Node) => (n.depth === 0 ? "var(--fg)" : n.i === 0 ? ctx.ink(3) : ctx.ink(0));
  const textW = (n: Node) => n.word.length * fs(n.count) * 0.55;
  const link = g.append("g").selectAll("path").data(narrow ? links.filter(([a]) => a.depth > 0) : links).join("path")
    .attr("d", ([a, b]) => { const x0 = a.x! + (a.depth === 0 ? 44 : textW(a)) + 6, x1 = b.x! - 4, y0 = Y(a), y1 = Y(b), m = (x0 + x1) / 2; return `M${x0},${y0} C${m},${y0} ${m},${y1} ${x1},${y1}`; })
    .style("fill", "none").style("stroke", ([, b]) => ink(b)).style("opacity", 0.45).attr("stroke-width", ([, b]) => Math.max(1, Math.sqrt((b.count / minC) * 2)));
  g.append("text").attr("class", "big").attr("x", X[0]).attr("y", narrow ? 32 : Y(top) + 12).style("font-size", narrow ? "30px" : "38px").text(narrow ? `“${root}” …` : `“${root}”`);
  g.append("text").attr("class", "v").attr("x", narrow ? W : X[0]).attr("y", narrow ? 30 : Y(top) + 32).attr("text-anchor", narrow ? "end" : null).style("font-size", "10px").style("fill", "var(--muted)").text(ft(total));
  const word = g.append("g").selectAll("text").data(nodes.filter((n) => n.depth > 0)).join("text").attr("class", "lab")
    .attr("x", (n) => n.x!).attr("y", (n) => Y(n) + fs(n.count) * 0.35).style("font-size", (n) => `${fs(n.count).toFixed(1)}px`)
    .style("fill", ink).style("font-weight", (n) => (n.depth === 1 ? 700 : 500)).text((n) => (narrow ? clip(n.word, n.depth === 3 ? 15 : 12) : n.word));
  bind(ctx, word, (n) => ({ label: `“${n.path} …”`, value: fc(n.count), note: `${fc.short(n.count)} of ${ft.short(total)} uses of “${root}”` }), (n) => n.i! % 12);
  ctx.play(lvl1.length, (i) => {
    word.style("opacity", (n) => (n.i === i ? 1 : 0.18)); link.style("opacity", ([, b]) => (b.i === i ? 0.7 : 0.08));
    const a = lvl1[i]; ctx.detail({ label: `“${root} ${a.word} …”`, value: fc(a.count), note: kidsOf(a, 3).map((b) => `${b.word} (${fc.short(b.count)})`).join(", ") || "no repeated continuation" });
    ctx.sound.speak(`${root} ${a.word}`);
  }, lvl1.map((a) => `${root} ${a.word}`));
  ctx.onEnter(() => {
    link.each(function ([a]) { const p = this as SVGPathElement, len = p.getTotalLength();
      d3.select(p).attr("stroke-dasharray", `${len} ${len}`).attr("stroke-dashoffset", len).transition().delay(a.depth * 350 + (a.i ?? 0) * 25).duration(dur(ctx, 500)).ease(d3.easeCubicOut).attr("stroke-dashoffset", 0).on("end", () => d3.select(p).attr("stroke-dasharray", null)); });
    word.style("opacity", 0).transition().delay((n) => n.depth * 350 + (n.i ?? 0) * 25 + 200).duration(dur(ctx, 400)).style("opacity", 1).on("start", (n) => (n.depth === 1 ? ctx.sound.pop(n.i) : undefined));
  });
};
export default render;
