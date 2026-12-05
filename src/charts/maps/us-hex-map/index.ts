import * as d3 from "d3";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, dur, hint, num as numFmt } from "../../../lib/kit";

type Row = { fips: string; state: string; mig: number | null; per1000: number | null };

// One equal hexagon per state, placed roughly where the state is (odd rows shift right by half a hexagon).
const GRID: [string, string, number, number][] = [
  ["02", "AK", 0, 0], ["23", "ME", 11, 0],
  ["55", "WI", 6, 1], ["50", "VT", 9, 1], ["33", "NH", 10, 1],
  ["53", "WA", 1, 2], ["16", "ID", 2, 2], ["30", "MT", 3, 2], ["38", "ND", 4, 2], ["27", "MN", 5, 2], ["17", "IL", 6, 2], ["26", "MI", 7, 2], ["36", "NY", 9, 2], ["25", "MA", 10, 2],
  ["41", "OR", 1, 3], ["32", "NV", 2, 3], ["56", "WY", 3, 3], ["46", "SD", 4, 3], ["19", "IA", 5, 3], ["18", "IN", 6, 3], ["39", "OH", 7, 3], ["42", "PA", 8, 3], ["34", "NJ", 9, 3], ["09", "CT", 10, 3], ["44", "RI", 11, 3],
  ["06", "CA", 1, 4], ["49", "UT", 2, 4], ["08", "CO", 3, 4], ["31", "NE", 4, 4], ["29", "MO", 5, 4], ["21", "KY", 6, 4], ["54", "WV", 7, 4], ["51", "VA", 8, 4], ["24", "MD", 9, 4], ["10", "DE", 10, 4],
  ["04", "AZ", 2, 5], ["35", "NM", 3, 5], ["20", "KS", 4, 5], ["05", "AR", 5, 5], ["47", "TN", 6, 5], ["37", "NC", 7, 5], ["45", "SC", 8, 5], ["11", "DC", 9, 5],
  ["40", "OK", 4, 6], ["22", "LA", 5, 6], ["28", "MS", 6, 6], ["01", "AL", 7, 6], ["13", "GA", 8, 6],
  ["15", "HI", 0, 7], ["48", "TX", 4, 7], ["12", "FL", 8, 7],
];
const hex = (r: number) => "M" + d3.range(6).map((i) => { const a = (i * Math.PI) / 3; return `${(Math.sin(a) * r).toFixed(2)},${(-Math.cos(a) * r).toFixed(2)}`; }).join("L") + "Z";
// gain in ink 0, loss in ink 3; strength by the share of the larger side
const tint = (ctx: Ctx, v: number, max: number) => `color-mix(in oklab, ${ctx.ink(v < 0 ? 3 : 0)} ${Math.round(10 + Math.min(1, Math.abs(v) / max) * 85)}%, var(--surface))`;

