import * as d3 from "d3";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, dur, num, fillRow } from "../../../lib/kit";

const onInk = (ctx: Ctx, i: number) => { const t = ctx.tokens, fgDark = d3.lab(t.fg).l < d3.lab(t.paper).l; const dark = fgDark ? "var(--fg)" : "var(--paper)", light = fgDark ? "var(--paper)" : "var(--fg)"; return d3.lab(t[`ink${i}`] || t.fg).l > 60 ? dark : light; };
type Level = { level: string; km3: number; otherKm3?: number; otherNote?: string };

const render: ChartRender = (ctx) => {
  const d = ctx.data as Level[], f = num(ctx, "km3");
  // phones (docs/mobile.md): the square full width on a 340-wide drawing, the ladder of levels under it
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, x0 = narrow ? 8 : 16, y0 = 20, S = narrow ? 324 : 330, base = y0 + S;
  const LH = narrow ? fillRow(ctx, W, d.length, base + 26, 58, 80) : 66, H = narrow ? base + 26 + d.length * LH : 372, g = ctx.svg(W, H);
  const side = d.map((l) => S * Math.sqrt(l.km3 / d[0].km3));
  const pctOf = (i: number) => (i === 0 ? 100 : (d[i].km3 / d[i - 1].km3) * 100);
  const pctTxt = (p: number) => (p >= 10 ? p.toFixed(0) : p >= 1 ? p.toFixed(1) : p.toPrecision(2)) + "%";
  const uid = Math.random().toString(36).slice(2, 7);
  g.append("clipPath").attr("id", `ns-${uid}`).append("rect").attr("x", x0).attr("y", y0).attr("width", S).attr("height", S).attr("rx", 6);
  const frame = g.append("g").attr("clip-path", `url(#ns-${uid})`);
  const zoomG = frame.append("g");
  const sq = zoomG.selectAll("rect").data(d).join("rect").attr("x", x0).attr("y", (_l, i) => base - side[i]).attr("width", (_l, i) => side[i]).attr("height", (_l, i) => side[i])
    .style("fill", (_l, i) => ctx.ink(i)).style("stroke", "var(--surface)").attr("stroke-width", 1.5).attr("vector-effect", "non-scaling-stroke");
  // the label for the square inside the current one, in screen space so it stays readable at any zoom
  const inner = g.append("g").style("pointer-events", "none");
  const innerName = inner.append("text").attr("class", "lab").style("font-weight", 700);
  const innerPct = inner.append("text").attr("class", "big").style("font-size", "22px");
  const here = g.append("text").attr("class", "lab").attr("x", x0 + 12).attr("y", y0 + 22).style("font-weight", 700).style("pointer-events", "none");
  const hereV = g.append("text").attr("class", "v").attr("x", x0 + 12).attr("y", y0 + 38).style("font-size", "11px").style("pointer-events", "none");

  // the ladder of levels on the right: also the way to zoom
  const px = narrow ? x0 + 8 : x0 + S + 26;
  const step = g.append("g").selectAll("g").data(d).join("g").attr("transform", (_l, i) => `translate(${px},${(narrow ? base + 34 : y0 + 14) + i * LH})`).style("cursor", "pointer");
  step.append("rect").attr("x", -8).attr("y", -16).attr("width", W - px).attr("height", 58).attr("rx", 8).style("fill", "transparent");
  step.append("rect").attr("width", 12).attr("height", 12).attr("rx", 3).attr("y", -10).style("fill", (_l, i) => ctx.ink(i));
  step.append("text").attr("class", "lab").attr("x", 20).style("font-weight", 600).text((l) => l.level);
  step.append("text").attr("class", "v").attr("x", 20).attr("y", 17).style("font-size", "11px").text((l) => f(l.km3));
  step.append("text").attr("class", "lab").attr("x", 20).attr("y", 33).style("font-size", "11px").style("fill", "var(--muted)").text((l, i) => (i ? `${pctTxt(pctOf(i))} of the one above` : "the whole"));

  let cur = 0, z = 1;
  const place = (zz: number, k: number) => {
    zoomG.attr("transform", `translate(${x0},${base}) scale(${zz}) translate(${-x0},${-base})`);
    if (k >= 0 && k + 1 < d.length) { const s = side[k + 1] * zz;
      // phones: when the name would run past the edge, it sits inside the inner square's top instead
      const inside = narrow && x0 + s + 10 + Math.max(d[k + 1].level.length * 7.4, 100) > W, ix = inside ? x0 + 8 : x0 + s + 10, iy = inside ? base - s + 20 : base - s - 12, ik = inside ? k + 1 : k;
      innerName.attr("x", ix).attr("y", iy).text(d[k + 1].level); innerPct.attr("x", ix).attr("y", iy + 24).text(pctTxt(pctOf(k + 1))).append("tspan").attr("x", ix).attr("dy", 14).style("font-size", narrow ? "13px" : "11px").text("of the one above"); inner.style("opacity", s > S * 0.75 ? 0 : 1); innerName.style("fill", onInk(ctx, ik)); innerPct.style("fill", onInk(ctx, ik)); }
    else inner.style("opacity", 0);
  };
  const go = (k: number, ms: number) => {
    const z0 = z, z1 = S / side[k]; cur = k; z = z1;
    here.text(d[k].level).style("fill", onInk(ctx, k)); hereV.text(f(d[k].km3)).style("fill", onInk(ctx, k));
    step.style("opacity", (_l, i) => (i === k ? 1 : 0.45)).select("rect").style("fill", (_l, i) => (i === k ? "var(--hl)" : "transparent"));
    if (!ms) { place(z1, k); return; }
    ctx.sound.whoosh();
    inner.style("opacity", 0);
    zoomG.transition().duration(ms).ease(d3.easeCubicInOut).tween("zoom", () => (t) => place(Math.pow(z0, 1 - t) * Math.pow(z1, t), t < 1 ? -1 : k)).on("end", () => place(z1, k));
  };
  go(0, 0);

  const info = (l: Level) => { const i = d.indexOf(l); return { label: l.level, value: f(l.km3), note: i ? `${pctTxt(pctOf(i))} of ${d[i - 1].level.toLowerCase()} · ${pctTxt((l.km3 / d[0].km3) * 100)} of the whole` : `the rest: ${l.otherNote}` }; };
  bind(ctx, sq, info, (l) => d.indexOf(l));
  bind(ctx, step, info, (l) => d.indexOf(l));
  step.on("click.go", (_e, l) => { const k = d.indexOf(l); if (k !== cur) go(k, dur(ctx, 1400)); });
  sq.on("click.go", (_e, l) => { const k = Math.min(d.length - 1, d.indexOf(l) + 1); if (k !== cur) go(k, dur(ctx, 1400)); });
  ctx.play(d.length, (k) => go(k, dur(ctx, 1400)), d.map((l) => l.level));

  ctx.onEnter(() => {
    // squares unfold from the corner, largest first, as if poured in
    sq.attr("width", 0).attr("height", 0).attr("y", base).transition().duration(dur(ctx, 700)).delay((_l, i) => i * 260).ease(d3.easeCubicOut)
      .attr("width", (_l, i) => side[i]).attr("height", (_l, i) => side[i]).attr("y", (_l, i) => base - side[i]).on("start", (_l, i) => ctx.sound.pop(i));
    inner.style("opacity", 0).transition().delay(dur(ctx, 900)).duration(dur(ctx, 300)).style("opacity", 1);
  });
};
export default render;
