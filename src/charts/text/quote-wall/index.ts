import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, legend, clip, dur } from "../../../lib/kit";

type Row = { id: number; title: string; author: string; authorBorn: number; downloads: number; line: string };

const ERAS = ["Author born before 1800", "1800–1849", "1850 onwards"];
const era = (y: number) => (y < 1800 ? 0 : y < 1850 ? 1 : 2);
const name = (a: string) => { const [last, first] = a.split(", "); if (!first) return a;
  const f = first.replace(/\s*\(.*\)/, ""), full = `${f} ${last}`; return full.length > 22 ? `${f.split(" ")[0]} ${last}` : full; }; // "Mary Wollstonecraft Shelley" -> "Mary Shelley"

// wrap text into lines that fit a width, measuring roughly by character
function wrap(s: string, size: number, width: number) {
  const per = Math.max(8, Math.floor(width / (size * 0.58))), out: string[] = []; let cur = "";
  for (const w of s.split(" ")) { if ((cur + " " + w).trim().length > per) { out.push(cur); cur = w; } else cur = (cur + " " + w).trim(); }
  if (cur) out.push(cur); return out;
}

const render: ChartRender = (ctx) => {
  const rows = (ctx.data as Row[]).slice().sort((a, b) => b.downloads - a.downloads);
  const W = 600, gap = 10, cols = 2, cw = (W - gap) / cols, pad = 12, T = 30;
  const fs = d3.scaleSqrt().domain(d3.extent(rows, (r) => r.downloads) as [number, number]).range([11.5, 19]);
  // masonry: each card goes into the shorter column
  const colH = [T, T];
  const cards = rows.map((r, i) => {
    const f = fs(r.downloads), lines = wrap(`“${r.line}”`, f, cw - 2 * pad - 6), h = pad + lines.length * f * 1.28 + 40;
    const c = colH[0] <= colH[1] ? 0 : 1, card = { r, i, f, lines, h, x: c * (cw + gap), y: colH[c], e: era(r.authorBorn) };
    colH[c] += h + gap; return card;
  });
  const H = Math.max(...colH) + 4, g = ctx.svg(W, H);
  legend(ctx, g.append("g"), ERAS, 0, 14, 190);
  const C = g.selectAll("g.q").data(cards).join("g").attr("class", "q").attr("transform", (c) => `translate(${c.x},${c.y})`);
  C.append("rect").attr("width", cw).attr("height", (c) => c.h).attr("rx", 10).style("fill", (c) => ctx.ink(c.e)).style("fill-opacity", 0.1).style("stroke", (c) => ctx.ink(c.e)).style("stroke-opacity", 0.35);
  C.append("rect").attr("width", 4).attr("x", 0).attr("y", 10).attr("height", (c) => c.h - 20).attr("rx", 2).style("fill", (c) => ctx.ink(c.e));
  C.each(function (c) {
    const t = d3.select(this).append("text").attr("class", "lab").style("font-size", `${c.f.toFixed(1)}px`).style("fill", "var(--fg)").style("font-family", "var(--f-display)");
    c.lines.forEach((l, k) => t.append("tspan").attr("x", pad + 6).attr("y", pad + c.f + k * c.f * 1.28).text(l));
  });
  C.append("text").attr("class", "lab").attr("x", pad + 6).attr("y", (c) => c.h - 22).style("font-size", "11px").style("font-weight", 600).text((c) => clip(c.r.title, 36));
  C.append("text").attr("class", "v").attr("x", pad + 6).attr("y", (c) => c.h - 9).style("font-size", "10px").style("fill", "var(--muted)").text((c) => `${name(c.r.author)} · ${d3.format(".3~s")(c.r.downloads)} downloads`);
  bind(ctx, C, (c) => ({ label: `${c.r.title}, ${name(c.r.author)}`, value: `${ctx.fmt(c.r.downloads)} downloads in 30 days`, note: `#${c.i + 1} of these twelve; click to hear the line` }), (c) => c.e * 4);
  C.on("click.speak", (_e, c) => ctx.sound.speak(c.r.line));
  ctx.play(cards.length, (i) => { C.style("opacity", (c) => (c.i === i ? 1 : 0.25)); const c = cards[i]; ctx.detail({ label: c.r.title, value: `${ctx.fmt(c.r.downloads)} downloads`, note: c.r.line }); ctx.sound.speak(c.r.line); }, cards.map((c) => c.r.title));
  ctx.onEnter(() => C.style("opacity", 0).attr("transform", (c) => `translate(${c.x},${c.y + 14})`).transition().duration(dur(ctx, 600)).delay((c) => c.i * 110).ease(d3.easeCubicOut)
    .style("opacity", 1).attr("transform", (c) => `translate(${c.x},${c.y})`).on("start", (c) => ctx.sound.pop(c.i % 12)));
};
export default render;
