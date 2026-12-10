import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint, afterText } from "../../../lib/kit";

type F = { fate: string; tonnes: number };

const render: ChartRender = (ctx) => {
  const { year, fates } = ctx.data as { year: number; fates: F[] };
  const total = d3.sum(fates, (f) => f.tonnes), fm = num(ctx, "tonnes"), q = hint<string>(ctx, "question");
  let acc = 0; const segs = fates.map((f, i) => { const s = { ...f, i, share: f.tonnes / total, x0: acc / total }; acc += f.tonnes; return s; });
  // phones (docs/mobile.md): a 340-wide drawing, the note under the big number, the names as a key under the bar
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, L = narrow ? 4 : 20, R = narrow ? 4 : 20, BY = narrow ? 128 : 96, BH = narrow ? 84 : 74;
  const H = narrow ? BY + BH + 20 + fates.length * 24 : 250, g = ctx.svg(W, H);
  const x = d3.scaleLinear().domain([0, 1]).range([L, W - R]);
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  if (q && !narrow) g.append("text").attr("class", "lab").attr("x", L).attr("y", 24).style("font-size", "15px").style("font-weight", 600).style("fill", "var(--fg)").text(q);
  if (q && narrow) { const words = q.split(" "), cut = Math.ceil(words.length / 2), qt = g.append("text").attr("class", "lab").attr("x", L).attr("y", 20).style("font-size", "15px").style("font-weight", 600).style("fill", "var(--fg)");
    if (q.length > 40) { qt.append("tspan").attr("x", L).text(words.slice(0, cut).join(" ")); qt.append("tspan").attr("x", L).attr("dy", 19).text(words.slice(cut).join(" ")); } else qt.text(q); }
  const big = g.append("text").attr("class", "big").attr("x", L).attr("y", narrow ? 92 : 76).style("font-size", "44px").style("fill", ctx.ink(0)).text(pct(segs[0].share));
  const bigNote = g.append("text").attr("class", "lab").attr("x", L).attr("y", narrow ? 112 : 70).style("font-size", "13px").text(`${segs[0].fate.toLowerCase()}, of ${fm(total)} in ${year}`);
  if (!narrow) afterText(big.node(), (x) => bigNote.attr("x", x), 12, 84); // measured: "100%" at 44 px is wider than a fixed offset
  const bar = g.append("g").selectAll("g").data(segs).join("g");
  bar.append("rect").attr("x", (s) => x(s.x0) + 1).attr("y", BY).attr("width", (s) => Math.max(0, x(s.share) - L - 2)).attr("height", BH).attr("rx", 6).style("fill", (s) => ctx.ink(s.i));
  const val = bar.append("text").attr("class", "v").attr("x", (s) => x(s.x0) + 10).attr("y", BY + 30).style("font-size", "18px").style("font-weight", 700).style("fill", "var(--surface)").text((s) => pct(s.share));
  // names below, staggered so the narrow first segment never collides
  if (narrow) { bar.append("rect").attr("x", L).attr("y", (s) => BY + BH + 16 + s.i * 24).attr("width", 12).attr("height", 12).attr("rx", 3).style("fill", (s) => ctx.ink(s.i));
    bar.append("text").attr("class", "lab").attr("x", L + 20).attr("y", (s) => BY + BH + 26 + s.i * 24).style("font-size", "12px").text((s) => s.fate); }
  else bar.append("line").attr("x1", (s) => x(s.x0) + 10).attr("x2", (s) => x(s.x0) + 10).attr("y1", BY + BH).attr("y2", (s) => BY + BH + (s.i % 2 ? 34 : 14)).style("stroke", "var(--muted)").attr("stroke-width", 0.8);
  if (!narrow) bar.append("text").attr("class", "lab").attr("x", (s) => x(s.x0) + 14).attr("y", (s) => BY + BH + (s.i % 2 ? 38 : 18)).style("font-size", "12px").text((s) => s.fate);
  bind(ctx, bar, (s) => ({ label: s.fate, value: fm(s.tonnes), note: `${(s.share * 100).toFixed(1)}% of the total, ${year}` }), (s) => s.i);
  // the curtain
  const defs = g.append("defs"), pid = `rw-stripes-${Math.random().toString(36).slice(2, 7)}`;
  const pat = defs.append("pattern").attr("id", pid).attr("width", 12).attr("height", 12).attr("patternUnits", "userSpaceOnUse").attr("patternTransform", "rotate(35)");
  pat.append("rect").attr("width", 12).attr("height", 12).style("fill", "var(--raise)");
  pat.append("rect").attr("width", 5).attr("height", 12).style("fill", "var(--line)");
  const cur = g.append("g");
  const cloth = cur.append("rect").attr("y", BY - 8).attr("height", BH + 16).attr("rx", 8).style("fill", `url(#${pid})`).style("stroke", "var(--line)");
  const handle = cur.append("g").style("cursor", "ew-resize").style("touch-action", "none");
  handle.append("rect").attr("x", -9).attr("y", BY + BH / 2 - 22).attr("width", 18).attr("height", 44).attr("rx", 9).style("fill", "var(--fg)");
  [-3, 3].forEach((dx) => handle.append("line").attr("x1", dx).attr("x2", dx).attr("y1", BY + BH / 2 - 9).attr("y2", BY + BH / 2 + 9).style("stroke", "var(--paper)").attr("stroke-width", 1.5));
  const ask = cur.append("text").attr("class", "lab").attr("y", BY + BH / 2 + 5).attr("text-anchor", "middle").style("font-size", "14px").style("font-weight", 600).style("fill", "var(--fg)").style("pointer-events", "none").text("Drag to reveal →");
  let at = 0, chimed = false;
  const set = (p: number) => {
    at = Math.max(0, Math.min(1, p)); const px = x(at);
    cloth.attr("x", px).attr("width", Math.max(0, x(1) - px + 0)); handle.attr("transform", `translate(${px},0)`);
    ask.attr("x", (px + x(1)) / 2).style("opacity", at < 0.6 ? 1 : 0);
    const shown = segs.filter((s) => s.x0 + s.share * 0.5 <= at);
    val.style("opacity", (s) => (shown.includes(s) && (!narrow || x(s.share) - L > 46) ? 1 : 0));
    big.style("opacity", at >= segs[0].share ? 1 : 0); bigNote.style("opacity", at >= segs[0].share ? 1 : 0);
    if (at >= segs[0].share && !chimed) { chimed = true; ctx.sound.chime(); ctx.detail({ label: segs[0].fate, value: pct(segs[0].share), note: `${fm.short(segs[0].tonnes)} of ${fm(total)}, ${year}` }); }
    if (at < segs[0].share) chimed = false;
  };
  set(0); chimed = true; // the first draw stays silent
  handle.call(d3.drag<SVGGElement, unknown>().on("start", () => ctx.sound.whoosh()).on("drag", (e) => set(x.invert(e.x))) as any);
  const tw = document.createElement("i");
  const wipe = (to: number) => { ctx.sound.whoosh(); chimed = to === 0; const from = at; d3.select(tw).interrupt().transition().duration(dur(ctx, 1400)).ease(d3.easeCubicInOut).tween("w", () => (t: number) => set(from + (to - from) * t)); if (ctx.reduced) set(to); };
  ctx.button("Reveal", () => wipe(1));
  ctx.button("Close", () => { wipe(0); ctx.detail(null); });
  ctx.onEnter(() => { handle.transition().delay(dur(ctx, 400)).duration(dur(ctx, 300)).attr("transform", `translate(${x(0.04)},0)`).transition().duration(dur(ctx, 300)).attr("transform", `translate(${x(0)},0)`); });
};
export default render;
