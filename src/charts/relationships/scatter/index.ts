import * as d3 from "d3";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, dur, num, fillH, hint , edge } from "../../../lib/kit";

type Row = { country: string; continent: string; gdp: number; co2: number };

// groups come from the data: the hinted order first (the example's colours), new ones after in data order
const groupsOf = (names: string[], known: string[] = []) => { const u = [...new Set(names)]; return [...known.filter((k) => u.includes(k)), ...u.filter((k) => !known.includes(k))]; };
const inkOf = (ctx: Ctx, i: number) => (i < 6 ? ctx.ink(i) : ctx.rest); // six inks, then the resting colour
const fit = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s); // long names cut to the key's column

// 1-3-10 ticks across a log scale's domain (every other one when crowded)
const logTicks = (s: d3.ScaleContinuousNumeric<number, number>) => { const [a, b] = s.domain(), t = d3.range(Math.floor(Math.log10(a)), Math.ceil(Math.log10(b)) + 1).flatMap((e) => [10 ** e, 3 * 10 ** e]).filter((v) => v >= a && v <= b); return t.length > 7 ? t.filter((_v, i) => i % 2 === 0) : t; };
const desc = (f: { field?: unknown }, k: string) => (f.field as { description?: string } | undefined)?.description || k;

// Greedy label placement: try spots around each point, keep the first that hits nothing.
type Box = { x: number; y: number; w: number; h: number };
const hits = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
function place(pts: { px: number; py: number; text: string }[], taken: Box[], W: number, H: number) {
  const out: { px: number; py: number; text: string; x: number; y: number; anchor: string }[] = [];
  for (const p of pts) {
    const w = p.text.length * 6.4 + 4, h = 14;
    const tries = [[9, -5, "start"], [-9, -5, "end"], [0, -12, "middle"], [0, 20, "middle"], [9, 13, "start"], [-9, 13, "end"]] as const;
    for (const [dx, dy, a] of tries) {
      const bx = a === "start" ? p.px + dx : a === "end" ? p.px + dx - w : p.px - w / 2, b = { x: bx, y: p.py + dy - 11, w, h };
      if (b.x < 0 || b.x + b.w > W || b.y < 0 || b.y + h > H || taken.some((t) => hits(t, b))) continue;
      taken.push(b); out.push({ ...p, x: p.px + dx, y: p.py + dy, anchor: a }); break;
    }
  }
  return out;
}

