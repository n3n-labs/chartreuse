import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, legend, dur, clip } from "../../../lib/kit";

type Row = { dictionary: string; year: number; phrase: string };

const DICTS = ["Oxford", "Collins", "Merriam-Webster"];
// our reading of what each word is about; anything else stays in the resting colour
const THEMES = ["Online life and AI", "Climate", "Pandemic", "Politics and truth"];
const THEME: Record<string, number> = {
  selfie: 0, "😂": 0, photobomb: 0, "binge-watch": 0, geek: 0, NFT: 0, AI: 0, "vibe coding": 0, slop: 0, "brain rot": 0, "rage bait": 0, slopaganda: 0, rizz: 0, "goblin mode": 0, mogging: 0,
  "climate emergency": 1, "climate strike": 1, "single-use": 1,
  lockdown: 2, vax: 2, pandemic: 2, vaccine: 2,
  "post-truth": 3, Brexit: 3, "fake news": 3, youthquake: 3, polarization: 3, gaslighting: 3, permacrisis: 3, justice: 3, feminism: 3, toxic: 3,
};

const render: ChartRender = (ctx) => {
  const rows = ctx.data as Row[];
  const years = d3.range(d3.min(rows, (r) => r.year)!, d3.max(rows, (r) => r.year)! + 1);
  // phones (docs/mobile.md): 340 wide, the key in two rows, smaller pills that clip long words
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, T = narrow ? 76 : 62, rh = narrow ? 24 : 25, YL = narrow ? 36 : 44, cw = (W - YL) / DICTS.length, H = T + years.length * rh + 6, g = ctx.svg(W, H);
  if (narrow) { const k = g.append("g").selectAll("g").data(THEMES).join("g").attr("transform", (_t, i) => `translate(${(i % 2) * 160},${14 + Math.floor(i / 2) * 18})`);
    k.append("rect").attr("width", 10).attr("height", 10).attr("rx", 3).attr("y", -9).style("fill", (_t, i) => ctx.ink(i)); k.append("text").attr("class", "lab").attr("x", 15).text((t) => t); }
  else legend(ctx, g.append("g"), THEMES, 0, 14, 150);
  g.selectAll("text.d").data(DICTS).join("text").attr("class", "lab").attr("x", (_d, i) => YL + i * cw + (narrow ? 4 : 8)).attr("y", T - 12).style("font-weight", 700).style("font-size", narrow ? "11px" : "12px").text((d) => (narrow && d === "Merriam-Webster" ? "Merriam-W." : d));
  const yr = g.selectAll("g.y").data(years).join("g").attr("class", "y").attr("transform", (y, i) => `translate(0,${T + i * rh})`);
  yr.append("line").attr("x1", 0).attr("x2", W).attr("y1", 0).attr("y2", 0).style("stroke", "var(--grid)");
  yr.append("text").attr("class", "v").attr("x", 0).attr("y", rh / 2 + 4).style("font-size", "11px").text((y) => y);
  const cells = rows.map((r) => ({ ...r, t: THEME[r.phrase] ?? -1, cx: YL + DICTS.indexOf(r.dictionary) * cw + (narrow ? 4 : 8), cy: T + years.indexOf(r.year) * rh + rh / 2 }));
  const pill = g.selectAll("g.p").data(cells).join("g").attr("class", "p").attr("transform", (c) => `translate(${c.cx},${c.cy})`);
  const fs = narrow ? 11 : 12, wOf = (s: string) => Math.min(cw - (narrow ? 6 : 12), [...s].length * fs * 0.56 + 16);
  const short = (s: string) => (narrow ? clip(s, 13) : s);
  pill.append("rect").attr("x", 0).attr("y", -9.5).attr("height", 19).attr("rx", 9.5).attr("width", (c) => wOf(c.phrase))
    .style("fill", (c) => (c.t < 0 ? ctx.rest : ctx.ink(c.t))).style("fill-opacity", (c) => (c.t < 0 ? 0.35 : 0.85));
  pill.append("text").attr("class", "lab").attr("x", 8).attr("y", 4).style("font-size", `${fs}px`).style("font-weight", 600)
    .style("fill", (c) => (c.t < 0 ? "var(--fg)" : "var(--surface)")).style("font-style", (c) => (/^No single/.test(c.phrase) ? "italic" : "normal"))
    .text((c) => (/^No single/.test(c.phrase) ? (narrow ? "none" : "no single word") : short(c.phrase)));
  bind(ctx, pill, (c) => ({ label: `${c.dictionary} word of the year, ${c.year}`, value: c.phrase, note: c.t >= 0 ? THEMES[c.t] : undefined }), (c) => (c.t < 0 ? 9 : c.t * 2));
  ctx.play(years.length, (i) => {
    const y = years[i]; pill.style("opacity", (c) => (c.year === y ? 1 : 0.2));
    const these = cells.filter((c) => c.year === y);
    ctx.detail({ label: `Words of the year, ${y}`, value: these.map((c) => c.phrase).join(" · "), note: these.map((c) => c.dictionary).join(" · ") });
    ctx.sound.speak(these.map((c) => c.phrase.replace("😂", "face with tears of joy")).join(", "));
  }, years.map(String));
  ctx.onEnter(() => pill.style("opacity", 0).attr("transform", (c) => `translate(${c.cx - 10},${c.cy})`).transition().duration(dur(ctx, 450)).delay((c) => years.indexOf(c.year) * 110 + DICTS.indexOf(c.dictionary) * 40).ease(d3.easeBackOut)
    .style("opacity", 1).attr("transform", (c) => `translate(${c.cx},${c.cy})`).on("start", (c) => (c.dictionary === "Oxford" ? ctx.sound.tick() : undefined)));
};
export default render;
