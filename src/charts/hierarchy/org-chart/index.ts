import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint } from "../../../lib/kit";

type Org = { name: string; short: string; docs: number; children?: Org[] };

// Wrap a name into lines of at most `n` characters.
const wrap = (s: string, n: number) => { const out: string[] = []; let line = ""; for (const w of s.split(" ")) { if ((line + " " + w).trim().length > n && line) { out.push(line); line = w; } else line = (line + " " + w).trim(); } if (line) out.push(line); return out; };

const render: ChartRender = (ctx) => {
  const root = ctx.data as Org, kids = (root.children ?? []).slice().sort((a, b) => b.docs - a.docs);
  // phones (docs/mobile.md): two boxes a row on a 340-wide drawing, names in bigger type, the count beside the short name
  // in a short frame (a 9:16 render) the full names go to the tooltip so every box still fits
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, cols = narrow ? 2 : 5, gap = 10, bw = (W - 8 - gap * (cols - 1)) / cols, RW = 250, RH = 62, rows = Math.ceil(kids.length / cols), top = 8;
  const avail = narrow && ctx.height ? (ctx.height * W) / ctx.width - 6 : Infinity, tight = narrow && top + RH + 44 + rows * 120 > avail, bh = tight ? 56 : narrow ? 92 : 96;
  const rowY = (r: number) => top + RH + (tight ? 34 : 44) + r * (bh + (tight ? 20 : narrow ? 28 : 40)), H = rowY(rows - 1) + bh + 8;
  const g = ctx.svg(W, H);
  const bx = (i: number) => 4 + (i % cols) * (bw + gap), by = (i: number) => rowY(Math.floor(i / cols));
  const f = num(ctx, "docs"), period = hint<string>(ctx, "period"), inP = period ? ` in ${period}` : "";
  const share = (o: Org) => Math.max(0, Math.min(1, o.docs / root.docs || 0));
  // connectors: a trunk from the department down the middle, a bus over each row, a drop to each box
  // a trunk from the department to the first row's bus, then a riser in the gap beside the middle box down to each later row
  const xg = narrow ? bx(0) + bw + gap / 2 : bx(Math.floor(cols / 2)) + bw + gap / 2, conn: string[] = [`M${W / 2},${top + RH}V${rowY(0) - 20}`];
  for (let r = 0; r < rows; r++) {
    const ids = kids.map((_k, i) => i).filter((i) => Math.floor(i / cols) === r), yb = rowY(r) - 20;
    if (r > 0) conn.push(`M${xg},${rowY(r - 1) - 20}V${yb}`);
    conn.push(`M${Math.min(bx(ids[0]) + bw / 2, xg)},${yb}H${Math.max(bx(ids[ids.length - 1]) + bw / 2, xg)}`);
    ids.forEach((i) => conn.push(`M${bx(i) + bw / 2},${yb}V${by(i)}`));
  }
  const lines = g.append("g").selectAll("path").data(conn).join("path").attr("d", (p) => p).style("fill", "none").style("stroke", "var(--line)").attr("stroke-width", 1.6);
  // the department
  const rootG = g.append("g").attr("transform", `translate(${(W - RW) / 2},${top})`);
  rootG.append("rect").attr("width", RW).attr("height", RH).attr("rx", 12).style("fill", "var(--fg)");
  rootG.append("text").attr("x", RW / 2).attr("y", 26).attr("text-anchor", "middle").style("font-size", "15px").style("font-weight", 800).style("fill", "var(--surface)").text(hint<string>(ctx, "rootLabel") ?? root.name);
  rootG.append("text").attr("x", RW / 2).attr("y", 46).attr("text-anchor", "middle").attr("class", "v").style("font-size", "11px").style("fill", "var(--surface)").text(`${f(root.docs)}${inP}`);
  bind(ctx, rootG, () => ({ label: root.name, value: f(root.docs), note: `${period ? period + ", " : ""}including those of the units below` }), () => 5);
  // agency boxes: short name, full name, a bar for its share of the department's documents
  const box = g.append("g").selectAll("g").data(kids).join("g").attr("transform", (_k, i) => `translate(${bx(i)},${by(i)})`);
  const ci = (o: Org) => { const i = kids.indexOf(o); return i < 2 ? i : 2; }; // the two giants get their own inks, the rest share one
  box.append("rect").attr("class", "card").attr("width", bw).attr("height", bh).attr("rx", 10).style("fill", "var(--raise)").style("stroke", (o) => ctx.ink(ci(o))).attr("stroke-width", (o) => (ci(o) < 2 ? 2 : 1.2));
  box.append("text").attr("class", "big").attr("x", 10).attr("y", 24).style("font-size", "17px").style("fill", (o) => ctx.ink(ci(o))).text((o) => o.short);
  box.each(function (o) {
    const ls = tight ? [] : wrap(o.name, Math.floor(narrow ? (bw - 20) / 6.3 : bw / 5.6)).slice(0, 3);
    d3.select(this).selectAll("text.n").data(ls).join("text").attr("class", "n").attr("x", 10).attr("y", (_l, j) => 40 + j * (narrow ? 13 : 11)).style("font-size", narrow ? "11px" : "9.5px").text((l) => l);
  });
  box.append("rect").attr("x", 10).attr("y", bh - 18).attr("height", 6).attr("rx", 3).attr("width", bw - 20).style("fill", "var(--grid)");
  const bar = box.append("rect").attr("x", 10).attr("y", bh - 18).attr("height", 6).attr("rx", 3).style("fill", (o) => ctx.ink(ci(o))).attr("width", (o) => Math.max(2, share(o) * (bw - 20)));
  box.append("text").attr("class", "v").attr("x", bw - 10).attr("y", narrow ? 24 : bh - 24).attr("text-anchor", "end").style("font-size", "11px").text((o) => f.short(o.docs));
  const info = (o: Org) => ({ label: o.name, value: `${f(o.docs)}${inP}`, note: `${(share(o) * 100).toFixed(1)}% of the total` });
  bind(ctx, box, info, (o) => Math.min(5, kids.indexOf(o)));
  box.on("pointerenter.l", function () { d3.select(this).select("rect.card").attr("stroke-width", 3); }).on("pointerleave.l", function (_e, o) { d3.select(this).select("rect.card").attr("stroke-width", ci(o) < 2 ? 2 : 1.2); });
  ctx.play(kids.length, (i) => { box.style("opacity", (_o, j) => (j === i ? 1 : 0.3)); ctx.detail(info(kids[i])); }, kids.map((o) => o.short));
  ctx.onEnter(() => {
    lines.each(function () { const p = this as SVGPathElement, len = p.getTotalLength(); d3.select(p).attr("stroke-dasharray", `${len} ${len}`).attr("stroke-dashoffset", len).transition().duration(dur(ctx, 600)).attr("stroke-dashoffset", 0); });
    box.attr("transform", () => `translate(${(W - bw) / 2},${top})`).style("opacity", 0).transition().delay((_o, i) => dur(ctx, 300) + i * 70).duration(dur(ctx, 600)).ease(d3.easeBackOut.overshoot(0.9))
      .attr("transform", (_o, i) => `translate(${bx(i)},${by(i)})`).style("opacity", 1);
    bar.attr("width", 0).transition().delay(dur(ctx, 1200)).duration(dur(ctx, 600)).attr("width", (o) => Math.max(2, share(o) * (bw - 20)));
    kids.forEach((_o, i) => d3.timeout(() => ctx.sound.pop(Math.min(5, i)), dur(ctx, 300) + i * 70));
  });
};
export default render;
