import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num } from "../../../lib/kit";

type W = { word: string; count: number };
type Data = { totalWords: number; rows: W[]; names: W[] };

const render: ChartRender = (ctx) => {
  const { totalWords, rows, names } = ctx.data as Data;
  // phones (docs/mobile.md): 340 wide, the top 12 words, then the creature's names and the comparison under them
  const narrow = ctx.width < 520, top = rows.slice(0, narrow ? 12 : 20), nm = names.slice().sort((a, b) => b.count - a.count);
  const W = narrow ? 340 : 600, T = 30, rh = 19, LW = 84, colX = 0, col2 = narrow ? 0 : 360, NT = narrow ? T + top.length * rh + 34 : T;
  const H = narrow ? NT + nm.length * rh + 34 + 100 : T + top.length * rh + 14, g = ctx.svg(W, H);
  const x = d3.scaleLinear().domain([0, top[0].count]).range([0, narrow ? W - LW - 40 : 230]);
  const fc = num(ctx, "count"), ft = num(ctx, "totalWords");
  const monster = names.find((n) => n.word === "monster") ?? nm[0];
  g.append("text").attr("class", "lab").attr("x", colX).attr("y", 14).style("font-size", "11px").style("font-weight", 600).text("Most used");
  g.append("text").attr("class", "lab").attr("x", col2).attr("y", narrow ? NT - 16 : 14).style("font-size", "11px").style("font-weight", 600).text("What Victor calls his creation");
  const R = g.selectAll("g.w").data(top).join("g").attr("class", "w").attr("transform", (_d, i) => `translate(${colX},${T + i * rh})`);
  R.append("text").attr("class", "lab").attr("x", LW - 8).attr("y", 12).attr("text-anchor", "end").text((d) => d.word);
  const bar = R.append("rect").attr("x", LW).attr("y", 2).attr("height", rh - 5).attr("rx", 3).attr("width", (d) => x(d.count))
    .style("fill", (d) => (d.word === "father" ? ctx.ink(3) : ctx.ink(0)));
  R.append("text").attr("class", "v").attr("x", (d) => LW + x(d.count) + 5).attr("y", 12).style("font-size", "10px").text((d) => fc.short(d.count));
  // the creature's names, on the same scale, so "monster" can be set against "father"
  const N = g.selectAll("g.n").data(nm).join("g").attr("class", "n").attr("transform", (_d, i) => `translate(${col2},${NT + i * rh})`);
  N.append("text").attr("class", "lab").attr("x", 62).attr("y", 12).attr("text-anchor", "end").style("font-style", "italic").text((d) => d.word);
  const nbar = N.append("rect").attr("x", 70).attr("y", 2).attr("height", rh - 5).attr("rx", 3).attr("width", (d) => x(d.count)).style("fill", (d) => (d.word === "monster" ? ctx.ink(3) : ctx.ink(1)));
  N.append("text").attr("class", "v").attr("x", (d) => 70 + x(d.count) + 5).attr("y", 12).style("font-size", "10px").text((d) => fc.short(d.count));
  const father = top.find((d) => d.word === "father") ?? top[0];
  const cy = NT + nm.length * rh + 34;
  if (father && monster && monster.count > 0) {
    const ratio = (father.count / monster.count).toFixed(1);
    g.append("text").attr("class", "big").attr("x", col2).attr("y", cy + 20).style("font-size", "34px").style("fill", ctx.ink(3)).text(`${ratio}×`);
    g.append("text").attr("class", "lab").attr("x", col2).attr("y", cy + 40).style("font-size", "11px").text(`“${father.word}” (${fc.short(father.count)}) comes up ${ratio}×`);
    g.append("text").attr("class", "lab").attr("x", col2).attr("y", cy + 55).style("font-size", "11px").text(`as often as “${monster.word}” (${fc.short(monster.count)})`);
  }
  g.append("text").attr("class", "lab").attr("x", col2).attr("y", cy + 80).style("font-size", "10px").style("fill", "var(--muted)").text(`${ft(totalWords)} in all; very common`);
  g.append("text").attr("class", "lab").attr("x", col2).attr("y", cy + 93).style("font-size", "10px").style("fill", "var(--muted)").text("ones like “the” and “upon” left out");
  // a rate against the text's own total, so it reads the same at any scale
  const per = (c: number) => `${((c / totalWords) * 10000).toFixed(1)} in every 10,000`;
  bind(ctx, R, (d) => ({ label: `“${d.word}”`, value: fc(d.count), note: per(d.count) }), (_d) => 2);
  bind(ctx, N, (d) => ({ label: `“${d.word}”`, value: fc(d.count), note: `a name for the creature; ${per(d.count)}` }), (_d) => 8);
  ctx.play(top.length, (i) => { R.style("opacity", (_d, j) => (j === i ? 1 : 0.3)); const d = top[i]; ctx.detail({ label: `#${i + 1} “${d.word}”`, value: fc(d.count), note: per(d.count) }); ctx.sound.speak(d.word); }, top.map((d) => d.word));
  ctx.onEnter(() => {
    bar.attr("width", 0).transition().duration(dur(ctx, 700)).delay((_d, i) => i * 45).ease(d3.easeCubicOut).attr("width", (d) => x(d.count));
    nbar.attr("width", 0).transition().duration(dur(ctx, 700)).delay((_d, i) => 900 + i * 90).ease(d3.easeCubicOut).attr("width", (d) => x(d.count)).on("end", (_d, i) => (i === nm.length - 1 ? ctx.sound.chime() : undefined));
  });
};
export default render;
