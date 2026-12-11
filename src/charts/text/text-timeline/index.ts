import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, clip, hint } from "../../../lib/kit";

type Row = { dictionary: string; year: number; phrase: string; theme?: string };

// the example's three dictionaries keep their order; other sources follow in the data's order, at most MAX columns
const DICTS = ["Oxford", "Collins", "Merriam-Webster"], MAX = 5;
// fallback for data without a theme field: our reading of what each example word is about; anything else stays in the resting colour
const THEMES = ["Online life and AI", "Climate", "Pandemic", "Politics and truth"];
const THEME: Record<string, number> = {
  selfie: 0, "😂": 0, photobomb: 0, "binge-watch": 0, geek: 0, NFT: 0, AI: 0, "vibe coding": 0, slop: 0, "brain rot": 0, "rage bait": 0, slopaganda: 0, rizz: 0, "goblin mode": 0, mogging: 0,
  "climate emergency": 1, "climate strike": 1, "single-use": 1,
  lockdown: 2, vax: 2, pandemic: 2, vaccine: 2,
  "post-truth": 3, Brexit: 3, "fake news": 3, youthquake: 3, polarization: 3, gaslighting: 3, permacrisis: 3, justice: 3, feminism: 3, toxic: 3,
};

const render: ChartRender = (ctx) => {
  const all = ctx.data as Row[], seen = [...new Set(all.map((r) => r.dictionary))];
  const cols = [...DICTS.filter((d) => seen.includes(d)), ...seen.filter((d) => !DICTS.includes(d))].slice(0, MAX), more = seen.length - cols.length;
  const rows = all.filter((r) => cols.includes(r.dictionary)), years = d3.range(d3.min(rows, (r) => r.year)!, d3.max(rows, (r) => r.year)! + 1);
  // themes: the data's own theme field (legend in its order), else the example's phrase map; past six inks the rest are "other"
  const own = rows.some((r) => r.theme), names = own ? [...new Set(rows.map((r) => r.theme).filter((t): t is string => !!t))] : THEMES;
  const tOf = (r: Row) => (own ? (r.theme ? names.indexOf(r.theme) : -1) : THEME[r.phrase] ?? -1), used = new Set(rows.map(tOf));
  const key = names.slice(0, 6).map((t, i) => ({ t, i })).filter((c) => used.has(c.i));
  if ([...used].some((t) => t >= 6)) key.push({ t: "other", i: 6 });
  const fillOf = (t: number) => (t < 0 || t >= 6 ? ctx.rest : ctx.ink(t)), entry = hint<string>(ctx, "entry"), entries = hint<string>(ctx, "entries");
  // phones (docs/mobile.md): 340 wide, the key in two columns, smaller pills that clip long words
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, per = narrow ? 2 : 4, kr = Math.ceil(key.length / per), rh = narrow ? 24 : 25, YL = narrow ? 36 : 44, cw = (W - YL) / cols.length;
  const T = (narrow ? 76 : 62) + Math.max(0, kr - (narrow ? 2 : 1)) * 18 + (more > 0 ? 16 : 0), H = T + years.length * rh + 6, g = ctx.svg(W, H);
  const k = g.append("g").attr("class", "cr-legend").selectAll("g").data(key).join("g").attr("transform", (_k, i) => `translate(${(i % per) * (narrow ? 160 : 150)},${14 + Math.floor(i / per) * 18})`);
  k.append("rect").attr("width", 10).attr("height", 10).attr("rx", 3).attr("y", -9).style("fill", (c) => fillOf(c.i)); k.append("text").attr("class", "lab").attr("x", 15).text((c) => clip(c.t, narrow ? 22 : 21));
  if (more > 0) g.append("text").attr("class", "lab").attr("x", 0).attr("y", T - 30).style("font-size", "11px").style("fill", "var(--muted)").text(`${more} more ${more === 1 ? "column" : "columns"} not shown`);
  g.selectAll("text.d").data(cols).join("text").attr("class", "lab").attr("x", (_d, i) => YL + i * cw + (narrow ? 4 : 8)).attr("y", T - 12).style("font-weight", 700).style("font-size", narrow ? "11px" : "12px")
    .text((d) => (narrow && d === "Merriam-Webster" && cols.length <= 3 ? "Merriam-W." : clip(d, Math.floor((cw - 8) / (narrow ? 6.6 : 7.2)))));
  const yr = g.selectAll("g.y").data(years).join("g").attr("class", "y").attr("transform", (y, i) => `translate(0,${T + i * rh})`);
  yr.append("line").attr("x1", 0).attr("x2", W).attr("y1", 0).attr("y2", 0).style("stroke", "var(--grid)");
  yr.append("text").attr("class", "v").attr("x", 0).attr("y", rh / 2 + 4).style("font-size", "11px").text((y) => y);
  const cells = rows.map((r) => ({ ...r, t: tOf(r), cx: YL + cols.indexOf(r.dictionary) * cw + (narrow ? 4 : 8), cy: T + years.indexOf(r.year) * rh + rh / 2 }));
  const pill = g.selectAll("g.p").data(cells).join("g").attr("class", "p").attr("transform", (c) => `translate(${c.cx},${c.cy})`);
  const fs = narrow ? 11 : 12, wOf = (s: string) => Math.min(cw - (narrow ? 6 : 12), [...s].length * fs * 0.56 + 16);
  const short = (s: string) => clip(s, Math.max(4, Math.floor((cw - (narrow ? 22 : 28)) / (fs * 0.56)) + 1)), none = (p: string) => !p || /^No single/.test(p);
  pill.append("rect").attr("x", 0).attr("y", -9.5).attr("height", 19).attr("rx", 9.5).attr("width", (c) => wOf(none(c.phrase) ? "No single word chosen" : c.phrase))
    .style("fill", (c) => fillOf(c.t)).style("fill-opacity", (c) => (c.t < 0 ? 0.35 : 0.85));
  pill.append("text").attr("class", "lab").attr("x", 8).attr("y", 4).style("font-size", `${fs}px`).style("font-weight", 600)
    .style("fill", (c) => (c.t < 0 || c.t >= 6 ? "var(--fg)" : "var(--surface)")).style("font-style", (c) => (none(c.phrase) ? "italic" : "normal"))
    .text((c) => (none(c.phrase) ? (narrow ? "none" : "no single word") : short(c.phrase)));
  bind(ctx, pill, (c) => ({ label: entry ? `${c.dictionary} ${entry}, ${c.year}` : `${c.dictionary}, ${c.year}`, value: c.phrase, note: c.t >= 0 ? names[c.t] : undefined }), (c) => (c.t < 0 ? 9 : (c.t % 6) * 2));
  ctx.play(years.length, (i) => {
    const y = years[i]; pill.style("opacity", (c) => (c.year === y ? 1 : 0.2));
    const these = cells.filter((c) => c.year === y);
    ctx.detail({ label: entries ? `${entries}, ${y}` : `${y}`, value: these.map((c) => c.phrase).join(" · "), note: these.map((c) => c.dictionary).join(" · ") });
    ctx.sound.speak(these.map((c) => (c.phrase || "").replace("😂", "face with tears of joy")).join(", "));
  }, years.map(String));
  ctx.onEnter(() => pill.style("opacity", 0).attr("transform", (c) => `translate(${c.cx - 10},${c.cy})`).transition().duration(dur(ctx, 450)).delay((c) => years.indexOf(c.year) * 110 + cols.indexOf(c.dictionary) * 40).ease(d3.easeBackOut)
    .style("opacity", 1).attr("transform", (c) => `translate(${c.cx},${c.cy})`).on("start", (c) => (c.dictionary === cols[0] ? ctx.sound.tick() : undefined)));
};
export default render;
