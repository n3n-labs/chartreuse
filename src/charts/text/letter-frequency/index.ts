import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, fillH, hint } from "../../../lib/kit";

type Book = { title: string; author: string; year: number; ebook: number; counts: Record<string, number>; letters: number; words: number };
type Data = { books: Book[] };
type Cell = { l: string; b: number; share: number; n: number };
// up to 4 books side by side and up to 32 symbols; past that the rest fold into "…" (other symbols) and the key says how many books are left out
const MAXB = 4, MAXL = 32, OTHER = "…";

const render: ChartRender = (ctx) => {
  const D = ctx.data as Data, all = D.books ?? [];
  // the reference is hints.reference (a title) or the last book; with one book there is none. Above 4 books: the first ones plus the reference
  let ra = all.findIndex((bk) => bk.title === hint<string>(ctx, "reference")); if (ra < 0) ra = all.length - 1;
  const keep = new Set([ra]); for (let i = 0; keep.size < Math.min(MAXB, all.length); i++) keep.add(i);
  const B = all.filter((_b, i) => keep.has(i)), nb = B.length, hidden = all.length - nb, R = nb > 1 ? B.indexOf(all[ra]) : -1, S0 = R === 0 ? 1 : 0;
  // the alphabet is the count keys, in the data's order
  const keys = [...new Set(B.flatMap((bk) => Object.keys(bk.counts ?? {})))];
  const tot = B.map((bk) => d3.sum(keys, (l) => bk.counts[l] ?? 0) || 1);
  let A = keys, rest: string[] = [];
  if (keys.length > MAXL) { const w = (l: string) => d3.sum(B, (bk, b) => (bk.counts[l] ?? 0) / tot[b]), top = new Set(keys.slice().sort((a, b) => w(b) - w(a)).slice(0, MAXL - 1));
    A = [...keys.filter((l) => top.has(l)), OTHER]; rest = keys.filter((l) => !top.has(l)); }
  const cnt = (bk: Book, l: string) => (l === OTHER ? d3.sum(rest, (k) => bk.counts[k] ?? 0) : bk.counts[l] ?? 0);
  const fc = num(ctx, "counts"), fw = num(ctx, "words");
  // each letter's share of that book's letters, computed from its own counts (so it is a true share of the data's total)
  const cells: Cell[] = A.flatMap((l) => B.map((bk, b) => ({ l, b, n: cnt(bk, l), share: (cnt(bk, l) / tot[b]) * 100 })));
  const cellOf = (l: string, b: number) => cells.find((c) => c.l === l && c.b === b)!;
  // one letter called out: hints.letter, else the one whose share differs most from the reference (with one book, its most common)
  const hl = hint<string>(ctx, "letter"), ref = R < 0 ? S0 : R;
  const diff = (l: string) => (R < 0 ? cellOf(l, S0).share : Math.abs(cellOf(l, S0).share - cellOf(l, R).share));
  const CL = hl != null && A.includes(hl) ? hl : A.reduce((a, l) => (diff(l) > diff(a) ? l : a), A[0]);
  const e0 = cellOf(CL, S0), e1 = R < 0 ? null : cellOf(CL, R), S = B[S0], lw = fc.word || "letters";
  const l1 = `${CL}: ${fc.short(e0.n)} in ${S.words ? `${fw(S.words)} of ` : ""}${S.title}`;
  const l2 = e1 ? (e1.share > 0 ? `against 1 in ${Math.round(100 / e1.share)} of all ${lw}` : `and none in ${B[R].title}`) : e0.share > 0 ? `1 in ${Math.round(100 / e0.share)} of all its ${lw}` : "none at all";
  const l3 = e1 && e1.share > 0 ? `in ${B[R].title}` : "";
  // phones (docs/mobile.md): turned on its side, one row per letter with a bar for each book; the key stacked and the callout note above
  const narrow = ctx.width < 520, kn = nb + (hidden ? 1 : 0), off = narrow ? Math.max(0, kn - 2) * 18 : (Math.ceil(kn / 2) - 1) * 18, rmin = 13 + 4 * nb;
  const top0 = narrow ? 112 + off : 54 + off, W = narrow ? 340 : 600, H = narrow ? fillH(ctx, 340, top0 + rmin * A.length + 10, top0 + (rmin + 9) * A.length) : 360 + off, L = narrow ? 22 : 36, Rr = narrow ? H - 10 : W - 6, bot = narrow ? W - 34 : H - 34, g = ctx.svg(W, H);
  // text widths as shown (0 where they can't be measured), allowing for phones drawing text at 11 CSS px at least (src/lib/textfit.ts):
  // on phones a long last callout line pushes the axis label down a row
  const k = Math.min(ctx.width / W, ctx.height ? ctx.height / H : Infinity), grow = (fs: number) => (k > 0 && matchMedia("(max-width: 640px)").matches ? Math.max(1, 11 / (fs * k)) : 1);
  const tw = (t: string, fs: string, bold = false) => { const e = g.append("text").attr("class", "lab").style("font-size", fs).style("font-weight", bold ? 700 : 400).text(t), w = ((e.node() as SVGTextElement).getComputedTextLength?.() || 0) * grow(parseFloat(fs)); e.remove(); return w; };
  const axis = `share of all ${lw}, %`, bump = narrow && l3 && tw(l3, "12px") + tw(axis, "11px") > W - 12 ? 16 : 0, top = top0 + bump;
  let order = A.slice();
  const x = d3.scaleBand<string>().domain(order).range(narrow ? [top, Rr] : [L, Rr]).paddingInner(0.22), xi = d3.scaleBand<number>().domain(d3.range(nb)).range([0, x.bandwidth()]).paddingInner(0.08);
  const y = d3.scaleLinear().domain([0, d3.max(cells, (c) => c.share) || 1]).nice().range(narrow ? [L, bot] : [bot, top]);
  // legend: stacked on phones, two to a row otherwise
  const by = (bk: Book) => [bk.author, bk.year].filter((v) => v != null && v !== "").join(", ");
  const at = (b: number) => (narrow ? `translate(0,${14 + b * 18})` : `translate(${L + (b % 2) * 270},${14 + Math.floor(b / 2) * 18})`);
  B.forEach((bk, b) => { const e = g.append("g").attr("transform", at(b)); e.append("rect").attr("width", 11).attr("height", 11).attr("y", -9).attr("rx", 2).style("fill", ctx.ink(b));
    e.append("text").attr("class", "lab").attr("x", 16).style("font-weight", 700).text(`${bk.title}`).append("tspan").style("font-weight", 400).style("fill", "var(--muted)").text(by(bk) && ` ${by(bk)}`);
    const t = e.select<SVGTextElement>("text").node()!; if ((t.getComputedTextLength?.() || 0) * grow(12) > (narrow ? W : b % 2 ? W - L - 270 : 270) - 22) e.select("tspan").remove(); });
  if (hidden) g.append("text").attr("class", "lab").attr("transform", at(nb)).attr("x", 0).style("font-size", "11px").style("fill", "var(--muted)").text(`+${hidden} more ${hidden > 1 ? "books" : "book"} not shown (up to ${MAXB})`);
  g.append("text").attr("class", "lab").attr("x", narrow ? W - 4 : L).attr("y", narrow ? 88 + off + bump : 34 + off).attr("text-anchor", narrow ? "end" : "start").style("font-size", "11px").style("fill", "var(--muted)").text(axis);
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
  const call = g.append("g");
  const drawCall = (ms: number) => { const cx = x(CL)! + xi(S0)! + xi.bandwidth() / 2; call.selectAll("*").remove();
    if (narrow) { const t = call.append("text").attr("class", "lab").attr("x", 0).attr("y", 54 + off).style("font-size", "12px");
      t.append("tspan").style("font-weight", 700).text(l1);
      [l2, l3].filter(Boolean).forEach((s) => t.append("tspan").attr("x", 0).attr("dy", 16).style("fill", "var(--muted)").text(s));
      if (ms) call.style("opacity", 0).transition().duration(ms).style("opacity", 1); return; }
    const tx = Math.max(L, Math.min(L + (Rr - L) * 0.36, W - 4 - Math.max(tw(l1, "12px", true), tw(l3 ? `${l2} ${l3}` : l2, "12px")))), ty = top + 8;
    call.append("path").attr("d", `M${cx},${bot - 8} C${cx},${ty + 40} ${tx - 40},${ty - 4} ${tx - 6},${ty - 4}`).style("fill", "none").style("stroke", ctx.ink(S0)).attr("stroke-dasharray", "2 3");
    call.append("circle").attr("cx", cx).attr("cy", bot - 3).attr("r", 4).style("fill", "none").style("stroke", ctx.ink(S0)).attr("stroke-width", 1.5);
    const t = call.append("text").attr("class", "lab").attr("x", tx).attr("y", ty).style("font-size", "12px").style("paint-order", "stroke").style("stroke", "var(--surface)").attr("stroke-width", 4);
    t.append("tspan").style("font-weight", 700).text(l1);
    t.append("tspan").attr("x", tx).attr("dy", 15).style("fill", "var(--muted)").text(l3 ? `${l2} ${l3}` : l2);
    if (ms) call.style("opacity", 0).transition().duration(ms).style("opacity", 1); };
  drawCall(0);

  const pct = (v: number) => (v < 0.01 ? v.toFixed(4) : v.toFixed(2)) + "%";
  bind(ctx, bar, (c) => ({ label: c.l === OTHER ? `${rest.length} other symbols in ${B[c.b].title}` : `“${c.l}” in ${B[c.b].title}`, value: pct(c.share), note: fc(c.n) }), (c) => A.indexOf(c.l) % 6);
  bar.on("pointerenter.f", (_e, c) => bar.style("opacity", (d) => (d.l === c.l ? 1 : 0.35))).on("pointerleave.f", () => bar.style("opacity", 1));
  const sortBy = (k: "az" | "freq", ms: number) => { order = k === "az" ? A.slice() : A.slice().sort((a, b) => cellOf(b, ref).share - cellOf(a, ref).share); x.domain(order);
    if (narrow) { bar.transition().duration(ms).delay((c) => (ms ? order.indexOf(c.l) * 18 : 0)).attr("y", (c) => x(c.l)! + xi(c.b)!); lab.transition().duration(ms).delay((l) => (ms ? order.indexOf(l) * 18 : 0)).attr("y", (l) => x(l)! + x.bandwidth() / 2 + 5); }
    else bar.transition().duration(ms).delay((c) => (ms ? order.indexOf(c.l) * 18 : 0)).attr("x", (c) => x(c.l)! + xi(c.b)!); if (!narrow) lab.transition().duration(ms).delay((l) => (ms ? order.indexOf(l) * 18 : 0)).attr("x", (l) => x(l)! + x.bandwidth() / 2);
    call.transition().duration(ms / 2).style("opacity", 0).on("end", () => drawCall(ms / 2)); if (!ms) drawCall(0); };
  const bAz = ctx.button("A to Z", () => { sortBy("az", dur(ctx, 700)); bAz.setAttribute("aria-pressed", "true"); bF.setAttribute("aria-pressed", "false"); ctx.sound.whoosh(); }, true);
  const bF = ctx.button(`Most common first (${B[ref].title})`, () => { sortBy("freq", dur(ctx, 700)); bF.setAttribute("aria-pressed", "true"); bAz.setAttribute("aria-pressed", "false"); ctx.sound.whoosh(); }, false);


  ctx.onEnter(() => { if (narrow) bar.attr("width", 0).transition().duration(dur(ctx, 600)).delay((c) => A.indexOf(c.l) * 30 + c.b * 120).ease(d3.easeCubicOut).attr("width", (c) => y(c.share) - L);
    else bar.attr("y", bot).attr("height", 0).transition().duration(dur(ctx, 600)).delay((c) => A.indexOf(c.l) * 30 + c.b * 120).ease(d3.easeCubicOut).attr("y", (c) => y(c.share)).attr("height", (c) => bot - y(c.share));
    call.style("opacity", 0).transition().delay(dur(ctx, 1300)).duration(dur(ctx, 400)).style("opacity", 1).on("start", () => ctx.sound.chime()); });
};
export default render;
