import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, fillRow, clip } from "../../../lib/kit";

type Row = { region: string; y2013: number; y2023: number };
type Step = { name: string[]; kind: "total" | "step"; from: number; to: number; row?: Row };

const LINES: Record<string, string[]> = { "Latin America and the Caribbean": ["Latin America", "& Caribbean"], "Northern America": ["Northern", "America"] };
// other long names break at the space nearest the middle, each line clipped to 14 characters
const wrap = (n: string) => { if (n.length <= 12 || !n.includes(" ")) return [clip(n, 14)]; const sp = [...n.matchAll(/ /g)].map((m) => m.index!), k = d3.least(sp, (i) => Math.abs(i - n.length / 2))!; return [clip(n.slice(0, k), 14), clip(n.slice(k + 1), 14)]; };
const render: ChartRender = (ctx) => {
  // labels on marks: short SI numbers for big counts (7.18B, +389M, +440k), else the field's own short form
  const f = num(ctx, "y2023");
  const bn = (v: number) => (f.format !== "percent" && f.format !== "currency" && !/^[°‰′″]/.test(f.unit) && Math.abs(v) >= 1e4 ? d3.format(".3~s")(v).replace("G", "B") : f.short(v));
  const mn = (v: number) => `${v >= 0 ? "+" : "−"}${bn(Math.abs(v))}`;
  const full = (v: number) => `${v >= 0 ? "+" : "−"}${f(Math.abs(v))}`;
  const rows = ctx.data as Row[];
  // words from meta.hints (the example's "World", 2013, 2023), else the field descriptions, else neutral ones
  const hs = ctx.meta.hints ?? {}, yr = (k: string) => ctx.meta.fields.find((fd) => fd.name === k)?.description.match(/\b\d{4}\b/)?.[0];
  const A = String(hs.from ?? yr("y2013") ?? "start"), Z = String(hs.to ?? yr("y2023") ?? "end");
  // the total row (hints.total) is optional: used when present, else the parts are summed and called "Total"
  const world = rows.find((r) => r.region.toLowerCase() === String(hs.total ?? "Total").toLowerCase());
  const TOT = world?.region ?? "Total", whole = world && hs.whole ? String(hs.whole) : "the total change";
  let parts = rows.filter((r) => r !== world).sort((a, b) => b.y2023 - b.y2013 - (a.y2023 - a.y2013));
  // past 12 steps the smallest changes fold into one "Other" step
  if (parts.length > 12) { const keep = new Set(parts.slice().sort((a, b) => Math.abs(b.y2023 - b.y2013) - Math.abs(a.y2023 - a.y2013)).slice(0, 11)), rest = parts.filter((r) => !keep.has(r));
    parts = [...parts.filter((r) => keep.has(r)), { region: `Other (${rest.length})`, y2013: d3.sum(rest, (r) => r.y2013), y2023: d3.sum(rest, (r) => r.y2023) }].sort((a, b) => b.y2023 - b.y2013 - (a.y2023 - a.y2013)); }
  const t0 = world?.y2013 ?? d3.sum(parts, (r) => r.y2013), t1 = world?.y2023 ?? d3.sum(parts, (r) => r.y2023);
  const steps: Step[] = [{ name: [TOT, A], kind: "total", from: 0, to: t0 }];
  let run = t0;
  parts.forEach((r) => { const ch = r.y2023 - r.y2013; steps.push({ name: LINES[r.region] ?? wrap(r.region), kind: "step", from: run, to: run + ch, row: r }); run += ch; });
  steps.push({ name: [TOT, Z], kind: "total", from: 0, to: t1 });
  const growth = t1 - t0;
  const per100 = (v: number) => (growth ? `${Math.round((v / growth) * 100)} in every 100 of ${whole}` : undefined);
  const info = (s: Step) => (s.kind === "total" ? { label: s.name.join(" "), value: f(s.to) } : { label: s.row!.region, value: full(s.to - s.from), note: per100(s.to - s.from) });
  if (ctx.width < 520) return phone(ctx, steps, info, bn, mn, growth, parts, whole, `${A} to ${Z}`);
  const W = 600,
    H = 360, L = 48, R = 8, top = 30, base = H - 52, g = ctx.svg(W, H);
  const x = d3.scaleBand<number>().domain(d3.range(steps.length)).range([L, W - R]).padding(0.26);
  // the axis starts just below the lowest running total so the steps are visible (7 billion in the example); the zig-zag on the totals says so
  const ends = steps.flatMap((s) => (s.kind === "total" ? [s.to] : [s.from, s.to])), vlo = d3.min(ends)!, vhi = d3.max(ends)!, pad = (vhi - vlo || Math.abs(vhi) || 1) * 0.25;
  const y = d3.scaleLinear().domain([Math.max(0, vlo - pad), vhi + pad]).nice().range([base, top]);
  const broken = y.domain()[0] > 0;
  y.ticks(6).forEach((t) => {
    g.append("line").attr("x1", L).attr("x2", W - R).attr("y1", y(t)).attr("y2", y(t)).style("stroke", "var(--grid)").attr("stroke-dasharray", "2 4");
    g.append("text").attr("class", "v").attr("x", L - 6).attr("y", y(t) + 3).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text(bn(t));
  });
  const lo = (s: Step) => (s.kind === "total" ? base : y(Math.max(s.from, s.to)));
  const hi = (s: Step) => (s.kind === "total" ? y(s.to) : y(Math.min(s.from, s.to)));
  const fill = (s: Step) => (s.kind === "total" ? "var(--fg)" : s.to >= s.from ? ctx.ink(2) : ctx.ink(1));
  // dashed connectors from each bar's end to the next bar's start
  const conn = g.append("g");
  steps.slice(0, -1).forEach((s, i) => conn.append("line").attr("x1", x(i)! + x.bandwidth()).attr("x2", x(i + 1)!).attr("y1", y(s.to)).attr("y2", y(s.to)).style("stroke", "var(--muted)").attr("stroke-dasharray", "2 2"));
  const col = g.selectAll("g.c").data(steps).join("g").attr("class", "c").attr("transform", (_s, i) => `translate(${x(i)},0)`);
  col.append("rect").attr("x", -4).attr("width", x.bandwidth() + 8).attr("y", top).attr("height", base - top + 40).style("fill", "transparent");
  const bar = col.append("rect").attr("width", x.bandwidth()).attr("rx", 2).style("fill", fill).style("opacity", (s) => (s.kind === "total" ? 0.85 : 1))
    .attr("y", (s) => Math.min(lo(s), hi(s))).attr("height", (s) => Math.max(1.5, Math.abs(hi(s) - lo(s))));
  // axis-break marks on the totals
  col.filter((s) => broken && s.kind === "total").append("path").attr("d", `M-2,${base - 10} l${x.bandwidth() / 4},-5 l${x.bandwidth() / 4},5 l${x.bandwidth() / 4},-5 l${x.bandwidth() / 4 + 2},5`)
    .style("fill", "none").style("stroke", "var(--surface)").attr("stroke-width", 3);
  const val = col.append("text").attr("class", "v").attr("x", x.bandwidth() / 2).attr("y", (s) => Math.min(lo(s), hi(s)) - 6).attr("text-anchor", "middle")
    .style("font-size", "11px").style("font-weight", (s) => (s.kind === "total" ? 700 : 500)).text((s) => (s.kind === "total" ? bn(s.to) : mn(s.to - s.from)));
  const lab = col.append("text").attr("class", "lab").attr("x", x.bandwidth() / 2).attr("y", base + 16).attr("text-anchor", "middle").style("font-size", "11px").style("font-weight", (s) => (s.kind === "total" ? 700 : 400));
  lab.selectAll("tspan").data((s) => s.name).join("tspan").attr("x", x.bandwidth() / 2).attr("dy", (_t, i) => (i ? 13 : 0)).text((t) => t);
  bind(ctx, col, info, (s) => steps.indexOf(s));
  col.on("pointerenter.f", function () { col.style("opacity", 0.35); d3.select(this).style("opacity", 1); }).on("pointerleave.f", () => col.style("opacity", 1));
  ctx.play(steps.length, (i) => { col.style("opacity", (_s, j) => (j <= i ? 1 : 0.15)); ctx.detail(info(steps[i])); }, steps.map((s) => s.name.join(" ")));
  const aa = parts.slice(0, 2), share = d3.sum(aa, (r) => r.y2023 - r.y2013) / growth;
  ctx.detail({ label: `${aa.map((r) => r.region).join(" and ")}`, value: growth ? `${Math.round(share * 100)} in every 100 of ${whole}` : full(0), note: `${full(growth)}, ${A} to ${Z}` });
  ctx.onEnter(() => {
    // the steps drop in one after another, like blocks stacking up
    const T = dur(ctx, 500), gap = 260;
    bar.style("opacity", 0).attr("transform", "translate(0,-24)").transition().duration(T).delay((_s, i) => i * gap).ease(d3.easeBackOut.overshoot(1.6))
      .style("opacity", (s) => (s.kind === "total" ? 0.85 : 1)).attr("transform", "translate(0,0)").on("start", (_s, i) => (i === steps.length - 1 ? ctx.sound.chime() : ctx.sound.tick()));
    val.style("opacity", 0).transition().duration(200).delay((_s, i) => i * gap + T).style("opacity", 1);
    conn.style("opacity", 0).transition().delay(steps.length * gap).duration(300).style("opacity", 1);
  });
};

