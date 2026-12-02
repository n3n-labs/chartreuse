import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Row = { system: string; date: string; flop: number };
const sup = (n: number) => String(n).split("").map((c) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[+c]).join("");
const ERA = ["before 2000", "2000–2019", "2020 on"], era = (r: Row) => (+r.date.slice(0, 4) < 2000 ? 0 : +r.date.slice(0, 4) < 2020 ? 1 : 2), INK = [1, 2, 0];

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[], W = ctx.width < 520 ? 340 : 600, // phones (docs/mobile.md): a 340-wide drawing
    L = 150, R = 50, RH = 21, top = 30, g = ctx.svg(W, top + d.length * RH + 34);
  const log = d3.scaleLog().domain([1, 1e27]).range([L, W - R]), lin = d3.scaleLinear().domain([0, 1e27]).range([L, W - R]);
  let x: d3.ScaleLogarithmic<number, number> | d3.ScaleLinear<number, number> = log;
  const axis = g.append("g");
  const drawAxis = () => { axis.selectAll("*").remove();
    const ticks = x === log ? d3.range(0, 28, W < 600 ? 6 : 3).map((e) => 10 ** e) : [0, 2.5e26, 5e26, 7.5e26, 1e27];
    const t = axis.selectAll("g").data(ticks).join("g").attr("transform", (v) => `translate(${x(Math.max(v, x === log ? 1 : 0))},0)`);
    t.append("line").attr("y1", top - 6).attr("y2", top + d.length * RH).style("stroke", "var(--grid)");
    t.append("text").attr("class", "v").attr("y", top - 10).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)")
      .text((v) => (x === log ? `10${sup(Math.round(Math.log10(v)))}` : v ? `${v / 1e26}×10²⁶` : "0")); };
  drawAxis();
  const row = g.selectAll("g.r").data(d).join("g").attr("class", "r").attr("transform", (_r, i) => `translate(0,${top + i * RH})`);
  row.append("text").attr("class", "lab").attr("x", L - 44).attr("y", RH / 2 + 4).attr("text-anchor", "end").style("font-size", "11.5px").style("font-weight", 600).text((r) => r.system);
  row.append("text").attr("class", "v").attr("x", L - 8).attr("y", RH / 2 + 4).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text((r) => r.date.slice(0, 4));
  const bar = row.append("rect").attr("x", L).attr("y", 3).attr("height", RH - 6).attr("rx", 3).style("fill", (r) => ctx.ink(INK[era(r)])).attr("width", (r) => x(r.flop) - L);
  const val = row.append("text").attr("class", "v").attr("y", RH / 2 + 4).style("font-size", "10px").attr("x", (r) => x(r.flop) + 5).text((r) => (r.flop < 1000 ? `${r.flop}` : `10${sup(Math.round(Math.log10(r.flop)))}`));
  const info = (r: Row) => ({ label: `${r.system} (${r.date.slice(0, 4)})`, value: `${d3.format(".2~e")(r.flop).replace("e+", " × 10^")} FLOP`, note: `${d3.format(".2~s")(r.flop / d[0].flop).replace("G", " billion").replace("T", " trillion")} times ${d[0].system}` });
  bind(ctx, row, info, (r) => era(r) * 2);
  // key
  const key = g.append("g").attr("transform", `translate(${L},${top + d.length * RH + 22})`).selectAll("g").data(ERA).join("g").attr("transform", (_e, i) => `translate(${i * 110},0)`);
  key.append("rect").attr("width", 10).attr("height", 10).attr("rx", 2).attr("y", -9).style("fill", (_e, i) => ctx.ink(INK[i]));
  key.append("text").attr("class", "lab").attr("x", 15).style("font-size", "11px").text((e) => e);
  g.append("text").attr("x", W - 6).attr("y", top + d.length * RH + 22).attr("text-anchor", "end").style("font-size", "10px").text("training compute, FLOP");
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