const render: ChartRender = (ctx) => {
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide drawing
  const d = (ctx.data as Row[]).slice().sort((a, b) => a.gdp - b.gdp);
  // the key: up to six groups by name, the rest share one "other" swatch; it wraps to more rows when names are long or many
  const CONT = groupsOf((ctx.data as Row[]).map((r) => String(r.continent)), hint<string[]>(ctx, "groups")), ci = (c: string) => CONT.indexOf(String(c));
  const keys = CONT.length > 6 ? [...CONT.slice(0, 6), "other"] : CONT, W = narrow ? 340 : 600;
  // ts: how much the core's 11 px text floor (src/lib/textfit.ts) grows the key's names on a phone narrower than the drawing
  const ts = narrow ? Math.max(1, W / ctx.width) : 1, rp = 17 * Math.max(1, ts * 0.9);
  const slot = Math.max(narrow ? 110 : 98, d3.max(keys, (c) => fit(c, 18).length * 6 * ts + 18)!), cols = Math.max(1, Math.floor((W - 6) / slot)), extra = Math.max(0, Math.ceil(keys.length / cols) - (narrow ? 2 : 1)) * rp;
  const H = (narrow ? fillH(ctx, 340, 460) : 430) + extra, M = { t: (narrow ? 66 : 46) + extra, r: 14, b: 40, l: 40 }, g = ctx.svg(W, H);
  const fx = num(ctx, "gdp"), fy = num(ctx, "co2");
  // log scales over the data's own (positive) range, with a little room either side
  const pos = (vs: number[]) => { const p = vs.filter((v) => v > 0); return [d3.min(p) ?? 1, d3.max(p) ?? 10] as [number, number]; };
  const [xa, xb] = pos(d.map((r) => r.gdp)), [ya, yb] = pos(d.map((r) => r.co2)), ymin = ya / 1.5;
  const x = d3.scaleLog().domain([xa / 1.3, xb * 1.3]).range([M.l, W - M.r]);
  const y = d3.scaleLog().domain([ymin, yb * 1.5]).range([H - M.b, M.t]);
  const yv = (r: Row) => y(Math.max(ymin, r.co2));
  // grid and axes by hand, for clean log ticks
  const gx = logTicks(x), gy = logTicks(y);
  g.append("g").selectAll("line").data(gy).join("line").attr("x1", M.l).attr("x2", W - M.r).attr("y1", (v) => y(v)).attr("y2", (v) => y(v)).style("stroke", "var(--grid)");
  g.append("g").selectAll("text").data(gy).join("text").attr("x", M.l - 6).attr("y", (v) => y(v) + 3).attr("text-anchor", "end").attr("class", "v").style("font-size", "10px").style("fill", "var(--muted)").text((v) => fy.short(v));
  g.append("g").selectAll("text").data(gx).join("text").attr("x", (v) => x(v)).attr("y", H - M.b + 18).attr("text-anchor", "middle").attr("class", "v").style("font-size", "10px").style("fill", "var(--muted)").text((v) => fx.short(v));
  // axis names from the fields' descriptions (arrows apart, so the words are the meta's own)
  g.append("text").attr("x", W - M.r).attr("y", H - 4).attr("text-anchor", "end").style("font-size", "11px").text("(log) →");
  g.append("text").attr("x", W - M.r - 48).attr("y", H - 4).attr("text-anchor", "end").style("font-size", "11px").text(narrow ? desc(fx, "gdp").split(", ")[0] : desc(fx, "gdp"));
  g.append("text").attr("x", 6).attr("y", M.t - 10).style("font-size", "11px").text("↑");
  g.append("text").attr("x", 18).attr("y", M.t - 10).style("font-size", "11px").text(narrow ? desc(fy, "co2").split(", ")[0] : desc(fy, "co2"));
  g.append("text").attr("x", W - M.r).attr("y", M.t - (narrow ? 26 : 10)).attr("text-anchor", "end").style("font-size", "11px").text("(log)");
  // a key that doubles as a filter on hover
  const leg = g.append("g").attr("transform", "translate(6,12)").selectAll("g").data(keys).join("g").attr("transform", (_c, i) => `translate(${(i % cols) * slot},${Math.floor(i / cols) * rp})`).style("cursor", "pointer");
  leg.append("circle").attr("r", 5).attr("cx", 5).attr("cy", -4).style("fill", (_c, i) => inkOf(ctx, i));
  leg.append("text").attr("class", "lab").attr("x", 14).style("font-size", "11px").text((c) => fit(c, 18));
  const dots = g.append("g").selectAll("circle").data(d).join("circle").attr("cx", (r) => x(r.gdp)).attr("cy", yv).attr("r", narrow ? 5.4 : 4.6)
    .style("fill", (r) => inkOf(ctx, ci(r.continent))).style("fill-opacity", 0.8).style("stroke", edge).attr("stroke-width", 0.8);
  // "other" lights every group past the sixth
  const light = (c: string | null) => dots.style("opacity", (r) => (!c || (c === "other" && keys.length > 6 ? ci(r.continent) >= 6 : String(r.continent) === c) ? 1 : 0.12));
  leg.on("pointerenter", (_e, c) => { light(c); ctx.sound.tick(); }).on("pointerleave", () => light(null));
  const info = (r: Row) => ({ label: r.country, value: fy(r.co2), note: `${fx(r.gdp)} · ${r.continent}` });
  bind(ctx, dots, info, (r) => Math.min(6, ci(r.continent)));
  dots.on("pointerenter.ring", function () { d3.select(this).raise().attr("r", 7); }).on("pointerleave.ring", function () { d3.select(this).attr("r", narrow ? 5.4 : 4.6); });
  // callouts, placed so they never overlap each other or the key
  // the names in hints.callouts (calloutsPhone on phones) when the data has three of them; otherwise the extremes on each axis,
  // then the furthest from the log-log trend
  const taken: Box[] = [{ x: 0, y: 0, w: W, h: narrow ? M.t - 4 : 22 + extra }], nCall = narrow ? 5 : 8;
  const named = ((narrow ? hint<string[]>(ctx, "calloutsPhone") : null) ?? hint<string[]>(ctx, "callouts") ?? []).map((c) => d.find((r) => r.country === c)).filter((r): r is Row => !!r);
  const lg = d.filter((r) => r.gdp > 0 && r.co2 > 0), X = lg.map((r) => Math.log10(r.gdp)), Y = lg.map((r) => Math.log10(r.co2)), mx = d3.mean(X) ?? 0, my = d3.mean(Y) ?? 0;
  const slope = d3.sum(X, (v, i) => (v - mx) * (Y[i] - my)) / (d3.sum(X, (v) => (v - mx) ** 2) || 1), res = (r: Row) => Math.abs(Math.log10(r.co2) - my - slope * (Math.log10(r.gdp) - mx));
  const by = (k: "gdp" | "co2") => lg.slice().sort((a, b) => a[k] - b[k]);
  const picks = named.length >= 3 ? named : [...new Set([by("gdp")[0], by("gdp")[lg.length - 1], by("co2")[0], by("co2")[lg.length - 1], ...lg.slice().sort((a, b) => res(b) - res(a))].filter((r): r is Row => !!r))].slice(0, nCall);
  const lab = place(picks.map((r) => ({ px: x(r.gdp), py: yv(r), text: r.country })), taken, W, H - M.b);
  const rings = g.append("g").style("pointer-events", "none").selectAll("circle").data(lab).join("circle").attr("cx", (l) => l.px).attr("cy", (l) => l.py).attr("r", 7).style("fill", "none").style("stroke", "var(--fg)").attr("stroke-width", 1);
  const cl = g.append("g").style("pointer-events", "none").selectAll("text").data(lab).join("text").attr("class", "lab").attr("x", (l) => l.x).attr("y", (l) => l.y).attr("text-anchor", (l) => l.anchor).style("font-size", "11px").style("font-weight", 600)
    .style("paint-order", "stroke").style("stroke", edge).style("stroke-width", 3).text((l) => l.text);
  ctx.onEnter(() => {
    dots.attr("cy", H - M.b).style("fill-opacity", 0).transition().duration(dur(ctx, 900)).delay((_r, i) => i * 5).ease(d3.easeCubicOut).attr("cy", yv).style("fill-opacity", 0.8);
    cl.style("opacity", 0).transition().delay(dur(ctx, 1500)).duration(dur(ctx, 400)).style("opacity", 1);
    rings.style("opacity", 0).transition().delay(dur(ctx, 1500)).duration(dur(ctx, 400)).style("opacity", 1);
    ctx.sound.whoosh();
  });
};
export default render;