// phones (docs/mobile.md): the waterfall runs top to bottom, one row per step, the name above its bar and the change at
// its end; rows fill the height they are given
function phone(ctx: Parameters<ChartRender>[0], steps: Step[], info: (s: Step) => { label: string; value: string; note?: string }, bn: (v: number) => string, mn: (v: number) => string, growth: number, parts: Row[], whole: string, span: string) {
  const W = 340, top = 6, RH = fillRow(ctx, W, steps.length, top + 30, 40, 84), H = top + steps.length * RH + 26, L = 4, R = 52, g = ctx.svg(W, H);
  const ends = steps.flatMap((s) => (s.kind === "total" ? [s.to] : [s.from, s.to])), vlo = d3.min(ends)!, vhi = d3.max(ends)!, pad = (vhi - vlo || Math.abs(vhi) || 1) * 0.25;
  const x = d3.scaleLinear().domain([Math.max(0, vlo - pad), vhi + pad * 0.2]).nice().range([L, W - R]), broken = x.domain()[0] > 0;
  const bh = Math.min(RH * 0.5, RH - 20), by = RH - bh - 3;
  x.ticks(3).forEach((t) => {
    g.append("line").attr("x1", x(t)).attr("x2", x(t)).attr("y1", top).attr("y2", H - 22).style("stroke", "var(--grid)").attr("stroke-dasharray", "2 4");
    g.append("text").attr("class", "v").attr("x", x(t)).attr("y", H - 6).attr("text-anchor", x(t) < L + 16 ? "start" : "middle").style("font-size", "11px").style("fill", "var(--muted)").text(bn(t));
  });
  const a = (s: Step) => (s.kind === "total" ? x.range()[0] : x(Math.min(s.from, s.to))), b = (s: Step) => (s.kind === "total" ? x(s.to) : x(Math.max(s.from, s.to)));
  const fill = (s: Step) => (s.kind === "total" ? "var(--fg)" : s.to >= s.from ? ctx.ink(2) : ctx.ink(1));
  // dashed connectors from each bar's end down to the next bar
  const conn = g.append("g");
  steps.slice(0, -1).forEach((s, i) => conn.append("line").attr("x1", x(s.to)).attr("x2", x(s.to)).attr("y1", top + i * RH + by + bh).attr("y2", top + (i + 1) * RH + by).style("stroke", "var(--muted)").attr("stroke-dasharray", "2 2"));
  const row = g.selectAll("g.r").data(steps).join("g").attr("class", "r").attr("transform", (_s, i) => `translate(0,${top + i * RH})`);
  row.append("rect").attr("x", 0).attr("width", W).attr("height", RH).style("fill", "transparent");
  row.append("text").attr("class", "lab").attr("x", L).attr("y", by - 5).style("font-size", "12px").style("font-weight", (s) => (s.kind === "total" ? 700 : 400)).text((s) => s.row?.region ?? s.name.join(" "));
  const bar = row.append("rect").attr("y", by).attr("height", bh).attr("rx", 2).style("fill", fill).style("opacity", (s) => (s.kind === "total" ? 0.85 : 1)).attr("x", a).attr("width", (s) => Math.max(1.5, b(s) - a(s)));
  // the axis starts above zero: a zig-zag on the totals says so
  row.filter((s) => broken && s.kind === "total").append("path").attr("d", `M${L + 8},${by - 1} l-4,${bh / 4} l4,${bh / 4} l-4,${bh / 4} l4,${bh / 4 + 1}`).style("fill", "none").style("stroke", "var(--surface)").attr("stroke-width", 3);
  const val = row.append("text").attr("class", "v").attr("x", (s) => b(s) + 5).attr("y", by + bh / 2 + 4).style("font-size", "12px").style("font-weight", (s) => (s.kind === "total" ? 700 : 500)).text((s) => (s.kind === "total" ? bn(s.to) : mn(s.to - s.from)));
  bind(ctx, row, info, (s) => steps.indexOf(s));
  row.on("pointerenter.f", function () { row.style("opacity", 0.35); d3.select(this).style("opacity", 1); }).on("pointerleave.f", () => row.style("opacity", 1));
  ctx.play(steps.length, (i) => { row.style("opacity", (_s, j) => (j <= i ? 1 : 0.15)); ctx.detail(info(steps[i])); }, steps.map((s) => s.name.join(" ")));
  const aa = parts.slice(0, 2), share = d3.sum(aa, (r) => r.y2023 - r.y2013) / growth;
  ctx.detail({ label: `${aa.map((r) => r.region).join(" and ")}`, value: growth ? `${Math.round(share * 100)} in every 100 of ${whole}` : mn(0), note: `${mn(growth)}, ${span}` });
  ctx.onEnter(() => {
    const T = dur(ctx, 500), gap = 220;
    bar.style("opacity", 0).attr("transform", "translate(-16,0)").transition().duration(T).delay((_s, i) => i * gap).ease(d3.easeBackOut.overshoot(1.6))
      .style("opacity", (s) => (s.kind === "total" ? 0.85 : 1)).attr("transform", "translate(0,0)").on("start", (_s, i) => (i === steps.length - 1 ? ctx.sound.chime() : ctx.sound.tick()));
    val.style("opacity", 0).transition().duration(200).delay((_s, i) => i * gap + T).style("opacity", 1);
    conn.style("opacity", 0).transition().delay(steps.length * gap).duration(300).style("opacity", 1);
  });
}
export default render;
