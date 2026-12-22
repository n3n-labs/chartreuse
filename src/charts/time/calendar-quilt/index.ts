import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, clip, hint, motionSound, staggerPos } from "../../../lib/kit";

type Day = { date: string; count: number; maxMag?: number; place?: string };
const MON = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const render: ChartRender = (ctx) => {
  const all = (ctx.data as Day[]).map((r) => { const t = new Date(String(r.date).slice(0, 10) + "T00:00:00Z"); return { ...r, t, k: Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), 1), dom: t.getUTCDate(), wd: (t.getUTCDay() + 6) % 7 }; }).sort((a, b) => +a.t - +b.t);
  // every month from the first day to the last, so a quiet month still shows; past three years, the latest 36
  const span = d3.utcMonth.range(new Date(all[0].k), d3.utcMonth.offset(new Date(all[all.length - 1].k), 1)), months = span.slice(-36), cut = span.length > 36;
  const d = all.filter((r) => r.k >= +months[0]).map((r, i) => ({ ...r, i })), years = [...new Set(months.map((m) => m.getUTCFullYear()))], multi = years.length > 1;
  const narrow = ctx.width < 520; // phones (docs/mobile.md): three months across (340 wide), short month names, the key and the busiest day on their own lines
  // the key's two lines: on phones the busiest day drops below the typical day when they would meet
  const fc = num(ctx, "count"), top1 = d.slice().sort((a, b) => b.count - a.count)[0];
  const tText = `a typical day: ${fc.short(d3.median(d, (r) => r.count)!)}${cut ? `; the latest ${months.length} months` : ""}`, bText = `Busiest: ${d3.utcFormat(multi ? "%-d %b %Y" : "%-d %b")(top1.t)}, ${fc(top1.count)}`;
  const drop = narrow && 18 + 6 * tText.length > 332 - 6.6 * bText.length;
  // up to a year: three or four months across; longer ranges six across (four on phones), with short names
  const many = months.length > 12, cols = narrow ? (many ? 4 : 3) : many ? 6 : 4, bw = narrow ? 340 / cols : 600 / cols, gap = 2, cell = narrow || many ? (bw - 10) / 7 - gap : 19, letters = cell >= 12, head = letters ? 34 : 20, bh = head + 6 * (cell + gap) + (narrow ? 8 : 14), top = (narrow ? 66 : 46) + (drop ? 14 : 0);
  // months packed by year, each year under its own heading when there are several
  const pos = new Map<number, [number, number]>(), heads: { y: number; Y: number }[] = [];
  let yy = top; for (const Y of years) { const ms = months.filter((m) => m.getUTCFullYear() === Y); if (multi) { heads.push({ y: yy + 14, Y }); yy += 22; }
    ms.forEach((m, k) => pos.set(+m, [(k % cols) * bw + 6, yy + Math.floor(k / cols) * bh])); yy += Math.ceil(ms.length / cols) * bh; }
  const W = narrow ? 340 : cols * bw, H = yy, g = ctx.svg(W, H);
  const max = d3.max(d, (r) => r.count)! || 1, f = num(ctx, "count"), fm = num(ctx, "maxMag");
  // shade: one ink, stronger with more quakes; a square-root ramp keeps quiet days visible
  const op = d3.scaleSqrt().domain([0, max]).range([0.08, 1]);
  // legend
  const lg = g.append("g").attr("transform", "translate(8,14)");
  // five doubling steps up to a round value at or below the busiest day (5 to 80 in the example)
  const e10 = 10 ** Math.floor(Math.log10(max)), topV = [8, 5, 4, 2, 1].map((m) => m * e10).find((v) => v <= max) ?? max;
  const steps = [16, 8, 4, 2, 1].map((k) => topV / k), sLab = (v: number) => (v >= 1000 ? d3.format(".2~s")(v) : f.short(v)), long = steps.some((v) => sLab(v).length > 2);
  lg.selectAll("rect").data(steps).join("rect").attr("x", (_v, i) => (narrow ? 124 : 108) + i * 22).attr("y", -10).attr("width", 18).attr("height", 12).attr("rx", 3).style("fill", ctx.ink(1)).style("opacity", (v) => op(v));
  lg.selectAll("text.k").data(steps).join("text").attr("class", "v k").attr("x", (_v, i) => (narrow ? 133 : 117) + i * 22).attr("y", 14).attr("text-anchor", "middle").style("font-size", "9px").style("fill", "var(--muted)").text((v, i) => (!long || i === 0 || i === steps.length - 1 ? sLab(v) : ""));
  lg.append("text").attr("y", 0).style("font-size", "10px").text(clip(`${f.word || "total"} a day`, 20));
  lg.append("text").attr("x", narrow ? 0 : 232).attr("y", narrow ? 30 : 0).style("font-size", "10px").text(tText);
  g.append("g").selectAll("text").data(heads).join("text").attr("class", "lab").attr("x", 6).attr("y", (h) => h.y).style("font-size", "13px").style("font-weight", 700).text((h) => `${h.Y}`);
  const blocks = g.selectAll("g.m").data(months.map((m) => +m)).join("g").attr("class", "m").attr("transform", (m) => `translate(${pos.get(m)})`);
  const mon = (m: number) => MON[new Date(m).getUTCMonth()];
  blocks.append("text").attr("class", "lab").attr("y", 12).style("font-size", "12px").style("font-weight", 700).text((m) => (narrow || many ? mon(m).slice(0, 3) : mon(m)));
  blocks.append("text").attr("class", "v").attr("x", 7 * (cell + gap) - 2).attr("y", 12).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text((m) => (letters ? f.short : sLab)(d3.sum(d.filter((r) => r.k === m), (r) => r.count)));
  blocks.selectAll("text.wd").data(letters ? ["M", "T", "W", "T", "F", "S", "S"] : []).join("text").attr("class", "wd").attr("x", (_s, i) => i * (cell + gap) + cell / 2).attr("y", 28).attr("text-anchor", "middle").style("font-size", "8px").text((s) => s);
  // the week row from the calendar itself (the month's first weekday), so a month with missing days still lines up
  const weekRow = (r: (typeof d)[number]) => Math.floor(((new Date(r.k).getUTCDay() + 6) % 7 + r.dom - 1) / 7);
  const cells = blocks.selectAll("rect.c").data((m) => d.filter((r) => r.k === m)).join("rect").attr("class", "c")
    .attr("x", (r) => r.wd * (cell + gap)).attr("y", (r) => head + weekRow(r) * (cell + gap)).attr("width", cell).attr("height", cell).attr("rx", 4)
    .style("fill", ctx.ink(1)).style("opacity", (r) => op(r.count));
  const fmtDate = (r: { t: Date }) => d3.utcFormat(multi ? "%A %-d %B %Y" : "%A %-d %B")(r.t);
  // the optional note: the day's top value (hints.maxWord, "strongest" in the example) and where or what it was
  const maxWord = hint<string>(ctx, "maxWord") ?? "top", note = (r: Day) => [r.maxMag != null ? `${maxWord} ${fm(r.maxMag)}` : "", r.place ?? ""].filter(Boolean).join(": ");
  bind(ctx, cells, (r) => ({ label: fmtDate(r), value: f(r.count), note: note(r) }), (r) => Math.min(9, Math.round((r.count / max) * 9)));
  // ring and name the three busiest days
  const busiest = d.slice().sort((a, b) => b.count - a.count).slice(0, 3);
  const ring = blocks.selectAll("rect.ring").data((m) => busiest.filter((r) => r.k === m)).join("rect").attr("class", "ring").attr("x", (r) => r.wd * (cell + gap) - 2).attr("y", (r) => head + weekRow(r) * (cell + gap) - 2)
    .attr("width", cell + 4).attr("height", cell + 4).attr("rx", 6).style("fill", "none").style("stroke", "var(--fg)").attr("stroke-width", 1.6).style("pointer-events", "none");
  blocks.selectAll("text.n").data((m) => (narrow ? [] : busiest.filter((r) => r.k === m).slice(0, 1))).join("text").attr("class", "v n").attr("x", (r) => r.wd * (cell + gap) + cell / 2).attr("y", (r) => head + weekRow(r) * (cell + gap) + cell / 2 + 4).attr("text-anchor", "middle")
    .style("font-size", "9px").style("font-weight", 700).style("fill", "var(--surface)").style("pointer-events", "none").text((r) => f.short(r.count));
  g.append("text").attr("class", "lab").attr("x", W - 8).attr("y", narrow ? (drop ? 58 : 44) : 14).attr("text-anchor", "end").style("font-size", "11px").style("font-weight", 600).text(bText);
  if (!narrow && top1.place) g.append("text").attr("x", W - 8).attr("y", 28).attr("text-anchor", "end").style("font-size", "10px").text(top1.place.replace(/^.* of /, "near "));
  // the fill carries most of the clip: about 4.4s from first day to last (12ms a day for a year, faster for longer
  // ranges), then the three busiest days are ringed just after the last day lands (Dec 15: it used to finish in ~2s
  // and sit still for 4s of a 6.8s clip)
  const step = dur(ctx, Math.min(12, 4400 / Math.max(1, d.length - 1))), fillEnd = dur(ctx, 300) + step * (d.length - 1);
  ctx.onEnter(() => {
    cells.style("opacity", 0).transition().delay((r) => r.i * step).duration(dur(ctx, 300)).style("opacity", (r) => op(r.count));
    // paper filling in day by day, quiet and low (Neha, 11 Dec: "a little bit too noisy"): it runs exactly while the days
    // appear and lifts a little on the busy days as they come in
    motionSound(ctx, { ms: fillEnd, pos: staggerPos(d.length, dur(ctx, 300), step, d3.easeCubicInOut), vol: 0.4,
      value: (p) => { const i = Math.min(d.length - 1, Math.round(p * (d.length - 1))); return 0.05 + 0.3 * Math.sqrt(d[i].count / max); } });
    ring.style("opacity", 0).transition().delay(fillEnd + dur(ctx, 150)).duration(dur(ctx, 400)).style("opacity", 1).on("start", (_r, i) => { if (i === 0) ctx.sound.chime(); });
  });
};
export default render;
