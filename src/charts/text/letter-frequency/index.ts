import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, fillH } from "../../../lib/kit";

type Book = { title: string; author: string; year: number; ebook: number; counts: Record<string, number>; letters: number; words: number };
type Data = { books: Book[] };
type Cell = { l: string; b: number; share: number; n: number };

const render: ChartRender = (ctx) => {
  const D = ctx.data as Data, B = D.books.slice(0, 2), A = "abcdefghijklmnopqrstuvwxyz".split("");
  // phones (docs/mobile.md): turned on its side, one row per letter with a bar for each book; the key stacked and the "e" note above
  const narrow = ctx.width < 520;
  const W = narrow ? 340 : 600, H = narrow ? fillH(ctx, 340, 112 + 26 * 21 + 10, 112 + 26 * 30) : 360, L = narrow ? 22 : 36, Rr = narrow ? H - 10 : W - 6, top = narrow ? 112 : 54, bot = narrow ? W - 34 : H - 34, g = ctx.svg(W, H);
  const fc = num(ctx, "counts"), fw = num(ctx, "words");
  // each letter's share of that book's letters a to z, computed from its own counts (so it is a true share of the data's total)
  const tot = B.map((bk) => d3.sum(A, (l) => bk.counts[l] ?? 0) || 1);
  const cells: Cell[] = A.flatMap((l) => B.map((bk, b) => ({ l, b, n: bk.counts[l] ?? 0, share: ((bk.counts[l] ?? 0) / tot[b]) * 100 })));
  let order = A.slice();
  const x = d3.scaleBand<string>().domain(order).range(narrow ? [top, Rr] : [L, Rr]).paddingInner(0.22), xi = d3.scaleBand<number>().domain([0, 1]).range([0, x.bandwidth()]).paddingInner(0.08);
  const y = d3.scaleLinear().domain([0, d3.max(cells, (c) => c.share)!]).nice().range(narrow ? [L, bot] : [bot, top]);
  // legend
  B.forEach((bk, b) => { const e = g.append("g").attr("transform", narrow ? `translate(0,${14 + b * 18})` : `translate(${L + b * 270},14)`); e.append("rect").attr("width", 11).attr("height", 11).attr("y", -9).attr("rx", 2).style("fill", ctx.ink(b));
    e.append("text").attr("class", "lab").attr("x", 16).style("font-weight", 700).text(`${bk.title}`).append("tspan").style("font-weight", 400).style("fill", "var(--muted)").text(` ${bk.author}, ${bk.year}`); });
  g.append("text").attr("class", "lab").attr("x", narrow ? W - 4 : L).attr("y", narrow ? 88 : 34).attr("text-anchor", narrow ? "end" : "start").style("font-size", "11px").style("fill", "var(--muted)").text(`share of all ${fc.word || "letters"}, %`);
  if (narrow) y.ticks(4).forEach((t) => { g.append("line").attr("x1", y(t)).attr("x2", y(t)).attr("y1", top - 4).attr("y2", Rr).style("stroke", "var(--grid)");
    g.append("text").attr("class", "v").attr("x", y(t)).attr("y", top - 8).attr("text-anchor", "middle").style("font-size", "11px").style("fill", "var(--muted)").text(t); });
  else y.ticks(4).forEach((t) => { g.append("line").attr("x1", L).attr("x2", Rr).attr("y1", y(t)).attr("y2", y(t)).style("stroke", "var(--grid)");
    g.append("text").attr("class", "v").attr("x", L - 6).attr("y", y(t) + 3).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text(t); });
  const bar = g.append("g").selectAll("rect").data(cells).join("rect").attr("x", (c) => x(c.l)! + xi(c.b)!).attr("width", xi.bandwidth()).attr("y", (c) => y(c.share)).attr("height", (c) => bot - y(c.share)).attr("rx", 1.5).style("fill", (c) => ctx.ink(c.b));
  const lab = g.append("g").selectAll("text").data(A).join("text").attr("class", "lab").attr("x", (l) => x(l)! + x.bandwidth() / 2).attr("y", bot + 16).attr("text-anchor", "middle").style("font-weight", 700).style("font-size", "13px").text((l) => l);
  // phones: rows, not columns
  const place = (b: typeof bar, l: typeof lab) => { b.attr("x", L).attr("y", (c) => x(c.l)! + xi(c.b)!).attr("height", xi.bandwidth()).attr("width", (c) => y(c.share) - L);
    l.attr("x", L - 8).attr("y", (k) => x(k)! + x.bandwidth() / 2 + 5).attr("text-anchor", "end"); };
  if (narrow) place(bar, lab);
  // the missing letter, called out
  const e0 = cells.find((c) => c.l === "e" && c.b === 0)!, e1 = cells.find((c) => c.l === "e" && c.b === 1)!;
  const call = g.append("g");
  const drawCall = (ms: number) => { const cx = x("e")! + xi(0)! + xi.bandwidth() / 2; call.selectAll("*").remove();
    if (narrow) { const t = call.append("text").attr("class", "lab").attr("x", 0).attr("y", 54).style("font-size", "12px");
      t.append("tspan").style("font-weight", 700).text(`e: ${fc.short(e0.n)} in ${fw(B[0].words)} of ${B[0].title}`);
      t.append("tspan").attr("x", 0).attr("dy", 16).style("fill", "var(--muted)").text(e1.share > 0 ? `against 1 in ${Math.round(100 / e1.share)} of all ${fc.word || "letters"}` : `and none in ${B[1].title}`);
      if (e1.share > 0) t.append("tspan").attr("x", 0).attr("dy", 16).style("fill", "var(--muted)").text(`in ${B[1].title}`);
      if (ms) call.style("opacity", 0).transition().duration(ms).style("opacity", 1); return; }
    const tx = narrow ? L + (Rr - L) * 0.3 : L + (Rr - L) * 0.36, ty = top + 8;
    call.append("path").attr("d", `M${cx},${bot - 8} C${cx},${ty + 40} ${tx - 40},${ty - 4} ${tx - 6},${ty - 4}`).style("fill", "none").style("stroke", ctx.ink(0)).attr("stroke-dasharray", "2 3");
    call.append("circle").attr("cx", cx).attr("cy", bot - 3).attr("r", 4).style("fill", "none").style("stroke", ctx.ink(0)).attr("stroke-width", 1.5);
    const t = call.append("text").attr("class", "lab").attr("x", tx).attr("y", ty).style("font-size", "12px").style("paint-order", "stroke").style("stroke", "var(--surface)").attr("stroke-width", 4);
    t.append("tspan").style("font-weight", 700).text(`e: ${fc.short(e0.n)} in ${fw(B[0].words)} of ${B[0].title}`);
    if (narrow && e1.share > 0) { t.append("tspan").attr("x", tx).attr("dy", 15).style("fill", "var(--muted)").text(`against 1 in ${Math.round(100 / e1.share)} of all ${fc.word || "letters"}`); t.append("tspan").attr("x", tx).attr("dy", 15).style("fill", "var(--muted)").text(`in ${B[1].title}`); }
    else t.append("tspan").attr("x", tx).attr("dy", 15).style("fill", "var(--muted)").text(e1.share > 0 ? `against 1 in ${Math.round(100 / e1.share)} of all ${fc.word || "letters"} in ${B[1].title}` : `and none in ${B[1].title}`);
    if (ms) call.style("opacity", 0).transition().duration(ms).style("opacity", 1); };
  drawCall(0);

  const pct = (v: number) => (v < 0.01 ? v.toFixed(4) : v.toFixed(2)) + "%";
  bind(ctx, bar, (c) => ({ label: `“${c.l}” in ${B[c.b].title}`, value: pct(c.share), note: fc(c.n) }), (c) => A.indexOf(c.l) % 6);
  bar.on("pointerenter.f", (_e, c) => bar.style("opacity", (d) => (d.l === c.l ? 1 : 0.35))).on("pointerleave.f", () => bar.style("opacity", 1));
  const sortBy = (k: "az" | "freq", ms: number) => { order = k === "az" ? A.slice() : A.slice().sort((a, b) => B[1].counts[b] - B[1].counts[a]); x.domain(order);
    if (narrow) { bar.transition().duration(ms).delay((c) => (ms ? order.indexOf(c.l) * 18 : 0)).attr("y", (c) => x(c.l)! + xi(c.b)!); lab.transition().duration(ms).delay((l) => (ms ? order.indexOf(l) * 18 : 0)).attr("y", (l) => x(l)! + x.bandwidth() / 2 + 5); }
    else bar.transition().duration(ms).delay((c) => (ms ? order.indexOf(c.l) * 18 : 0)).attr("x", (c) => x(c.l)! + xi(c.b)!); if (!narrow) lab.transition().duration(ms).delay((l) => (ms ? order.indexOf(l) * 18 : 0)).attr("x", (l) => x(l)! + x.bandwidth() / 2);
    call.transition().duration(ms / 2).style("opacity", 0).on("end", () => drawCall(ms / 2)); if (!ms) drawCall(0); };
  const bAz = ctx.button("A to Z", () => { sortBy("az", dur(ctx, 700)); bAz.setAttribute("aria-pressed", "true"); bF.setAttribute("aria-pressed", "false"); ctx.sound.whoosh(); }, true);
  const bF = ctx.button(`Most common first (${B[1].title})`, () => { sortBy("freq", dur(ctx, 700)); bF.setAttribute("aria-pressed", "true"); bAz.setAttribute("aria-pressed", "false"); ctx.sound.whoosh(); }, false);

  ctx.play(A.length, (i) => { const l = order[i], c0 = cells.find((c) => c.l === l && c.b === 0)!, c1 = cells.find((c) => c.l === l && c.b === 1)!;
    bar.style("opacity", (d) => (d.l === l ? 1 : 0.3)); ctx.detail({ label: `“${l}”`, value: `${B[0].title} ${pct(c0.share)} · ${B[1].title} ${pct(c1.share)}` }); ctx.sound.play([c0.share / 13, c1.share / 13]); }, order.map((l) => l));

  ctx.onEnter(() => { if (narrow) bar.attr("width", 0).transition().duration(dur(ctx, 600)).delay((c) => A.indexOf(c.l) * 30 + c.b * 120).ease(d3.easeCubicOut).attr("width", (c) => y(c.share) - L);
    else bar.attr("y", bot).attr("height", 0).transition().duration(dur(ctx, 600)).delay((c) => A.indexOf(c.l) * 30 + c.b * 120).ease(d3.easeCubicOut).attr("y", (c) => y(c.share)).attr("height", (c) => bot - y(c.share));
    call.style("opacity", 0).transition().delay(dur(ctx, 1300)).duration(dur(ctx, 400)).style("opacity", 1).on("start", () => ctx.sound.chime()); });
};
export default render;