const render: ChartRender = (ctx) => {
  // states missing from the data (or without a value) draw as grey "no data" tiles and stay out of the scales and the key
  const all = ctx.data as Row[], by = new Map(all.map((r) => [String(r.fips).padStart(2, "0"), r])), on = new Set(GRID.map((c) => c[0]));
  const d = all.filter((r) => on.has(String(r.fips).padStart(2, "0")));
  // the key's end words ("lost", "gained" for the example) come from meta.hints
  const sides = hint<{ gain: string; loss: string }>(ctx, "sides") ?? { gain: "above zero", loss: "below zero" };
  // phones: the core keeps text at 11 CSS px (src/lib/textfit.ts), which makes a tile's number wider than its tile, so a narrow
  // drawing names each tile and leaves the numbers to a tap (and puts the key's unit on a line of its own)
  const narrow = ctx.width < 520;
  const W = 600, R = 26, dx = R * Math.sqrt(3), dy = R * 1.5, ox = 44, oy = 34, g = ctx.svg(W, oy + 7 * dy + R + (narrow ? 72 : 50));
  const fm = numFmt(ctx, "mig"), fr = numFmt(ctx, "per1000"), sg = (v: number) => (v > 0 ? "+" : v < 0 ? "−" : "");
  const ok = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1), maxRate = d3.max(d, (r) => (ok(r.per1000) ? Math.abs(r.per1000) : 0)) || 1;
  let mode: "rate" | "people" = "rate";
  const val = (r?: Row) => (r ? (mode === "rate" ? r.per1000 : r.mig) : null), has = (r?: Row) => ok(val(r));
  const max = () => (d3.max(d, (r) => (has(r) ? Math.abs(val(r)!) : 0)) || 1) * 0.8;
  const cells = GRID.map(([fips, ab, c, r]) => ({ r: by.get(fips), ab, x: ox + (c + (r & 1 ? 0.5 : 0)) * dx, y: oy + r * dy }));
  const tile = g.append("g").selectAll("g").data(cells).join("g").attr("transform", (c) => `translate(${c.x},${c.y})`);
  const shape = tile.append("path").attr("d", hex(R - 1.2)).style("stroke", "var(--surface)").attr("stroke-width", 1);
  const ab = tile.append("text").attr("text-anchor", "middle").attr("y", narrow ? 4 : -2).style("font-size", "11px").style("font-weight", 700).style("pointer-events", "none").text((c) => c.ab);
  const num = tile.append("text").attr("class", "v").attr("text-anchor", "middle").attr("y", 11).style("font-size", "9.5px").style("pointer-events", "none").style("display", () => (narrow ? "none" : null));
  // short tile numbers: the rate in its own format, totals of 1,000 or more as 523k / 1.2m
  const shortN = (v: number) => (Math.abs(v) >= 1000 ? d3.format(".2~s")(Math.abs(v)).replace("M", "m").replace("G", "bn") : fm.short(Math.abs(v)));
  const fmtV = (r?: Row) => (!has(r) ? "" : mode === "rate" ? `${sg(r!.per1000!)}${fr.short(Math.abs(r!.per1000!))}` : `${sg(r!.mig!)}${shortN(r!.mig!)}`);
  const paint = (t = 0) => {
    const m = max();
    shape.transition().duration(t).style("fill", (c) => (has(c.r) ? tint(ctx, val(c.r)!, m) : "var(--hl)"));
    // text flips to the surface colour on the darkest tiles so it stays readable
    const dark = (c: any) => has(c.r) && Math.abs(val(c.r)!) / m > 0.55;
    ab.style("fill", (c) => (dark(c) ? "var(--surface)" : has(c.r) ? "var(--fg)" : "var(--muted)")); num.style("fill", (c) => (dark(c) ? "var(--surface)" : "var(--fg-2)")).text((c) => fmtV(c.r));
  };
  paint();
  const both = (v: number | null, f: (x: number) => string) => (ok(v) ? `${sg(v)}${f(Math.abs(v))}` : "no data");
  const info = (c: { r?: Row; ab: string }) => (c.r ? { label: c.r.state, value: both(c.r.mig, fm), note: both(c.r.per1000, fr) } : { label: c.ab, value: "no data", note: "" });
  bind(ctx, tile, info, (c) => ((c.r?.mig ?? 0) > 0 ? 4 : 1));
  // key
  const ky = oy + 7 * dy + R + 22, unit = g.append("text").attr("x", W - 20).attr("y", ky + (narrow ? 30 : 4)).attr("text-anchor", "end").style("font-size", "10.5px");
  const kx = d3.scaleLinear().domain([-1, 1]).range([W / 2 - 130, W / 2 + 130]), steps = d3.range(-1, 1.001, 0.25);
  const key = g.append("g").selectAll("rect").data(steps).join("rect").attr("x", (s) => kx(s) - 15).attr("y", ky - 6).attr("width", 30).attr("height", 10).attr("rx", 2);
  g.append("text").attr("x", kx(-1) - 22).attr("y", ky + 3).attr("text-anchor", "end").style("font-size", "10.5px").text(sides.loss);
  g.append("text").attr("x", kx(1) + 22).attr("y", ky + 3).style("font-size", "10.5px").text(sides.gain);
  const relabel = () => { const m = max(); key.style("fill", (s) => tint(ctx, s * m, m)); unit.text(mode === "rate" ? fr.word : fm.word); };
  relabel();
  ctx.button(fr.word ? cap(fr.word) : "Rate", (b) => { mode = "rate"; b.setAttribute("aria-pressed", "true"); other.setAttribute("aria-pressed", "false"); paint(dur(ctx, 500)); relabel(); }, true);
  const other = ctx.button(fm.word ? `Number of ${fm.word}` : "Total", (b) => { mode = "people"; b.setAttribute("aria-pressed", "true"); b.previousElementSibling?.setAttribute("aria-pressed", "false"); paint(dur(ctx, 500)); relabel(); }, false);
  ctx.onEnter(() => {
    // tiles flip up from the coasts inwards: biggest movers first
    tile.attr("transform", (c) => `translate(${c.x},${c.y}) scale(0.01)`).transition().delay((c) => (1 - (ok(c.r?.per1000) ? Math.abs(c.r!.per1000!) : 0) / maxRate) * dur(ctx, 900)).duration(dur(ctx, 500)).ease(d3.easeBackOut.overshoot(1.6))
      .attr("transform", (c) => `translate(${c.x},${c.y}) scale(1)`);
    ctx.sound.whoosh();
    // once every tile has landed, rewrite the numbers: the phone text pass (src/lib/textfit.ts) re-runs on that change and sizes
    // the labels at full scale, not the 0.01 they started from (without a late callout nothing else would wake it)
    d3.timeout(() => paint(0), dur(ctx, 900) + dur(ctx, 500) + 50);
  });
};
export default render;
