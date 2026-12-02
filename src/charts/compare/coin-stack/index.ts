import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, fillRow } from "../../../lib/kit";

type Row = { country: string; usd: number; year: number };

const render: ChartRender = (ctx) => {
  const D = (ctx.data as Row[]).slice().sort((a, b) => b.usd - a.usd);
  const tk = 1 / Math.sqrt(ctx.physics().gravity); // physics setting (meta.physics): stronger gravity, quicker drops
  // phones (docs/mobile.md): each stack lies on its side as a row, the country (and its coin count) above it, the amount at its end;
  // rows fill the height they are given
  const narrow = ctx.width < 520, RH = narrow ? fillRow(ctx, 340, D.length, 34, 54, 90) : 0, CL = 6;
  const W = narrow ? 340 : 600, H = narrow ? 28 + D.length * RH + 6 : 430, floor = 360, rx = narrow ? Math.min(20, (RH - 24) / 2) : 25, ry = narrow ? 4 : 7, t = 9.6, step = W / D.length;
  const g = ctx.svg(W, H), poorest = D[D.length - 1];
  const f = num(ctx, "usd");
  // one coin is a round amount (1, 2, 2.5 or 5 x a power of ten) so the tallest stack holds about 23 coins ($5,000 for the example)
  const raw = (D[0]?.usd || 1) / 23, p10 = 10 ** Math.floor(Math.log10(raw));
  const COIN = [1, 2, 2.5, 5, 10].map((m) => m * p10).find((v) => v >= raw * 0.98)!;
  // money under a million keeps every digit ($114,769); anything else uses the field's own short form
  const sym = f.format === "currency" ? f.short(0).replace("0", "") : "";
  const usd = (v: number) => (sym && Math.abs(v) < 1e6 && Math.abs(v) >= 1 ? sym + d3.format(",.6~r")(v) : f.short(v));

  g.append("text").attr("class", "lab").attr("x", 0).attr("y", 18).style("font-size", "11px").style("fill", "var(--muted)").text(`each coin is ${usd(COIN)}${sym || !f.word ? "" : " " + f.word}, ${D[0].year}`);
  if (!narrow) g.append("ellipse").attr("cx", W / 2).attr("cy", floor + ry + 2).attr("rx", W / 2 - 4).attr("ry", 5).style("fill", "var(--grid)");

  type Coin = { d: Row; j: number; f: number; cy: number };
  const coins = (d: Row): Coin[] => { const n = d.usd / COIN, whole = Math.floor(n), out: Coin[] = []; let cy = floor;
    for (let j = 0; j < Math.ceil(n); j++) { const f = j < whole ? 1 : n - whole; cy -= t * f; out.push({ d, j, f, cy }); } return out; };
  const stack = g.selectAll("g.s").data(D).join("g").attr("class", "s").attr("transform", (_d, i) => (narrow ? `translate(0,${28 + i * RH})` : `translate(${i * step + step / 2},0)`));
  const at = (c: Coin, off = 0) => (narrow ? `translate(${CL + floor - c.cy + off},${18 + (RH - 18) / 2}) rotate(90)` : `translate(0,${c.cy - off})`);
  const coin = stack.selectAll("g.c").data(coins).join("g").attr("class", "c").attr("transform", (c) => at(c));
  if (narrow) stack.append("rect").attr("width", W).attr("height", RH).style("fill", "transparent").lower();
  // side band, top face, embossed rim
  coin.append("path").attr("d", (c) => `M${-rx},0 L${-rx},${t * c.f} A${rx},${ry} 0 0 0 ${rx},${t * c.f} L${rx},0 Z`).style("fill", ctx.ink(0));
  coin.append("path").attr("d", (c) => `M${-rx},0 L${-rx},${t * c.f} A${rx},${ry} 0 0 0 ${rx},${t * c.f} L${rx},0 Z`).style("fill", "var(--fg)").style("fill-opacity", 0.22).style("stroke", "var(--surface)").attr("stroke-width", 0.8).style("stroke-opacity", 0.7);
  coin.append("ellipse").attr("rx", rx).attr("ry", ry).style("fill", ctx.ink(0));
  coin.append("ellipse").attr("rx", rx - 5).attr("ry", ry - 2).style("fill", "none").style("stroke", "var(--surface)").attr("stroke-width", 1).style("opacity", 0.45);
  const top = (d: Row) => floor - (d.usd / COIN) * t - ry;
  if (narrow) {
    stack.append("text").attr("class", "v").attr("x", (d) => CL + (d.usd / COIN) * t + ry + 6).attr("y", 18 + (RH - 18) / 2 + 4).style("font-size", "12px").style("font-weight", 700).text((d) => usd(d.usd));
    const nm = stack.append("text").attr("class", "lab").attr("x", 2).attr("y", 13).style("font-size", "12px").style("font-weight", 600).text((d) => d.country);
    nm.append("tspan").attr("class", "v").style("font-weight", 400).style("fill", "var(--muted)").text((d) => `  ${(d.usd / COIN).toFixed(d.usd / COIN < 10 ? 1 : 0)} coins`);
  } else {
  stack.append("text").attr("class", "v").attr("text-anchor", "middle").attr("y", (d) => top(d) - 8).style("font-size", "11.5px").style("font-weight", 700).text((d) => usd(d.usd));
  stack.append("text").attr("class", "lab").attr("text-anchor", "middle").attr("y", floor + 30).style("font-size", "11.5px").style("font-weight", 600)
    .each(function (d) { const w = d.country.split(" "), s = d3.select(this); if (w.length > 1) { s.append("tspan").attr("x", 0).text(w[0]); s.append("tspan").attr("x", 0).attr("dy", 13).text(w.slice(1).join(" ")); } else s.text(d.country); });
  stack.append("text").attr("class", "v").attr("text-anchor", "middle").attr("y", (d) => floor + (d.country.includes(" ") ? 60 : 46)).style("font-size", "10.5px").style("fill", "var(--muted)").text((d) => `${(d.usd / COIN).toFixed(d.usd / COIN < 10 ? 1 : 0)} coins`);
  }
  const info = (d: Row) => ({ label: `${d.country}, ${d.year}`, value: sym ? usd(d.usd) : f(d.usd), note: d === poorest ? `${(d.usd / COIN).toFixed(2)} of a coin` : `${(d.usd / poorest.usd).toFixed(0)} times ${poorest.country}` });
  bind(ctx, stack, info, (d) => D.indexOf(d));
  ctx.play(D.length, (i) => { stack.style("opacity", (_d, j) => (j === i ? 1 : 0.3)); ctx.detail(info(D[i])); ctx.sound.tick(); }, D.map((d) => d.country));

  // coins drop onto every stack at once, one by one
  ctx.onEnter(() => {
    const per = 90 * tk;
    coin.attr("transform", (c) => at(c, 160)).style("opacity", 0)
      .transition().delay((c) => c.j * per).duration(0).style("opacity", 1)
      .transition().duration(dur(ctx, 260 * tk)).ease(d3.easeBounceOut).attr("transform", (c) => at(c))
      .on("end", (c) => { if (c.d === D[0] && c.j % 2 === 0) ctx.sound.plink(0.25 + c.j / 40); });
    stack.selectAll("text.v").style("opacity", 0).transition().delay((d: any) => Math.ceil(d.usd / COIN) * per + 200).duration(300).style("opacity", 1);
  });
};
export default render;
