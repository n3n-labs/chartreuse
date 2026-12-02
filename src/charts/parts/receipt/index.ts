import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint } from "../../../lib/kit";

type Row = { sector: string; tonnes: number; year: number };

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[], total = d3.sum(d, (r) => r.tonnes), year = d[0].year;
  // phones (docs/mobile.md): the receipt takes the full 340-wide drawing
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, px = narrow ? 4 : 104, pw = narrow ? 332 : 392, lh = 25, head = 96, H = head + d.length * lh + 150, g = ctx.svg(W, H);
  const f = num(ctx, "tonnes");
  // the example prints billions of tonnes with a "BN T CO₂e" column head; that only applies while the field is still tonnes
  const sc = f.unit === "tonnes" ? hint<number>(ctx, "scale") : undefined, col = sc ? hint<string>(ctx, "column") : undefined;
  const gt = (t: number) => (sc ? (t / sc).toFixed(2) : f.short(t));
  const bottom = H - 12;
  // the paper, with a torn zigzag foot
  const zig = d3.range(0, pw + 1, 12).map((x, i) => `${px + x},${bottom - (i % 2 ? 0 : 7)}`).reverse().join(" L");
  const paper = g.append("path").attr("d", `M${px},4 L${px + pw},4 L${px + pw},${bottom - 7} L${zig} Z`).style("fill", "var(--raise)").style("stroke", "var(--line)");
  const mono = (sel: d3.Selection<SVGTextElement, any, any, any>, size = 12) => sel.attr("class", "v").style("font-size", `${size}px`);
  const tx = px + 22, tr = px + pw - 22;
  const hdr = g.append("g");
  mono(hdr.append("text").attr("x", px + pw / 2).attr("y", 34).attr("text-anchor", "middle"), 15).style("font-weight", 700).style("letter-spacing", "0.18em").text(hint<string>(ctx, "header") ?? "RECEIPT");
  mono(hdr.append("text").attr("x", px + pw / 2).attr("y", 54).attr("text-anchor", "middle"), 11).style("fill", "var(--muted)").text(`${hint<string>(ctx, "what") ?? "Total"}, ${year}`);
  mono(hdr.append("text").attr("x", tx).attr("y", head - 12), 10).style("fill", "var(--muted)").text("ITEM");
  mono(hdr.append("text").attr("x", tr).attr("y", head - 12).attr("text-anchor", "end"), 10).style("fill", "var(--muted)").text(col ?? (f.word || f.unit || "amount").toUpperCase());
  hdr.append("line").attr("x1", tx).attr("x2", tr).attr("y1", head - 4).attr("y2", head - 4).style("stroke", "var(--muted)").attr("stroke-dasharray", "3 3");

  // one line per sector: name, dot leader, amount, and a thin bar for its share
  const line = g.selectAll("g.li").data(d).join("g").attr("class", "li").attr("transform", (_r, i) => `translate(0,${head + 16 + i * lh})`);
  line.append("rect").attr("x", tx - 8).attr("y", -14).attr("width", pw - 28).attr("height", lh - 2).attr("rx", 3).style("fill", "transparent");
  const name = mono(line.append("text").attr("x", tx), 12).text((r) => r.sector);
  mono(line.append("text").attr("x", tr).attr("text-anchor", "end"), 12).style("font-weight", 600).text((r) => gt(r.tonnes));
  line.each(function () { const l = d3.select(this), nw = (l.select("text").node() as SVGTextElement).getComputedTextLength?.() || 180;
    l.append("line").attr("x1", tx + nw + 6).attr("x2", tr - 46).attr("y1", -3).attr("y2", -3).style("stroke", "var(--muted)").attr("stroke-dasharray", "1 4").style("opacity", 0.7); });
  void name;
  const bar = line.append("rect").attr("x", tx).attr("y", 3).attr("height", 3).attr("rx", 1.5).attr("width", (r) => (r.tonnes / d[0].tonnes) * 120).style("fill", (_r, i) => (i === 0 ? ctx.ink(0) : ctx.rest));

  // the total
  const ty = head + 16 + d.length * lh + 6;
  g.append("line").attr("x1", tx).attr("x2", tr).attr("y1", ty).attr("y2", ty).style("stroke", "var(--fg)").attr("stroke-width", 1.5);
  const totG = g.append("g").attr("transform", `translate(0,${ty + 32})`);
  mono(totG.append("text").attr("x", tx), 16).style("font-weight", 700).text("TOTAL");
  const totV = mono(totG.append("text").attr("x", tr).attr("text-anchor", "end"), 22).style("font-weight", 700).text(gt(total));
  mono(totG.append("text").attr("x", tx).attr("y", 24), 10).style("fill", "var(--muted)").text(`${(d[0].tonnes / total * 100).toFixed(0)}% of the bill is ${d[0].sector.toLowerCase()}`);
  mono(g.append("text").attr("x", px + pw / 2).attr("y", bottom - 22).attr("text-anchor", "middle"), 10).style("fill", "var(--muted)").style("letter-spacing", "0.12em").text("NO REFUNDS · KEEP FOR YOUR RECORDS");

  const info = (r: Row) => ({ label: r.sector, value: f(r.tonnes), note: `${(r.tonnes / total * 100).toFixed(1)}% of the ${year} total` });
  bind(ctx, line, info, (r) => d.indexOf(r));
  const hl = line.select("rect");
  line.on("pointerenter.h", function () { d3.select(this).select("rect").style("fill", "var(--hl)"); }).on("pointerleave.h", function () { d3.select(this).select("rect").style("fill", "transparent"); });
  ctx.play(d.length, (i) => { hl.style("fill", (_r, j) => (j === i ? "var(--hl)" : "transparent")); ctx.detail(info(d[i])); }, d.map((r) => r.sector));

  ctx.onEnter(() => {
    // the till prints: lines appear one by one, then the total adds up
    const step = 170;
    paper.style("opacity", 0).transition().duration(dur(ctx, 250)).style("opacity", 1);
    line.style("opacity", 0).transition().duration(dur(ctx, 120)).delay((_r, i) => 300 + i * step).style("opacity", 1).on("start", () => ctx.sound.tick());
    bar.attr("width", 0).transition().duration(dur(ctx, 400)).delay((_r, i) => 340 + i * step).attr("width", (r) => (r.tonnes / d[0].tonnes) * 120);
    totG.style("opacity", 0).transition().delay(300 + d.length * step).duration(dur(ctx, 200)).style("opacity", 1).on("start", () => ctx.sound.chime());
    totV.transition().delay(300 + d.length * step).duration(dur(ctx, 700)).tween("text", function () { const f = d3.interpolate(0, total); return (t) => { this.textContent = gt(f(t)); }; });
  });
};
export default render;
