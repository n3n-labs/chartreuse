import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, fillRow } from "../../../lib/kit";

type Data = { title: string; part: string; author: string; year: number; chapters: string[]; columns: string[]; sentences: [number, number, string][] };
type S = { ch: number; words: number; text: string; k: number; i: number };

const render: ChartRender = (ctx) => {
  // phones (docs/mobile.md): 340 wide, the note on two lines, rows taller when there is height to fill
  const narrow = ctx.width < 520, D = ctx.data as Data, W = narrow ? 340 : 600, L = 0, top = narrow ? 50 : 40, barTop = 14, rowH = narrow ? fillRow(ctx, 340, D.chapters.length, 56, 84, 130) : 84;
  const S: S[] = D.sentences.map(([ch, words, text], i) => ({ ch, words, text, i, k: 0 }));
  const rows = D.chapters.map((name, c) => { const list = S.filter((s) => s.ch === c); list.forEach((s, k) => (s.k = k)); return { c, name, list }; });
  // each chapter fills the width, so a short chapter's sentences are as easy to see as a long one's
  const swOf = (c: number) => Math.min(20, (W - L) / rows[c].list.length);
  const H = top + rows.length * rowH + 6, g = ctx.svg(W, H);
  const y = d3.scaleLinear().domain([0, d3.max(S, (s) => s.words)!]).range([0, rowH - barTop - 8]);
  const median = d3.median(S, (s) => s.words)!, f = num(ctx, "words"), maxW = d3.max(S, (s) => s.words) || 1;
  // "long" sentences: the longest half a percent, at a round value (100 words for the example)
  const q = d3.quantile(S.map((s) => s.words).sort(d3.ascending), 0.995) ?? maxW, qs = d3.tickStep(0, q, 2) || 1, longT = Math.max(qs, Math.round(q / qs) * qs);
  if (narrow) ["One bar per sentence, in reading order;", `height is its length. Dashed: the median, ${f(median)}.`].forEach((t, i) => g.append("text").attr("class", "lab").attr("y", 12 + i * 15).style("font-size", "11px").style("fill", "var(--muted)").text(t));
  else g.append("text").attr("class", "lab").attr("y", 12).style("font-size", "11px").style("fill", "var(--muted)").text(`One bar per sentence, in reading order; height is its length. Dashed line: the median, ${f(median)}.`);
  const row = g.selectAll("g.r").data(rows).join("g").attr("class", "r").attr("transform", (r) => `translate(0,${top + r.c * rowH})`);
  row.append("text").attr("class", "lab").attr("x", L).attr("y", 8).style("font-size", "12px").call((t) => { t.append("tspan").style("font-weight", 700).text((r) => `${["I", "II", "III", "IV", "V", "VI"][r.c] ?? r.c + 1}. `); t.append("tspan").text((r) => r.name); t.append("tspan").attr("class", "v").style("fill", "var(--muted)").style("font-size", narrow ? "12px" : "10.5px").text((r) => `  ${r.list.length} sentences`); });
  const base = rowH - 8;
  row.append("line").attr("x1", L).attr("x2", (r) => L + r.list.length * swOf(r.c)).attr("y1", base).attr("y2", base).style("stroke", "var(--grid)");
  row.append("line").attr("x1", L).attr("x2", (r) => L + r.list.length * swOf(r.c)).attr("y1", base - y(median)).attr("y2", base - y(median)).style("stroke", "var(--fg-2)").attr("stroke-dasharray", "2 3").style("opacity", 0.6);
  const long = (s: S) => s.words >= longT;
  const bar = row.selectAll("rect.b").data((r) => r.list).join("rect").attr("class", "b").attr("x", (s) => L + s.k * swOf(s.ch)).attr("width", (s) => Math.max(0.8, swOf(s.ch) - (swOf(s.ch) > 4 ? 1.5 : narrow ? 0 : 0.4))).attr("y", (s) => base - y(s.words)).attr("height", (s) => y(s.words))
    .style("fill", (s) => (long(s) ? ctx.ink(1) : ctx.ink(0))).style("opacity", (s) => (long(s) ? 1 : 0.75));
  // easy targets: a full-height strip per sentence
  const hit = row.selectAll("rect.h").data((r) => r.list).join("rect").attr("class", "h").attr("x", (s) => L + s.k * swOf(s.ch)).attr("width", (s) => swOf(s.ch)).attr("y", barTop).attr("height", base - barTop).style("fill", "transparent");
  bind(ctx, hit, (s) => ({ label: `Chapter ${["I", "II", "III", "IV", "V", "VI"][s.ch]}, sentence ${s.k + 1}`, value: f(s.words), note: s.text }), (s) => Math.min(5, Math.floor((s.words / maxW) * 6)));
  hit.on("pointerenter.f", (_e, s) => bar.style("opacity", (b) => (b === s ? 1 : long(b) ? 0.6 : 0.35))).on("pointerleave.f", () => bar.style("opacity", (s) => (long(s) ? 1 : 0.75)));
  // the opening sentence, called out
  const first = S[0], fx = L + swOf(0) / 2, fy = top + rowH - 8 - y(first.words);
  const note = g.append("g").style("pointer-events", "none");
  const tx = W - (narrow ? 176 : 196), ty = top + 34;
  note.append("path").attr("d", `M${fx},${fy - 3} C${fx + 20},${top + 12} ${tx - 60},${top + 12} ${tx - 6},${ty - 4}`).style("fill", "none").style("stroke", ctx.ink(1)).attr("stroke-dasharray", "2 3");
  const nt = note.append("text").attr("class", "lab").attr("x", tx).attr("y", ty).style("font-size", "11.5px").style("paint-order", "stroke").style("stroke", "var(--surface)").attr("stroke-width", 4);
  nt.append("tspan").style("font-weight", 700).text(`“${first.text.split(/\s+/).slice(0, 6).join(" ").replace(/[,;:.]+$/, "")}…”`);
  nt.append("tspan").attr("x", tx).attr("dy", 14).text(`${f(first.words)}, ${Math.round(first.words / median)}× the median`);

  ctx.play(rows.length, (c) => { row.style("opacity", (r) => (r.c === c ? 1 : 0.3)); const r = rows[c], mx = r.list.reduce((a, b) => (b.words > a.words ? b : a));
    ctx.detail({ label: `Chapter ${["I", "II", "III", "IV", "V", "VI"][c]}: ${r.name}`, value: `median ${f(d3.median(r.list, (s) => s.words)!)}`, note: `longest ${f.short(mx.words)}: ${mx.text}` });
    const n = 16, pts = d3.range(n).map((k) => d3.max(r.list.slice(Math.floor((k * r.list.length) / n), Math.floor(((k + 1) * r.list.length) / n)), (s) => s.words) ?? 0); ctx.sound.play(pts.map((v) => (v / maxW) * 1.8)); }, rows.map((r) => r.name));

  ctx.onEnter(() => { bar.attr("y", base).attr("height", 0).transition().delay((s) => dur(ctx, s.ch * 160 + s.k * 3)).duration(dur(ctx, 300)).attr("y", (s) => base - y(s.words)).attr("height", (s) => y(s.words));
    note.style("opacity", 0).transition().delay(dur(ctx, 600)).duration(dur(ctx, 400)).style("opacity", 1); ctx.sound.whoosh(); });
};
export default render;
