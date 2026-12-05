import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, fillH, hint } from "../../../lib/kit";

type Crop = { crop: string; year?: number; worldTonnes: number };
type Link = { crop: string; country: string; tonnes: number };
type Data = { crops: Crop[]; links: Link[] };
type L2 = Link & { share: number; ci: number; y0: number; y1: number; h: number };
// the generic shape: left items (with the whole they are part of, else the sum of their links) and weighted links to the right
type Generic = { left: { name: string; total?: number; year?: number }[]; links: { left: string; right: string; value: number }[] };

const render: ChartRender = (ctx) => {
  // phones (docs/mobile.md): 340 wide, the two columns closer, the crop notes at 11px, and the height filled when given
  const raw = ctx.data as Data, G = ctx.data as Generic, gen = Array.isArray(G.left), narrow = ctx.width < 520, W = narrow ? 340 : 600, H = narrow ? fillH(ctx, W, 520, 760) : 470, top = 30, bot = H - 14, xL = narrow ? 112 : 150, xR = narrow ? 226 : 420, NW = narrow ? 12 : 14;
  // the generic shape maps onto the example's names: left → crops, right → countries, value → tonnes
  const D: Data = !gen ? raw : { crops: G.left.map((l) => ({ crop: String(l.name), year: l.year, worldTonnes: +(l.total ?? d3.sum(G.links.filter((k) => String(k.left) === String(l.name)), (k) => +k.value)) })),
    links: G.links.map((k) => ({ crop: String(k.left), country: String(k.right), tonnes: +k.value })) };
  const g = ctx.svg(W, H), names = hint<Record<string, string>>(ctx, "names") ?? {}, restWord = hint<string>(ctx, "rest") ?? "the rest", low = (s: string) => (gen ? s : s.toLowerCase());
  const ft = num(ctx, gen ? "left[].total" : "worldTonnes"), fl = num(ctx, gen ? "links[].value" : "tonnes"), paint = (i: number) => (i < 6 ? ctx.ink(i) : ctx.rest);
  // crops ordered so countries shared by two crops sit between them: each next crop is the one sharing most countries with the last
  const has = (c: string) => new Set(D.links.filter((l) => l.crop === c).map((l) => l.country));
  const crops: Crop[] = [], left = D.crops.slice(), shared = (a: string, b: string) => { const s = has(b); return [...has(a)].filter((n) => s.has(n)).length; };
  const ends = (c: Crop) => d3.sum(left, (o) => (o === c ? 0 : shared(c.crop, o.crop))); // a chain starts at the crop least tied to the rest
  while (left.length) { const last = crops.at(-1), best = last ? d3.greatest(left, (c) => shared(last.crop, c.crop))! : undefined;
    const pick = best && shared(last!.crop, best.crop) > 0 ? best : d3.least(left, ends)!;
    crops.push(pick); left.splice(left.indexOf(pick), 1); }
  const links: L2[] = D.links.filter((l) => crops.some((x) => x.crop === l.crop)).map((l) => { const c = crops.find((x) => x.crop === l.crop)!; return { ...l, share: (l.tonnes / c.worldTonnes) * 100, ci: crops.indexOf(c), y0: 0, y1: 0, h: 0 }; });
  const countries: string[] = []; crops.forEach((c) => links.filter((l) => l.crop === c.crop).sort((a, b) => b.share - a.share).forEach((l) => { if (!countries.includes(l.country)) countries.push(l.country); }));
  const gapL = 22, k = (bot - top - gapL * (crops.length - 1)) / (crops.length * 100);
  // left: every crop is 100% of its world total; the top producers' parts come first
  const cy: number[] = []; let y = top; crops.forEach((c) => { cy.push(y); let o = y; links.filter((l) => l.crop === c.crop).sort((a, b) => countries.indexOf(a.country) - countries.indexOf(b.country)).forEach((l) => { l.h = l.share * k; l.y0 = o + l.h / 2; o += l.h; }); y += 100 * k + gapL; });
  // right: each country's height is the sum of its shares
  const ch = countries.map((n) => d3.sum(links.filter((l) => l.country === n), (l) => l.share * k)), gapR = 16, totR = d3.sum(ch) + gapR * (countries.length - 1);
  const ry: number[] = []; y = top + (bot - top - totR) / 2; countries.forEach((n, i) => { ry.push(y); let o = y; links.filter((l) => l.country === n).sort((a, b) => a.ci - b.ci).forEach((l) => { l.y1 = o + l.h / 2; o += l.h; }); y += ch[i] + gapR; });

  const linked = (c: Crop) => d3.sum(links.filter((l) => l.crop === c.crop), (l) => l.share);
  const topN = (c: Crop) => { const n = links.filter((l) => l.crop === c.crop).length; return `top ${["", "one", "two", "three", "four", "five", "six"][n] || n}`; };
  const rib = g.append("g").selectAll("path").data(links).join("path").attr("d", (l) => { const xm = (xL + NW + xR) / 2; return `M${xL + NW},${l.y0}C${xm},${l.y0} ${xm},${l.y1} ${xR},${l.y1}`; })
    .style("fill", "none").style("stroke", (l) => paint(l.ci)).attr("stroke-width", (l) => Math.max(1, l.h)).style("stroke-opacity", 0.5);
  // crop bars: the linked part solid, the rest of the world faint
  const cg = g.append("g").selectAll("g").data(crops).join("g");
  cg.append("rect").attr("x", xL).attr("y", (_c, i) => cy[i]).attr("width", NW).attr("height", 100 * k).attr("rx", 3).style("fill", (_c, i) => paint(i)).style("opacity", 0.22);
  cg.append("rect").attr("x", xL).attr("y", (_c, i) => cy[i]).attr("width", NW).attr("height", (c) => d3.sum(links.filter((l) => l.crop === c.crop), (l) => l.h)).attr("rx", 3).style("fill", (_c, i) => paint(i));
  cg.append("text").attr("class", "lab").attr("x", xL - 10).attr("y", (_c, i) => cy[i] + 12).attr("text-anchor", "end").style("font-weight", 700).style("font-size", narrow ? "13px" : "14px").text((c) => c.crop)
    .append("tspan").attr("class", "v").style("font-weight", 400).style("font-size", narrow ? "11px" : "10px").style("fill", "var(--muted)").text((c) => (narrow || c.year == null ? "" : ` ${c.year}`));
  cg.append("text").attr("class", "v").attr("x", xL - 10).attr("y", (_c, i) => cy[i] + 27).attr("text-anchor", "end").style("font-size", narrow ? "11px" : "10.5px").style("fill", "var(--muted)").text((c) => (narrow ? ft.short(c.worldTonnes) : ft(c.worldTonnes)));
  cg.append("text").attr("class", "v").attr("x", xL - 10).attr("y", (_c, i) => cy[i] + 41).attr("text-anchor", "end").style("font-size", narrow ? "11px" : "10.5px")
    .text((c) => `${topN(c)}: ${Math.round(d3.sum(links.filter((l) => l.crop === c.crop), (l) => l.share))}%`);
  cg.append("text").attr("class", "lab").attr("x", xL + NW + 6).attr("y", (_c, i) => cy[i] + 100 * k - 5).style("font-size", narrow ? "11px" : "10px").style("fill", "var(--muted)").text((c) => ((100 - linked(c)) * k >= 14 ? restWord : "")); // only where the faint rest has room for it
  const rg = g.append("g").selectAll("g").data(countries).join("g");
  rg.append("rect").attr("x", xR).attr("y", (_n, i) => ry[i]).attr("width", NW).attr("height", (_n, i) => ch[i]).attr("rx", 3).style("fill", "var(--fg-2)");
  rg.append("text").attr("class", "lab").attr("x", xR + NW + 8).attr("y", (_n, i) => ry[i] + ch[i] / 2 + 4).style("font-weight", 600).text((n) => { const t = names[n] ?? n; return narrow ? t.replace(/ Republic$/, " Rep.").replace(/^United States.*/, "USA") : t; });

  const pct = (v: number) => `${v < 10 ? v.toFixed(1) : Math.round(v)}%`;
  bind(ctx, rib, (l) => ({ label: `${names[l.country] ?? l.country}: ${low(l.crop)}`, value: `${pct(l.share)} of ${hint<string>(ctx, "whole") ?? "the total"}`, note: `${fl(l.tonnes)}${crops[l.ci].year == null ? "" : ` in ${crops[l.ci].year}`}` }), (l) => Math.min(5, l.ci));
  bind(ctx, cg, (c) => ({ label: c.crop, value: `${topN(c)} make ${pct(d3.sum(links.filter((l) => l.crop === c.crop), (l) => l.share))}`, note: links.filter((l) => l.crop === c.crop).map((l) => `${names[l.country] ?? l.country} ${pct(l.share)}`).join(" · ") }), (c) => Math.min(5, crops.indexOf(c)));
  bind(ctx, rg, (n) => ({ label: names[n] ?? n, value: links.filter((l) => l.country === n).map((l) => `${pct(l.share)} of ${low(l.crop)}`).join(", ") }), (n) => countries.indexOf(n) % 6);
  const light = (on: (l: L2) => boolean) => rib.style("stroke-opacity", (l) => (on(l) ? 0.85 : 0.08));
  rib.on("pointerenter.f", (_e, x) => light((l) => l === x)).on("pointerleave.f", () => rib.style("stroke-opacity", 0.5));
  cg.on("pointerenter.f", (_e, c) => light((l) => l.crop === c.crop)).on("pointerleave.f", () => rib.style("stroke-opacity", 0.5));
  rg.on("pointerenter.f", (_e, n) => light((l) => l.country === n)).on("pointerleave.f", () => rib.style("stroke-opacity", 0.5));


  ctx.onEnter(() => { rib.each(function (_l, i) { const p = this as SVGPathElement, L = p.getTotalLength();
    d3.select(p).attr("stroke-dasharray", `${L} ${L}`).attr("stroke-dashoffset", L).transition().delay(dur(ctx, i * 80)).duration(dur(ctx, 800)).ease(d3.easeCubicInOut).attr("stroke-dashoffset", 0).on("end", () => d3.select(p).attr("stroke-dasharray", null)); });
    ctx.sound.whoosh(); });
};
export default render;
