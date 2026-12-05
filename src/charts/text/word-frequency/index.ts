import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, hint, num } from "../../../lib/kit";

type W = { word: string; count: number };
type Data = { totalWords: number; rows: W[]; names?: W[] };

const render: ChartRender = (ctx) => {
  const { totalWords, rows: raw, names = [] } = ctx.data as Data;
  // the words in the data's own terms (meta.hints): the second list's heading and tooltip, the highlighted pair ("a; b": a word in the
  // main list set against one in the second list, or two in the main list) and what was left out; each skipped when absent
  const head = hint<string>(ctx, "namesHead") ?? "Chosen words", nNote = hint<string>(ctx, "namesNote"), left = hint<string>(ctx, "leftOut");
  const [pa, pb] = (hint<string>(ctx, "pair") ?? "").split(";").map((w) => w.trim().toLowerCase());
  const rows = raw.slice().sort((a, b) => b.count - a.count);
  // phones (docs/mobile.md): 340 wide, the top 12 words, then the second list and the comparison under them
  const narrow = ctx.width < 520, top = rows.slice(0, narrow ? 12 : 20), nm = names.slice().sort((a, b) => b.count - a.count).slice(0, narrow ? 10 : 20);
  const W = narrow ? 340 : 600, T = 30, rh = 19, LW = 84, colX = 0, col2 = narrow ? 0 : 360, NT = narrow ? T + top.length * rh + (nm.length ? 34 : 0) : T;
  const H = narrow ? NT + nm.length * rh + 34 + 100 : Math.max(T + top.length * rh + 14, NT + nm.length * rh + 134), g = ctx.svg(W, H);
  const x = d3.scaleLinear().domain([0, d3.max([...top, ...nm], (d) => d.count) || 1]).range([0, narrow ? W - LW - 40 : 230]);
  const fc = num(ctx, "count"), ft = num(ctx, "totalWords");
  const A = pa ? top.find((d) => d.word.toLowerCase() === pa) : undefined, B = pb ? (nm.find((d) => d.word.toLowerCase() === pb) ?? top.find((d) => d.word.toLowerCase() === pb)) : undefined;
  g.append("text").attr("class", "lab").attr("x", colX).attr("y", 14).style("font-size", "11px").style("font-weight", 600).text("Most used");
  if (nm.length) g.append("text").attr("class", "lab").attr("x", col2).attr("y", narrow ? NT - 16 : 14).style("font-size", "11px").style("font-weight", 600).text(head);
  const R = g.selectAll("g.w").data(top).join("g").attr("class", "w").attr("transform", (_d, i) => `translate(${colX},${T + i * rh})`);
  R.append("text").attr("class", "lab").attr("x", LW - 8).attr("y", 12).attr("text-anchor", "end").text((d) => d.word);
  const bar = R.append("rect").attr("x", LW).attr("y", 2).attr("height", rh - 5).attr("rx", 3).attr("width", (d) => x(d.count))
    .style("fill", (d) => (d === A || d === B ? ctx.ink(3) : ctx.ink(0)));
  R.append("text").attr("class", "v").attr("x", (d) => LW + x(d.count) + 5).attr("y", 12).style("font-size", "10px").text((d) => fc.short(d.count));
  // the second list, on the same scale, so its words can be set against the main list's
  const N = g.selectAll("g.n").data(nm).join("g").attr("class", "n").attr("transform", (_d, i) => `translate(${col2},${NT + i * rh})`);
  N.append("text").attr("class", "lab").attr("x", 62).attr("y", 12).attr("text-anchor", "end").style("font-style", "italic").text((d) => d.word);
  const nbar = N.append("rect").attr("x", 70).attr("y", 2).attr("height", rh - 5).attr("rx", 3).attr("width", (d) => x(d.count)).style("fill", (d) => (d === B ? ctx.ink(3) : ctx.ink(1)));
  N.append("text").attr("class", "v").attr("x", (d) => 70 + x(d.count) + 5).attr("y", 12).style("font-size", "10px").text((d) => fc.short(d.count));
  const cy = nm.length ? NT + nm.length * rh + 34 : narrow ? NT + 4 : T - 14, ratioOn = !!(A && B && B.count > 0);
  if (ratioOn) {
    const ratio = (A!.count / B!.count).toFixed(1);
    g.append("text").attr("class", "big").attr("x", col2).attr("y", cy + 20).style("font-size", "34px").style("fill", ctx.ink(3)).text(`${ratio}×`);
    g.append("text").attr("class", "lab").attr("x", col2).attr("y", cy + 40).style("font-size", "11px").text(`“${A!.word}” (${fc.short(A!.count)}) comes up ${ratio}×`);
    g.append("text").attr("class", "lab").attr("x", col2).attr("y", cy + 55).style("font-size", "11px").text(`as often as “${B!.word}” (${fc.short(B!.count)})`);
  }
  // the total, then what was left out, wrapped to the column
  const foot = `${ft(totalWords)} in all${left ? `; ${left}` : ""}`.split(" ").reduce<string[]>((ls, w) => { const l = ls[ls.length - 1]; if (l && (l + " " + w).length <= 36) ls[ls.length - 1] = l + " " + w; else ls.push(w); return ls; }, []);
  foot.forEach((l, i) => g.append("text").attr("class", "lab").attr("x", col2).attr("y", cy + (ratioOn ? 80 : 14) + i * 13).style("font-size", "10px").style("fill", "var(--muted)").text(l));
  // a rate against the text's own total, so it reads the same at any scale
  const per = (c: number) => `${((c / totalWords) * 10000).toFixed(1)} in every 10,000`;
  bind(ctx, R, (d) => ({ label: `“${d.word}”`, value: fc(d.count), note: per(d.count) }), (_d) => 2);
  bind(ctx, N, (d) => ({ label: `“${d.word}”`, value: fc(d.count), note: nNote ? `${nNote}; ${per(d.count)}` : per(d.count) }), (_d) => 8);
  ctx.onEnter(() => {
    bar.attr("width", 0).transition().duration(dur(ctx, 700)).delay((_d, i) => i * 45).ease(d3.easeCubicOut).attr("width", (d) => x(d.count));
    nbar.attr("width", 0).transition().duration(dur(ctx, 700)).delay((_d, i) => 900 + i * 90).ease(d3.easeCubicOut).attr("width", (d) => x(d.count)).on("end", (_d, i) => (i === nm.length - 1 ? ctx.sound.chime() : undefined));
  });
};
export default render;
