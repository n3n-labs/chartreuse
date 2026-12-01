import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Year = { year: number; world: number; [place: string]: number };
type Data = { years: number[]; rows: Year[] };
const PLACES = ["China", "Europe", "United States", "Rest of the world"], UNIT = 1e6, PER = 9, SP = 14;

const render: ChartRender = (ctx) => {
  const D = ctx.data as Data, W = 600, BW = PER * SP, GAP = (W - 4 * BW) / 3, base = 214, g = ctx.svg(W, base + 46);
  let yi = D.rows.length - 1;
  const n = (p: string, i = yi) => Math.round(D.rows[i][p] / UNIT);
  const big = g.append("text").attr("class", "big").attr("x", 0).attr("y", 34).style("font-size", "34px");
  const cap = g.append("text").attr("class", "lab").attr("x", 0).attr("y", 54).style("font-size", "12px");
  // one block per place; dots stack up from the floor, nine to a row
  const blocks = g.selectAll("g.b").data(PLACES).join("g").attr("class", "b").attr("transform", (_p, i) => `translate(${i * (BW + GAP)},0)`);
  blocks.append("line").attr("x1", 0).attr("x2", BW - 4).attr("y1", base + 4).attr("y2", base + 4).style("stroke", "var(--muted)");
  blocks.append("text").attr("class", "lab").attr("y", base + 22).style("font-size", "12px").style("font-weight", 600).text((p) => p);
  const cnt = blocks.append("text").attr("class", "v").attr("y", base + 37).style("font-size", "10.5px");
  const pos = (k: number) => [(k % PER) * SP + SP / 2 - 2, base - Math.floor(k / PER) * SP - SP / 2 + 2];
  const draw = (t = 0) => {
    blocks.each(function (p, bi) {
      const dots = d3.select(this).selectAll<SVGCircleElement, number>("circle").data(d3.range(n(p)), (k) => k as any);
      dots.join(
        (en) => en.append("circle").attr("cx", (k) => pos(k)[0]).attr("cy", (k) => pos(k)[1] - 40).attr("r", 5.2).style("fill", ctx.ink(bi)).style("opacity", 0)
          .call((s) => s.transition().delay((k) => (t ? (k % 30) * 18 : 0)).duration(t).ease(d3.easeBounceOut).attr("cy", (k) => pos(k)[1]).style("opacity", 1)),
        (up) => up,
        (ex) => ex.transition().duration(t / 2).style("opacity", 0).remove());
    });
    cnt.text((p) => `${n(p)} million`);
    const w = D.rows[yi].world;
    big.text(`${Math.round(w / UNIT)} million`); cap.text(`electric cars on the road worldwide in ${D.rows[yi].year}`);
  };
  draw();
  // hover reads the whole block, not a single dot
  bind(ctx, blocks, (p) => ({ label: `${p}, ${D.rows[yi].year}`, value: `${ctx.fmt(D.rows[yi][p])} electric cars`, note: `${(D.rows[yi][p] / D.rows[yi].world * 100).toFixed(0)}% of the world's; ${n(p)} dots` }), (p) => PLACES.indexOf(p));
  g.append("g").attr("transform", `translate(${W - 4},30)`).call((k) => { k.append("circle").attr("cx", -150).attr("cy", -4).attr("r", 5.2).style("fill", "var(--muted)");
    k.append("text").attr("text-anchor", "end").style("font-size", "11px").text("= 1 million cars (rounded)"); });
  ctx.play(D.years.length, (i) => { yi = i; draw(dur(ctx, 500)); ctx.sound.tick(); ctx.detail({ label: `${D.years[i]}`, value: `${ctx.fmt(D.rows[i].world)} electric cars`, note: PLACES.map((p) => `${p} ${n(p, i)}m`).join(" · ") }); }, D.years.map(String));
  ctx.onEnter(() => {
    // the fleet fills up year by year, ending at today
    if (ctx.reduced) return;
    D.years.forEach((_y, i) => d3.timeout(() => { yi = i; draw(260); }, i * 260));
    ctx.sound.whoosh();
  });
};
export default render;
