import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint, afterText } from "../../../lib/kit";

type Dec = { decade: number; women: number; prizes: number };
type Data = { through?: number; all?: { women: number; prizes: number }; decades: Dec[] };

// A small round-shouldered figure, 12 wide and 20 tall, origin at its centre.
const FIG = "M0,-10a3.6,3.6 0 1,0 0.01,0Z M-6,10v-6.5a6,6 0 0 1 12,0v6.5Z";

const render: ChartRender = (ctx) => {
  const { through, decades } = ctx.data as Data;
  // the totals over every period: the data's own, else the periods summed
  const all = (ctx.data as Data).all ?? { women: d3.sum(decades, (d) => d.women), prizes: d3.sum(decades, (d) => d.prizes) };
  // the part and the rest (women / men in the example) and the verb between count and part ("went to") from meta.hints,
  // as they read mid-sentence; labels capitalise them
  const hs = (ctx.meta.hints ?? {}) as Record<string, any>, part = String(hs.part ?? "part"), rest = String(hs.rest ?? "rest"), cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  const went = hs.verb ? `${hs.verb} ${part}` : part, to = hs.verb ? `${String(hs.verb).split(" ").pop()} ${part}` : part; // "to women" in tooltips
  // periods are named by their own values: "1990s" when they are whole decades ten years apart, else the value itself
  const ps = decades.map((d) => d.decade), byTen = ps.length > 1 && ps.every((p, i) => p % 10 === 0 && (!i || p - ps[i - 1] === 10));
  const pName = (p: number) => (byTen ? `${p}s` : `${p}`), the = (p: number) => (byTen ? `the ${p}s` : `${p}`), ones = ps.length > 1 && ps.every((p, i) => !i || p - ps[i - 1] === 1);
  const each = byTen ? "decade" : ones ? "year" : "period";
  // phones (docs/mobile.md): the 100 figures on top of a 340-wide drawing, the number and the period strip under them
  const narrow = ctx.width < 520, oy = narrow ? 290 : 0, W = narrow ? 340 : 600, H = 330 + oy, cols = 10, sx = 26, sy = 29, gx = narrow ? 44 : 22, gy = narrow ? 8 : 30, g = ctx.svg(W, H);
  const per100 = (w: number, n: number) => (n ? Math.round((w / n) * 100) : 0);
  const f = num(ctx, "prizes"), of = f.word ? ` ${f.word}` : "", from0 = hint<number>(ctx, "from"), p0 = decades[0]?.decade, p1 = decades[1]?.decade ?? p0 + 1;
  // hints.from (1901 for the example) only while it falls inside the first period; "to" is the data's through, else its last period
  const from = from0 != null && from0 >= p0 && from0 < p1 ? from0 : p0, span = `${from} to ${through ?? pName(ps[ps.length - 1])}`;
  // 100 figures in a 10 × 10 block, filled row by row from the top left
  const cells = d3.range(100).map((k) => ({ k, x: gx + (k % cols) * sx, y: gy + Math.floor(k / cols) * sy }));
  const fig = g.append("g").selectAll("path").data(cells).join("path").attr("d", FIG).attr("transform", (c) => `translate(${c.x + 6},${c.y + 10})`);
  let n = per100(all.women, all.prizes), label = span;
  const paint = (ms: number) => fig.transition().duration(ms).delay((c) => (ms ? Math.abs(c.k - n) * 6 : 0)).style("fill", (c) => (c.k < n ? ctx.ink(0) : ctx.rest)).style("opacity", (c) => (c.k < n ? 1 : 0.6));
  fig.style("fill", (c) => (c.k < n ? ctx.ink(0) : ctx.rest)).style("opacity", (c) => (c.k < n ? 1 : 0.6));

  // the number, big
  const tx = narrow ? 8 : 310;
  const big = g.append("text").attr("class", "big").attr("x", tx).attr("y", oy + 78).style("font-size", "56px").text(`${n}`);
  const in100 = g.append("text").attr("class", "lab").attr("x", tx + 72).attr("y", oy + 62).style("font-size", "16px").style("font-weight", 600).text(`in 100${of}`);
  const what = g.append("text").attr("class", "lab").attr("x", tx + 72).attr("y", oy + 80).style("fill", "var(--muted)").text(`${went}, ${label}`);
  // the words sit just right of the number, further right as it gains digits
  // measured on the final number (the count tweens up to it), so the words never sit under its last digit
  const words = (_v: number) => afterText(big.node(), (x) => [in100, what].forEach((t) => t.attr("x", Math.max(tx + 72, x))), 14, 58); words(n);

  // periods as a strip of small columns: also the way to choose one; names every third (every one when few), and the last unless it would crowd
  const bx = d3.scaleBand<number>().domain(decades.map((d) => d.decade)).range([tx, W - 8]).padding(0.22), by = d3.scaleLinear().domain([0, d3.max(decades, (d) => per100(d.women, d.prizes)) || 1]).nice().range([oy + 272, oy + 140]);
  const col = g.append("g").selectAll("rect").data(decades).join("rect").attr("x", (d) => bx(d.decade)!).attr("width", bx.bandwidth()).attr("rx", 2)
    .attr("y", (d) => by(per100(d.women, d.prizes))).attr("height", (d) => by(0) - by(per100(d.women, d.prizes))).style("fill", ctx.rest);
  const stp = Math.max(decades.length > 8 ? 3 : 1, Math.ceil((decades.length * (d3.max(ps, (p) => pName(p).length)! * 6.2 + 6)) / (W - 8 - tx))), lastI = decades.length - 1;
  g.append("g").selectAll("text").data(decades.filter((_d, i) => i % stp === 0 || (i === lastI && lastI % stp > stp / 2))).join("text").attr("class", "v").attr("x", (d) => bx(d.decade)! + bx.bandwidth() / 2).attr("y", oy + 288)
    .attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text((d) => pName(d.decade));
  g.append("text").attr("class", "lab").attr("x", tx).attr("y", oy + 124).style("fill", "var(--muted)").text(`${cap(part)} per 100${of}, by ${each}`);
  const valTop = g.append("g").selectAll("text").data(decades).join("text").attr("class", "v").attr("x", (d) => bx(d.decade)! + bx.bandwidth() / 2).attr("y", (d) => by(per100(d.women, d.prizes)) - 4)
    .attr("text-anchor", "middle").style("font-size", "9px").style("fill", "var(--muted)").text((d) => per100(d.women, d.prizes));

  const show = (d: Dec | null) => {
    n = d ? per100(d.women, d.prizes) : per100(all.women, all.prizes); label = d ? the(d.decade) : span;
    big.text(`${n}`); what.text(`${went}, ${label}`); words(n);
    col.style("fill", (c) => (c === d ? ctx.ink(0) : ctx.rest)); valTop.style("fill", (c) => (c === d ? "var(--fg)" : "var(--muted)"));
    paint(dur(ctx, 300));
  };
  const info = (d: Dec) => ({ label: cap(the(d.decade)), value: `${f.short(d.women)} of ${f(d.prizes)} ${to}`, note: `${per100(d.women, d.prizes)} in 100` });
  bind(ctx, col, info, (d) => decades.indexOf(d) % 6);
  col.on("click.show", (_e, d) => show(d));
  bind(ctx, fig, (c) => (c.k < n ? { label: cap(part), value: `${n} in 100`, note: label } : { label: cap(rest), value: `${100 - n} in 100`, note: label }), (c) => (c.k < n ? 0 : 3));
  ctx.button("All years", () => show(null), undefined);
  ctx.play(decades.length, (i) => { show(decades[i]); ctx.sound.tick(); ctx.detail(info(decades[i])); }, decades.map((d) => pName(d.decade)));

  ctx.onEnter(() => {
    // all figures appear grey, then the part's share fills in, one figure at a time
    fig.style("fill", ctx.rest).style("opacity", 0).transition().duration(dur(ctx, 200)).delay((c) => c.k * 8).style("opacity", 0.6)
      .transition().duration(dur(ctx, 260)).delay((c) => (c.k < n ? 200 + c.k * 120 : 0)).style("fill", (c) => (c.k < n ? ctx.ink(0) : ctx.rest)).style("opacity", (c) => (c.k < n ? 1 : 0.6))
      .on("start", (c) => { if (c.k < n) ctx.sound.pop(c.k); });
    big.transition().delay(dur(ctx, 1000)).duration(dur(ctx, 120 * n)).tween("text", function () { const f = d3.interpolateRound(0, n); return (t) => { this.textContent = String(f(t)); }; });
    col.attr("y", by(0)).attr("height", 0).transition().duration(dur(ctx, 500)).delay((_d, i) => i * 50).attr("y", (d) => by(per100(d.women, d.prizes))).attr("height", (d) => by(0) - by(per100(d.women, d.prizes)));
  });
};
export default render;
