import * as d3 from "d3";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, axisX, dur, num, domainFor, fillH, fillRow, hint } from "../../../lib/kit";

type Row = { country: string; continent: string; share: number };
type Data = { year: number; rows: Row[] };

// groups come from the data: the hinted order first (the example's colours), new ones after in data order;
// past `max` the smallest fold into "Other"
const groupsOf = <R,>(rows: R[], key: (r: R) => string, known: string[] = [], max = 8) => {
  const by = d3.group(rows, key), names = [...known.filter((k) => by.has(k)), ...[...by.keys()].filter((k) => !known.includes(k))];
  const keep = new Set([...names].sort((a, b) => by.get(b)!.length - by.get(a)!.length).slice(0, names.length > max ? max - 1 : max));
  const out = names.filter((c) => keep.has(c)).map((c, ci) => ({ c, ci, v: by.get(c)! }));
  return names.length > max ? [...out, { c: "Other", ci: max, v: names.filter((c) => !keep.has(c)).flatMap((c) => by.get(c)!) }] : out;
};
const inkOf = (ctx: Ctx, i: number) => (i < 6 ? ctx.ink(i) : ctx.rest); // six inks, then the resting colour
const fit = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s); // long names cut to the label column
// seeded jitter, so the dots sit in the same place on every visit
const rng = (s: number) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)), ((s ^= s >>> 16) >>> 0) / 4294967296);

const render: ChartRender = (ctx) => {
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide drawing
  const { year } = ctx.data as Data, rows = (ctx.data as Data).rows.filter((r) => r.continent != null && Number.isFinite(r.share));
  const groups = groupsOf(rows, (r) => String(r.continent), hint<string[]>(ctx, "groups")).map((d) => ({ ...d, med: d3.median(d.v, (r) => r.share)! })).sort((a, b) => b.med - a.med);
  const W = narrow ? 340 : 600, row = fillRow(ctx, narrow ? 340 : 600, groups.length, 60, 52), T = 34, L = 118, R = 20, H = T + groups.length * row + 26, g = ctx.svg(W, H), rnd = rng(11);
  const f = num(ctx, "share"), dom = domainFor(ctx, rows.map((r) => r.share), "share", { whole: true });
  const x = d3.scaleLinear().domain(dom).range([L, W - R]);
  const ticks = f.format === "percent" && dom[0] === 0 && dom[1] === 100 ? [0, 25, 50, 75, 100] : x.ticks(5);
  axisX(g, x, H - 18, 5, (v) => f.short(v));
  g.append("g").selectAll("line").data(ticks).join("line").attr("x1", (v) => x(v)).attr("x2", (v) => x(v)).attr("y1", T - 8).attr("y2", H - 28).style("stroke", "var(--grid)");
  g.append("text").attr("class", "lab").attr("x", L).attr("y", 14).style("font-size", "11px").text(`each dot a ${hint<string>(ctx, "item") ?? "value"} · bar = median${year != null ? ` · ${year}` : ""}`);
  const G = g.selectAll("g.s").data(groups).join("g").attr("class", "s").attr("transform", (_d, i) => `translate(0,${T + i * row + row / 2})`);
  G.append("text").attr("class", "lab").attr("y", 4).style("font-weight", 600).text((d) => fit(d.c, 20));
  G.append("text").attr("class", "v").attr("y", 18).style("font-size", "10px").style("fill", "var(--muted)").text((d) => `median ${f.short(d.med)}`);
  const pts = groups.flatMap((d) => d.v.map((r) => ({ r, d, j: (rnd() - 0.5) * (row - 18) })));
  const dot = G.selectAll("circle").data((d) => pts.filter((p) => p.d === d)).join("circle").attr("cx", (p) => x(p.r.share)).attr("cy", (p) => p.j).attr("r", 4)
    .style("fill", (p) => inkOf(ctx, p.d.ci)).style("fill-opacity", 0.75).style("stroke", "var(--surface)").attr("stroke-width", 0.7);
  const med = G.append("line").attr("x1", (d) => x(d.med)).attr("x2", (d) => x(d.med)).attr("y1", -row / 2 + 6).attr("y2", row / 2 - 6).style("stroke", "var(--fg)").attr("stroke-width", 3).attr("stroke-linecap", "round");
  bind(ctx, dot, (p) => ({ label: p.r.country, value: f(p.r.share), note: year != null ? `${p.d.c}, ${year}` : p.d.c }), (p) => p.d.ci);
  ctx.onEnter(() => {
    dot.attr("cx", x(Math.max(dom[0], Math.min(dom[1], 0)))).style("opacity", 0).transition().duration(dur(ctx, 900)).delay(() => rnd() * 500).ease(d3.easeCubicOut).attr("cx", (p) => x(p.r.share)).style("opacity", 1);
    med.attr("y1", 0).attr("y2", 0).transition().delay(dur(ctx, 1100)).duration(dur(ctx, 350)).attr("y1", -row / 2 + 6).attr("y2", row / 2 - 6).on("start", (_d, i) => (i === 0 ? ctx.sound.chime() : undefined));
  });
};
export default render;
