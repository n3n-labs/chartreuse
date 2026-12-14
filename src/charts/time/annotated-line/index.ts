import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, gridY, dur, num, hint, fillH , edge } from "../../../lib/kit";

type Row = { year: number; anomaly: number };

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[];
  const narrow = ctx.width < 520; // phones (docs/mobile.md): 340 wide, more room above and below, callouts stacked so none overlap
  const W = narrow ? 340 : 600, H = narrow ? fillH(ctx, 340, 470) : 430, R = narrow ? 10 : 18, T = 26, B = 30, g = ctx.svg(W, H);
  // y: the data's range plus room above and below for the callouts (0 kept in view for the bars)
  const f = num(ctx, "anomaly"), sg = (v: number) => `${v > 0 ? "+" : ""}${f.short(v)}`, sgf = (v: number) => `${v > 0 ? "+" : ""}${f(v)}`;
  const [dlo, dhi] = d3.extent(d, (r) => r.anomaly) as [number, number], lo0 = Math.min(0, dlo), hi0 = Math.max(0, dhi), sp = hi0 - lo0 || 1;
  const y = d3.scaleLinear().domain([lo0 - (narrow ? 0.42 : 0.28) * sp, hi0 + (narrow ? 0.3 : 0.19) * sp]).range([H - B, T]);
  const L = Math.max(40, 12 + (narrow ? 7.2 : 6) * d3.max(y.ticks(5), (t) => sg(t).length)!);
  const x = d3.scaleLinear().domain(d3.extent(d, (r) => r.year) as [number, number]).range([L, W - R]);
  const [ylo, yhi] = y.domain(), yAt = (p: number) => ylo + p * (yhi - ylo); // p: share of the height from the bottom
  gridY(g, y, L, W - L - R, 5, sg);
  axisX(g, x, H - B + 4, 7, (v) => `${v}`);
  g.append("line").attr("x1", L).attr("x2", W - R).attr("y1", y(0)).attr("y2", y(0)).style("stroke", "var(--muted)").attr("stroke-width", 1);
  // the zero line's name and the words for high and low come from the meta's hints (the example: a 1951–1980 average, warmest, coldest)
  const base = hint<string>(ctx, "baseline"), hiW = hint<string>(ctx, "high") ?? "highest", loW = hint<string>(ctx, "low") ?? "lowest";
  const bt = base ? g.append("text").attr("x", L + 4).attr("y", y(0) + 13).style("font-size", "10px").text(base) : null;
  if (bt && narrow) bt.attr("y", y(0) + 11 * Math.max(1, W / ctx.width) + 2).style("paint-order", "stroke").style("stroke", edge).style("stroke-width", 3).style("stroke-linejoin", "round");
  const at = (yr: number) => d.find((r) => r.year === yr);
  const coldest = d.reduce((m, r) => (r.anomaly < m.anomaly ? r : m)), warmest = d.reduce((m, r) => (r.anomaly > m.anomaly ? r : m));
  // bars under the line: one ink below zero, another above
  const bars = g.append("g").selectAll("rect").data(d).join("rect").attr("x", (r) => x(r.year) - 1.3).attr("width", 2.6).attr("y", (r) => Math.min(y(0), y(r.anomaly))).attr("height", (r) => Math.abs(y(r.anomaly) - y(0)))
    .style("fill", (r) => (r.anomaly >= 0 ? ctx.ink(1) : ctx.ink(0))).style("opacity", 0.35);
  const path = g.append("path").attr("d", d3.line<Row>().x((r) => x(r.year)).y((r) => y(r.anomaly))(d)).style("fill", "none").style("stroke", "var(--fg)").attr("stroke-width", 1.6).attr("stroke-linejoin", "round");
  if (bt && narrow) bt.raise(); // phones: the label sits over the bars, haloed, so it stays readable
  // callouts: the lowest and highest years always; named moments from hints event1..event5 (year, title, note with {v} = the value,
  // {change} = the change from the year before; at = height as a share of the chart). Values always come from the data.
  type Note = { r: Row; ly: number; side: number; t: string; s: string };
  const rel = base ? " the average" : "";
  const notes: Note[] = [
    { r: coldest, ly: yAt(0.07), side: 1, t: `${coldest.year}: the ${loW} year`, s: base ? `${f.short(Math.abs(coldest.anomaly))} below${rel}` : sgf(coldest.anomaly) },
  ];
  for (let k = 1; k <= 5; k++) {
    const yr = hint<number>(ctx, `event${k}Year`), r = yr != null ? at(yr) : undefined; if (!r || r === coldest || r === warmest) continue;
    const p = d[d.indexOf(r) - 1], ch = p ? r.anomaly - p.anomaly : 0;
    const s = (hint<string>(ctx, `event${k}Note`) ?? "{v}").replace("{v}", sg(r.anomaly)).replace("{change}", f.short(Math.abs(ch)));
    notes.push({ r, ly: yAt(hint<number>(ctx, `event${k}At`) ?? (r.anomaly >= 0 ? 0.88 : 0.07)), side: -1, t: `${r.year}: ${hint<string>(ctx, `event${k}`) ?? ""}`, s });
  }
  notes.push({ r: warmest, ly: yAt(0.97), side: -1, t: `${warmest.year}: the ${hiW} year`, s: base ? `${sg(warmest.anomaly)} above${rel}` : sgf(warmest.anomaly) });
  notes.sort((a, b) => a.r.year - b.r.year);
  // phones: the core's 11 px text floor grows labels by about 340 / ctx.width, so line gaps and stacking steps grow with it
  const ts = narrow ? W / ctx.width : 1, fT = narrow ? Math.max(12, 11.2 * ts) : 12, fS = narrow ? Math.max(10, 11.2 * ts) : 10;
  const gap = narrow ? Math.max(15, Math.round(fS * 1.3 + 1)) : 14, step = fT + gap + 5;
  if (narrow) { // each callout on its own two lines: upper ones stacked down from the top, lower ones up from the bottom; anchored towards the middle
    const midV = (ylo + yhi) / 2, up = notes.filter((n) => n.ly >= midV).sort((a, b) => b.ly - a.ly), dn = notes.filter((n) => n.ly < midV).sort((a, b) => a.ly - b.ly);
    up.forEach((n, k) => { if (k) n.ly = Math.min(n.ly, y.invert(y(up[k - 1].ly) + step)); });
    dn.forEach((n, k) => { if (k) n.ly = Math.max(n.ly, y.invert(y(dn[k - 1].ly) - step)); });
    notes.forEach((n) => (n.side = x(n.r.year) < W / 2 ? 1 : -1));
  }
  const N = g.append("g").selectAll("g").data(notes).join("g");
  N.append("path").attr("d", (n) => { const px = x(n.r.year), py = y(n.r.anomaly), above = n.ly > n.r.anomaly; return `M${px},${py + (above ? -6 : 6)} L${px},${y(n.ly) + (above ? 4 : -12)}`; })
    .style("fill", "none").style("stroke", "var(--muted)");
  N.append("circle").attr("cx", (n) => x(n.r.year)).attr("cy", (n) => y(n.r.anomaly)).attr("r", 4.5).style("fill", (n) => (n.r.anomaly >= 0 ? ctx.ink(1) : ctx.ink(0))).style("stroke", edge).attr("stroke-width", 2);
  const t1 = N.append("text").attr("class", "lab").attr("x", (n) => x(n.r.year) + n.side * 6).attr("y", (n) => y(n.ly)).attr("text-anchor", (n) => (n.side < 0 ? "end" : "start")).style("font-size", `${fT}px`).style("font-weight", 700).text((n) => n.t);
  const t2 = N.append("text").attr("x", (n) => x(n.r.year) + n.side * 6).attr("y", (n) => y(n.ly) + gap).attr("text-anchor", (n) => (n.side < 0 ? "end" : "start")).style("font-size", `${fS}px`).text((n) => n.s);
  // phones: a page-colour halo, so leaders and bars that pass behind a callout don't cut through its words
  // and a page-colour card behind each callout, so a leader of an earlier callout passing behind a later one stops at its words
  if (narrow) { for (const t of [t1, t2]) t.style("paint-order", "stroke").style("stroke", edge).style("stroke-width", 3).style("stroke-linejoin", "round");
    N.each(function () { const gn = d3.select(this), bs = gn.selectAll<SVGTextElement, Note>("text").nodes().map((t) => { try { return t.getBBox(); } catch { return null; } }).filter((b): b is DOMRect => !!b && b.width > 0);
      if (!bs.length) return; const x0 = Math.min(...bs.map((b) => b.x)) - 2, y0 = Math.min(...bs.map((b) => b.y)) - 1, x1 = Math.max(...bs.map((b) => b.x + b.width)) + 2, y1 = Math.max(...bs.map((b) => b.y + b.height)) + 1;
      gn.insert("rect", "text").attr("x", x0).attr("y", y0).attr("width", x1 - x0).attr("height", y1 - y0).attr("rx", 3).style("fill", "var(--surface)").style("pointer-events", "none"); }); }
  // hover: snap to the nearest year
  const hov = g.append("g").style("pointer-events", "none").style("opacity", 0);
  hov.append("circle").attr("r", 5).style("fill", "var(--fg)");
  let cur = -1;
  g.append("rect").attr("x", L).attr("y", T).attr("width", W - L - R).attr("height", H - B - T).style("fill", "transparent").style("cursor", "crosshair")
    .on("pointermove pointerdown", (e: PointerEvent) => { const yr = Math.round(x.invert(d3.pointer(e, g.node())[0])), r = d.find((q) => q.year === yr); if (!r) return;
      hov.style("opacity", 1).select("circle").attr("cx", x(r.year)).attr("cy", y(r.anomaly));
      const rank = d.filter((q) => q.anomaly > r.anomaly).length + 1;
      ctx.tip.say(String(r.year), sgf(r.anomaly), `#${rank} ${hiW} of ${d.length}`, e);
      ctx.detail({ label: `${r.year}`, value: sgf(r.anomaly), note: `#${rank} ${hiW} of ${d.length} years` });
      if (r.year !== cur) { cur = r.year; ctx.sound.pop(Math.max(0, Math.round(((r.anomaly - dlo) / (dhi - dlo || 1)) * 7))); } })
    .on("pointerleave", () => { hov.style("opacity", 0); ctx.tip.hide(); cur = -1; });
  N.raise();
  // one underline: "warmest" in the record year's note, drawn once the line reaches it
  ctx.note.underline(N.filter((n) => n.r === warmest).select("text.lab"), { word: hiW, ink: 1, delay: dur(ctx, 2700) });
  bind(ctx, N, (n) => ({ label: n.t, value: sgf(n.r.anomaly), note: n.s }), (_n) => 5);
  // Play: a guided tour of the callouts
  ctx.play(notes.length, (i) => { N.style("opacity", (_n, j) => (j === i ? 1 : 0.2)); const n = notes[i]; ctx.detail({ label: n.t, value: sgf(n.r.anomaly), note: n.s }); ctx.sound.chime(); }, notes.map((n) => `${n.r.year}`));
  ctx.onEnter(() => {
    const n = (path.node() as SVGPathElement).getTotalLength(), t = dur(ctx, 2200);
    path.attr("stroke-dasharray", `${n} ${n}`).attr("stroke-dashoffset", n).transition().duration(t).ease(d3.easeLinear).attr("stroke-dashoffset", 0).on("end", () => path.attr("stroke-dasharray", null));
    bars.style("opacity", 0).transition().delay((r) => t * ((r.year - d[0].year) / (d.length - 1))).duration(dur(ctx, 200)).style("opacity", 0.35);
    N.style("opacity", 0).transition().delay((n) => t * ((n.r.year - d[0].year) / (d.length - 1)) + dur(ctx, 150)).duration(dur(ctx, 350)).style("opacity", 1).on("start", () => ctx.sound.tick());
  });
};
export default render;
