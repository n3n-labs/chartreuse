import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, clip, dur, num, hint } from "../../../lib/kit";

type Row = { id: number; title: string; author: string; authorBorn: number; downloads: number; line: string; group?: string };

const name = (a: string) => { const [last, first] = a.split(", "); if (!first) return a;
  const f = first.replace(/\s*\(.*\)/, ""), full = `${f} ${last}`; return full.length > 22 ? `${f.split(" ")[0]} ${last}` : full; }; // "Mary Wollstonecraft Shelley" -> "Mary Shelley"

// wrap text into lines that fit a width, measuring roughly by character
function wrap(s: string, size: number, width: number) {
  const per = Math.max(8, Math.floor(width / (size * 0.58))), out: string[] = []; let cur = "";
  for (const w of s.split(" ")) { if ((cur + " " + w).trim().length > per) { out.push(cur); cur = w; } else cur = (cur + " " + w).trim(); }
  if (cur) out.push(cur); return out;
}

const render: ChartRender = (ctx) => {
  // phones (docs/mobile.md): one column of the five most downloaded, the key on two rows
  const narrow = ctx.width < 520, all = (ctx.data as Row[]).slice().sort((a, b) => b.downloads - a.downloads), rows = narrow ? all.slice(0, 5) : all;
  const fd = num(ctx, "downloads");
  // colour groups: the data's own group field (in its order; past six they share the resting colour as "other"), else eras of authorBorn
  // split at hints.eras or about three even steps (1800 and 1850 for the example), the first named with hints.eraWord
  const byField = all.some((r) => r.group != null && r.group !== ""), cats = byField ? [...new Set((ctx.data as Row[]).map((r) => String(r.group ?? "")))] : [];
  const ys = all.map((r) => r.authorBorn).filter(Number.isFinite), [y0, y1] = ys.length ? (d3.extent(ys) as [number, number]) : [0, 0], st = d3.tickStep(y0, y1, 2) || 1;
  const brk = byField ? [] : ((he) => (he?.length && he.every((b) => b > y0 && b <= y1) ? he : d3.range(Math.floor(y0 / st) * st + st, y1 + 1, st)))(hint<number[]>(ctx, "eras")).filter((b) => b > y0 && b <= y1).sort((a, b) => a - b).slice(0, 5);
  const ew = hint<string>(ctx, "eraWord"), first = (t: string) => (ew ? `${ew} ${t}` : t.charAt(0).toUpperCase() + t.slice(1));
  const ERAS = byField ? [...cats.slice(0, 6), ...(cats.length > 6 ? ["other"] : [])] : !brk.length ? [first("any year")] : [y0, ...brk].map((b, i, a) => (!i ? first(`before ${a[1]}`) : i === a.length - 1 ? `${b} onwards` : `${b}–${a[i + 1] - 1}`));
  const era = (r: Row) => (byField ? Math.min(6, cats.indexOf(String(r.group ?? ""))) : d3.bisectRight(brk, r.authorBorn)), ink = (i: number) => (i < 6 ? ctx.ink(i) : ctx.rest);
  // the key: three to a row (two on phones; an era key's first, longest label alone on its row)
  const kAt = (i: number) => (narrow && byField ? [(i % 2) * 170, 14 + 19 * Math.floor(i / 2)] : narrow ? (i ? [((i - 1) % 2) * 120, 14 + 19 * (1 + Math.floor((i - 1) / 2))] : [0, 14]) : [(i % 3) * 190, 14 + 19 * Math.floor(i / 3)]), kRows = Math.round((kAt(ERAS.length - 1)[1] - 14) / 19) + 1;
  const W = narrow ? 340 : 600, gap = 10, cols = narrow ? 1 : 2, cw = (W - gap * (cols - 1)) / cols, pad = 12, T = (narrow ? 52 : 30) + (kRows - (narrow ? 2 : 1)) * 19;
  const fs = d3.scaleSqrt().domain(d3.extent(rows, (r) => r.downloads) as [number, number]).range(narrow ? [13, 16] : [11.5, 19]);
  // masonry: each card goes into the shorter column
  const colH = narrow ? [T, Infinity] : [T, T];
  const cards = rows.map((r, i) => {
    const f = fs(r.downloads), lines = wrap(`“${r.line}”`, f, (cw - 2 * pad - 6) * (narrow ? 0.88 : 1)), h = pad + lines.length * f * 1.28 + 40;
    const c = colH[0] <= colH[1] ? 0 : 1, card = { r, i, f, lines, h, x: c * (cw + gap), y: colH[c], e: era(r) };
    colH[c] += h + gap; return card;
  });
  // a portrait video frame (ctx.height set) shows the cards that fit its height
  const room = narrow && ctx.height ? (ctx.height * W) / ctx.width - 30 : Infinity, shown = cards.filter((c) => c.y + c.h <= room || c.i === 0);
  cards.splice(0, cards.length, ...shown); rows.splice(cards.length);
  const H = (narrow ? Math.max(...cards.map((c) => c.y + c.h)) : Math.max(...colH)) + (narrow ? 20 : 4), g = ctx.svg(W, H);
  const k = g.append("g").attr("class", "cr-legend").selectAll("g").data(ERAS).join("g").attr("transform", (_t, i) => `translate(${kAt(i)})`);
  k.append("rect").attr("width", 10).attr("height", 10).attr("rx", 3).attr("y", -9).style("fill", (_t, i) => ink(i)); k.append("text").attr("class", "lab").attr("x", 15).text((t, i) => clip(t, !narrow ? 26 : byField ? 24 : i ? 17 : 46));
  if (narrow) {
    g.append("text").attr("class", "v").attr("x", 0).attr("y", H - 4).style("font-size", "11px").style("fill", "var(--muted)").text(`the ${rows.length} ${hint<string>(ctx, "topWord") ?? "largest"} of ${all.length}`); }
  const C = g.selectAll("g.q").data(cards).join("g").attr("class", "q").attr("transform", (c) => `translate(${c.x},${c.y})`);
  C.append("rect").attr("width", cw).attr("height", (c) => c.h).attr("rx", 10).style("fill", (c) => ink(c.e)).style("fill-opacity", 0.1).style("stroke", (c) => ink(c.e)).style("stroke-opacity", 0.35);
  C.append("rect").attr("width", 4).attr("x", 0).attr("y", 10).attr("height", (c) => c.h - 20).attr("rx", 2).style("fill", (c) => ink(c.e));
  C.each(function (c) {
    const t = d3.select(this).append("text").attr("class", "lab").style("font-size", `${c.f.toFixed(1)}px`).style("fill", "var(--fg)").style("font-family", "var(--f-display)");
    c.lines.forEach((l, k) => t.append("tspan").attr("x", pad + 6).attr("y", pad + c.f + k * c.f * 1.28).text(l));
  });
  C.append("text").attr("class", "lab").attr("x", pad + 6).attr("y", (c) => c.h - 22).style("font-size", "11px").style("font-weight", 600).text((c) => clip(c.r.title, 36));
  C.append("text").attr("class", "v").attr("x", pad + 6).attr("y", (c) => c.h - 9).style("font-size", "10px").style("fill", "var(--muted)").text((c) => `${name(c.r.author)} · ${fd(c.r.downloads)}`);
  bind(ctx, C, (c) => ({ label: `${c.r.title}, ${name(c.r.author)}`, value: fd(c.r.downloads), note: `#${c.i + 1} of these ${rows.length}; click to hear the line` }), (c) => c.e * 4);
  C.on("click.speak", (_e, c) => ctx.sound.speak(c.r.line));
  ctx.onEnter(() => C.style("opacity", 0).attr("transform", (c) => `translate(${c.x},${c.y + 14})`).transition().duration(dur(ctx, 600)).delay((c) => c.i * 110).ease(d3.easeCubicOut)
    .style("opacity", 1).attr("transform", (c) => `translate(${c.x},${c.y})`).on("start", (c) => ctx.sound.pop(c.i % 12)));
};
export default render;
