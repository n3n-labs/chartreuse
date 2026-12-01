import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Cat = { name: string; words: string[]; note: string };
type Data = { title: string; author: string; year: number; text: string; categories: Cat[] };
type Tok = { raw: string; word: string; cat: number; n: number };

const render: ChartRender = (ctx) => {
  const D = ctx.data as Data, C = D.categories.slice(0, 6);
  // split into words and the spaces and punctuation between them, so the text keeps its shape
  const parts = D.text.split(/([A-Za-z]+)/).filter((p) => p !== "");
  const seen = C.map(() => 0);
  const toks: Tok[] = parts.map((raw) => { const w = raw.toLowerCase(), cat = /^[a-z]+$/.test(w) ? C.findIndex((c) => c.words.includes(w)) : -1; return { raw, word: w, cat, n: cat >= 0 ? ++seen[cat] : 0 }; });
  const counts = C.map((_c, i) => toks.filter((t) => t.cat === i).length), total = toks.filter((t) => /^[a-z]+$/.test(t.word)).length;

  // a count bar per category on top; it doubles as the key
  const W = 600, rh = 22, g = ctx.svg(W, C.length * rh + 10), x = d3.scaleLinear().domain([0, d3.max(counts)!]).range([0, W - 360]);
  const row = g.selectAll("g").data(C).join("g").attr("transform", (_c, i) => `translate(0,${4 + i * rh})`).style("cursor", "pointer");
  row.append("text").attr("class", "lab").attr("x", 130).attr("y", 13).attr("text-anchor", "end").style("font-weight", 650).text((c) => c.name);
  const bar = row.append("rect").attr("x", 140).attr("y", 3).attr("height", 13).attr("rx", 3).attr("width", (_c, i) => x(counts[i])).style("fill", (_c, i) => ctx.ink(i));
  row.append("text").attr("class", "v").attr("x", (_c, i) => 146 + x(counts[i])).attr("y", 13).style("font-size", "11px").text((_c, i) => `${counts[i]}×  ${C[i].words.length > 1 ? C[i].words.slice(0, 3).join(", ") + (C[i].words.length > 3 ? "…" : "") : ""}`);

  const box = d3.select(ctx.el).append("div").style("font-family", "var(--f-body)").style("font-size", "17px").style("line-height", "1.85").style("color", "var(--fg)").style("margin-top", "10px").style("max-width", "62ch");
  const span = box.selectAll("span").data(toks).join("span").text((t) => t.raw).style("border-radius", "4px").style("padding", (t) => (t.cat >= 0 ? "1px 2px" : "0")).style("transition", "background .25s, color .25s");
  const paint = (only: number | null) => span.style("background", (t) => (t.cat >= 0 && (only == null || t.cat === only) ? `color-mix(in oklab, ${ctx.ink(t.cat)} 34%, transparent)` : "transparent"))
    .style("box-shadow", (t) => (t.cat >= 0 && (only == null || t.cat === only) ? `inset 0 -2px 0 ${ctx.ink(t.cat)}` : "none")).style("color", (t) => (only != null && t.cat !== only ? "var(--muted)" : "var(--fg)"));
  paint(null);
  const marked = span.filter((t) => t.cat >= 0);
  bind(ctx, marked, (t) => ({ label: `${C[t.cat].name}: “${t.raw}”`, value: `${t.n} of ${counts[t.cat]}`, note: C[t.cat].note }), (t) => t.cat);
  marked.on("pointerenter.f", (_e, t) => paint(t.cat)).on("pointerleave.f", () => paint(pinned));
  let pinned: number | null = null;
  bind(ctx, row, (c) => ({ label: c.name, value: `${counts[C.indexOf(c)]} of ${total} words`, note: c.note }), (c) => C.indexOf(c));
  row.on("click.pin", (_e, c) => { const i = C.indexOf(c); pinned = pinned === i ? null : i; paint(pinned); row.style("opacity", (_d, j) => (pinned == null || j === pinned ? 1 : 0.4)); ctx.sound.chime(); });

  ctx.play(C.length, (i) => { pinned = i; paint(i); row.style("opacity", (_d, j) => (j === i ? 1 : 0.4)); ctx.detail({ label: C[i].name, value: `${counts[i]} times in ${total} words`, note: C[i].note }); ctx.sound.tick(); }, C.map((c) => c.name));

  // the highlighter passes over the text once, in reading order
  ctx.onEnter(() => { bar.attr("width", 0).transition().duration(dur(ctx, 600)).delay((_c, i) => i * 80).attr("width", (_c, i) => x(counts[i]));
    marked.style("background", "transparent").style("box-shadow", "none").transition().delay((_t, i) => dur(ctx, 200 + i * 45)).duration(dur(ctx, 200))
      .style("background", (t) => `color-mix(in oklab, ${ctx.ink(t.cat)} 34%, transparent)`).style("box-shadow", (t) => `inset 0 -2px 0 ${ctx.ink(t.cat)}`);
    ctx.sound.whoosh(); });
};
export default render;
