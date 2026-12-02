import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num } from "../../../lib/kit";

type Row = { thing: string; metres: number; asListed: string; description: string };

const SUP: Record<string, string> = { "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };
const pow = (e: number) => `10${String(e).split("").map((c) => SUP[c]).join("")}`;

const render: ChartRender = (ctx) => {
  const d = (ctx.data as Row[]).slice().sort((a, b) => a.metres - b.metres);
  // phones (docs/mobile.md): the view full width on a 340-wide drawing, and under it the ladder nine rungs at a time around
  // the thing in view (tap a rung to climb; Play reaches every one)
  const narrow = ctx.width < 520, K = Math.min(9, d.length), RW = 28, V = narrow ? 324 : 330, vx = 8, vy = 54;
  const W = narrow ? 340 : 600, H = narrow ? vy + V + 14 + K * RW : 470, g = ctx.svg(W, H).style("overflow", "hidden");
  const cx = vx + V / 2, cy = vy + V / 2, FILL = 0.62;
  const zOf = (i: number) => Math.log10(d[i].metres / FILL); // frame width (m) that makes item i fill 62% of the view
  const home = Math.max(0, d.findIndex((r) => /human/.test(r.thing)));
  let cur = home, z = zOf(home);
  // the viewport
  const id = `zl-${Math.round(Math.random() * 1e9)}`;
  g.append("clipPath").attr("id", id).append("rect").attr("x", vx).attr("y", vy).attr("width", V).attr("height", V).attr("rx", 14);
  g.append("rect").attr("x", vx).attr("y", vy).attr("width", V).attr("height", V).attr("rx", 14).style("fill", "var(--hl)").style("stroke", "var(--line)");
  const view = g.append("g").attr("clip-path", `url(#${id})`);
  const rings = view.selectAll("circle").data(d).join("circle").attr("cx", cx).style("fill", "none").attr("stroke-width", 1.6);
  const names = view.selectAll("text").data(d).join("text").attr("class", "lab").attr("x", cx).attr("text-anchor", "middle").style("font-size", "11px").style("paint-order", "stroke").style("stroke", "var(--hl)").style("stroke-width", "3px");
  // a scale bar: the largest power of ten that fits in a third of the view
  const bar = g.append("g").attr("transform", `translate(${vx + 14},${vy + V - 16})`);
  const barLine = bar.append("path").style("stroke", "var(--fg)").attr("stroke-width", 1.5).style("fill", "none");
  const barText = bar.append("text").attr("class", "v").attr("y", -6).style("font-size", "10.5px");
  const head = g.append("text").attr("class", "big").attr("x", vx).attr("y", 26).style("font-size", narrow ? "16px" : "20px");
  const sub = g.append("text").attr("class", "lab").attr("x", vx).attr("y", 44).style("font-size", "11.5px");
  const draw = () => {
    const mPerPx = Math.pow(10, z) / V;
    // every thing is a circle as wide as its length, all sitting on the same floor
    rings.attr("r", (r) => r.metres / mPerPx / 2).attr("cy", (r) => vy + V - 34 - r.metres / mPerPx / 2)
      .style("stroke", (_r, i) => (i === cur ? ctx.ink(0) : ctx.rest)).style("fill", (_r, i) => (i === cur ? ctx.ink(0) : "none")).style("fill-opacity", 0.14)
      .style("opacity", (r) => { const px = r.metres / mPerPx; return px < 0.6 || px > V * 40 ? 0 : 1; });
    names.attr("y", (r) => vy + V - 34 - r.metres / mPerPx - 5).text((r, i) => (i === cur || Math.abs(i - cur) === 1 ? r.thing : ""))
      .style("opacity", (r) => { const px = r.metres / mPerPx; return px > 14 && px < V * 0.92 ? 1 : 0; }).style("font-weight", (_r, i) => (i === cur ? 700 : 400));
    const e = Math.floor(Math.log10(mPerPx * V * 0.34)), len = Math.pow(10, e) / mPerPx;
    barLine.attr("d", `M0,-3V3M0,0H${len}M${len},-3V3`); barText.text(`${pow(e)} ${num(ctx, "metres").unit}`);
  };
  // the ladder: one rung per thing, smallest at the bottom
  const lx = narrow ? 8 : vx + V + 22, rowH = narrow ? RW : (H - 20) / d.length;
  const rung = g.append("g").selectAll("g").data(d).join("g").attr("transform", (_r, i) => `translate(${lx},${H - 14 - i * rowH})`);
  rung.append("rect").attr("x", -6).attr("y", -rowH + 3 + (narrow ? 6 : 0)).attr("width", W - lx).attr("height", rowH).attr("rx", 4).style("fill", "transparent");
  g.append("line").attr("x1", lx + 46).attr("x2", lx + 46).attr("y1", narrow ? vy + V + 12 : 8).attr("y2", H - 10).style("stroke", "var(--line)").attr("stroke-width", 2);
  const dot = rung.append("circle").attr("cx", 46).attr("cy", -4).attr("r", 3).style("fill", "var(--muted)");
  rung.append("text").attr("class", "v").attr("x", 38).attr("text-anchor", "end").style("font-size", "10px").text((r) => pow(Math.floor(Math.log10(r.metres) + 1e-9)));
  const rl = rung.append("text").attr("class", "lab").attr("x", 56).style("font-size", narrow ? "12px" : "10.5px").text((r) => r.thing);
  const mark = () => {
    if (narrow) { const s = Math.max(0, Math.min(d.length - K, cur - Math.floor(K / 2)));
      rung.style("display", (_r, i) => (i >= s && i < s + K ? null : "none")).attr("transform", (_r, i) => `translate(${lx},${H - 8 - (i - s) * rowH})`); } dot.style("fill", (_r, i) => (i === cur ? ctx.ink(0) : "var(--muted)")).attr("r", (_r, i) => (i === cur ? 5 : 3)); rl.style("font-weight", (_r, i) => (i === cur ? 700 : 400)).style("fill", (_r, i) => (i === cur ? "var(--fg)" : null)); };
  const say = (i: number) => { const r = d[i], prev = d[i - 1];
    head.text(`${r.thing}: ${r.asListed}`); sub.text(prev ? `${(r.metres / prev.metres).toFixed(r.metres / prev.metres < 10 ? 1 : 0)}× the ${prev.thing.replace(/^(A|The) /, "").toLowerCase()}` : "the smallest thing on this ladder");
    ctx.detail({ label: r.thing, value: `${r.asListed} (${r.metres.toExponential(2)} ${num(ctx, "metres").unit})`, note: r.description }); };
  const go = (i: number, ms = 900) => { const from = z, to = zOf(i); cur = i; mark(); say(i);
    if (!ms || ctx.reduced) { z = to; draw(); return; }
    g.interrupt().transition().duration(ms).ease(d3.easeCubicInOut).tween("zoom", () => (t) => { z = from + (to - from) * t; draw(); }); };
  draw(); mark(); say(cur);
  bind(ctx, rung, (r) => ({ label: r.thing, value: `${r.asListed} (${r.metres.toExponential(2)} ${num(ctx, "metres").unit})`, note: r.description }), (r) => d.indexOf(r) % 12);
  rung.on("click.go", (_e, r) => { go(d.indexOf(r)); ctx.sound.whoosh(); });
  bind(ctx, rings, (r) => ({ label: r.thing, value: r.asListed, note: r.description }), (r) => d.indexOf(r) % 12);
  ctx.play(d.length, (i) => go(i, 650), d.map((r) => r.thing));
  // on arrival: zoom out from a water molecule to a person
  let timer = 0;
  ctx.onEnter(() => { if (ctx.reduced) return; z = zOf(0); draw(); timer = window.setTimeout(() => go(home, dur(ctx, 2600)), 200); });
  return () => { clearTimeout(timer); g.interrupt(); };
};
export default render;
