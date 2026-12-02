import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, domainFor, hint, fillH } from "../../../lib/kit";

type Row = { country: string; continent: string; fertility: number; lifeExp: number; population: number };
const CONT = ["Asia", "Africa", "Europe", "North America", "South America", "Oceania"];

const render: ChartRender = (ctx) => {
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide drawing
  const d = (ctx.data as Row[]).slice().sort((a, b) => b.population - a.population); // big first, so small bubbles sit on top
  const W = narrow ? 340 : 600, H = narrow ? fillH(ctx, 340, 460) : 440, M = { t: narrow ? 64 : 44, r: 18, b: 40, l: 40 }, g = ctx.svg(W, H);
  const fx = num(ctx, "fertility"), fy = num(ctx, "lifeExp"), fp = num(ctx, "population");
  const x = d3.scaleLinear().domain(domainFor(ctx, d.map((k) => k.fertility), "fertility", { zero: false })).range([M.l, W - M.r]);
  const y = d3.scaleLinear().domain(domainFor(ctx, d.map((k) => k.lifeExp), "lifeExp", { zero: false })).range([H - M.b, M.t]);
  const r = d3.scaleSqrt().domain([0, d[0].population]).range([0, 46]);
  const ci = (c: string) => Math.max(0, CONT.indexOf(c));
  g.append("g").selectAll("line").data(y.ticks(7)).join("line").attr("x1", M.l).attr("x2", W - M.r).attr("y1", (v) => y(v)).attr("y2", (v) => y(v)).style("stroke", "var(--grid)");
  g.append("g").selectAll("text").data(y.ticks(4)).join("text").attr("class", "v").attr("x", M.l - 6).attr("y", (v) => y(v) + 3).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text((v) => fy.short(v));
  g.append("g").selectAll("text").data(x.ticks(6)).join("text").attr("class", "v").attr("x", (v) => x(v)).attr("y", H - M.b + 16).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text((v) => fx.short(v));
  // axis names come from the fields' own descriptions (arrows drawn apart, so the words stay the meta's)
  g.append("text").attr("x", W - M.r).attr("y", H - 4).attr("text-anchor", "end").style("font-size", "11px").text("→");
  g.append("text").attr("x", W - M.r - 14).attr("y", H - 4).attr("text-anchor", "end").style("font-size", "11px").text((fx.field as { description?: string } | undefined)?.description || fx.word || "fertility");
  g.append("text").attr("x", 6).attr("y", M.t - 12).style("font-size", "11px").text("↑");
  g.append("text").attr("x", 18).attr("y", M.t - 12).style("font-size", "11px").text((fy.field as { description?: string } | undefined)?.description || fy.word || "lifeExp");
  // a reference line (replacement level in the example), only when meta gives one inside the data's range
  const ref = hint(ctx, "xRef"), refLab = hint<string>(ctx, "xRefLabel"), refUnit = hint<string>(ctx, "xRefUnit");
  if (ref != null && (refUnit == null || refUnit === fx.unit) && ref >= x.domain()[0] && ref <= x.domain()[1]) {
    g.append("line").attr("x1", x(ref)).attr("x2", x(ref)).attr("y1", M.t).attr("y2", H - M.b).style("stroke", "var(--muted)").attr("stroke-dasharray", "2 4");
    g.append("text").attr("x", x(ref) + 5).attr("y", narrow ? M.t + 12 : H - M.b - 6).style("font-size", "10px").text(refLab ? `${fx.short(ref)}: ${refLab}` : fx.short(ref));
  }
  // key
  const leg = g.append("g").attr("transform", "translate(6,14)").selectAll("g").data(CONT).join("g").attr("transform", (_c, i) => (W < 600 ? `translate(${(i % 3) * 110},${Math.floor(i / 3) * 17})` : `translate(${i * 98},0)`)).style("cursor", "pointer");
  leg.append("circle").attr("r", 5).attr("cx", 5).attr("cy", -4).style("fill", (_c, i) => ctx.ink(i));
  leg.append("text").attr("class", "lab").attr("x", 14).style("font-size", "11px").text((c) => c);
  const b = g.append("g").selectAll("circle").data(d).join("circle").attr("cx", (k) => x(k.fertility)).attr("cy", (k) => y(k.lifeExp)).attr("r", (k) => Math.max(narrow ? 3.6 : 2.2, r(k.population)))
    .style("fill", (k) => ctx.ink(ci(k.continent))).style("fill-opacity", 0.55).style("stroke", (k) => ctx.ink(ci(k.continent))).attr("stroke-width", 1);
  bind(ctx, b, (k) => ({ label: k.country, value: `${fx(k.fertility)} · ${fy(k.lifeExp)}`, note: `${fp(k.population)} · ${k.continent}` }), (k) => ci(k.continent));
  b.on("pointerenter.hl", function () { d3.select(this).style("fill-opacity", 0.9); }).on("pointerleave.hl", function () { d3.select(this).style("fill-opacity", 0.55); });
  const light = (c: string | null) => b.style("opacity", (k) => (!c || k.continent === c ? 1 : 0.1));
  leg.on("pointerenter", (_e, c) => { light(c); ctx.sound.tick(); }).on("pointerleave", () => light(null));
  // name the biggest eight inside or beside their bubbles
  // the two extremes, then the biggest eight; each name takes the first free spot (centre, above, below, right, left)
  const lo = d3.least(d, (k) => k.fertility)!, hi = d3.greatest(d, (k) => k.fertility)!;
  type Lab = { text: string; x: number; y: number; a: string };
  const boxes: { x: number; y: number; w: number; h: number }[] = [], labs: Lab[] = [];
  const free = (b: { x: number; y: number; w: number; h: number }) => b.x > 0 && b.x + b.w < W && b.y > 20 && b.y + b.h < H - M.b && !boxes.some((o) => b.x < o.x + o.w && o.x < b.x + b.w && b.y < o.y + o.h && o.y < b.y + b.h);
  const put = (k: Row, text: string, inside: boolean) => {
    const px = x(k.fertility), py = y(k.lifeExp), rr = Math.max(2.2, r(k.population)), w = text.length * 6 + 4, h = 13;
    const tries: [number, number, string][] = [...(inside ? [[0, 4, "middle"] as [number, number, string]] : []), [0, -rr - 4, "middle"], [0, rr + 13, "middle"], [rr + 4, 4, "start"], [-rr - 4, 4, "end"]];
    for (const [dx, dy, a] of tries) { const b = { x: a === "start" ? px + dx : a === "end" ? px + dx - w : px - w / 2, y: py + dy - 10, w, h }; if (free(b)) { boxes.push(b); labs.push({ text, x: px + dx, y: py + dy, a }); return; } }
  };
  put(lo, `${lo.country}, ${fx.short(lo.fertility)}`, false); put(hi, `${hi.country}, ${fx.short(hi.fertility)}`, false);
  d.slice(0, narrow ? 4 : 8).forEach((k) => put(k, k.country, r(k.population) > 20));
  const nm = g.append("g").style("pointer-events", "none").selectAll("text").data(labs).join("text").attr("class", "lab").attr("text-anchor", (l) => l.a).attr("x", (l) => l.x).attr("y", (l) => l.y)
    .style("font-size", "10.5px").style("font-weight", 600).style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", 3).text((l) => l.text);
  ctx.play(CONT.length, (i) => { light(CONT[i]); const rs = d.filter((k) => k.continent === CONT[i]); ctx.detail({ label: CONT[i], value: `${fx(d3.median(rs, (k) => k.fertility)!)} · ${fy(d3.median(rs, (k) => k.lifeExp)!)}`, note: `medians of ${rs.length} countries` }); }, CONT);
  ctx.onEnter(() => {
    b.attr("r", 0).transition().duration(dur(ctx, 800)).delay((_k, i) => i * 6).ease(d3.easeBackOut.overshoot(1.6)).attr("r", (k) => Math.max(narrow ? 3.6 : 2.2, r(k.population)));
    nm.style("opacity", 0).transition().delay(dur(ctx, 900)).duration(dur(ctx, 400)).style("opacity", 1);
    d3.timeout(() => ctx.sound.chime(), dur(ctx, 900));
  });
};
export default render;
