import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num } from "../../../lib/kit";

type Year = { year: number; world: number; [place: string]: number };
type Data = { years: number[]; rows: Year[] };
const PER = 9, SP = 14;

const render: ChartRender = (ctx) => {
  const D = ctx.data as Data;
  // the places are the rows' own keys (up to four), besides the year and the world total
  const PLACES = Object.keys(D.rows[0]).filter((k) => k !== "year" && k !== "world").slice(0, 4);
  const f = num(ctx, "world"), desc = (ctx.meta.fields.find((fl) => fl.name === "rows.world")?.description) || "total";
  // one dot = a round 1, 2 or 5 × 10ⁿ, so the biggest block holds at most about 60 dots
  const maxV = d3.max(D.rows, (r) => d3.max(PLACES, (p) => r[p])) || 1, step = maxV / 60, e = 10 ** Math.floor(Math.log10(step));
  const UNIT = [1, 2, 5, 10].map((m) => m * e).find((u) => u >= step)!;
  // phones (docs/mobile.md): the blocks two to a row on a 340-wide drawing, the key under the caption
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, BW = PER * SP, nc = narrow ? Math.min(2, PLACES.length) : PLACES.length, GAP = (W - nc * BW) / Math.max(1, nc - 1);
  const tall = Math.ceil((maxV / UNIT) / PER) * SP, base = narrow ? 92 + tall : 214, rowH = tall + 58, nr = Math.ceil(PLACES.length / nc), g = ctx.svg(W, base + 46 + (nr - 1) * rowH);
  let yi = D.rows.length - 1;
  const n = (p: string, i = yi) => Math.round(D.rows[i][p] / UNIT);
  const big = g.append("text").attr("class", "big").attr("x", 0).attr("y", 34).style("font-size", "34px");
  const cap = g.append("text").attr("class", "lab").attr("x", 0).attr("y", 54).style("font-size", "12px");
  // one block per place; dots stack up from the floor, nine to a row
  const blocks = g.selectAll("g.b").data(PLACES).join("g").attr("class", "b").attr("transform", (_p, i) => `translate(${(i % nc) * (BW + GAP)},${Math.floor(i / nc) * rowH})`);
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
    cnt.text((p) => f.short(n(p) * UNIT));
    const w = D.rows[yi].world;
    big.text(f(Math.round(w / UNIT) * UNIT)); cap.text(`${desc}, ${D.rows[yi].year}`);
  };
  draw();
  // hover reads the whole block, not a single dot
  bind(ctx, blocks, (p) => ({ label: `${p}, ${D.rows[yi].year}`, value: f(D.rows[yi][p]), note: `${Math.round((D.rows[yi][p] / D.rows[yi].world) * 100)} in every 100 of the ${desc}; ${n(p)} dots` }), (p) => PLACES.indexOf(p));
  g.append("g").attr("transform", narrow ? `translate(0,74)` : `translate(${W - 4},30)`).call((k) => { const kt = k.append("text").attr("text-anchor", narrow ? "start" : "end").attr("x", narrow ? 16 : 0).style("font-size", "11px").text(`= ${f(UNIT)} (rounded)`);
    const tw = (kt.node() as SVGTextElement).getComputedTextLength?.() || 140; k.append("circle").attr("cx", narrow ? 5 : -tw - 9).attr("cy", -4).attr("r", 5.2).style("fill", "var(--muted)"); });
  ctx.play(D.years.length, (i) => { yi = i; draw(dur(ctx, 500)); ctx.sound.tick(); ctx.detail({ label: `${D.years[i]}`, value: f(D.rows[i].world), note: PLACES.map((p) => `${p} ${f.short(n(p, i) * UNIT)}`).join(" · ") }); }, D.years.map(String));
  ctx.onEnter(() => {
    // the fleet fills up year by year, ending at today
    if (ctx.reduced) return;
    D.years.forEach((_y, i) => d3.timeout(() => { yi = i; draw(260); }, i * 260));
    ctx.sound.whoosh();
  });
};
export default render;
