import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Row = { year: number; share: number };

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[], last = d[d.length - 1], first = d[0];
  const W = 600, H = 340, cx = 165, cy = 165, R = 128, T = 26, g = ctx.svg(W, H);
  const arc = d3.arc<number>().innerRadius(R - T).outerRadius(R).startAngle(0).cornerRadius(T / 2).endAngle((v) => (v / 100) * Math.PI * 2);
  const ring = g.append("g").attr("transform", `translate(${cx},${cy})`);
  ring.append("circle").attr("r", R - T / 2).style("fill", "none").style("stroke", ctx.rest).attr("stroke-width", T).style("opacity", 0.55);
  // quarter marks around the track
  ring.selectAll("line").data([0, 25, 50, 75]).join("line").attr("x1", 0).attr("x2", 0).attr("y1", -R - 4).attr("y2", -R - 10).attr("transform", (v) => `rotate(${v * 3.6})`).style("stroke", "var(--muted)");
  const fill = ring.append("path").datum(last.share).attr("d", arc).style("fill", ctx.ink(0));
  const big = ring.append("text").attr("class", "big").attr("text-anchor", "middle").attr("y", 14).style("font-size", "46px").text(`${last.share.toFixed(1)}%`);
  const yr = ring.append("text").attr("class", "lab").attr("text-anchor", "middle").attr("y", 40).text(`of people online, ${last.year}`);

  // the story beside the ring
  const tx = 330;
  g.append("text").attr("class", "lab").attr("x", tx).attr("y", 58).style("font-size", "15px").style("font-weight", 600).text("Almost three in four people");
  g.append("text").attr("class", "lab").attr("x", tx).attr("y", 78).style("font-size", "15px").style("font-weight", 600).text("now use the internet");
  g.append("text").attr("class", "lab").attr("x", tx).attr("y", 104).style("fill", "var(--muted)").text(`${first.share}% in ${first.year} → ${last.share}% in ${last.year}`);

  // every year as a small bar: also a way to pick the year the ring shows
  const bx = d3.scaleBand<number>().domain(d.map((r) => r.year)).range([tx, W - 8]).padding(0.25), by = d3.scaleLinear().domain([0, 100]).range([290, 150]);
  const bars = g.append("g").selectAll("rect").data(d).join("rect").attr("x", (r) => bx(r.year)!).attr("width", bx.bandwidth()).attr("y", (r) => by(r.share)).attr("height", (r) => by(0) - by(r.share)).attr("rx", 2)
    .style("fill", (r) => (r === last ? ctx.ink(0) : ctx.rest));
  g.append("line").attr("x1", tx).attr("x2", W - 8).attr("y1", by(50)).attr("y2", by(50)).style("stroke", "var(--muted)").attr("stroke-dasharray", "2 4");
  g.append("text").attr("class", "v").attr("x", W - 8).attr("y", by(50) - 5).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text("half the world");
  g.append("g").selectAll("text").data([first.year, 2015, last.year]).join("text").attr("class", "v").attr("x", (y) => bx(y)! + bx.bandwidth() / 2).attr("y", 308).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text((y) => y);

  let shown = last.share;
  const show = (r: Row, ms: number) => {
    const from = shown; shown = r.share;
    bars.style("fill", (b) => (b === r ? ctx.ink(0) : ctx.rest));
    const tr = fill.transition().duration(ms).ease(d3.easeCubicInOut).attrTween("d", () => { const f = d3.interpolate(from, r.share); return (t) => arc(f(t))!; });
    big.transition().duration(ms).tween("text", function () { const f = d3.interpolate(from, r.share); return (t) => { this.textContent = `${f(t).toFixed(1)}%`; }; });
    yr.text(`of people online, ${r.year}`);
    return tr;
  };
  const info = (r: Row) => ({ label: `${r.year}`, value: `${r.share}% of people used the internet`, note: r.share >= 50 ? "more than half the world" : "less than half the world" });
  bind(ctx, bars, info, (r) => Math.round(r.share / 10));
  bars.on("click.show", (_e, r) => show(r, dur(ctx, 500)));
  bind(ctx, fill, () => info(d.find((r) => r.share === shown) || last));
  ctx.play(d.length, (i) => { show(d[i], dur(ctx, 380)); ctx.sound.tick(); ctx.detail(info(d[i])); }, d.map((r) => `${r.year}`));

  ctx.onEnter(() => {
    // the ring sweeps from empty to today, counting up; a chime when it lands
    shown = 0; fill.attr("d", arc(0)!); big.text("0%");
    show(last, dur(ctx, 1600)).on("end.s", () => ctx.sound.chime());
    bars.attr("y", by(0)).attr("height", 0).transition().duration(dur(ctx, 500)).delay((_r, i) => i * 45).attr("y", (r) => by(r.share)).attr("height", (r) => by(0) - by(r.share));
  });
};
export default render;
