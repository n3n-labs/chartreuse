import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { afterText, bind, dur, num as numFmt } from "../../../lib/kit";

type Row = { continent: string; people: number; year: number };

/** Round shares to whole squares that still add up to 100 (largest remainder). */
function squares(values: number[], n = 100) {
  const t = d3.sum(values), raw = values.map((v) => (v / t) * n), out = raw.map(Math.floor);
  raw.map((r, i) => [r - Math.floor(r), i]).sort((a, b) => b[0] - a[0]).slice(0, n - d3.sum(out)).forEach(([, i]) => out[i]++);
  return out;
}

const render: ChartRender = (ctx) => {
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide drawing
  const d = (ctx.data as Row[]).slice().sort((a, b) => b.people - a.people), total = d3.sum(d, (r) => r.people);
  const counts = squares(d.map((r) => r.people)), f = numFmt(ctx, "people"), per = f.word ? ` ${f.word}` : "";
  const cell = 27, gap = 4, gx = 16, gy = 18, keyTop = gy + 10 * (cell + gap) + 34; // phones: the key under the squares
  // tight (a portrait render whose height can't hold the phone layout at full width, NEHA-168): the drawing will be shrunk,
  // and text keeps a minimum size, so the key goes to two columns of one line each (count and name, no value line)
  const tight = narrow && ctx.height != null && ((keyTop + d.length * 44 + 16) * ctx.width) / 340 > ctx.height;
  const KH = tight ? 34 : narrow ? 44 : 51, rows = tight ? Math.ceil(d.length / 2) : d.length;
  const W = narrow ? 340 : 600, H = narrow ? keyTop + rows * KH + 16 : 340, g = ctx.svg(W, H);
  // fill column by column, so each continent reads as one block
  const cells: { k: number; c: number; col: number; row: number }[] = [];
  counts.forEach((n, c) => { for (let j = 0; j < n; j++) { const k = cells.length; cells.push({ k, c, col: Math.floor(k / 10), row: k % 10 }); } });
  const sq = g.append("g").selectAll("rect").data(cells).join("rect").attr("x", (s) => gx + s.col * (cell + gap)).attr("y", (s) => gy + s.row * (cell + gap))
    .attr("width", cell).attr("height", cell).attr("rx", 6).style("fill", (s) => ctx.ink(s.c));
  const info = (c: number) => ({ label: d[c].continent, value: `${counts[c]} in 100${per}`, note: `${f(d[c].people)}, ${(d[c].people / total * 100).toFixed(1)}% in ${d[c].year}` });
  bind(ctx, sq, (s) => info(s.c), (s) => s.c);

  // the key: one row per continent with its count of squares
  const kx = narrow ? gx : 360, row = g.append("g").selectAll("g").data(d).join("g")
    .attr("transform", (_r, i) => tight ? `translate(${gx + Math.floor(i / rows) * 166},${keyTop + (i % rows) * KH})` : `translate(${kx},${(narrow ? keyTop : gy + 16) + i * KH})`);
  row.append("rect").attr("width", 14).attr("height", 14).attr("rx", 4).attr("y", -12).style("fill", (_r, i) => ctx.ink(i));
  const num = row.append("text").attr("class", "big").attr("x", 26).attr("y", 4).style("font-size", "26px").text((_r, i) => counts[i]);
  // the value line under the name is left off when it only repeats the count (shares already in %: "76" and "76%");
  // name and value sit 19 units apart, so a render's larger minimum text size (textfit) can't stack them
  const repeats = (r: Row, i: number) => tight || ((f.unit === "%" || f.format === "percent") && Math.abs(r.people - counts[i]) < 0.5);
  const nameT = row.append("text").attr("class", "lab").attr("x", 72).attr("y", (r, i) => (repeats(r, i) ? 2 : -7)).style("font-weight", 600).text((r) => r.continent);
  const peopleT = row.append("text").attr("class", "lab").attr("x", 72).attr("y", 12).style("fill", "var(--muted)").text((r, i) => (repeats(r, i) ? "" : f(r.people)));
  // the words sit right of the count, measured on its final value (it counts up to it), never under a 3-digit "100"
  num.each(function (_r, i) { afterText(this as SVGTextElement, (x) => { const at = Math.max(72, x); nameT.filter((_q, j) => j === i).attr("x", at); peopleT.filter((_q, j) => j === i).attr("x", at); }, 10, 34); });
  bind(ctx, row, (r) => info(d.indexOf(r)), (r) => d.indexOf(r));
  g.append("text").attr("class", "lab").attr("x", gx).attr("y", H - 6).style("fill", "var(--muted)").text(`Each square is 1 in 100${per}, about ${f.short(total / 100)}`);

  const focus = (c: number | null) => { sq.style("opacity", (s) => (c == null || s.c === c ? 1 : 0.18)); row.style("opacity", (_r, i) => (c == null || i === c ? 1 : 0.4)); };
  sq.on("pointerenter.f", (_e, s) => focus(s.c)).on("pointerleave.f", () => focus(null));
  row.on("pointerenter.f", (_e, r) => focus(d.indexOf(r))).on("pointerleave.f", () => focus(null));

  ctx.onEnter(() => {
    // squares drop in as a wave, continent by continent; the counts tick up beside them
    sq.attr("transform", (s) => `translate(${gx + s.col * (cell + gap) + cell / 2},${gy + s.row * (cell + gap) + cell / 2}) scale(0) translate(${-(gx + s.col * (cell + gap) + cell / 2)},${-(gy + s.row * (cell + gap) + cell / 2)})`)
      .transition().duration(dur(ctx, 420)).delay((s) => s.k * 14 + s.c * 120).ease(d3.easeBackOut.overshoot(2))
      .attr("transform", (s) => `translate(${gx + s.col * (cell + gap) + cell / 2},${gy + s.row * (cell + gap) + cell / 2}) scale(1) translate(${-(gx + s.col * (cell + gap) + cell / 2)},${-(gy + s.row * (cell + gap) + cell / 2)})`)
      .on("start", (s) => { if (s.k === 0 || cells[s.k - 1].c !== s.c) ctx.sound.step(); else ctx.sound.tap((s.col + 0.5) / 10); }); // a soft tap as each square lands, a step on each new group
    num.transition().duration(dur(ctx, 900)).delay((_r, i) => i * 120 + (cells.findIndex((s) => s.c === i) * 14)).tween("text", function (_r, i) { const f = d3.interpolateRound(0, counts[i]); return (t) => { this.textContent = String(f(t)); }; });
  });
};
export default render;
