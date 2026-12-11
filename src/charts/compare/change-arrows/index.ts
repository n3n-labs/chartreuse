import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint, domainFor, fillRow } from "../../../lib/kit";

type Row = { country: string; y1970: number; y2023: number };
type Ref = { unit: string; value: number; name: string };

const render: ChartRender = (ctx) => {
  const d = (ctx.data as Row[]).slice().sort((a, b) => a.y2023 - b.y2023);
  // phones (docs/mobile.md): each name above its arrow so arrows get the full width, the key line and the reference label on
  // their own lines, three ticks; rows fill the height
  const narrow = ctx.width < 520, top = narrow ? 58 : 50, W = narrow ? 340 : 600, RH = narrow ? fillRow(ctx, W, d.length, top + 24, 36, 64) : 30;
  const L = narrow ? 34 : 104, R = narrow ? 30 : 22, H = top + d.length * RH + 24, g = ctx.svg(W, H), ay = narrow ? RH - 10 : RH / 2;
  // the two ends' labels: hints.from / hints.to, else the year in the field's description, else "start" / "end"
  const side = (h: string, k: string, alt: string) => String(hint<string>(ctx, h) ?? "") || ctx.meta.fields.find((x) => x.name === k)?.description.match(/\b(1[5-9]|20)\d\d\b/)?.[0] || alt;
  const f = num(ctx, "y2023"), y0 = side("from", "y1970", "start"), y1 = side("to", "y2023", "end"), noun = hint<string>(ctx, "noun");
  // a reference line (the 2.1 replacement level for the example) from meta.hints, drawn only while the field keeps the hint's unit
  const rf = hint<Ref>(ctx, "reference"), REF = rf && rf.unit === f.unit ? rf : null;
  const x = d3.scaleLinear().domain(domainFor(ctx, d.flatMap((r) => [r.y1970, r.y2023]).concat(REF ? [REF.value] : []), "y2023")).range([L, W - R]);
  // with a reference, colour by which side of it a row ends; without one, by whether it fell or rose
  const below = (r: Row) => (REF ? r.y2023 < REF.value : r.y2023 < r.y1970);
  const col = (r: Row) => (below(r) ? ctx.ink(0) : ctx.ink(1));
  // arrowheads, one per ink
  const uid = Math.random().toString(36).slice(2, 8);
  const defs = g.append("defs");
  [0, 1].forEach((i) => defs.append("marker").attr("id", `ca-${uid}-${i}`).attr("viewBox", "0 0 10 10").attr("refX", 8).attr("refY", 5).attr("markerWidth", 7).attr("markerHeight", 7).attr("orient", "auto-start-reverse")
    .append("path").attr("d", "M0,0 L10,5 L0,10 Z").style("fill", ctx.ink(i)));
  x.ticks(narrow ? 4 : 8).forEach((t) => {
    g.append("line").attr("x1", x(t)).attr("x2", x(t)).attr("y1", top - 12).attr("y2", H - 20).style("stroke", "var(--grid)").attr("stroke-dasharray", "2 4");
    g.append("text").attr("class", "v").attr("x", x(t)).attr("y", H - 6).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text(f.short(t));
  });
  // replacement level, the line that matters
  if (REF) g.append("line").attr("x1", x(REF.value)).attr("x2", x(REF.value)).attr("y1", top - 22).attr("y2", H - 20).style("stroke", "var(--fg)").attr("stroke-width", 1.4).attr("stroke-dasharray", "5 3");
  if (REF) g.append("text").attr("class", "lab").attr("x", x(REF.value) + 6).attr("y", narrow ? top - 18 : top - 26).style("font-size", "11px").style("font-weight", 700).style("fill", "var(--fg)").text(`${f.short(REF.value)} ${REF.name}`);
  g.append("text").attr("class", "lab").attr("x", narrow ? 2 : W - R).attr("y", 14).attr("text-anchor", narrow ? "start" : "end").style("font-size", "11px").style("fill", "var(--muted)").text(`${f.word ? f.word + " · " : ""}arrows run ${y0} → ${y1}`);
  const row = g.selectAll("g.r").data(d).join("g").attr("class", "r").attr("transform", (_r, i) => `translate(0,${top + i * RH})`);
  row.append("rect").attr("x", 0).attr("width", W).attr("y", 0).attr("height", RH).style("fill", "transparent");
  row.append("text").attr("class", "lab").attr("x", narrow ? 2 : L - 10).attr("y", narrow ? 12 : RH / 2 + 4).attr("text-anchor", narrow ? "start" : "end").style("font-size", "12px").text((r) => r.country);
  row.append("circle").attr("cx", (r) => x(r.y1970)).attr("cy", ay).attr("r", 3.5).style("fill", "var(--surface)").style("stroke", col).attr("stroke-width", 1.5);
  const arrow = row.append("line").attr("y1", ay).attr("y2", ay).attr("x1", (r) => { const dx = x(r.y2023) - x(r.y1970); return x(r.y1970) + Math.sign(dx) * Math.min(4, Math.abs(dx) / 2); }).attr("x2", (r) => x(r.y2023))
    .style("stroke", col).attr("stroke-width", 2.5).attr("marker-end", (r) => `url(#ca-${uid}-${below(r) ? 0 : 1})`);
  // the new value sits beyond the arrowhead, the old one beyond the start (sides swap for a row that rose)
  const up = (r: Row) => r.y2023 > r.y1970;
  row.append("text").attr("class", "v").attr("x", (r) => x(r.y2023) + (up(r) ? 8 : -8)).attr("y", ay + 4).attr("text-anchor", (r) => (up(r) ? "start" : "end")).style("font-size", "11px").style("font-weight", 700).style("fill", col).text((r) => f.short(r.y2023));
  row.append("text").attr("class", "v").attr("x", (r) => x(r.y1970) + (up(r) ? -8 : 8)).attr("y", ay + 4).attr("text-anchor", (r) => (up(r) ? "end" : "start")).style("font-size", narrow ? "11px" : "10px").style("fill", "var(--muted)").text((r) => f.short(r.y1970));
  const info = (r: Row) => ({ label: r.country, value: `${f.short(r.y1970)} → ${f(r.y2023)}`, note: `${r.y2023 < r.y1970 ? "down" : "up"} ${f.short(Math.abs(r.y1970 - r.y2023))}${REF ? ` · ${below(r) ? "below" : "above"} ${REF.name}` : ""}` });
  bind(ctx, row, info, (r) => d.indexOf(r));
  row.on("pointerenter.f", function () { row.style("opacity", 0.35); d3.select(this).style("opacity", 1); }).on("pointerleave.f", () => row.style("opacity", 1));
  const nBelow = d.filter(below).length;
  const n70 = REF ? d.filter((r) => r.y1970 < REF.value).length : 0;
  ctx.detail(REF ? { label: `${nBelow} of these ${d.length}${noun ? ` ${noun}` : ""}`, value: `now below ${REF.name}`, note: `in ${y0}, ${n70 === 1 ? "only one was" : `${n70} were`}` }
    : { label: `${nBelow} of these ${d.length}`, value: `fell from ${y0} to ${y1}`, note: `${d.length - nBelow} rose or held` });
  ctx.onEnter(() => {
    // arrows shoot from the start value to the end value
    arrow.attr("x2", (r) => x(r.y1970)).transition().duration(dur(ctx, 1000)).delay((_r, i) => i * 70).ease(d3.easeCubicInOut).attr("x2", (r) => x(r.y2023));
    ctx.sound.whoosh();
  });
};
export default render;
