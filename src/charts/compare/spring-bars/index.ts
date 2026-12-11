import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, domainFor, hint, clip } from "../../../lib/kit";

type Row = { region: string; change: number; low: number; high: number; group?: string };
type Data = { year: number; regions: Row[] };

const render: ChartRender = (ctx) => {
  const D = ctx.data as Data;
  // hints: anchor = a row pinned on top (World in the example); names = short labels; groups = { section: [rows] } for data
  // without a group field; group = the heading for rows in no section (shown only when there are two or more sections)
  const names = hint<Record<string, string>>(ctx, "names") ?? {}, nm = (r: Row) => clip(names[r.region] ?? r.region, 30);
  const anchorName = hint<string>(ctx, "anchor"), world = anchorName == null ? undefined : D.regions.find((r) => r.region === anchorName);
  const hinted = hint<Record<string, string[]>>(ctx, "groups") ?? {}, rest = hint<string>(ctx, "group") ?? "Other";
  const sec = (r: Row) => r.group ?? Object.keys(hinted).find((k) => hinted[k].includes(r.region)) ?? "";
  // sections in the data's order of first appearance, the rows in no section first
  const secs = [...new Set(D.regions.filter((r) => r !== world).map(sec))].sort((a, b) => (a === "" ? -1 : b === "" ? 1 : 0));
  type Item = Row & { kind: number; y: number };
  const rowH = 34, items: Item[] = []; let y = 70;
  const head: { t: string; y: number }[] = [];
  if (world) { items.push({ ...world, kind: 0, y }); y += rowH + 16; }
  secs.forEach((t, si) => {
    if (si) y += 16;
    if (secs.length > 1) { head.push({ t: t || rest, y: y - 6 }); y += 10; }
    D.regions.filter((r) => r !== world && sec(r) === t).sort((a, b) => a.change - b.change).forEach((r) => { items.push({ ...r, kind: Math.min(si + 1, 6), y }); y += rowH; });
  });
  const ink = (k: number) => (k < 6 ? ctx.ink(k) : ctx.rest);
  const W = 600, H = y + 10, g = ctx.svg(W, H);
  // the scale from the data (−100 % to 0 in the example); the wall sits at zero
  const f = num(ctx, "change"), pct = f.format === "percent";
  const x = d3.scaleLinear().domain(domainFor(ctx, D.regions.flatMap((r) => [r.low, r.high, r.change]), "change")).range([196, 528]), x0 = x(0);
  const wall = hint<string | number>(ctx, "from"), sh = (v: number) => f.short(pct ? Math.round(v) : v);
  const ticks = x.ticks(4).filter((v) => v !== 0);

  // the anchor wall at zero and a few guides
  ticks.forEach((v) => { g.append("line").attr("x1", x(v)).attr("x2", x(v)).attr("y1", 54).attr("y2", H - 10).style("stroke", "var(--grid)");
    g.append("text").attr("class", "v").attr("x", x(v)).attr("y", 46).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text(f.short(v)); });
  g.append("rect").attr("x", x0).attr("y", 54).attr("width", 6).attr("height", H - 64).attr("rx", 2).style("fill", "var(--muted)");
  g.append("text").attr("class", "v").attr("x", x0 + 3).attr("y", 46).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text(wall != null ? String(wall) : f.short(0));
  const cap = hint<string>(ctx, "caption") ?? (f.field as { description?: string } | undefined)?.description;
  if (cap) g.append("text").attr("class", "lab").attr("x", 0).attr("y", 18).style("font-size", "11px").style("fill", "var(--muted)").text(cap.replace("{year}", String(D.year)));
  head.forEach((h) => g.append("text").attr("class", "lab").attr("x", 0).attr("y", h.y).style("font-size", "11px").style("font-weight", 700).style("fill", "var(--muted)").text(h.t.toUpperCase()));

  // a coil from the wall to the value: len > 0 pulls left (a fall), len < 0 pulls right (a rise)
  const spring = (len: number) => { const s = len < 0 ? -1 : 1, a = Math.abs(len), n = Math.max(4, Math.round(a / 11)), lead = Math.min(7, a / 2), body = Math.max(0, a - 2 * lead), pts: [number, number][] = [[x0, 0], [x0 - s * lead, 0]];
    for (let i = 0; i < n; i++) pts.push([x0 - s * (lead + (body * (i + 0.5)) / n), i % 2 ? 6 : -6]); pts.push([x0 - s * (lead + body), 0], [x0 - s * a, 0]); return d3.line()(pts)!; };
  const row = g.selectAll("g.r").data(items).join("g").attr("class", "r").attr("transform", (r) => `translate(0,${r.y})`);
  const ci = row.append("rect").attr("x", (r) => x(r.low)).attr("width", (r) => x(r.high) - x(r.low)).attr("y", -9).attr("height", 18).attr("rx", 9).style("fill", (r) => ink(r.kind)).style("opacity", 0.12);
  const coil = row.append("path").attr("d", (r) => spring(x0 - x(r.change))).style("fill", "none").style("stroke", (r) => ink(r.kind)).attr("stroke-width", (r) => (r.kind ? 2 : 2.6)).attr("stroke-linejoin", "round");
  const bob = row.append("circle").attr("cx", (r) => x(r.change)).attr("r", (r) => (r.kind ? 7 : 9)).style("fill", (r) => ink(r.kind));
  row.append("text").attr("class", "lab").attr("x", 0).attr("y", 4).style("font-size", (r) => (r.kind ? "12px" : "13.5px")).style("font-weight", (r) => (r.kind ? 500 : 700)).text(nm);
  row.append("text").attr("class", "v").attr("x", W).attr("y", 4).attr("text-anchor", "end").style("font-size", (r) => (r.kind ? "12px" : "14px")).style("font-weight", 700).style("fill", (r) => ink(r.kind)).text((r) => sh(r.change));
  const info = (r: Item) => ({ label: names[r.region] ?? r.region, value: `${f(r.change)}${wall != null ? ` since ${wall}` : ""}`, note: `likely range ${f.short(r.low)} to ${f(r.high)}` });
  bind(ctx, row, info, (r) => items.indexOf(r));
  const b = ctx.button("Show uncertainty", () => { const on = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", String(on)); ci.transition().duration(300).style("opacity", on ? 0.12 : 0); }, true);

  // spring in: stretch past the value, bounce back, settle
  ctx.onEnter(() => {
    // physics setting (meta.physics): bounciness sets how much the springs wobble (0: none, 0.6: the chart's own, 1: the most)
    const bo = ctx.physics({ restitution: 0.6 }).restitution, ease = bo < 0.02 ? d3.easeCubicOut : d3.easeElasticOut.amplitude(1).period(0.38 * (0.5 / bo) ** 0.6);
    coil.attr("d", spring(1)); bob.attr("cx", x0);
    coil.transition().delay((_r, i) => i * 90).duration(dur(ctx, 1400)).ease(ease).attrTween("d", (r) => (t) => spring((x0 - x(r.change)) * t || 1));
    bob.transition().delay((_r, i) => i * 90).duration(dur(ctx, 1400)).ease(ease).attr("cx", (r) => x(r.change)).on("start", (_r, i) => ctx.sound.plink(0.3 + i / 14));
  });
};
export default render;
