import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Stage = { stage: string; count: number; detail: string; lost: string };
type Planet = { name: string; radius: number; insolation: number; periodDays: number };
type Data = { stages: Stage[]; planets: Planet[] };

const render: ChartRender = (ctx) => {
  const D = ctx.data as Data, S = D.stages, W = 600, row = 76, top = 8, barH = 30, cx = W / 2;
  const H = top + S.length * row + 60, g = ctx.svg(W, H);
  const w = d3.scaleLinear().domain([0, S[0].count]).range([0, W - 40]);
  const bw = (s: Stage) => Math.max(3, w(s.count));
  const yBar = (i: number) => top + i * row + 26;
  // the narrowing pipe between stages, with what was lost
  const conn = g.append("g").selectAll("path").data(S.slice(1)).join("path").attr("d", (s, i) => { const a = bw(S[i]) / 2, b = bw(s) / 2, y0 = yBar(i) + barH, y1 = yBar(i + 1);
    return `M${cx - a},${y0}C${cx - a},${(y0 + y1) / 2} ${cx - b},${(y0 + y1) / 2} ${cx - b},${y1}H${cx + b}C${cx + b},${(y0 + y1) / 2} ${cx + a},${(y0 + y1) / 2} ${cx + a},${y0}Z`; })
    .style("fill", ctx.ink(0)).style("opacity", 0.12);
  const rowG = g.selectAll("g.r").data(S).join("g").attr("class", "r");
  rowG.append("text").attr("class", "lab").attr("x", 20).attr("y", (_s, i) => yBar(i) - 8).style("font-weight", 700).style("font-size", "13px").text((s) => s.stage);
  rowG.append("text").attr("class", "v").attr("x", W - 20).attr("y", (_s, i) => yBar(i) - 8).attr("text-anchor", "end").style("font-size", "13px").style("font-weight", 700).text((s) => d3.format(",")(s.count));
  const bar = rowG.append("rect").attr("x", (s) => cx - bw(s) / 2).attr("y", (_s, i) => yBar(i)).attr("width", bw).attr("height", barH).attr("rx", 4).style("fill", (_s, i) => (i === S.length - 1 ? ctx.ink(2) : ctx.ink(0)));
  // what fell out, on the right of each pipe
  rowG.filter((_s, i) => i > 0).append("text").attr("class", "lab").attr("x", W - 20).attr("y", (_s, i) => yBar(i + 1) - 30).attr("text-anchor", "end").style("font-size", "11px").style("fill", "var(--muted)")
    .style("paint-order", "stroke").style("stroke", "var(--surface)").attr("stroke-width", 3)
    .text((s, i) => `−${d3.format(",")(S[i].count - s.count)} ${s.lost}`);
  // the share left of the first stage, inside or beside the bar
  rowG.append("text").attr("class", "v").attr("x", (s) => (bw(s) > 70 ? cx : cx + bw(s) / 2 + 8)).attr("y", (_s, i) => yBar(i) + barH / 2 + 4).attr("text-anchor", (s) => (bw(s) > 70 ? "middle" : "start"))
    .style("fill", (s) => (bw(s) > 70 ? "var(--surface)" : "var(--fg)")).style("font-size", "11px").text((s) => `${(s.count / S[0].count * 100).toFixed(s.count / S[0].count < 0.01 ? 1 : 0)}%`);

  // the ten survivors as little worlds, sized by radius (Earth = the ring)
  const pr = (rad: number) => 5 * rad, py = yBar(S.length - 1) + barH + 34, px = d3.scalePoint<string>().domain(D.planets.map((p) => p.name)).range([60, W - 60]);
  const planet = g.append("g").selectAll("g").data(D.planets).join("g").attr("transform", (p) => `translate(${px(p.name)},${py})`);
  planet.append("circle").attr("r", 5).style("fill", "none").style("stroke", "var(--muted)").attr("stroke-dasharray", "1.5 2");
  const pdot = planet.append("circle").attr("r", (p) => pr(p.radius)).style("fill", ctx.ink(2)).style("opacity", 0.9);
  planet.append("text").attr("class", "lab").attr("y", 20).attr("text-anchor", "middle").style("font-size", "9.5px").text((p) => p.name.replace("Kepler-", "K-"));
  g.append("path").attr("d", `M${cx},${yBar(S.length - 1) + barH} V${py - 12}`).style("stroke", ctx.ink(2)).attr("stroke-dasharray", "2 3");

  bind(ctx, rowG, (s) => ({ label: s.stage, value: `${d3.format(",")(s.count)} of ${d3.format(",")(S[0].count)}`, note: s.detail }), (s) => S.indexOf(s));
  bind(ctx, planet, (p) => ({ label: p.name, value: `${p.radius} × Earth's radius`, note: `${p.insolation} × Earth's sunlight · a year lasts ${p.periodDays} days` }), (p) => D.planets.indexOf(p) % 6);

  ctx.play(S.length, (i) => { rowG.style("opacity", (_s, j) => (j === i ? 1 : 0.3)); conn.style("opacity", (_s, j) => (j + 1 === i ? 0.3 : 0.06));
    ctx.detail({ label: S[i].stage, value: d3.format(",")(S[i].count), note: S[i].detail }); ctx.sound.tick(); }, S.map((s) => s.stage));

  ctx.onEnter(() => {
    bar.attr("x", cx).attr("width", 0).transition().duration(dur(ctx, 600)).delay((_s, i) => i * 260).ease(d3.easeCubicOut).attr("x", (s) => cx - bw(s) / 2).attr("width", bw)
      .on("start", () => ctx.sound.tick());
    conn.style("opacity", 0).transition().duration(dur(ctx, 500)).delay((_s, i) => 200 + i * 260).style("opacity", 0.12);
    pdot.attr("r", 0).transition().duration(dur(ctx, 500)).delay((_p, i) => 1400 + i * 70).ease(d3.easeBackOut.overshoot(2)).attr("r", (p) => pr(p.radius)).on("end", (_p, i) => { if (i === D.planets.length - 1) ctx.sound.chime(); });
  });
};
export default render;
