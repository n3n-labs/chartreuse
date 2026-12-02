import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, fillRow } from "../../../lib/kit";

type Row = { system: string; date: string; flop: number };
const sup = (n: number) => String(n).split("").map((c) => (c === "-" ? "⁻" : "⁰¹²³⁴⁵⁶⁷⁸⁹"[+c])).join("");
const ERA = ["before 2000", "2000–2019", "2020 on"], era = (r: Row) => (+r.date.slice(0, 4) < 2000 ? 0 : +r.date.slice(0, 4) < 2020 ? 1 : 2), INK = [1, 2, 0];

const render: ChartRender = (ctx) => {
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide drawing
  // phones: each name and year above its bar so the bars get the full width; the key and the axis note on their own lines
  const d = ctx.data as Row[], W = narrow ? 340 : 600, L = narrow ? 2 : 150, R = narrow ? 34 : 50, RH = narrow ? fillRow(ctx, 340, d.length, 30 + 58, 32, 48) : 21, top = 30, NO = narrow ? 14 : 0;
  const g = ctx.svg(W, top + d.length * RH + (narrow ? 58 : 34));
  const f = num(ctx, "flop"), pos = d.map((r) => r.flop).filter((v) => v > 0);
  // decades from the data: from the smallest value's decade (at least 1) to the largest's
  const e0 = Math.min(0, Math.floor(Math.log10(d3.min(pos) ?? 1))), e1 = Math.max(e0 + 1, Math.ceil(Math.log10(d3.max(pos) ?? 10)));
  const log = d3.scaleLog().domain([10 ** e0, 10 ** e1]).range([L, W - R]), lin = d3.scaleLinear().domain([0, 10 ** e1]).range([L, W - R]);
  const eStep = Math.max(1, Math.ceil((e1 - e0) / 9)), linE = e1 - 1; // log ticks every few decades; linear ticks in units of 10^(e1-1)
  let x: d3.ScaleLogarithmic<number, number> | d3.ScaleLinear<number, number> = log;
  const axis = g.append("g");
  const drawAxis = () => { axis.selectAll("*").remove();
    const ticks = x === log ? d3.range(e0, e1 + 1, eStep).map((e) => 10 ** e) : [0, 0.25, 0.5, 0.75, 1].map((p) => p * 10 ** e1);
    const t = axis.selectAll("g").data(ticks).join("g").attr("transform", (v) => `translate(${x(Math.max(v, x === log ? 10 ** e0 : 0))},0)`);
    t.append("line").attr("y1", top - 6).attr("y2", top + d.length * RH).style("stroke", "var(--grid)");
    t.append("text").attr("class", "v").attr("y", top - 10).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)")
      .text((v) => (x === log ? (Math.round(Math.log10(v)) === 0 ? "1" : `10${sup(Math.round(Math.log10(v)))}`) : !v ? "0" : linE <= 3 ? f.short(v) : `${+(v / 10 ** linE).toPrecision(3)}×10${sup(linE)}`)); };
  drawAxis();
  const row = g.selectAll("g.r").data(d).join("g").attr("class", "r").attr("transform", (_r, i) => `translate(0,${top + i * RH})`);
  row.append("text").attr("class", "lab").attr("x", narrow ? L : L - 44).attr("y", narrow ? 11 : RH / 2 + 4).attr("text-anchor", narrow ? "start" : "end").style("font-size", "11.5px").style("font-weight", 600).text((r) => r.system);
  row.append("text").attr("class", "v").attr("x", narrow ? W - R : L - 8).attr("y", narrow ? 11 : RH / 2 + 4).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text((r) => r.date.slice(0, 4));
  const bar = row.append("rect").attr("x", L).attr("y", 3 + NO).attr("height", RH - 6 - NO).attr("rx", 3).style("fill", (r) => ctx.ink(INK[era(r)])).attr("width", (r) => x(r.flop) - L);
  const val = row.append("text").attr("class", "v").attr("y", (RH + NO) / 2 + 4).style("font-size", "10px").attr("x", (r) => x(r.flop) + 5).text((r) => (r.flop < 1000 ? f.short(r.flop) : `10${sup(Math.round(Math.log10(r.flop)))}`));
  const info = (r: Row) => ({ label: `${r.system} (${r.date.slice(0, 4)})`, value: `${d3.format(".2~e")(r.flop).replace("e+", " × 10^").replace(/e-/, " × 10^-")}${f.word ? ` ${f.word}` : ""}`, note: `${d3.format(".2~s")(r.flop / d[0].flop).replace("G", " billion").replace("T", " trillion")} times ${d[0].system}` });
  bind(ctx, row, info, (r) => era(r) * 2);
  // key
  const key = g.append("g").attr("transform", `translate(${L},${top + d.length * RH + 22})`).selectAll("g").data(ERA).join("g").attr("transform", (_e, i) => `translate(${narrow ? i * 108 - L : i * 110},0)`);
  key.append("rect").attr("width", 10).attr("height", 10).attr("rx", 2).attr("y", -9).style("fill", (_e, i) => ctx.ink(INK[i]));
  key.append("text").attr("class", "lab").attr("x", 15).style("font-size", "11px").text((e) => e);
  g.append("text").attr("x", narrow ? 0 : W - 6).attr("y", top + d.length * RH + (narrow ? 44 : 22)).attr("text-anchor", narrow ? "start" : "end").style("font-size", "10px").text("training compute, FLOP");
  // the same bars on an ordinary axis: everything before 2020 vanishes
  const set = (s: typeof x) => { x = s; drawAxis(); bar.transition().duration(dur(ctx, 800)).ease(d3.easeCubicInOut).attr("width", (r) => Math.max(0.5, x(r.flop) - L));
    val.transition().duration(dur(ctx, 800)).attr("x", (r) => x(r.flop) + 5); ctx.sound.whoosh(); };
  const b1 = ctx.button("Log axis", (b) => { set(log); b.setAttribute("aria-pressed", "true"); b2.setAttribute("aria-pressed", "false"); }, true);
  const b2 = ctx.button("Linear axis", (b) => { set(lin); b.setAttribute("aria-pressed", "true"); b1.setAttribute("aria-pressed", "false"); }, false);
  ctx.play(d.length, (i) => { row.style("opacity", (_r, j) => (j <= i ? 1 : 0.2)); ctx.detail(info(d[i])); ctx.sound.play([Math.log10(d[i].flop)]); }, d.map((r) => r.system));
  ctx.onEnter(() => {
    bar.attr("width", 0).transition().delay((_r, i) => i * dur(ctx, 70)).duration(dur(ctx, 700)).ease(d3.easeCubicOut).attr("width", (r) => x(r.flop) - L);
    val.style("opacity", 0).transition().delay((_r, i) => i * dur(ctx, 70) + dur(ctx, 600)).style("opacity", 1);
    d3.timeout(() => ctx.sound.play(d.map((r) => Math.log10(r.flop))), dur(ctx, 200));
  });
};
export default render;
