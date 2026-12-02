import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, fillRow } from "../../../lib/kit";

type Data = { title: string; author: string; year: number; staves: string[]; columns: string[]; sentences: [number, number, number, string][] };
type S = { stave: number; score: number; words: number; text: string; x0: number; x1: number; k: number };

const render: ChartRender = (ctx) => {
  // phones (docs/mobile.md): 340 wide, the note on its own line under the key
  const narrow = ctx.width < 520, D = ctx.data as Data, W = narrow ? 340 : 600, top = narrow ? 50 : 34, sh = 38, POS = 1, NEG = 0, rowH = narrow ? fillRow(ctx, 340, D.staves.length, 50, 84, 110) : 84;
  const sents: S[] = D.sentences.map(([stave, score, words, text], k) => ({ stave, score, words, text, x0: 0, x1: 0, k }));
  const staves = D.staves.map((t, i) => ({ i, title: t, list: sents.filter((s) => s.stave === i) }));
  // each stave's strip is as long as the stave: x runs through its words
  const maxWords = d3.max(staves, (s) => d3.sum(s.list, (x) => x.words))!, x = d3.scaleLinear().domain([0, maxWords]).range([0, W]);
  staves.forEach((s) => { let w = 0; s.list.forEach((x0) => { x0.x0 = x(w); w += x0.words; x0.x1 = x(w); }); });
  const H = top + staves.length * rowH, g = ctx.svg(W, H);
  // scores print with the field's format; opacity and the mood line scale to the data's own spread (±6 and −1.5…3 for the example)
  const fs = num(ctx, "score"), sc = d3.quantile(sents.map((s) => Math.abs(s.score)).sort(d3.ascending), 0.97) || 1;
  const sgn = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${fs.short(Math.abs(v))}`;
  const op = d3.scaleLinear().domain([0, sc]).range([0.18, 1]).clamp(true);
  // key
  const key = g.append("g").attr("transform", "translate(0,12)");
  [["leans warm", POS], ["leans dark", NEG]].forEach(([t, k], i) => { const e = key.append("g").attr("transform", `translate(${i * 120},0)`); e.append("rect").attr("width", 10).attr("height", 10).attr("y", -9).attr("rx", 2).style("fill", ctx.ink(k as number)); e.append("text").attr("class", "lab").attr("x", 15).style("font-size", "11px").text(t as string); });
  key.append("text").attr("class", "lab").attr("x", narrow ? 0 : W).attr("y", narrow ? 18 : 0).attr("text-anchor", narrow ? "start" : "end").style("font-size", "11px").style("fill", "var(--muted)").text(narrow ? "a bar per sentence, as wide as it is long" : "one bar per sentence, as wide as its length · line: running mood");

  const row = g.selectAll("g.s").data(staves).join("g").attr("class", "s").attr("transform", (s) => `translate(0,${top + s.i * rowH + 18})`);
  row.append("text").attr("class", "lab").attr("y", -6).style("font-size", "12px").call((t) => { t.append("tspan").style("font-weight", 700).text((s) => `Stave ${["I", "II", "III", "IV", "V"][s.i]} `); t.append("tspan").text((s) => s.title); });
  const avg = (s: (typeof staves)[number]) => d3.mean(s.list, (x) => x.score)!;
  row.append("text").attr("class", "v").attr("x", W).attr("y", -6).attr("text-anchor", "end").style("font-size", "11px").style("fill", (s) => (avg(s) >= sc * 0.05 ? ctx.ink(POS) : avg(s) <= -sc * 0.008 ? ctx.ink(NEG) : "var(--fg-2)"))
    .text((s) => `mean ${sgn(avg(s))}`);
  row.append("rect").attr("width", (s) => x(d3.sum(s.list, (q) => q.words))).attr("height", sh).attr("rx", 3).style("fill", "var(--grid)");
  const bar = row.selectAll("rect.b").data((s) => s.list).join("rect").attr("class", "b").attr("x", (s) => s.x0).attr("width", (s) => Math.max(0.6, s.x1 - s.x0 - 0.25)).attr("height", sh)
    .style("fill", (s) => (s.score > 0 ? ctx.ink(POS) : s.score < 0 ? ctx.ink(NEG) : "transparent")).style("opacity", (s) => op(Math.abs(s.score)));
  // a running mean over 25 sentences, drawn across the strip
  const ym = d3.scaleLinear().domain([-sc / 4, sc / 2]).range([sh - 3, 3]).clamp(true);
  const runPath = (s: (typeof staves)[number]) => { const L = s.list, k = 12; return d3.line<S>().x((q) => (q.x0 + q.x1) / 2).y((_q, i) => ym(d3.mean(L.slice(Math.max(0, i - k), i + k + 1), (z) => z.score)!)).curve(d3.curveBasis)(L)!; };
  row.append("line").attr("x1", 0).attr("x2", (s) => x(d3.sum(s.list, (q) => q.words))).attr("y1", ym(0)).attr("y2", ym(0)).style("stroke", "var(--fg-2)").style("opacity", 0.35).attr("stroke-dasharray", "2 3");
  const run = row.append("path").attr("d", runPath).style("fill", "none").style("stroke", "var(--fg)").attr("stroke-width", 1.6).style("pointer-events", "none");

  bind(ctx, bar, (s) => ({ label: `Stave ${["I", "II", "III", "IV", "V"][s.stave]}, sentence ${staves[s.stave].list.indexOf(s) + 1}`, value: `score ${sgn(s.score)}`, note: s.text }), (s) => (s.score > 0 ? 4 : s.score < 0 ? 0 : 2));
  bar.on("pointerenter.f", function () { d3.select(this).style("opacity", 1).style("stroke", "var(--fg)").attr("stroke-width", 1); }).on("pointerleave.f", function (_e, s) { d3.select(this).style("opacity", op(Math.abs((s as S).score))).style("stroke", "none"); });

  ctx.play(staves.length, (i) => { row.style("opacity", (s) => (s.i === i ? 1 : 0.3)); const s = staves[i];
    ctx.detail({ label: `Stave ${["I", "II", "III", "IV", "V"][i]}: ${s.title}`, value: `mean ${sgn(avg(s))} per sentence`, note: `${s.list.filter((q) => q.score < 0).length} of ${s.list.length} sentences darker than neutral` });
    const pts = d3.range(12).map((k) => d3.mean(s.list.slice(Math.floor((k * s.list.length) / 12), Math.floor(((k + 1) * s.list.length) / 12)), (q) => q.score)!); ctx.sound.play(pts.map((v) => (v / sc) * 2 + 0.33)); }, staves.map((s) => `Stave ${["I", "II", "III", "IV", "V"][s.i]}`));

  // read the book once: the bars fill in left to right, stave by stave, then the mood line draws on
  ctx.onEnter(() => { bar.style("opacity", 0).transition().delay((s) => dur(ctx, s.stave * 250 + (s.x0 / W) * 900)).duration(dur(ctx, 250)).style("opacity", (s) => op(Math.abs(s.score)));
    run.each(function (_s, i) { const p = this as SVGPathElement, L = p.getTotalLength(); d3.select(p).attr("stroke-dasharray", `${L} ${L}`).attr("stroke-dashoffset", L).transition().delay(dur(ctx, 600 + i * 250)).duration(dur(ctx, 1100)).attr("stroke-dashoffset", 0).on("end", () => d3.select(p).attr("stroke-dasharray", null)); });
    ctx.sound.whoosh(); });
};
export default render;
